'use strict';
// recordStore.js — one kind of the reference's records on disk with a trash of its own, in a database of its own: the
// spells (spells/spellStore.js) and the articles (reference/articleStore.js). Sync, a backup and Recently deleted reach the
// records only through such a store; the rules are recordPlan.js.
//
// ⚠ EACH KIND IS A SEPARATE DATABASE, never a store in one that has shipped: a version bump locks the previous release
// out of it, and the previous release lists every row of `evermist-trash-kinds` and files a kind it does not know under
// Maps.

// What a kind gives. db; name: its records' object store; more: other object stores [{ name, keyPath }]; prefix: a trash
// row's id begins with it; kind: the row's; uid: a new uid's first letter; failed: uiSaveFailed's word; clean(rec);
// gone: the deletion records { read(), put([{ uid, at, book }]), drop(uids) }; touch(tx, recs): more to write with the
// records, in the stores it names in `with`; changed(books): after any change, the ids of the books it was in.
function recordStore(o) {
  const RECS = o.name, TRASH = 'trash', WITH = o.with || [];

  // Opened once and kept; a newer version opened elsewhere closes it, and the next call opens it again.
  let _db = null;
  function open() {
    if (!_db) _db = new Promise((resolve, reject) => {
      const req = indexedDB.open(o.db, 1);
      req.onupgradeneeded = () => {
        for (const s of [{ name: RECS, keyPath: 'uid' }, { name: TRASH, keyPath: 'uid' }, ...(o.more || [])]) {
          if (!req.result.objectStoreNames.contains(s.name)) req.result.createObjectStore(s.name, { keyPath: s.keyPath });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); _db = null; };
        db.onclose = () => { _db = null; };
        resolve(db);
      };
      req.onerror = () => reject(req.error);
    });
    return _db.catch(err => { _db = null; throw err; });
  }

  // One transaction over `stores`; `fn(tx)` may answer a request, or a list of them, whose results the call resolves.
  // `quiet`: who asked tells the DM itself.
  async function run(stores, mode, fn, quiet) {
    try {
      const db = await open();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(stores, mode);
        const req = fn(tx);
        tx.oncomplete = () => resolve(Array.isArray(req) ? req.map(r => r.result) : req ? req.result : undefined);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } catch (err) {
      if (mode === 'readwrite' && !quiet) uiSaveFailed(o.failed, err);
      throw err;
    }
  }

  const _listeners = [];
  const _booksOf = recs => [...new Set(recs.map(recordBookId))];
  function _changed(books) {
    for (const fn of _listeners) { try { fn(); } catch (err) { console.error('[' + RECS + ']', err); } }
    o.changed(books);
  }
  const _trashChanged = () => { if (typeof trashPanelRefresh === 'function') trashPanelRefresh(); };

  const all = async () => (await run(RECS, 'readonly', tx => tx.objectStore(RECS).getAll())) || [];
  const get = async uid => (await run(RECS, 'readonly', tx => tx.objectStore(RECS).get(uid))) || null;
  const _some = async (uids, store = RECS) => (uids.length ? (await run(store, 'readonly', tx => uids.map(u => tx.objectStore(store).get(u)))).filter(Boolean) : []);
  const newUid = () => o.uid + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  function _write(put, del, trash, untrash, quiet) {
    return run([RECS, TRASH, ...WITH], 'readwrite', tx => {
      const s = tx.objectStore(RECS), t = tx.objectStore(TRASH);
      put.forEach(r => s.put(r));
      trash.forEach(e => t.put(e));
      del.forEach(u => s.delete(u));
      untrash.forEach(u => t.delete(u));
      if (o.touch) o.touch(tx, put.concat(trash.map(e => e.rec)));
    }, quiet);
  }

  // Records written as edits made now, a new one given its uid; one transaction for any number (a book's import).
  // Resolves the records as stored.
  async function save(list) {
    const now = Date.now();
    const recs = [].concat(list).map(r => o.clean({ ...r, uid: r.uid || newUid(), edited: now })).filter(Boolean);
    if (!recs.length) return [];
    // One whose source was retyped leaves its old book.
    const old = await _some([].concat(list).map(r => r.uid).filter(Boolean));
    await _write(recs, [], [], []);
    _changed(_booksOf(old.concat(recs)));
    return recs;
  }

  // Into the trash whole, each with a deletion record at `at`.
  async function remove(uids, at = Date.now()) {
    const recs = await _some([].concat(uids));
    if (!recs.length) return [];
    await _write([], recs.map(r => r.uid), recs.map(rec => ({ uid: rec.uid, at, rec })), [], true);
    await o.gone.put(recs.map(r => ({ uid: r.uid, at, book: recordBookId(r) })));
    _changed(_booksOf(recs));
    _trashChanged();
    return recs.map(r => r.uid);
  }

  const _trashAll = async () => (await run(TRASH, 'readonly', tx => tx.objectStore(TRASH).getAll())) || [];

  // ⚠ A RESTORED RECORD IS SAVED AS AN EDIT NOW, so it beats its own deletion record on every computer. Takes uids, or a
  // Recently deleted row's id without its prefix. False when none is in the trash, or each is in the book again (sync
  // brought it) and its entry just goes.
  async function restore(ids) {
    const want = [].concat(ids);
    const uids = want.some(i => i.startsWith('set:')) ? (await _trashAll().then(es => want.flatMap(i => recordTrashUids(es, i)))) : want;
    const entries = await _some(uids, TRASH), here = new Set((await _some(uids)).map(r => r.uid));
    if (!entries.length) return false;
    const now = Date.now(), recs = entries.filter(e => !here.has(e.uid)).map(e => o.clean({ ...e.rec, edited: now }));
    await _write(recs, [], [], entries.map(e => e.uid), true);
    if (recs.length) {
      await o.gone.drop(recs.map(r => r.uid));
      _changed(_booksOf(recs));
    }
    _trashChanged();
    return recs.length > 0;
  }

  const trashRows = async () => recordTrashRows(await _trashAll(), o.prefix, o.kind);
  async function purge(uids) {
    if (!uids.length) return;
    await run(TRASH, 'readwrite', tx => { const t = tx.objectStore(TRASH); uids.forEach(u => t.delete(u)); });
    _trashChanged();
  }
  const purgeDue = async now => purge(trashDue((await _trashAll()).map(e => ({ id: e.uid, at: e.at })), now));
  const emptyTrash = async () => purge((await _trashAll()).map(e => e.uid));

  const mine = async () => ({ recs: Object.fromEntries((await all()).map(r => [r.uid, r])), gone: await o.gone.read() });

  // Another copy (a sync record's or a backup's) merged in by recordPlan.js's rule; a record deleted there goes into this
  // trash at its deletion's time, and one edited there after its deletion here leaves the trash. `book`: the one the copy
  // holds, for its deletion records. Answers whether anything here changed.
  async function merge(theirs, book) {
    const had = await mine(), m = recordsMerge(had, theirs);
    const goneNew = Object.keys(m.gone).filter(u => m.gone[u] !== had.gone[u]), goneOld = Object.keys(had.gone).filter(u => !m.gone[u]);
    if (!m.put.length && !m.remove.length && !m.back.length && !goneNew.length && !goneOld.length) return false;
    const out = m.remove.map(u => had.recs[u]), put = m.put.map(o.clean).filter(Boolean);
    await _write(put, m.remove, out.map(rec => ({ uid: rec.uid, at: m.gone[rec.uid], rec })), m.back);
    if (goneNew.length) await o.gone.put(goneNew.map(uid => ({ uid, at: m.gone[uid], book: had.recs[uid] ? recordBookId(had.recs[uid]) : book || '' })));
    if (goneOld.length) await o.gone.drop(goneOld);
    _changed([...new Set(_booksOf(out.concat(put, m.put.map(r => had.recs[r.uid]).filter(Boolean))).concat(book || []))]);
    if (m.remove.length || m.back.length) _trashChanged();
    return true;
  }

  return { run, all, get, save, remove, restore, trashRows, purge, purgeDue, emptyTrash, mine, merge, onChange: fn => { _listeners.push(fn); } };
}
