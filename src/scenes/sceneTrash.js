'use strict';
// sceneTrash.js — Recently deleted on this computer: a deleted map's whole record kept 30 days in its own database,
// its animated file in userData/trash, and Restore putting both back with the road ends it held; a deleted music track
// the same way, its file in userData/trash/music, and one of the DM's own sounds in userData/trash/sounds; a deleted
// picture whole and a hidden built-in sound in `evermist-trash-more`; a deleted fight or monster whole in
// `evermist-trash-kinds`. The rules are trashPlan.js; the list in Settings is trashPanel.js.

const sceneTrash = (() => {
  // ⚠ A DATABASE OF ITS OWN, never a store in `evermist`: a new store means a version bump, and the previous release's
  // open of `evermist` at version 1 then fails, losing it the whole library on a rollback.
  const DB_NAME = 'evermist-trash';
  const STORE = 'maps', TRACKS = 'tracks';
  let _dbP = null;

  function _db() {
    if (!_dbP) {
      _dbP = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = e => {
          e.target.result.createObjectStore(STORE, { keyPath: 'id' });
          e.target.result.createObjectStore(TRACKS, { keyPath: 'id' });
        };
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = e => reject(e.target.error);
        req.onblocked = () => reject(new Error('IndexedDB blocked'));
      });
      _dbP.catch(() => { _dbP = null; });
    }
    return _dbP;
  }

  // ⚠ AN `evermist-trash` MADE BEFORE IT HELD `tracks` stays without it, since version 1 never upgrades again; its
  // tracks live in `evermist-trash-tracks`. A version bump instead locks the previous release out of its Trash.
  let _tracksP = null;
  function _tracksDb() {
    if (!_tracksP) {
      _tracksP = _db().then(db => (db.objectStoreNames.contains(TRACKS) ? db : new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME + '-tracks', 1);
        req.onupgradeneeded = e => e.target.result.createObjectStore(TRACKS, { keyPath: 'id' });
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = e => reject(e.target.error);
        req.onblocked = () => reject(new Error('IndexedDB blocked'));
      })));
      _tracksP.catch(() => { _tracksP = null; });
    }
    return _tracksP;
  }

  // Resolves once the transaction commits, so a put that resolved is on disk before the scene goes.
  async function _tx(mode, fn, store = STORE) {
    const db = await (store === TRACKS ? _tracksDb() : _db());
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      let out;
      const req = fn(tx.objectStore(store));
      if (req) req.onsuccess = e => { out = e.target.result; };
      tx.oncomplete = () => resolve(out);
      tx.onabort = tx.onerror = e => reject(e.target.error);
    });
  }

  // ⚠ PICTURES AND BUILT-IN SOUNDS IN A SECOND DATABASE, never new stores in `evermist-trash`: bumping its version
  // locks the previous release out of its Trash.
  const MORE = 'evermist-trash-more', PICS = 'pictures', BUILTINS = 'builtins';
  let _moreP = null;
  function _more() {
    if (!_moreP) {
      _moreP = new Promise((resolve, reject) => {
        const req = indexedDB.open(MORE, 1);
        req.onupgradeneeded = e => {
          e.target.result.createObjectStore(PICS, { keyPath: 'id' });
          e.target.result.createObjectStore(BUILTINS, { keyPath: 'id' });
        };
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = e => reject(e.target.error);
        req.onblocked = () => reject(new Error('IndexedDB blocked'));
      });
      _moreP.catch(() => { _moreP = null; });
    }
    return _moreP;
  }

  async function _moreTx(store, mode, fn) {
    const db = await _more();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      let out;
      const req = fn(tx.objectStore(store));
      if (req) req.onsuccess = e => { out = e.target.result; };
      tx.oncomplete = () => resolve(out);
      tx.onabort = tx.onerror = e => reject(e.target.error);
    });
  }

  // [{ id, at, name }] of a store, without the records.
  async function _moreRows(store) {
    const db = await _more();
    return new Promise((resolve, reject) => {
      const out = [];
      const req = db.transaction(store, 'readonly').objectStore(store).openCursor();
      req.onsuccess = e => {
        const c = e.target.result;
        if (!c) { resolve(out); return; }
        out.push({ id: c.value.id, at: c.value.at, name: c.value.name });
        c.continue();
      };
      req.onerror = e => reject(e.target.error);
    });
  }

  const _get = id => _tx('readonly', s => s.get(id));
  const _del = id => _tx('readwrite', s => s.delete(id));
  const _api = () => window.electronAPI;

  // [{ id, at, name }] without the records, newest first.
  async function _all() {
    const db = await _db();
    return new Promise((resolve, reject) => {
      const out = [];
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
      req.onsuccess = e => {
        const c = e.target.result;
        if (!c) { resolve(out.sort((a, b) => b.at - a.at)); return; }
        out.push({ id: c.value.id, at: c.value.at, name: c.value.name });
        c.continue();
      };
      req.onerror = e => reject(e.target.error);
    });
  }

  // The track entries [{ id, at, name, token, hash, kind? }], newest first. `kind` 'sounds' marks one of the DM's own
  // sounds; a music track carries none, as the previous release wrote it.
  const _tracks = async () => ((await _tx('readonly', s => s.getAll(), TRACKS)) || []).sort((a, b) => b.at - a.at);
  const _delTrack = id => _tx('readwrite', s => s.delete(id), TRACKS);

  // The road ends each map holds, read before worldRoadsSceneGone opens them.
  function roadsOf(ids) {
    const roads = worldRoadRecords(), out = {};
    for (const id of ids) out[id] = trashRoadEnds(roads, id);
    return out;
  }

  // ⚠ THE ENTRY FIRST, then the scene, then the file: a crash in between leaves a duplicate, never a loss. The
  // start-up reconcile drops an entry whose map is still in the library.
  async function put(ids, at, roads) {
    // ⚠ A save still writing would put the record back in the library after it left, and the start-up reconcile
    // would then purge the Trash copy and its file.
    await autoSavesSettled();
    for (const id of ids) {
      const rec = await sceneStore.loadScene(id);
      if (!rec) continue;
      await _tx('readwrite', s => s.put({ id, at, name: rec.name || '', rec, roads: roads[id] || [] }));
      await sceneStore.deleteScene(id);
      if (_api()) await _api().trashMapFile(id).catch(() => {});
    }
    trashPanelRefresh();
  }

  // ⚠ ONE RESTORE PER MAP AT A TIME: a sync tick restores a map marked restored, and one landing during the DM's own
  // Restore would put it on the list twice.
  const _restoring = new Map();
  function restore(id) {
    if (!_restoring.has(id)) _restoring.set(id, _restore(id).finally(() => _restoring.delete(id)));
    return _restoring.get(id);
  }

  // The map back in the library with its file, its place on the list and its road ends. False when it is not here.
  async function _restore(id) {
    const e = await _get(id);
    if (!e) return false;
    if (allScenes.some(s => s.id === id)) { await purge(id); return false; }
    await sceneStore.putScene(e.rec);
    if (_api()) await _api().untrashMapFile(id).catch(() => {});
    listAgain(id, sceneMetaOf(e.rec), e.roads);
    await _del(id);
    trashPanelRefresh();
    return true;
  }

  // A map in the library back on the list at its place, with the road ends it held.
  function listAgain(id, meta, roads) {
    for (const held of roads) {
      const r = worldRoadByUid(held.uid);
      if (!r) continue;
      const o = trashReattach(r, id, held);
      r.ends = o.ends; r.scenes = o.scenes;
    }
    allScenes.splice(Math.min(meta.sortOrder ?? allScenes.length, allScenes.length), 0, meta);
    allScenes.forEach((s, i) => { s.sortOrder = i; });
    persistSceneOrder();
    worldRoadsFollow();
    worldRoadsSave();
    worldAssignAll();
    sceneListChanged();
  }

  // For good: the entry and its file in userData/trash.
  async function purge(id) {
    await _del(id);
    if (_api()) await _api().purgeTrashFile(id).catch(() => {});
  }

  const _kindOf = e => e.kind || 'music';
  const _sounds = e => _kindOf(e) === 'sounds';
  const _file = {
    untrash: (e, token, name) => (_sounds(e) ? _api().untrashSoundFile(token, name) : _api().untrashMusicFile(token, name)),
    purge: (e, token) => (_sounds(e) ? _api().purgeTrashedSound(token) : _api().purgeTrashedMusic(token)),
  };

  // ⚠ THE ENTRY FIRST, then the move: a crash in between leaves an entry with no file, which Restore drops, never a
  // file nobody lists. `move(token)` takes the file out of its folder and answers its hash, or false when it did not.
  // Answers the entry's id, or null.
  async function putTrack(name, at, hash, move, kind) {
    const token = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + (/\.\w+$/.exec(name) || [''])[0].toLowerCase();
    const id = 'track:' + token;
    const entry = kind === 'sounds' ? { id, at, name, token, hash, kind } : { id, at, name, token, hash };
    await _tx('readwrite', s => s.put(entry), TRACKS);
    let h;
    try { h = await move(token); } catch (err) { await _delTrack(id); throw err; }
    if (!h) { await _delTrack(id); return null; }
    if (h !== hash) await _tx('readwrite', s => s.put({ ...entry, hash: h }), TRACKS);
    trashPanelRefresh();
    return id;
  }

  // The DM's or Claude's delete of a track.
  const trashTrack = name => putTrack(name, Date.now(), '', token => _api().trashMusicFile(name, token));
  const trashSound = name => putTrack(name, Date.now(), '', token => _api().trashSoundFile(name, token), 'sounds');

  // The track back in the music folder under its name, or " (2)" when that is taken. Answers that name, or null when it
  // is not here. Throws when its file did not move; the entry then stays, and goes at its 30 days.
  function restoreTrack(id) {
    if (!_restoring.has(id)) _restoring.set(id, _restoreTrack(id).finally(() => _restoring.delete(id)));
    return _restoring.get(id);
  }

  async function _restoreTrack(id) {
    const e = await _tx('readonly', s => s.get(id), TRACKS);
    if (!e) return null;
    const back = await _file.untrash(e, e.token, e.name);
    await _delTrack(id);
    await (_sounds(e) ? soundboardRefreshOwn() : _muRefreshTracks());
    trashPanelRefresh();
    return back;
  }

  // The DM's or Claude's Restore of a track. ⚠ With sync on its deletion is marked restored before the file returns.
  async function bringTrack(id) {
    const e = (await _tracks()).find(x => x.id === id), back = () => restoreTrack(id);
    return e && syncIndex.isOn() ? (_sounds(e) ? syncSounds : syncMusic).restoreHere(e.hash, back) : back();
  }

  async function purgeTrack(id) {
    const e = await _tx('readonly', s => s.get(id), TRACKS);
    await _delTrack(id);
    if (e && _api()) await _file.purge(e, e.token).catch(() => {});
  }

  // ─── Pictures and built-in sounds ───────────────────────────────────────────

  // The whole gallery record, blob included. The entry goes in before the caller takes the picture out of the gallery.
  async function putPicture(rec, at) {
    await _moreTx(PICS, 'readwrite', s => s.put({ id: 'pic:' + rec.id, at, name: rec.name, rec }));
    trashPanelRefresh();
    return 'pic:' + rec.id;
  }

  // A built-in sound hidden from the Sounds pane. `name` is the one it showed.
  async function putBuiltin(file, at, name) {
    await _moreTx(BUILTINS, 'readwrite', s => s.put({ id: 'builtin:' + file, at, name, file }));
    trashPanelRefresh();
    return 'builtin:' + file;
  }

  // ⚠ A RESTORED PICTURE IS STAMPED AN EDIT NOW (galleryRestore), so a deletion record anywhere lets it back in.
  async function restorePicture(id) {
    const e = await _moreTx(PICS, 'readonly', s => s.get(id));
    if (!e) return false;
    await galleryRestore(e.rec);
    await _moreTx(PICS, 'readwrite', s => s.delete(id));
    trashPanelRefresh();
    return true;
  }

  async function restoreBuiltin(id) {
    const e = await _moreTx(BUILTINS, 'readonly', s => s.get(id));
    if (!e) return false;
    await _moreTx(BUILTINS, 'readwrite', s => s.delete(id));
    soundsUnhide(e.file);
    trashPanelRefresh();
    return true;
  }

  // An entry let go without restoring: the picture or the sound came back by another way (sync).
  async function dropPicture(picId) {
    if (!(await _moreTx(PICS, 'readonly', s => s.getKey('pic:' + picId)))) return;
    await _moreTx(PICS, 'readwrite', s => s.delete('pic:' + picId));
    trashPanelRefresh();
  }
  async function dropBuiltin(file) {
    if (!(await _moreTx(BUILTINS, 'readonly', s => s.getKey('builtin:' + file)))) return;
    await _moreTx(BUILTINS, 'readwrite', s => s.delete('builtin:' + file));
    trashPanelRefresh();
  }

  // ─── Fights, monsters and the other kinds kept whole ─────────────────────────

  // ⚠ A THIRD DATABASE, never a store in `evermist-trash` or `evermist-trash-more`: either's version bump locks the
  // previous release out of its Trash. One keyed store: a kind joins by its id prefix (TRASH_ITEM_KINDS) and a back.
  const KINDS = 'evermist-trash-kinds', ITEMS = 'items';
  let _kindsP = null;
  function _kinds() {
    if (!_kindsP) {
      _kindsP = new Promise((resolve, reject) => {
        const req = indexedDB.open(KINDS, 1);
        req.onupgradeneeded = e => e.target.result.createObjectStore(ITEMS, { keyPath: 'id' });
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = e => reject(e.target.error);
        req.onblocked = () => reject(new Error('IndexedDB blocked'));
      });
      _kindsP.catch(() => { _kindsP = null; });
    }
    return _kindsP;
  }
  async function _itemTx(mode, fn) {
    const db = await _kinds();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(ITEMS, mode);
      let out;
      const req = fn(tx.objectStore(ITEMS));
      if (req) req.onsuccess = e => { out = e.target.result; };
      tx.oncomplete = () => resolve(out);
      tx.onabort = tx.onerror = e => reject(e.target.error);
    });
  }

  // kind → back(rec, place): puts the record back and answers false when it is already here. Its owner registers it.
  const _backs = {};
  function itemKind(kind, back) { _backs[kind] = back; }

  // [{ kind, key, name, rec, place?, at? }] in one transaction, each whole as it was, `at` its own or the call's. The
  // caller takes them out after.
  async function putItems(list, at) {
    if (!list.length) return [];
    const out = list.map(x => Object.assign({ id: x.kind + ':' + x.key, at: x.at || at, name: x.name || '', kind: x.kind, rec: x.rec },
      x.place == null ? {} : { place: x.place }));
    await _itemTx('readwrite', s => { for (const e of out) s.put(e); });
    trashPanelRefresh();
    return out.map(e => e.id);
  }

  // ⚠ A RESTORED ITEM IS SAVED AS AN EDIT NOW by its owner's save, so a deletion record anywhere lets it back in.
  // False when it is not here, or it was here already and its entry just goes.
  async function restoreItem(id) {
    const e = await _itemTx('readonly', s => s.get(id));
    if (!e) return false;
    const back = _backs[e.kind] ? await _backs[e.kind](e.rec, e.place) : false;
    if (_backs[e.kind]) await _itemTx('readwrite', s => s.delete(id));
    trashPanelRefresh();
    return back;
  }
  async function restoreItems(ids) { for (const id of ids) await restoreItem(id); }

  // Entries let go without restoring: what came back by sync.
  async function dropItems(ids) {
    if (!ids.length) return;
    const have = new Set(await _itemTx('readonly', s => s.getAllKeys())), gone = ids.filter(id => have.has(id));
    if (!gone.length) return;
    await _itemTx('readwrite', s => { for (const id of gone) s.delete(id); });
    trashPanelRefresh();
  }

  // What a sync or a backup took out, and what came back by it.
  function moves(items, back) {
    putItems(items, Date.now()).then(() => dropItems(back)).catch(err => uiSaveFailed('trash', err));
  }

  // The spells and articles keep their deleted ones in their own stores (recordStore.js); a failure in one leaves the rest
  // listed.
  const _stores = () => [typeof spellStore !== 'undefined' && spellStore, typeof articleStore !== 'undefined' && articleStore].filter(Boolean);
  async function _reference(call, ...args) {
    const out = [];
    for (const s of _stores()) { try { out.push(await s[call](...args)); } catch (err) { console.error('[trash] reference', err); } }
    return out;
  }

  const _itemRows = async () => ((await _itemTx('readonly', s => s.getAll())) || []).map(e => ({ id: e.id, at: e.at, name: e.name, kind: e.kind }));
  const _itemsDel = ids => (ids.length ? _itemTx('readwrite', s => { for (const id of ids) s.delete(id); }) : null);

  const _moreDel = id => _moreTx(id.startsWith('pic:') ? PICS : BUILTINS, 'readwrite', s => s.delete(id));
  const _moreAll = async () => (await _moreRows(PICS)).map(e => ({ ...e, kind: 'picture' })).concat((await _moreRows(BUILTINS)).map(e => ({ ...e, kind: 'builtin' })));

  // [{ id, hash }] of the music tracks held, or of the sounds with `kind` 'sounds', for sync.
  const trackHashes = async (kind = 'music') => (await _tracks()).filter(e => _kindOf(e) === kind).map(e => ({ id: e.id, hash: e.hash }));

  // The entries, minus any whose map is in the library again (an import of it, or a crash mid-put), which go.
  async function list() {
    const out = [];
    for (const e of await _all()) {
      if (allScenes.some(s => s.id === e.id)) await purge(e.id);
      else out.push(e);
    }
    for (const e of await _tracks()) out.push({ id: e.id, at: e.at, name: _sounds(e) ? soundLabel(e.name) : musicLabel(e.name), hash: e.hash, kind: _kindOf(e) });
    for (const e of await _moreAll()) out.push(e);
    for (const e of await _itemRows()) out.push(e);
    for (const rows of await _reference('trashRows')) out.push(...rows);
    return out.sort((a, b) => b.at - a.at);
  }

  const ids = () => _tx('readonly', s => s.getAllKeys());

  async function purgeDue(now) {
    for (const id of trashDue(await _all(), now)) await purge(id);
    for (const id of trashDue(await _tracks(), now)) await purgeTrack(id);
    for (const id of trashDue(await _moreAll(), now)) await _moreDel(id);
    await _itemsDel(trashDue(await _itemRows(), now));
    await _reference('purgeDue', now);
  }

  async function emptyAll() {
    for (const e of await _all()) await purge(e.id);
    for (const e of await _tracks()) await purgeTrack(e.id);
    for (const e of await _moreAll()) await _moreDel(e.id);
    await _itemsDel((await _itemRows()).map(e => e.id));
    await _reference('emptyTrash');
    trashPanelRefresh();
  }

  // At start, once the library is loaded.
  async function reconcile() {
    await list();
    await purgeDue(Date.now());
  }

  return { roadsOf, put, restore, listAgain, purge, putTrack, trashTrack, trashSound, restoreTrack, bringTrack, purgeTrack, trackHashes, list, ids, purgeDue, emptyAll, reconcile,
    putPicture, putBuiltin, restorePicture, restoreBuiltin, dropPicture, dropBuiltin, itemKind, putItems, restoreItem, restoreItems, dropItems, moves };
})();
