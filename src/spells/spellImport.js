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
  const [saved] = await spellStore.save([Object.assign(read.rec, { source: read.rec.source || book || _sbiHost(got.url.href) })]);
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
    } else {
      const [saved] = await spellStore.save([Object.assign(read.rec, { source: read.rec.source || item.book || _sbiHost(item.url) })]);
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

// `onChange(uid, fromList)` hears every step; `uid` is set when a link has just become a spell.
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
      if (!sbiQueue.includes(item)) { if (res.uid) await spellStore.remove([res.uid]).then(() => spellStore.purge([res.uid])); continue; }
      if (res.list) {
        sbiQueue.splice(sbiQueue.indexOf(item), 1);
        await _sbiRunList(res.list, onChange);
        continue;
      }
      if (res.uid) { sbiQueue.splice(sbiQueue.indexOf(item), 1); onChange(res.uid); added[res.system] = (added[res.system] || 0) + 1; }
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
