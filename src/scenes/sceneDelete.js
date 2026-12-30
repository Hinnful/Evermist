'use strict';
// sceneDelete.js — the DM's delete of a map and its undo toast; once the toast closes the map goes to sceneTrash.js. The one
// "moved to Trash" with its Undo for every other kind, and the message when the disk refuses.

let smPending = null;            // deferred delete: { items:[{id,index,meta}], ids:[…] }
let smUndoTimer = null;
const SM_UNDO_MS = 4200;
let smToastUndo = null;          // the undo a toast not from a delete runs (Claude's changes, mcpHistory.js)
let smTrashing = Promise.resolve();   // every committed delete still moving into the Trash

// ── Delete with undo ──────────────────────────────────────────────────────────
// A delete removes scenes from the list at once but DEFERS the move into the Trash so Undo
// can cancel it. A new delete finalises the previous one, as does beforeunload.
function deleteScenesWithUndo(ids) {
  // ⚠ REFUSED, NOT EMPTIED: a column keeps autosaving the scene it shows, which would write the record
  // back after the delete, and Undo cannot put a map back into a column.
  if (panesActive && ids.some(id => paneColumnOf(id))) {
    messageDialog({
      title: 'That map is open in a column',
      message: 'Close its column first (the cross at its top right), then delete it.',
    });
    return;
  }
  const items = ids
    .map(id => ({ id, index: allScenes.findIndex(s => s.id === id), meta: allScenes.find(s => s.id === id) }))
    .filter(x => x.index !== -1 && x.meta)
    .sort((a, b) => a.index - b.index);
  if (!items.length) return;

  commitPendingDelete(); // finalise anything still pending from a previous delete

  const idset = new Set(items.map(x => x.id));
  allScenes = allScenes.filter(s => !idset.has(s.id));

  // If the loaded scene was among those deleted, switch away (data stays in IDB
  // until the delete is committed, so Undo can still bring it back).
  // Manual, with another map open: the TV's own map can go while the open one stays, or the other way.
  const tvLost = tvShowsOtherMap() && idset.has(tvSceneId);
  if (currentScene && idset.has(currentScene.id)) handleCurrentDeleted();
  else if (sceneOpening && idset.has(sceneOpening.id)) handleCurrentDeleted(sceneOpeningCancel());
  if (tvLost) holdTvClear();
  // Two maps: a half of the TV still showing a map that goes clears the same way.
  if (panesActive) for (const id of idset) { const col = paneTvColumn(id); if (col) col.holdTvClear(); }

  smPending = { items, ids: items.map(x => x.id) };
  showUndoToast(_trashedSay('map', items.map(x => x.meta.name)));
  clearTimeout(smUndoTimer);
  smUndoTimer = setTimeout(commitPendingDelete, SM_UNDO_MS);
  sceneListChanged();
  // Ctrl+Z's way back, on the Campaign and in the Notes tree: the toast's Undo while it stands, the Trash's Restore after.
  const back = async () => {
    if (smPending && smPending.ids.every(id => idset.has(id))) { undoDelete(); return; }
    await commitPendingDelete();
    for (const id of idset) await sceneTrash.restore(id).catch(err => uiTrashRefused([(items.find(x => x.id === id) || {}).meta.name], err, true));
  };
  back.used = () => [...idset].every(id => allScenes.some(s => s.id === id));
  worldUndoMaps(back);
  return back;
}

// `back` is the map to fall back to while it is still listed: the one a cancelled opening left.
function handleCurrentDeleted(back) {
  // ⚠ SAVED BEFORE IT GOES: the edit's own save is due 5 s later, when the open map is another one, and Undo and
  // Restore would bring back the record from before it. The switch follows the write, which lands only while
  // currentScene is null (doAutoSave).
  if (typeof notesPanelFlush === 'function') notesPanelFlush();
  const saved = doAutoSave();
  currentScene = null;
  cleanupVideo();
  if (mapBitmap) { try { mapBitmap.close(); } catch (e) {} }
  mapBitmap = null; mapOffscreen = null; mapWidth = 0; mapHeight = 0;
  polygons = []; nextPolygonId = 1;
  clearEffects(); nextEffectId = 1;
  clearShapeSelection();
  if (typeof resetRoomLabelCache === 'function') resetRoomLabelCache();
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
  landing.style.display = '';
  if (!isPlayer) container.style.cursor = cursorFor('arrow');
  localStorage.removeItem('evermist-current-scene-id');
  // The fallback is for the DM's eyes: the TV must not show a scene the DM did not open. A TV on
  // another map (Manual) keeps it.
  if (!tvShowsOtherMap()) holdTvClear();
  // A map the DM opened during the write stays open.
  if (allScenes.length) saved.then(() => {
    if (currentScene || !allScenes.length) return;
    return switchScene(allScenes.some(s => s.id === back) ? back : allScenes[0].id, false, true);
  }).catch(err => console.error('switchScene failed:', err));
  else worldMapShow();
}

// The in-memory record moves too, or the next wholesale autosave reverts the sortOrder. One transaction per
// scene, and no write at all where the record is already right.
function persistSceneOrder() {
  for (const s of allScenes) {
    const g = sanitizeGroupName(s.group);
    if (currentScene && currentScene.id === s.id) { currentScene.sortOrder = s.sortOrder; currentScene.group = g; }
    if (sceneOpening && sceneOpening.id === s.id) { sceneOpening.sortOrder = s.sortOrder; sceneOpening.group = g; }
    sceneStore.updateScene(s.id, sc => {
      if (sc.sortOrder === s.sortOrder && sanitizeGroupName(sc.group) === g) return false;
      sc.sortOrder = s.sortOrder;
      sc.group = g;
    }).catch(console.error);
  }
}

function undoDelete() {
  if (!smPending) return;
  clearTimeout(smUndoTimer);
  for (const it of smPending.items) {
    allScenes.splice(Math.min(it.index, allScenes.length), 0, it.meta);
  }
  allScenes.forEach((s, i) => { s.sortOrder = i; });
  persistSceneOrder();
  smPending = null;
  hideUndoToast();
  sceneListChanged();
}

// Resolves once every committed delete is in the Trash. ⚠ An import awaits it: a move still running when the file
// brings the same map back takes the restored record and its file with it.
function commitPendingDelete() {
  if (!smPending) return smTrashing;
  const { ids, items } = smPending;
  smPending = null;
  clearTimeout(smUndoTimer);
  hideUndoToast();
  // An end on a deleted scene opens only once the toast can no longer bring it back; Restore from the trash reattaches it.
  const roads = sceneTrash.roadsOf(ids);
  worldRoadsSceneGone(ids);
  smTrashing = Promise.all([smTrashing, sceneTrash.put(ids, Date.now(), roads).catch(err => _smKept(items, roads, err)).catch(console.error)]);
  for (const id of ids) {
    if (thumbURLs.has(id)) { URL.revokeObjectURL(thumbURLs.get(id)); thumbURLs.delete(id); }
  }
  return smTrashing;
}

// What the disk refused is still in the library: back on the list with its road ends.
async function _smKept(items, roads, err) {
  const held = new Set((await sceneStore.listScenes()).map(s => s.id)), kept = items.filter(x => held.has(x.id));
  for (const { id, meta } of kept) sceneTrash.listAgain(id, meta, roads[id] || []);
  if (kept.length) uiTrashRefused(kept.map(x => x.meta.name), err);
}

// The undo toast's two buttons, and the delete that is still pending when the window goes.
function sceneDeleteInit() {
  document.querySelector('#scene-undo-toast .undo-btn').onclick = () => (smToastUndo ? smToastUndo() : undoDelete());
  // The toast also carries undos with no map delete behind them, so × closes it whether or not one is pending.
  document.querySelector('#scene-undo-toast .undo-x').onclick = () => { commitPendingDelete(); hideUndoToast(); };
  window.addEventListener('beforeunload', commitPendingDelete);
}

// noTrash: a message where nothing was deleted shows no trash.
function showUndoToast(msg, onUndo, noTrash) {
  const t = document.getElementById('scene-undo-toast');
  if (!t) return;
  smToastUndo = onUndo || null;
  t.querySelector('.undo-msg').textContent = msg;
  t.querySelector('.i-trash').style.display = noTrash ? 'none' : '';
  showToast(t);
  const bar = t.querySelector('.undo-bar');
  bar.style.animation = 'none';
  void bar.offsetWidth; // reflow so the 4s timer bar restarts on each delete
  bar.style.animation = 'smUndoTimer 4s linear forwards';
}

// ─── Everything else moved to the Trash ───────────────────────────────────────

const _TRASHED = {
  map: n => t.plural(n, '{n} map moved to Trash', '{n} maps moved to Trash'), music: n => t.plural(n, '{n} track moved to Trash', '{n} tracks moved to Trash'),
  sound: n => t.plural(n, '{n} sound moved to Trash', '{n} sounds moved to Trash'), picture: n => t.plural(n, '{n} picture moved to Trash', '{n} pictures moved to Trash'),
  fight: n => t.plural(n, '{n} fight moved to Trash', '{n} fights moved to Trash'), monster: n => t.plural(n, '{n} monster moved to Trash', '{n} monsters moved to Trash'),
  spell: n => t.plural(n, '{n} spell moved to Trash', '{n} spells moved to Trash'),
  article: n => t.plural(n, '{n} article moved to Trash', '{n} articles moved to Trash'),
};
const _trashedSay = (kind, names) => (names.length === 1 ? t('“{name}” moved to Trash', { name: names[0] }) : _TRASHED[kind](names.length));

// Things of one `kind` just put in the Trash, by name: the one toast, whose Undo runs back(). Answers that Undo for
// the screen's Ctrl+Z, undo.used() once it ran. A map delete still pending
// is finalised first, so its Undo is not replaced silently.
const uiTrashed = (kind, names, back) => _smUndoStep(_trashedSay(kind, names), names, back);
// Something added at once (a whole book), `say` its toast.
const uiAdded = (say, back) => _smUndoStep(say, [say], back, true);
function _smUndoStep(say, names, back, noTrash) {
  commitPendingDelete();
  let used = false;
  const undo = async () => {
    if (used) return;
    used = true;
    if (smToastUndo === undo) hideUndoToast();
    try { await back(); } catch (err) { uiTrashRefused(names, err, true); }
    if (syncIndex.isOn()) syncEngine.now().catch(() => {});
  };
  showUndoToast(say, undo, noTrash);
  clearTimeout(smUndoTimer);
  smUndoTimer = setTimeout(() => { if (smToastUndo === undo) hideUndoToast(); }, SM_UNDO_MS);
  return Object.assign(undo, { used: () => used });
}

// The disk refused a move to the Trash, or `back` from it.
function uiTrashRefused(names, err, back) {
  uiFailed(names.length !== 1 ? (back ? 'What was deleted could not be restored' : 'What was picked could not be deleted')
    : t(back ? '“{name}” could not be restored' : '“{name}” could not be deleted', { name: names[0] }), err,
  back ? 'What could not be restored is still in the Trash.' : 'What could not be moved stays where it was. The disk may be full.');
}

// `items` (sceneTrash.putItems) into the Trash before they go: answers what brings them back, or null once the DM was told
// the disk refused, and then nothing is deleted.
async function trashItems(items) {
  try {
    const ids = await sceneTrash.putItems(items, Date.now());
    return () => sceneTrash.restoreItems(ids);
  } catch (err) { uiTrashRefused(items.map(x => x.name), err); return null; }
}

function hideUndoToast() {
  smToastUndo = null;
  hideToast(document.getElementById('scene-undo-toast'));
}
