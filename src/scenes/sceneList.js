'use strict';
// sceneList.js — the list of scenes the app holds, whatever shows it: loading it at startup, the
// thumbnails kept in step with it, the open scene's name in the dock, and the counter `switchScene`
// uses to drop a stale switch. The world map reads it.

let switchGeneration = 0;     // monotone counter; each switchScene call captures its
                               // own generation and aborts if a newer call has started

const thumbURLs = new Map(); // scene id → blob URL for thumbnail display

function sceneListInit() {
  loadGroupPrefs();
}

// The open map's name over its settings. With two maps the names stand in the columns' order, and a column with no map yet says so, or
// the name reads as one map while two are on screen.
function mapNameShown() {
  if (panesActive) return PANE_IDS.map(id => (panes[id].sceneId ? (allScenes.find(x => x.id === panes[id].sceneId) || {}).name || '?' : t('Pick a map'))).join('  ·  ');
  return currentScene ? currentScene.name : t(allScenes.length ? 'Select a map' : 'No maps');
}

// What every change to the list does: the dock's names, the thumbnails, the world map.
function sceneListChanged() {
  mapSettingsDraw();
  const ids = new Set(allScenes.map(s => s.id));
  for (const [id, url] of thumbURLs) {
    if (!ids.has(id)) { URL.revokeObjectURL(url); thumbURLs.delete(id); }
  }
  for (const s of allScenes) {
    if (!thumbURLs.has(s.id) && s.thumbnail) thumbURLs.set(s.id, URL.createObjectURL(s.thumbnail));
  }
  if (worldMapOpen) worldMapRefresh();
}

// Settles once the start-up has opened the last map, or found none to open: the splash waits on it (playerWindow.js).
let _scenesReadyDone;
const scenesReady = new Promise(r => { _scenesReadyDone = r; });

async function initScenes() {
  try { await _initScenes(); } finally { _scenesReadyDone(); }
}

async function _initScenes() {
  try { await sceneStore.initSceneDB(); }
  catch (err) {
    // ⚠ REPORTED, NEVER JUST LOGGED. Every save and every import fails from here on, and a DM
    // who is told nothing finds out when a session's reveals are gone.
    kit.failed('The saved maps could not be opened', err, 'Maps cannot be saved or opened until this clears. Restarting the app usually does it.');
    return;
  }
  if (!isPane) await importJournal.recover();
  allScenes = await sceneStore.listScenes();
  allScenes.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  sceneListChanged();
  // Not awaited: a map imported back or one a crash left in both places leaves the trash, and what is due goes.
  if (!isPane) sceneTrash.reconcile().then(trashPanelRefresh).catch(console.error);
  // Not awaited: it only reads the scenes, and the last map should not wait on it.
  if (!isPane) galleryMigrate().then(n => { if (n > 0) galleryReload(); }).catch(console.error);
  const lastId = isPane
    ? new URLSearchParams(location.search).get('scene')
    : localStorage.getItem('evermist-current-scene-id');
  if (lastId && !appInBackground && allScenes.find(s => s.id === lastId)) await switchScene(lastId);
  else if (!isPane && !appInBackground) worldMapShow();   // no last map opens the Campaign; the hidden background window never does, so first-use hints cannot fire unseen
}
