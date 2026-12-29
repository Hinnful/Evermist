'use strict';
// importQueue.js — pages read from pasted links into a catalogue (the Bestiary, the Spell Book): a queue of links, and a
// list link as one job, its pages read one at a time at the site's pace, each saved as it lands, the job's progress on the
// Import button and Stop in its menu. A page that is not read stays in the queue with why. An import never replaces a
// thing already there. The PDF book both take is read here too.

const impHost = href => { try { return new URL(href).hostname.replace(/^www\./, ''); } catch (_) { return href; } };

// A link's page, { url, html } or { why }.
async function impFetch(link) {
  let url = null;
  try { url = new URL(link); } catch (_) {}
  if (!url || !/^https?:$/.test(url.protocol)) return { why: 'That is not a web link.' };
  const res = await window.electronAPI.fetchStatPage(url.href);
  return res.ok ? { url, html: res.text } : { why: res.error };
}

// What a catalogue gives. list(html, href): a site's list page as { items: [{ url, name, book }] }, or null; pace(href):
// ms between its pages; fresh(items): the ones not in yet. read(html, href): what a page holds, or { why }; save(got,
// book, host, many) puts it in: { ids, system, had: how many were in already, at: { id, name } when a link brought nothing
// new, full: the disk refused it }, `many` for a list's page. forget(ids): out again, dropped while it was read.
// landed(id, fromList, had): every step, `id` once a link is an entry, or was one (`had`). said(system, n): what the links
// added; done(job): a list's end, after its toast. words: many(n), had(name), empty (a list with nothing in it).
function importQueue(o) {
  // { id, url, host, name, book, state: 'waiting' | 'reading' | 'failed', why }; `book` only from a list.
  const queue = [];
  // The list being read: { book, total, at, added, had, unread, stop, full, systems }. Links pasted meanwhile wait.
  let job = null;
  let next = 1, busy = false, reading = null;

  const put = q => queue.push(Object.assign({ id: next++, host: impHost(q.url), name: '', why: '' }, q));
  const drop = id => { const at = queue.findIndex(q => q.id === id); if (at >= 0) queue.splice(at, 1); };

  // One page from its link to what it became; null when Stop came while a list's page was in flight: it is not wanted.
  async function page(item, many) {
    const got = await impFetch(item.url);
    if (many && job.stop) return null;
    if (got.why) return got;
    let list = null;
    try { list = !many && o.list(got.html, got.url.href); } catch (err) { console.error('Reading the list failed:', err); }
    if (list) return list.items.length ? { list, url: got.url } : { why: o.words.empty };
    const read = o.read(got.html, got.url.href);
    if (read.why) return read;
    try { return await o.save(read, item.book, impHost(got.url.href), many); } catch (_) { return { full: true, why: 'The disk refused it, so nothing was added.' }; }
  }

  function ask(n, pace) {
    if (n <= 20) return Promise.resolve(true);
    const minutes = Math.max(1, Math.round(n * (pace + 3000) / 60000));
    return new Promise(done => confirmDialog({
      title: o.words.many(n) + ', ' + t.plural(minutes, 'about {n} minute', 'about {n} minutes') + '. ' + t('Import?'),
      message: t('They are read one page at a time. Stop the import from the Import button\'s menu.'),
      confirmLabel: 'Import', onConfirm: () => done(true), onCancel: () => done(false),
    }));
  }

  async function runList({ items }, href) {
    const pace = o.pace(href), fresh = await o.fresh(items), books = [...new Set(items.map(i => i.book).filter(Boolean))];
    if (fresh.length && !(await ask(fresh.length, pace))) { o.landed(null); return; }
    const j = job = { book: books.length === 1 ? books[0] : impHost(href), total: fresh.length, at: 0,
      added: 0, had: items.length - fresh.length, unread: 0, stop: false, full: false, systems: {} };
    try { await readList(fresh, pace); } finally { job = null; }
    o.landed(null);
    noticeToast(t('{book}: added {added}, already in {had}, not read {unread}', j));
    o.done(j);
  }

  async function readList(fresh, pace) {
    for (const item of fresh) {
      if (job.stop) return;
      job.at++;
      o.landed(null);
      const res = await page(item, true);
      if (!res) return;
      if (res.full) { job.full = true; return; }
      if (res.why) { job.unread++; put(Object.assign({}, item, { state: 'failed', why: res.why })); }
      else {
        job.had += res.had || 0;
        count(job.systems, res);
        job.added += res.ids.length;
        res.ids.forEach(id => o.landed(id, true));
      }
      o.landed(null);
      if (job.at < fresh.length && !job.stop) await new Promise(r => setTimeout(r, pace));
    }
  }

  const count = (systems, { system, ids }) => { if (ids.length) systems[system] = (systems[system] || 0) + ids.length; };

  async function pump() {
    if (busy) return;
    busy = true;
    const added = {};
    let item;
    try {
      while ((item = queue.find(q => q.state === 'waiting'))) {
        item.state = 'reading';
        o.landed(null);
        const res = await page(item);
        // A link removed while it was being read is not wanted any more, even if it worked.
        if (!queue.includes(item)) { if (res.ids && res.ids.length) await o.forget(res.ids); continue; }
        if (res.why) { item.state = 'failed'; item.why = res.why; o.landed(null); continue; }
        drop(item.id);
        if (res.list) { await runList(res.list, res.url.href); continue; }
        count(added, res);
        res.ids.forEach(id => o.landed(id));
        if (res.at) { o.landed(res.at.id, false, true); noticeToast(o.words.had(res.at.name)); }
      }
    } finally { busy = false; }
    for (const [system, n] of Object.entries(added)) o.said(system, n);
  }

  return {
    queue, drop,
    // One link read at once, past the queue: Claude's import.
    page: url => page({ url }),
    job: () => (job && !job.stop ? job : null),
    // The file name of the book being read.
    reading: () => reading,
    links(urls) {
      for (const url of urls) put({ url, state: 'waiting' });
      o.landed(null);
      pump();
    },
    retry(id) {
      const item = queue.find(q => q.id === id);
      if (item) item.state = 'waiting';
      pump();
    },
    // What was read stays.
    stop() {
      if (job) job.stop = true;
      o.landed(null);
    },
    // A PDF book's text handed to take(res). Its path goes to the extraction process, so 300MB never crosses into this
    // window.
    async book(file, take) {
      const api = window.electronAPI || {}, path = api.getPathForFile && api.getPathForFile(file);
      if (!path || !api.extractPdfTextPath) {
        uiFailed('The book could not be read', null, 'Evermist reads PDF books only in the desktop app. Nothing was added.');
        return;
      }
      reading = file.name;
      o.landed(null);
      let res;
      try { res = await api.extractPdfTextPath(path); } catch (err) { res = { ok: false, error: String((err && err.message) || err) }; }
      reading = null;
      o.landed(null);
      if (res.ok) take(res); else uiFailed('The book could not be read', t(res.error), 'Nothing was added.');
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { importQueue };
}
