'use strict';
// articleStore.js — the reference's articles on disk (recordStore.js) in `evermist-articles`, with their deletion records
// beside them and a stamp per book, renewed at every write to it. Sync carries one record a book, so an edit sends that
// book and not the library.

const articleStore = (() => {
  const ARTICLES = 'articles', GONE = 'gone', BOOKS = 'books';
  let _n = 0;
  const _stamp = (tx, ids) => { const s = tx.objectStore(BOOKS); for (const id of new Set(ids)) s.put({ id, rev: Date.now().toString(36) + '.' + (++_n) + Math.random().toString(36).slice(2, 6) }); };

  const store = recordStore({
    db: 'evermist-articles', name: ARTICLES, more: [{ name: GONE, keyPath: 'uid' }, { name: BOOKS, keyPath: 'id' }],
    prefix: 'article:', kind: 'article', uid: 'a', failed: 'articles', clean: articleClean,
    with: [BOOKS], touch: (tx, recs) => _stamp(tx, recs.map(recordBookId)),
    gone: {
      read: async () => recordGoneClean(Object.fromEntries((await _goneRows()).map(g => [g.uid, g.at]))),
      put: list => store.run([GONE, BOOKS], 'readwrite', tx => { list.forEach(g => tx.objectStore(GONE).put(g)); _stamp(tx, list.map(g => g.book)); }),
      drop: uids => store.run(GONE, 'readwrite', tx => { uids.forEach(u => tx.objectStore(GONE).delete(u)); }),
    },
    changed: books => { if (typeof syncIndex !== 'undefined') syncIndex.articlesChanged(books); },
  });
  const _goneRows = async () => (await store.run(GONE, 'readonly', tx => tx.objectStore(GONE).getAll())) || [];

  // [{ id, rev }] of every book an article or a deletion record was ever in.
  const books = async () => (await store.run(BOOKS, 'readonly', tx => tx.objectStore(BOOKS).getAll())) || [];

  // The books' texts, { id: text }; null for a book nothing is left of, its deletions included.
  async function bookTexts(ids) {
    const recs = await store.all(), gone = await _goneRows(), out = {};
    for (const id of ids) {
      const list = recs.filter(r => recordBookId(r) === id), g = gone.filter(x => x.book === id);
      out[id] = list.length || g.length ? articlesPayload(list, Object.fromEntries(g.map(x => [x.uid, x.at]))) : null;
    }
    return out;
  }

  async function mergeText(text, book) {
    const theirs = articlesParse(text);
    return theirs ? { ok: true, changed: await store.merge(theirs, book) } : { ok: false, changed: false };
  }

  // A backup's articles.json, every book under its id: null with nothing to carry.
  async function backupPayload() {
    const texts = Object.entries(await bookTexts((await books()).map(b => b.id))).filter(([, text]) => text);
    return texts.length ? '{"format":' + ARTICLES_FORMAT + ',"books":{' + texts.map(([id, text]) => JSON.stringify(id) + ':' + text).join(',') + '}}' : null;
  }
  // A backup's articles merged in as sync merges them. A backup written before there were articles changes nothing.
  async function adoptBackup(zipPath) {
    const text = await window.electronAPI.readBackupArticles(zipPath);
    if (!text) return false;
    const d = JSON.parse(text);
    let changed = false;
    for (const [id, book] of Object.entries((d && d.format <= ARTICLES_FORMAT && d.books) || {})) {
      const theirs = /^[0-9a-f]{1,80}$/.test(id) && articlesParse(book);
      if (theirs) changed = await store.merge(theirs, id) || changed;
    }
    return changed;
  }

  return { ...store, books, bookTexts, mergeText, backupPayload, adoptBackup };
})();
