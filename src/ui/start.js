'use strict';
// start.js — the last script: what each part of the app does as the page opens, in the order they need each other, and what the page
// itself goes through after. A new part's `init` is called here.

const _startsDm = !isPlayer && !isPane;   // the DM's own window, with the dock, the windows and the Campaign

initMap();
if (_startsDm) dockMake();   // before what stands in it or points at it
if (!isPlayer) {
  initToolbar();
  initMinimap();
}
if (_startsDm) initTvControl();
if (isPlayer) initPlayer();
// Two maps: the DM's window owns the columns, a column answers it.
if (_startsDm) initPanes();
if (isPane) initPane();
initSeatTurn();
initInput();
if (_startsDm) initAbout();
if (!isPlayer) {
  initUpdater();
  initMusic();
  initSoundboard();
}
if (_startsDm) {
  initGallery();
  initCombatTracker();
  initDock();
  worldMapInit();
  initHints();
  initMcp();
}
initCompanion();

kit.when('resized', () => {
  resizeViewport();
  if (!mapOffscreen) return;
  viewportDirty = true;
  scheduleRender();
});
syncSize();

kit.when('leaving', () => {
  if (!isPlayer) doAutoSave();
  kit.fog.rest();
  stopFogTransition();
});
function _startSeen(seen) {
  if (!seen && !isPlayer) doAutoSave();
  kit.map.asleep(!seen);
}
kit.when('hidden', () => _startSeen(false));
kit.when('seen', () => _startSeen(true));
// ⚠ Windows tells a page nothing when its window is minimised, so the main process does, and the graphics card rests then too.
if (window.electronAPI && window.electronAPI.onWindowVisibility) window.electronAPI.onWindowVisibility(({ visible }) => _startSeen(visible));

// ⚠ The Player runs both probes too: the second film's decoder lives in its window.
const _startProbes = () => { initStress(); initMemProbe(); };
(isPlayer ? Promise.resolve().then(_startProbes) : initScenes().then(() => { _startProbes(); syncBoot(); })).catch(console.error);
initDisplayDetection();
