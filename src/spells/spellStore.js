'use strict';
// spellStore.js — the Spell Book's spells on disk and its own trash, in a database of their own: { uid, name, …,
// edited } under their uid, and a deleted spell whole under its uid with the time it went. The deletion records sit in
// `evermist.spellsGone`. Sync, a backup and Recently deleted reach the spells only through this store; the rules are
// spellPlan.js.
//
// ⚠ A SEPARATE DATABASE, never a store in `evermist`, `evermist-gallery` or `evermist-trash-kinds`: a version bump on
// any of those locks the previous release out of it, and the previous release lists every row of the trash-kinds store
// and files a kind it does not know under Maps.

const spellStore = (() => {
  const DB_NAME = 'evermist-spells', SPELLS = 'spells', TRASH = 'trash';

  // Opened once and kept; a newer version opened elsewhere closes it, and the next call opens it again.
  let _db = null;
  function open() {
    if (!_db) _db = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        for (const s of [SPELLS, TRASH]) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'uid' });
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

  // One transaction over `stores`; `fn(tx)` may answer a request whose result the call resolves.
  // `quiet`: who asked tells the DM itself.
  async function run(stores, mode, fn, quiet) {
    try {
      const db = await open();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(stores, mode);
        const req = fn(tx);
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } catch (err) {
      if (mode === 'readwrite' && !quiet) uiSaveFailed('spells', err);
      throw err;
    }
  }

  const _listeners = [];
  function _changed() {
    for (const fn of _listeners) { try { fn(); } catch (err) { console.error('[spells]', err); } }
    if (typeof syncIndex !== 'undefined') syncIndex.spellsChanged();
  }
  const _trashChanged = () => { if (typeof trashPanelRefresh === 'function') trashPanelRefresh(); };

  function goneRead() {
    try { return spellsGoneClean(JSON.parse(localStorage.getItem(SPELLS_GONE_KEY) || 'null')); } catch (_) { return {}; }
  }
  function _goneWrite(gone) {
    try {
      if (Object.keys(gone).length) localStorage.setItem(SPELLS_GONE_KEY, JSON.stringify(spellsGoneClean(gone)));
      else localStorage.removeItem(SPELLS_GONE_KEY);
    } catch (err) { uiSaveFailed('spellsGone', err); }
    if (typeof syncNoteLocal === 'function') syncNoteLocal(SPELLS_GONE_KEY);
  }

  const all = async () => (await run(SPELLS, 'readonly', tx => tx.objectStore(SPELLS).getAll())) || [];
  const get = async uid => (await run(SPELLS, 'readonly', tx => tx.objectStore(SPELLS).get(uid))) || null;
  const newUid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  // Spells written as edits made now, a new one given its uid; one transaction for any number (a list's import).
  // Resolves the records as stored.
  async function save(list) {
    const now = Date.now();
    const recs = [].concat(list).map(r => spellClean({ ...r, uid: r.uid || newUid(), edited: now })).filter(Boolean);
    if (!recs.length) return [];
    await run(SPELLS, 'readwrite', tx => { const s = tx.objectStore(SPELLS); recs.forEach(r => s.put(r)); });
    _changed();
    return recs;
  }

  // Into the trash whole, each with a deletion record at `at`.
  async function remove(uids, at = Date.now()) {
    const want = [].concat(uids);
    const recs = (await Promise.all(want.map(get))).filter(Boolean);
    if (!recs.length) return [];
    await _toTrash(recs, at, true);
    const gone = goneRead();
    for (const r of recs) gone[r.uid] = at;
    _goneWrite(gone);
    _changed();
    _trashChanged();
    return recs.map(r => r.uid);
  }
  function _toTrash(recs, at, quiet) {
    return run([SPELLS, TRASH], 'readwrite', tx => {
      const s = tx.objectStore(SPELLS), t = tx.objectStore(TRASH);
      for (const r of recs) { t.put({ uid: r.uid, at, rec: r }); s.delete(r.uid); }
    }, quiet);
  }

  // ⚠ A RESTORED SPELL IS SAVED AS AN EDIT NOW, so it beats its own deletion record on every computer. False when it is
  // not in the trash, or is in the book again (sync brought it) and its entry just goes.
  async function restore(uid) {
    const e = await run(TRASH, 'readonly', tx => tx.objectStore(TRASH).get(uid));
    if (!e) return false;
    if (await get(uid)) { await purge([uid]); return false; }
    const rec = spellClean({ ...e.rec, edited: Date.now() });
    await run([SPELLS, TRASH], 'readwrite', tx => { tx.objectStore(SPELLS).put(rec); tx.objectStore(TRASH).delete(uid); }, true);
    const gone = goneRead();
    delete gone[uid];
    _goneWrite(gone);
    _changed();
    _trashChanged();
    return true;
  }

  const _trashAll = async () => (await run(TRASH, 'readonly', tx => tx.objectStore(TRASH).getAll())) || [];
  // Recently deleted's rows, each id `spell:<uid>` (trashPlan.js).
  const trashRows = async () => (await _trashAll()).map(e => ({ id: 'spell:' + e.uid, at: e.at, name: e.rec.name, kind: 'spell' }));
  async function purge(uids) {
    if (!uids.length) return;
    await run(TRASH, 'readwrite', tx => { const t = tx.objectStore(TRASH); uids.forEach(u => t.delete(u)); });
    _trashChanged();
  }
  const purgeDue = async now => purge(trashDue((await _trashAll()).map(e => ({ id: e.uid, at: e.at })), now));
  const emptyTrash = async () => purge((await _trashAll()).map(e => e.uid));

  const _mine = async () => ({ spells: Object.fromEntries((await all()).map(r => [r.uid, r])), gone: goneRead() });
  const exportText = async () => { const m = await _mine(); return spellsPayload(m.spells, m.gone); };

  // Another copy (a sync record's or a backup's) merged in by spellPlan.js's rule; a spell deleted there goes into this
  // trash at its deletion's time, and one edited there after its deletion here leaves the trash. Answers whether anything
  // here changed.
  async function merge(theirs) {
    const mine = await _mine(), m = spellsMerge(mine, theirs);
    const gone = spellsGoneClean(m.gone);
    const goneChanged = JSON.stringify(gone) !== JSON.stringify(spellsGoneClean(mine.gone));
    if (!m.put.length && !m.remove.length && !m.back.length && !goneChanged) return false;
    if (m.put.length || m.back.length) {
      await run([SPELLS, TRASH], 'readwrite', tx => {
        const s = tx.objectStore(SPELLS), t = tx.objectStore(TRASH);
        m.put.forEach(r => s.put(spellClean(r)));
        m.back.forEach(u => t.delete(u));
      });
    }
    for (const uid of m.remove) await _toTrash([mine.spells[uid]], gone[uid]);
    if (goneChanged) _goneWrite(gone);
    _changed();
    if (m.remove.length || m.back.length) _trashChanged();
    return true;
  }
  async function mergeText(text) {
    const theirs = spellsParse(text);
    return theirs ? { ok: true, changed: await merge(theirs) } : { ok: false, changed: false };
  }
  // Deletion records alone, from the Campaign record or a backup's campaign.json.
  const adoptGone = goneMap => merge({ spells: {}, gone: spellsGoneClean(goneMap) });

  // A backup's spells.json: null with no spell and no deletion to carry.
  async function backupPayload() {
    const m = await _mine();
    return Object.keys(m.spells).length || Object.keys(m.gone).length ? spellsPayload(m.spells, m.gone) : null;
  }
  // A backup's spells merged in as sync merges them; `goneFile` is its campaign.json's deletion records. A backup
  // without spells can still delete.
  async function adoptBackup(zipPath, goneFile) {
    const text = await window.electronAPI.readBackupSpells(zipPath);
    const theirs = (text && spellsParse(text)) || { spells: {}, gone: {} };
    const gone = { ...theirs.gone };
    for (const [uid, at] of Object.entries(spellsGoneClean(goneFile))) gone[uid] = Math.max(gone[uid] || 0, at);
    return merge({ spells: theirs.spells, gone });
  }

  return { all, get, save, remove, restore, trashRows, purge, purgeDue, emptyTrash, exportText, merge, mergeText, adoptGone,
    goneRead, backupPayload, adoptBackup, onChange: fn => { _listeners.push(fn); } };
})();
