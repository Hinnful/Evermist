// statBlockImport.js — read stat blocks into new bestiary entries: pasted links through a queue, a list link as one
// book job, and every block in a book or module at once. An import never replaces an entry.

// A book or module's blocks, under the file's name: a Pathfinder book's from its boxes (`boxText`), else D&D's. One
// that does not read clean is left out, and kept on the result for an Import anyway; a save that does not fit takes
// back all of it.
function cbImportBookText(text, fileName, boxText) {
  const book = statBlocksOfBook(text, boxText), found = book.blocks;
  const source = combatSourceName(fileName);
  const clean = found.filter(b => !book.why(b));
  const leftOut = found.filter(b => book.why(b) && b.name);
  const res = Object.assign(cbAddBlocks(clean, source), { found: found.length, leftOut, unread: leftOut.map(b => b.name), system: book.system });
  res.skipped = clean.length - res.added.length;
  return res;
}

function cbAddBlocks(blocks, source) {
  const fresh = combatNewBlocks(blocks, cbState.blocks, source);
  const added = fresh.map(b => combatAddEntry(cbState.blocks, Object.assign(b, { source })));
  if (added.length && !cbSave(true)) {
    added.forEach(e => delete cbState.blocks[e.id]);
    return { added: [], failed: true, source };
  }
  if (added.length) bestiaryMarkNew(added.map(e => e.id));
  return { added, failed: false, source };
}

let cbBookReading = null;

// The book's path goes to the extraction process, so 300MB never crosses into this window.
async function cbImportBook(file, onChange) {
  const api = window.electronAPI || {};
  const path = api.getPathForFile && api.getPathForFile(file);
  if (!path || !api.extractPdfTextPath) {
    messageDialog({ title: 'That book could not be read', message: 'Evermist reads PDF books only in the desktop app. Nothing was added.' });
    return;
  }
  cbBookReading = file.name;
  onChange();
  let res;
  try { res = await api.extractPdfTextPath(path); } catch (err) { res = { ok: false, error: String((err && err.message) || err) }; }
  cbBookReading = null;
  const done = res.ok ? cbImportBookText(res.blockText || res.text, file.name, res.boxText) : null;
  onChange();
  if (!res.ok) messageDialog({ title: 'That book could not be read', message: t(res.error) + ' ' + t('Nothing was added.') });
  else if (!done.found) messageDialog({ title: 'No stat blocks in that book', message: t('Evermist found no stat blocks in {name}, so nothing was added. A scanned book with no text in it cannot be read.', { name: file.name }) });
  else { cbReportImport(done); bestiarySaid(done.system, done.added.length); }
}

function cbImportProblems(res) {
  if (res.failed) return t('The {n} monsters found do not fit in Evermist\'s storage, so none were added. Delete monsters you no longer need, then import again.', { n: res.found });
  if (!res.unread.length) return '';
  return t('These monsters could not be read cleanly, so they were left out. Import them anyway to fix them by hand, or add them later from a link:') + '\n\n' + res.unread.join(', ');
}

// The one message after a book or module import; silent when everything went in.
function cbReportImport(res) {
  const problems = cbImportProblems(res);
  if (!problems) return;
  if (res.failed) { messageDialog({ title: 'The monsters did not fit', message: problems }); return; }
  confirmDialog({
    title: 'Some monsters were left out', message: problems,
    confirmLabel: 'Import anyway', cancelLabel: 'Leave out',
    onConfirm: () => {
      const more = cbAddBlocks(res.leftOut, res.source);
      if (more.failed) messageDialog({ title: 'The monsters did not fit', message: 'Evermist\'s storage is full, so they were not added. Delete monsters you no longer need, then import again.' });
    },
  });
}

// { id, url, host, book, state: 'waiting' | 'reading' | 'failed', why }, `book` only on a page a book job left. A link
// leaves it once it is an entry.
const cbImportQueue = [];
let _cbImportNext = 1, _cbImportBusy = false;

const _cbHost = href => { try { return new URL(href).hostname.replace(/^www\./, ''); } catch (_) { return href; } };

async function _cbFetch(link) {
  let url = null;
  try { url = new URL(link); } catch (_) {}
  if (!url || !/^https?:$/.test(url.protocol)) return { why: 'That is not a web link.' };
  const res = await window.electronAPI.fetchStatPage(url.href);
  return res.ok ? { url, html: res.text } : { why: res.error };
}

function _cbBlocksOf(html) {
  let page = null;
  try { page = statBlocksOfPage(html); } catch (err) { console.error('Reading the stat block failed:', err); }
  if (!page) return { why: 'No stat block on that page, so nothing was added.' };
  const unclean = page.why(page.blocks[0]);
  if (unclean) return { why: t('The stat block on that page could not be read cleanly ({why}), so nothing was added.', { why: t(unclean) }) };
  return { page };
}

// One monster's page becomes its entries, under `book` when a book job left it, else the site; a list page comes
// back as `list` for a book job.
async function _cbReadLink(link, book) {
  const got = await _cbFetch(link);
  if (got.why) return got;
  let list = null;
  try { list = statListOfPage(got.html, got.url.href); } catch (err) { console.error('Reading the list failed:', err); }
  if (list) return list.items.length ? { list: Object.assign(list, { url: got.url }) } : { why: 'No monsters on that list page, so nothing was added.' };
  const read = _cbBlocksOf(got.html);
  if (read.why) return read;
  // A block with an action set per type is one monster per type, as the book import reads it.
  const source = book || _cbHost(got.url.href);
  // A monster already in under this name, source and system is not added again; its page opens instead.
  const key = b => [String(b.name || '').trim().toLowerCase(), b.source || '', gsOf(b)].join('\u0001');
  const have = new Map(Object.values(cbState.blocks).map(b => [key(b), b]));
  const had = read.page.blocks.map(b => have.get(key(Object.assign({}, b, { source, system: read.page.system }))));
  if (had.every(Boolean)) return { had: had[0] };
  const ids = read.page.blocks.map(b => combatAddEntry(cbState.blocks, Object.assign(b, { source })).id);
  cbSave();
  return { ids, system: read.page.system };
}

// The list link being read as a book: { book, total, at, added, had, unread, stop }. Links pasted meanwhile wait.
let cbBookJob = null;

function _cbAsk(n, pace) {
  if (n <= 20) return Promise.resolve(true);
  const minutes = Math.max(1, Math.round(n * (pace + 3000) / 60000));
  return new Promise(done => confirmDialog({
    title: t.plural(n, '{n} monster', '{n} monsters') + ', ' + t.plural(minutes, 'about {n} minute', 'about {n} minutes') + '. ' + t('Import?'),
    message: t('They are read one page at a time. Stop the import from the Import button\'s menu.'),
    confirmLabel: 'Import', onConfirm: () => done(true), onCancel: () => done(false),
  }));
}

// What the Bestiary already has is skipped before its page is read; each page read is saved as it lands, under its
// book's name. A page that is not read stays in the queue as a failed link.
async function _cbRunBook(list, onChange) {
  const pace = statListPace(list.url.href), fresh = statListFresh(list.items, Object.values(cbState.blocks));
  const books = [...new Set(list.items.map(i => i.book).filter(Boolean))];
  const job = { book: books.length === 1 ? books[0] : _cbHost(list.url.href), total: fresh.length, at: 0,
    added: 0, had: list.items.length - fresh.length, unread: 0, stop: false, full: false };
  if (fresh.length && !(await _cbAsk(fresh.length, pace))) return;
  cbBookJob = job;
  for (const item of fresh) {
    if (job.stop) break;
    job.at++;
    onChange(null);
    const got = await _cbFetch(item.url);
    // The page in flight when Stop came is not wanted.
    if (job.stop) break;
    const read = got.why ? got : _cbBlocksOf(got.html);
    if (read.why) {
      job.unread++;
      cbImportQueue.push({ id: _cbImportNext++, url: item.url, host: _cbHost(item.url), book: item.book, state: 'failed', why: read.why });
    } else {
      const res = cbAddBlocks(read.page.blocks, item.book || _cbHost(got.url.href));
      if (res.failed) { job.full = true; break; }
      job.added += res.added.length;
      job.had += read.page.blocks.length - res.added.length;
    }
    onChange(null);
    if (job.at < fresh.length && !job.stop) await new Promise(r => setTimeout(r, pace));
  }
  cbBookJob = null;
  onChange(null);
  if (job.full) messageDialog({ title: 'The monsters did not fit', message: 'Evermist\'s storage is full, so the import stopped. Delete monsters you no longer need, then paste the link again.' });
  noticeToast(t('{book}: added {added}, already in {had}, not read {unread}', { book: job.book, added: job.added, had: job.had, unread: job.unread }));
}

// Stop from the Import button's menu: what was read stays.
function cbImportStop(onChange) {
  if (cbBookJob) cbBookJob.stop = true;
  onChange(null);
}

// `onChange(id)` hears every step; `id` is set when a link has just become an entry, once per entry it became.
async function _cbImportPump(onChange) {
  if (_cbImportBusy) return;
  _cbImportBusy = true;
  let item;
  const added = { dnd: 0, pf2: 0 };
  while ((item = cbImportQueue.find(q => q.state === 'waiting'))) {
    item.state = 'reading';
    onChange(null);
    const res = await _cbReadLink(item.url, item.book);
    // A link removed while it was being read is not wanted any more, even if it worked.
    if (!cbImportQueue.includes(item)) { if (res.ids) { res.ids.forEach(id => delete cbState.blocks[id]); cbSave(); } continue; }
    if (res.list) {
      cbImportQueue.splice(cbImportQueue.indexOf(item), 1);
      // Its own toast reports it, so the pump's note on the other system would only cover that.
      await _cbRunBook(res.list, onChange);
      continue;
    }
    if (res.had) {
      cbImportQueue.splice(cbImportQueue.indexOf(item), 1);
      onChange(null);
      bestiaryOpenOn(res.had.id);
      noticeToast(t('“{name}” is already in the Bestiary', { name: res.had.name }));
    } else if (res.ids) { cbImportQueue.splice(cbImportQueue.indexOf(item), 1); res.ids.forEach(onChange); added[res.system] += res.ids.length; }
    else { item.state = 'failed'; item.why = res.why; onChange(null); }
  }
  _cbImportBusy = false;
  bestiarySaid(GS_DND, added.dnd);
  bestiarySaid(GS_PF2, added.pf2);
}

function cbImportLinks(links, onChange) {
  for (const url of links) cbImportQueue.push({ id: _cbImportNext++, url, host: _cbHost(url), state: 'waiting', why: '' });
  onChange(null);
  _cbImportPump(onChange);
}

function cbImportRetry(id, onChange) {
  const item = cbImportQueue.find(q => q.id === id);
  if (item) item.state = 'waiting';
  _cbImportPump(onChange);
}

function cbImportDrop(id) {
  const at = cbImportQueue.findIndex(q => q.id === id);
  if (at >= 0) cbImportQueue.splice(at, 1);
}
