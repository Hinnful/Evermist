'use strict';
// spellImport.js — spells read from pasted links into the Spell Book, as the Bestiary's import reads monsters
// (statBlockImport.js): a queue of links, and a list link as one job, its pages read one at a time at the site's pace,
// each saved as it lands, the job's progress on the Import button and Stop in its menu. A page that does not read
// cleanly stays in the queue, named, with why. An import never replaces a spell.

// { id, url, host, name, book, state: 'waiting' | 'reading' | 'failed', why }; `name` and `book` from a list job.
const sbiQueue = [];
// The list being read: { book, total, at, added, had, unread, stop }. Links pasted meanwhile wait.
let sbiJob = null;
let _sbiNext = 1, _sbiBusy = false;

const _sbiHost = href => { try { return new URL(href).hostname.replace(/^www\./, ''); } catch (_) { return href; } };

async function _sbiFetch(link) {
  let url = null;
  try { url = new URL(link); } catch (_) {}
  if (!url || !/^https?:$/.test(url.protocol)) return { why: 'That is not a web link.' };
  const res = await window.electronAPI.fetchStatPage(url.href);
  return res.ok ? { url, html: res.text } : { why: res.error };
}

function _sbiRead(html, url) {
  let rec = null;
  try { rec = spellPageRead(html, url); } catch (err) { console.error('Reading the spell failed:', err); }
  if (!rec) return { why: 'No spell on that page, so nothing was added.' };
  const unclean = spellUnclean(rec);
  if (unclean) return { why: t('The spell on that page could not be read cleanly ({why}), so nothing was added.', { why: t(unclean) }) };
  return { rec };
}

// One spell's page becomes a spell, under the book its page names, else the list's, else the site; a list page comes
// back as `list` for a job.
async function _sbiReadLink(link, book) {
  const got = await _sbiFetch(link);
  if (got.why) return got;
  let list = null;
  try { list = spellListOfPage(got.html, got.url.href); } catch (err) { console.error('Reading the list failed:', err); }
  if (list) return list.items.length ? { list: Object.assign(list, { url: got.url }) } : { why: 'No spells on that list page, so nothing was added.' };
  const read = _sbiRead(got.html, got.url.href);
  if (read.why) return read;
  const rec = Object.assign(read.rec, { source: read.rec.source || book || _sbiHost(got.url.href) });
  // The same spell from the same source is not added twice; its page opens instead.
  const had = await _sbiHad(rec);
  if (had) return { uid: had.uid, had: had.name };
  const [saved] = await spellStore.save([rec]);
  return { uid: saved.uid, system: gsOf(saved) };
}

function _sbiAsk(n, pace) {
  if (n <= 20) return Promise.resolve(true);
  const minutes = Math.max(1, Math.round(n * (pace + 3000) / 60000));
  return new Promise(done => confirmDialog({
    title: t.plural(n, '{n} spell', '{n} spells') + ', ' + t.plural(minutes, 'about {n} minute', 'about {n} minutes') + '. ' + t('Import?'),
    message: t('They are read one page at a time. Stop the import from the Import button\'s menu.'),
    confirmLabel: 'Import', onConfirm: () => done(true), onCancel: () => done(false),
  }));
}

// What the Book already has (a spell of that name from that book) is skipped before its page is read.
async function _sbiRunList(list, onChange) {
  const pace = spellListPace(list.url.href), fresh = spellListFresh(list.items, await spellStore.all());
  const books = [...new Set(list.items.map(i => i.book).filter(Boolean))];
  const job = { book: books.length === 1 ? books[0] : _sbiHost(list.url.href), total: fresh.length, at: 0,
    added: 0, had: list.items.length - fresh.length, unread: 0, stop: false, systems: {} };
  if (fresh.length && !(await _sbiAsk(fresh.length, pace))) return;
  sbiJob = job;
  try { await _sbiReadList(job, fresh, pace, onChange); } finally { sbiJob = null; }
  onChange(null);
  noticeToast(t('{book}: added {added}, already in {had}, not read {unread}', { book: job.book, added: job.added, had: job.had, unread: job.unread }));
  for (const [system, n] of Object.entries(job.systems)) spellBookSaid(system, n);
}

async function _sbiReadList(job, fresh, pace, onChange) {
  for (const item of fresh) {
    if (job.stop) break;
    job.at++;
    onChange(null);
    const got = await _sbiFetch(item.url);
    // The page in flight when Stop came is not wanted.
    if (job.stop) break;
    const read = got.why ? got : _sbiRead(got.html, got.url.href);
    if (read.why) {
      job.unread++;
      sbiQueue.push({ id: _sbiNext++, url: item.url, host: _sbiHost(item.url), name: item.name, book: item.book, state: 'failed', why: read.why });
    } else if (await _sbiHad(Object.assign(read.rec, { source: read.rec.source || item.book || _sbiHost(item.url) }))) {
      job.had++;
    } else {
      const [saved] = await spellStore.save([read.rec]);
      job.added++;
      job.systems[gsOf(saved)] = (job.systems[gsOf(saved)] || 0) + 1;
      onChange(saved.uid, true);
    }
    onChange(null);
    if (job.at < fresh.length && !job.stop) await new Promise(r => setTimeout(r, pace));
  }
}

// Stop from the Import button's menu: what was read stays.
function sbiStop(onChange) {
  if (sbiJob) sbiJob.stop = true;
  onChange(null);
}

// `onChange(uid, fromList, had)` hears every step; `uid` is set when a link has just become a spell, or was one already
// (`had`).
async function _sbiPump(onChange) {
  if (_sbiBusy) return;
  _sbiBusy = true;
  let item;
  const added = {};
  try {
    while ((item = sbiQueue.find(q => q.state === 'waiting'))) {
      item.state = 'reading';
      onChange(null);
      const res = await _sbiReadLink(item.url, item.book);
      // A link removed while it was being read is not wanted any more, even if it worked.
      if (!sbiQueue.includes(item)) { if (res.uid && !res.had) await spellStore.remove([res.uid]).then(() => spellStore.purge([res.uid])); continue; }
      if (res.list) {
        sbiQueue.splice(sbiQueue.indexOf(item), 1);
        await _sbiRunList(res.list, onChange);
        continue;
      }
      if (res.had) {
        sbiQueue.splice(sbiQueue.indexOf(item), 1);
        onChange(res.uid, false, true);
        noticeToast(t('“{name}” is already in the Spell Book', { name: res.had }));
      } else if (res.uid) { sbiQueue.splice(sbiQueue.indexOf(item), 1); onChange(res.uid); added[res.system] = (added[res.system] || 0) + 1; }
      else { item.state = 'failed'; item.why = res.why; onChange(null); }
    }
  } finally { _sbiBusy = false; }
  for (const [system, n] of Object.entries(added)) spellBookSaid(system, n);
}

function sbiLinks(links, onChange) {
  for (const url of links) sbiQueue.push({ id: _sbiNext++, url, host: _sbiHost(url), name: '', state: 'waiting', why: '' });
  onChange(null);
  _sbiPump(onChange);
}

function sbiRetry(id, onChange) {
  const item = sbiQueue.find(q => q.id === id);
  if (item) item.state = 'waiting';
  _sbiPump(onChange);
}

function sbiDrop(id) {
  const at = sbiQueue.findIndex(q => q.id === id);
  if (at >= 0) sbiQueue.splice(at, 1);
}

// ── A PDF book ──────────────────────────────────────────────────────────────

// The book being read, by its file name, while the extraction process works.
let sbiBookReading = null;

const _sbiKey = (name, source, system) => [String(name || '').trim().toLowerCase(), String(source || '').trim(), gsClean(system)].join('\u0001');

// The spell already in the Book under this name, source and system, or null.
async function _sbiHad(rec) {
  const key = _sbiKey(rec.name, rec.source, gsOf(rec));
  return (await spellStore.all()).find(s => _sbiKey(s.name, s.source, gsOf(s)) === key) || null;
}

// A book's spells under its source, those already in (by name, source and system) and a name printed twice skipped;
// one save for all, each marked NEW. Resolves { added, had, said }, `said` telling where they went once the summary is
// shown, as a list's import does.
async function _sbiAddBook(recs, source, onChange) {
  const have = new Set((await spellStore.all()).map(s => _sbiKey(s.name, s.source, gsOf(s))));
  const fresh = [];
  for (const r of recs) {
    const key = _sbiKey(r.name, source, r.system);
    if (have.has(key)) continue;
    have.add(key);
    fresh.push(Object.assign(r, { source }));
  }
  const saved = fresh.length ? await spellStore.save(fresh) : [];
  if (saved.length) onChange(saved.map(s => s.uid), true);
  const systems = {};
  for (const s of saved) systems[gsOf(s)] = (systems[gsOf(s)] || 0) + 1;
  const said = () => { for (const [system, n] of Object.entries(systems)) spellBookSaid(system, n); };
  return { added: saved.length, had: recs.length - saved.length, said };
}

// The book's path goes to the extraction process, so 300MB never crosses into this window.
function sbiImportBook(file, onChange) {
  const api = window.electronAPI || {};
  const path = api.getPathForFile && api.getPathForFile(file);
  if (!path || !api.extractPdfTextPath) {
    messageDialog({ title: 'That book could not be read', message: 'Evermist reads PDF books only in the desktop app. Nothing was added.' });
    return Promise.resolve();
  }
  return sbiImportBookPath(path, file.name, onChange);
}

// Every spell in the book under its file's name; the ones that did not read clean are named once, with Import anyway.
async function sbiImportBookPath(path, fileName, onChange) {
  sbiBookReading = fileName;
  onChange(null);
  let res, book = null;
  try { res = await window.electronAPI.extractPdfTextPath(path); } catch (err) { res = { ok: false, error: String((err && err.message) || err) }; }
  if (res.ok) {
    try { book = spellsOfBook(res.blockText || res.text); } catch (err) { console.error('Reading the book failed:', err); book = { spells: [], unread: [] }; }
  }
  sbiBookReading = null;
  onChange(null);
  if (!res.ok) { messageDialog({ title: 'That book could not be read', message: t(res.error) + ' ' + t('Nothing was added.') }); return; }
  if (!book.spells.length && !book.unread.length) {
    messageDialog({ title: 'No spells in that book', message: t('Evermist found no spells in {name}, so nothing was added. A scanned book with no text in it cannot be read.', { name: fileName }) });
    return;
  }
  const source = combatSourceName(fileName);
  const done = await _sbiAddBook(book.spells, source, onChange);
  noticeToast(t('{book}: added {added}, already in {had}, not read {unread}', { book: source, added: done.added, had: done.had, unread: book.unread.length }));
  done.said();
  if (!book.unread.length) return;
  confirmDialog({
    title: 'Some spells were left out',
    message: t('These spells could not be read cleanly, so they were left out. Import them anyway to fix them by hand, or add them later from a link:') + '\n\n' + book.unread.map(r => r.name).join(', '),
    confirmLabel: 'Import anyway', cancelLabel: 'Leave out',
    onConfirm: () => { _sbiAddBook(book.unread, source, onChange).then(more => more.said()); },
  });
}
