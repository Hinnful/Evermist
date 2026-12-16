// statBlockImport.js — read stat blocks into new bestiary entries: pasted links through a queue, and
// every block in a book or module at once. An import never replaces an entry.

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

// { id, url, host, state: 'waiting' | 'reading' | 'failed', why }. A link leaves it once it is an entry.
const cbImportQueue = [];
let _cbImportNext = 1, _cbImportBusy = false;

async function _cbReadLink(link) {
  let url = null;
  try { url = new URL(link); } catch (_) {}
  if (!url || !/^https?:$/.test(url.protocol)) return { why: 'That is not a web link.' };
  const res = await window.electronAPI.fetchStatPage(url.href);
  if (!res.ok) return { why: res.error };
  let page = null;
  try { page = statBlocksOfPage(res.text); } catch (err) { console.error('Reading the stat block failed:', err); }
  if (!page) return { why: 'No stat block on that page, so nothing was added.' };
  const unclean = page.why(page.blocks[0]);
  if (unclean) return { why: t('The stat block on that page could not be read cleanly ({why}), so nothing was added.', { why: t(unclean) }) };
  // A block with an action set per type is one monster per type, as the book import reads it.
  const source = url.hostname.replace(/^www\./, '');
  const ids = page.blocks.map(b => combatAddEntry(cbState.blocks, Object.assign(b, { source })).id);
  cbSave();
  return { ids, system: page.system };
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
    const res = await _cbReadLink(item.url);
    // A link removed while it was being read is not wanted any more, even if it worked.
    if (!cbImportQueue.includes(item)) { if (res.ids) { res.ids.forEach(id => delete cbState.blocks[id]); cbSave(); } continue; }
    if (res.ids) { cbImportQueue.splice(cbImportQueue.indexOf(item), 1); res.ids.forEach(onChange); added[res.system] += res.ids.length; }
    else { item.state = 'failed'; item.why = res.why; onChange(null); }
  }
  _cbImportBusy = false;
  bestiarySaid(GS_DND, added.dnd);
  bestiarySaid(GS_PF2, added.pf2);
}

function cbImportLinks(links, onChange) {
  for (const url of links) {
    let host = url;
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
    cbImportQueue.push({ id: _cbImportNext++, url, host, state: 'waiting', why: '' });
  }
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
