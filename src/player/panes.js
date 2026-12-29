'use strict';
// panes.js — two-column mode. What it is and why it is shaped this way: docs/ARCHITECTURE.md.
//
// Single-map mode never enters here. `panesActive` is false, every forward is a no-op, and the
// parent renders its own map exactly as it always has.

let panesActive   = false;
let panesSelected = 'A';
const PANE_IDS = ['A', 'B'];
const panes = {
  A: { frame: null, sceneId: null, mapW: 0, mapH: 0, ready: false, camera: null },
  B: { frame: null, sceneId: null, mapW: 0, mapH: 0, ready: false, camera: null },
};

let _paneSplit = null;

// ─── Transport ───────────────────────────────────────────────────────────────

function sendToPane(msg, id) {
  const p = panes[id || panesSelected];
  if (!p || !p.frame || !p.frame.contentWindow) return false;
  p.frame.contentWindow.postMessage(msg, '*');
  return true;
}

function broadcastToPanes(msg) {
  for (const id of PANE_IDS) sendToPane(msg, id);
}

// Returns true when the command went to a column, so the caller skips its own effect.
//
// ⚠ TWO KINDS OF CONTROL, TWO DESTINATIONS. An edit or a scene setting goes to the selected
// column; a standing preference - the tool, the fog direction, snap, Auto - goes to BOTH,
// because a click in the unselected column selects it AND acts in one press.
function paneForward(control, payload) {
  if (!panesActive) return false;
  // ⚠ The name goes on LAST. Several payloads are whole messages already carrying a `type`, and
  // spreading one over the name sends the column a message it has no handler for.
  return sendToPane({ ...(payload || {}), type: 'pane-' + control });
}

function paneBroadcast(control, payload) {
  if (!panesActive) return false;
  broadcastToPanes({ ...(payload || {}), type: 'pane-' + control });
  return true;
}

// ⚠ THE ONE SURFACE THE PARENT READS A COLUMN THROUGH. state.js uses top-level `let`, which is
// NOT a window property, so `frame.contentWindow.mapOffscreen` is undefined.
window.paneView = {
  get mapOffscreen()      { return mapOffscreen; },
  get mapWidth()          { return mapWidth; },
  get mapHeight()         { return mapHeight; },
  get fogBlurCanvas()     { return fogBlurCanvas; },
  get fogBaseColor()      { return fogBaseColor; },
  get fogTintColor()      { return fogTintColor; },
  get playerScreenW()     { return playerScreenW; },
  get playerScreenH()     { return playerScreenH; },
  get playerScreenInfo()  { return playerScreenInfo; },
  get playerWindow()      { return playerWindow; },
  get playerIsFullscreen() { return playerIsFullscreen; },
  get minimapView()       { return minimapView; },
  get tvFit()             { return tvFit; },
  get playerUnsent()      { return tvUnsent(); },
  get gridCalArmed()      { return gridCalArmed; },
  get lightsHidden()      { return lightsHidden; },
  get planLights()        { return planLightCount(); },
  get planRooms()         { return floorPlanRoomCount(); },
  get hasPlan()           { return !!(currentScene && currentScene.floorPlan); },
  get planName()          { return (currentScene && currentScene.floorPlanName) || null; },
  get gridConfig()        { return captureGridConfig(); },
  get weather()           { return weatherId; },
  get timeOfDay()         { return timeOfDayId; },
  get fogTheme()          { return fogTheme; },
  get sceneNotes()        { return currentScene ? currentScene.notes || '' : null; },
};

// ⚠ THE CHROME MUST SHOW THE SELECTED COLUMN'S OWN SETTINGS. The grid and the animation set
// each push a WHOLE config, so a stale panel overwrites this column's numbers on the next nudge.
function paneAdoptSelectedSettings() {
  const s = paneScope();
  if (s.gridConfig) applyGridConfig(s.gridConfig);
  refreshLightsControlUI();
  refreshRoomsControlUI();
  if (s.weather !== undefined) refreshWeatherUI(s.weather);
  if (s.timeOfDay !== undefined) refreshTimeOfDayUI(s.timeOfDay);
  // The dropdown shows the selected column's own theme.
  if (s.fogTheme !== undefined) refreshFogThemeUI(s.fogTheme);
}

function paneScopeOf(id) {
  const f = panes[id].frame;
  const view = f && f.contentWindow && f.contentWindow.paneView;
  return view || window.paneView;
}

function paneScope() {
  return panesActive ? paneScopeOf(panesSelected) : window.paneView;
}

// ─── Selection ───────────────────────────────────────────────────────────────

function selectPane(id) {
  if (!panes[id] || panesSelected === id) return;
  const left = panesSelected;
  panesSelected = id;
  paneEditRowLeave(left);
  refreshPaneSelection();
  paneAdoptSelectedSettings();
  // The one minimap follows the selection, so it takes over the newly selected column's view.
  const v = paneScope().minimapView;
  if (v) minimapSetView(v);
  if (typeof refreshPlayerControlUI === 'function') refreshPlayerControlUI();
  notesLevelPick = null;
  refreshRoomPanel();   // the Notes window follows the selected column's room
}

function refreshPaneSelection() {
  for (const id of PANE_IDS) {
    const col = panes[id].frame && panes[id].frame.parentNode;
    if (col) col.classList.toggle('on', panesActive && id === panesSelected);
  }
}

// ─── The column layout ───────────────────────────────────────────────────────

function paneUrl(id, sceneId) {
  return window.location.href.split('?')[0] + '?mode=pane&pane=' + id +
         (sceneId ? '&scene=' + encodeURIComponent(sceneId) : '');
}

function buildPaneRow() {
  const row = document.createElement('div');
  row.id = 'panes-row';
  for (const id of PANE_IDS) {
    if (id === 'B') {
      const div = _uiNode(uiEdgeHtml({ kind: 'split', id: 'panes-divider' }));
      div.addEventListener('mousedown', startDividerDrag);
      row.appendChild(div);
    }
    const col = _uiNode(uiPicHtml({ kind: 'pick', cls: 'pane-col', attrs: { 'data-pane': id } }));
    const frame = document.createElement('iframe');
    frame.className = 'pane-frame';
    frame.src = paneUrl(id, panes[id].sceneId);
    panes[id].frame = frame;
    col.appendChild(frame);
    const close = uiButton({ kind: 'icon', over: true, icon: 'x', title: 'Close this map and keep the other', cls: 'peek pane-close',
      onClick: () => closePaneColumn(id) });
    col.appendChild(close);
    row.appendChild(col);
  }
  document.body.appendChild(row);
  applyPaneSplit();
  refreshPaneSelection();
}

// Both maps fill their column at one height, so a column's width is its map's aspect ratio.
function applyPaneSplit() {
  const row = document.getElementById('panes-row');
  if (!row) return;
  let frac = _paneSplit;
  if (frac == null) {
    const a = panes.A.mapH > 0 ? panes.A.mapW / panes.A.mapH : 0;
    const b = panes.B.mapH > 0 ? panes.B.mapW / panes.B.mapH : 0;
    frac = (a > 0 && b > 0) ? a / (a + b) : 0.5;
  }
  frac = Math.max(0.15, Math.min(0.85, frac));
  const cols = row.querySelectorAll('.pane-col');
  if (cols.length < 2) return;
  cols[0].style.flex = frac + ' 1 0';
  cols[1].style.flex = (1 - frac) + ' 1 0';
}

// ⚠ The frames are covered for the length of the drag: a mousemove over an <iframe> belongs to
// that frame's document, so without the shield the drag dies where the pointer crosses one.
function startDividerDrag(e) {
  const row = document.getElementById('panes-row');
  if (!row || e.button !== 0) return;
  const x0 = e.clientX;
  row.classList.add('panes-dragging');
  fwEdge(e.currentTarget, e, dx => {
    const r = row.getBoundingClientRect();
    if (!(r.width > 0)) return;
    _paneSplit = (x0 + dx - r.left) / r.width;
    applyPaneSplit();
  }, () => {
    row.classList.remove('panes-dragging');
    broadcastToPanes({ type: 'pane-refit' });
    sendStageSplit();
  });
}

// ─── Entering and leaving ────────────────────────────────────────────────────

// ⚠ SET BEFORE THE FIRST AWAIT of entering or leaving: panesActive flips only after a save, and a
// second click inside it builds a second row of columns and toggles the TV shut.
let panesBusy = false;

async function enterPanes(sceneIdA, sceneIdB) {
  if (panesActive || panesBusy) return;
  panesBusy = true;
  try { await _enterPanes(sceneIdA, sceneIdB); } finally { panesBusy = false; }
}

async function _enterPanes(sceneIdA, sceneIdB) {
  // ⚠ Read before the teardown below, which drops the handle without closing the window.
  const hadPlayer = !!(playerWindow && !playerWindow.closed);
  // The column taking this scene adopts it, so pressing Two maps keeps the DM's framing.
  const entryCamera = captureCamera();
  panes.A.sceneId = sceneIdA;
  panes.B.sceneId = sceneIdB;
  panes.A.camera = sceneIdA ? entryCamera : null;
  panes.B.camera = sceneIdB ? entryCamera : null;
  for (const id of PANE_IDS) { panes[id].ready = false; panes[id].mapW = 0; panes[id].mapH = 0; }
  _paneSplit = null;
  // ⚠ THE EMPTY COLUMN IS SELECTED, because the world map's next double-click is what fills it.
  panesSelected = sceneIdB ? 'A' : 'B';

  // ⚠ The pending autosave is cancelled, not left to fire: it would write the parent's snapshot
  // over a scene a column now owns.
  await doAutoSave();
  clearTimeout(autoSaveTimer);
  const dyingPlayer = teardownParentMap();

  panesActive = true;
  document.body.classList.add('panes-on');
  buildPaneRow();
  // The DM's own Player window held a map that no longer exists, so the shell takes its place.
  // With no Player up, the shell is warmed hidden instead, so the button has nothing left to boot.
  // Manual: turning Two maps on is not a Send, so each half keeps its fog until its column's Send.
  if (hadPlayer) { _stageWaitsForSend = !autoSync; toggleStageWindow(); } else prewarmStageAfter(dyingPlayer);
  sceneListChanged();   // the toggle lights and the trigger starts naming two maps
}

function livePanes() {
  return PANE_IDS.filter(id => panes[id].frame);
}

// ⚠ A column autosaves on a timer; removing its frame at once loses the last few seconds.
function flushPaneScene(id) {
  const w = panes[id].frame && panes[id].frame.contentWindow;
  if (!w || typeof w.doAutoSave !== 'function') return Promise.resolve();
  try { return Promise.resolve(w.doAutoSave()); } catch (_) { return Promise.resolve(); }
}

async function exitPanes(keepSceneId) {
  if (!panesActive || panesBusy) return;
  panesBusy = true;
  try { await _exitPanes(keepSceneId); } finally { panesBusy = false; }
}

async function _exitPanes(keepSceneId) {
  // ⚠ THE PLAYER'S WINDOW IS KEPT, not closed: navigating it back carries its fullscreen.
  const hadPlayer = stageIsOpen();
  unbindStageHalves();
  // ⚠ A warm shell left running answers to the Player's window name, so the single-map warming
  // below would navigate it instead of opening its own.
  const dyingStage = closePrewarmedStage();
  _stageWindow = null;
  _stageWaitsForSend = false;
  await Promise.all(livePanes().map(flushPaneScene));
  // A column leaving mid-calibration never reports off, and the hold would keep Notes and the Bestiary shut.
  if (_paneCalHeld) paneCalibrateReported(false);
  panesActive = false;
  document.body.classList.remove('panes-on');
    if (typeof refreshTwoMapsButton === 'function') refreshTwoMapsButton();
  const row = document.getElementById('panes-row');
  if (row) row.remove();
  for (const id of PANE_IDS) {
    panes[id].frame = null;
    panes[id].ready = false;
    panes[id].sceneId = null;
    panes[id].camera = null;
  }
  paneRoomsClear();
  paneEditRowForget();
  syncSize();
  if (!hadPlayer) prewarmPlayerAfter(dyingStage);   // warming would navigate the live window away
  // The map comes back out of the store, which is where the column has been saving it all along.
  if (keepSceneId) await switchScene(keepSceneId).catch(console.error);
  if (hadPlayer) {
    playerWindow = null;
    tvSentForget();   // the halves showed what the TV had since; the map this brings waits for Send
    // Manual: leaving Two maps is not a Send either. The TV keeps its fog until Send brings this map.
    if (!autoSync) tvHold('scene');
    revealPlayerWindow();
  }
}

// ⚠ CLOSING A COLUMN ENDS TWO-MAP MODE. One column full width looked exactly like one map, was
// not one, and offered no way back.
async function closePaneColumn(id) {
  if (!panesActive || !panes[id].frame) return;
  const other = PANE_IDS.find(x => x !== id && panes[x].frame);
  await exitPanes(paneSceneToKeep(other || id));
}

// ⚠ LEAVING TWO MAPS ALWAYS KEEPS A MAP: the given column's scene, else the other's. An empty column
// handed on lands the DM on no map with the TV blank.
function paneSceneToKeep(id) {
  return panes[id].sceneId || panes[PANE_IDS.find(x => x !== id)].sceneId;
}

// ⚠ Hiding the map frees no decoder and no GPU texture, which is why entering tears it down.
// Answers the warm Player window it closed, still closing.
function teardownParentMap() {
  // ⚠ THE PLAYER'S WINDOW IS LEFT ALONE: entering navigates it to the shell instead.
  playerWindow = null;
  const dying = closePrewarmedPlayer();
  armGridCalibration(false);   // it holds the dock and a still of a map that is going
  cleanupVideo();
  stopFogTransition();
  stopFogAnim();
  if (mapBitmap) { mapBitmap.close(); mapBitmap = null; }
  mapOffscreen  = null;
  fogDataCanvas = null; fogDataCtx = null;
  baseFogCanvas = null; baseFogCtx = null;
  polygons = [];
  setEffects([]);
  setWeather('none', true);   // or the hidden canvas keeps drawing it every frame
  setTimeOfDay('none', true);
  clearUndo();
  currentScene = null;
  playerMapSent = false;
  tvSceneId = null;
  pixiClearMap();
  pixiDestroyFog();
  pixiFlushTexturePool();
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
  sceneListChanged();
  return dying;
}

// ─── What the columns say back ───────────────────────────────────────────────

let _paneCalHeld = false;

function paneCalibrateReported(on) {
  _paneCalHeld = on;
  dockHoldForCalibration(on);
  const btn = document.getElementById('cp-grid-calibrate');
  if (btn) btn.classList.toggle('active', on);
}

function initPanes() {
  window.addEventListener('message', e => {
    const msg = e.data;
    if (msg && msg.type === 'stage-ready' && e.source === _stageWindow) { bindStageHalves(); return; }
    if (msg && msg.type === 'PLAYER_FULLSCREEN' && e.source === _stageWindow) {
      playerIsFullscreen = !!msg.fullScreen;
      if (typeof refreshPlayerControlUI === 'function') refreshPlayerControlUI();
      return;
    }
    if (!msg || !msg.pane || !panes[msg.pane]) return;
    const p = panes[msg.pane];
    if (e.source !== (p.frame && p.frame.contentWindow)) return;

    if (msg.type === 'pane-hello') {
      p.ready = true;
      bindStageHalves();
      // ⚠ Or the chrome keeps the torn-down scene's settings and pushes them into this column.
      if (msg.pane === panesSelected) paneAdoptSelectedSettings();
      sendToPane({ type: 'pane-room-labels', on: showRoomLabels }, msg.pane);
      if (clipboardHeld()) sendToPane({ type: 'pane-clip', clip: clipboardHeld() }, msg.pane);
      galleryTellPane(msg.pane);
      sceneListChanged();
      return;
    }
    if (msg.type === 'pane-gallery-down') { galleryTakeDown(); return; }
    // One clipboard (shapeClipboard.js): kept here for the single map and handed to the other column.
    if (msg.type === 'pane-clip') { clipboardTake(msg.clip); for (const id of livePanes()) if (id !== msg.pane) sendToPane(msg, id); return; }
    if (msg.type === 'pane-paste') { for (const id of livePanes()) if (id !== msg.pane) sendToPane({ type: 'pane-paste' }, id); return; }
    if (msg.type === 'pane-room') { paneRoomReported(msg.pane, msg.room, msg.scene); return; }
    if (msg.type === 'pane-edit-row') { paneEditRowReported(msg.pane, msg.row); return; }
    if (/^pane-menu/.test(msg.type)) { uiMenuHeard(msg); paneMenuSend(msg, msg.pane); return; }
    if (msg.type === 'pane-clicked') { uiSurfacesClose(); selectPane(msg.pane); notesPanelFollow(); return; }
    if (msg.type === 'pane-labels-key') { toggleRoomLabels(); return; }
    // M from inside a column. The column's frame gives up focus, or the world map's keys stay in it.
    if (msg.type === 'pane-world-key') { if (document.activeElement === p.frame) p.frame.blur(); worldMapToggle(); return; }
    if (msg.type === 'pane-snap-key') { document.getElementById('btn-snap').click(); return; }
    if (msg.type === 'pane-help-key') { if (document.activeElement === p.frame) p.frame.blur(); toggleLegend(); return; }
    if (msg.type === 'pane-window-close') { fwCloseTop(); return; }
    if (msg.type === 'pane-search-key') { if (document.activeElement === p.frame) p.frame.blur(); searchOpen(); return; }
    if (msg.type === 'pane-tool') {
      if (msg.placeMode && placeMode !== msg.placeMode) setPlaceMode(msg.placeMode);
      if (shapeOp !== msg.op) setShapeOp(msg.op);
      if (shape !== msg.shape) setShape(msg.shape);
      setPreset(msg.preset);
      return;
    }
    if (msg.type === 'pane-repair-key') { setRemoteRepairKey(msg.repair); return; }   // repairKeys.js: the bar's icon lights
    // Calibration ends inside the column (Done, Esc, a tool), so only its report puts the DM's pane back.
    if (msg.type === 'pane-calibrate') { paneCalibrateReported(!!msg.on); return; }
    // A grid change made inside a column; the next dock nudge pushes a whole config, so it starts from this one.
    // The floor plan and lights report the same way, when a forwarded load, removal or toggle has landed (controlPanel.js).
    if (msg.type === 'pane-grid-changed' || msg.type === 'pane-settings-changed') { if (msg.pane === panesSelected) paneAdoptSelectedSettings(); return; }
    if (msg.type === 'pane-saved') { searchStale(msg.sceneId); return; }
    if (msg.type === 'pane-scene-result') {
      p.sceneId = msg.sceneId || null;
      sceneListChanged();
      notesPanelFollow();
      return;
    }
    // The one minimap draws both columns, so either one's picture changing repaints it.
    if (msg.type === 'pane-repaint') { minimapDirty = true; scheduleRender(); return; }
    // A column's Player looking elsewhere on its own; the selected one's report is the minimap's view.
    if (msg.type === 'pane-player-view') {
      if (msg.pane === panesSelected && msg.view) minimapSetView(msg.view);
      else { minimapDirty = true; scheduleRender(); }
      return;
    }
    if (msg.type === 'pane-map-size') {
      p.mapW = msg.mapWidth; p.mapH = msg.mapHeight; p.ready = true;
      p.sceneId = msg.sceneId || p.sceneId;
      applyPaneSplit();
      sendStageSplit();
      // After the split, so the column is already at its final width. One shot: the camera belongs
      // to the map that entered two-column mode, not to whatever the column is given next.
      if (p.camera) { sendToPane({ type: 'pane-adopt-view', view: p.camera }, msg.pane); p.camera = null; }
      sceneListChanged();
      if (msg.pane === panesSelected) { paneAdoptSelectedSettings(); minimapSeedView(); }
    }
  });
}

// menu.js's word that a menu is open, or closed by a press or the wheel, to every other page of two maps.
function paneMenuSend(msg, from) {
  if (isPane) { if (parent !== window) parent.postMessage({ ...msg, pane: paneId }, '*'); }
  else if (panesActive) for (const id of livePanes()) if (id !== from) sendToPane(msg, id);
}

function paneColumnOf(sceneId) {
  return PANE_IDS.find(id => panes[id].sceneId === sceneId) || null;
}

// The column whose half of the TV shows this map, by its own reckoning: in Manual a half keeps the map last sent.
function paneTvColumn(sceneId) {
  for (const id of PANE_IDS) {
    const w = panes[id].frame && panes[id].frame.contentWindow;
    if (w && typeof w.tvShownSceneId === 'function' && w.tvShownSceneId() === sceneId) return w;
  }
  return null;
}

// Whether the TV shows this map now. ⚠ With two maps this window holds no Player: each column answers for its half.
function sceneOnTv(id) {
  return panesActive ? !!paneTvColumn(id) : tvShownSceneId() === id;
}

// ⚠ Two columns on one scene record autosave over each other, so the world map refuses.
function paneHoldingScene(sceneId, exceptId) {
  for (const id of PANE_IDS) {
    if (id !== exceptId && panes[id].sceneId === sceneId) return id;
  }
  return null;
}

// The world map's double-click while two-column mode is on: the scene lands in the selected column.
function loadSceneIntoSelectedPane(sceneId) {
  if (paneHoldingScene(sceneId, panesSelected)) {
    messageDialog({
      title: 'That map is already open',
      message: 'It is in the other column, and two columns editing one map would save over each ' +
               'other. Pick a different map for this one.',
    });
    return false;
  }
  // ⚠ Already there: the column would not reload it, so the size and edit row forgotten below never come back.
  if (panes[panesSelected].sceneId === sceneId) return true;
  // Recorded up front so the other column cannot be given it meanwhile; the column's own
  // `pane-scene-result` then says what it really ended up holding.
  panes[panesSelected].sceneId = sceneId;
  panes[panesSelected].mapW = 0;
  panes[panesSelected].mapH = 0;
  paneEditRowForget(panesSelected);
  sendToPane({ type: 'pane-load-scene', sceneId });
  return true;
}

// ─── Pane side ───────────────────────────────────────────────────────────────

// ⚠ ELECTRON INJECTS NO PRELOAD INTO A SUBFRAME, so neither a column nor a half of the Player
// screen has an `electronAPI`; the frame borrows the window above's. Without it both halves
// stream one video file and stall each other.
// ⚠ An `on*` registration lands in the OUTER window's ipcRenderer and outlives this frame, so
// the removers run when it closes - otherwise the next push calls into a dead context.
(function installFrameBridge() {
  if (parent === window) return;
  let real = null;
  try { real = parent.electronAPI || null; } catch (_) { real = null; }
  if (!real) return;
  const removers = [];
  const api = {};
  for (const key of Object.keys(real)) {
    const fn = real[key];
    if (typeof fn !== 'function') { api[key] = fn; continue; }
    api[key] = /^on[A-Z]/.test(key)
      ? ((...args) => { const off = fn(...args); if (typeof off === 'function') removers.push(off); return off; })
      : ((...args) => fn(...args));
  }
  window.electronAPI = api;
  window.addEventListener('pagehide', () => {
    while (removers.length) { try { removers.pop()(); } catch (_) {} }
  });
})();

// A click anywhere in a column selects it, in the same click that acts. Capture phase, so the
// parent knows which column is live before this app's handlers finish with the event.
function reportPaneClicks() {
  window.addEventListener('mousedown', () => {
    if (parent !== window) parent.postMessage({ type: 'pane-clicked', pane: paneId }, '*');
  }, true);
}

// What the parent needs back from a column: the shape of its map, for the default split.
function reportPaneMapSize() {
  if (parent === window || !isPane) return;
  parent.postMessage({
    type: 'pane-map-size', pane: paneId, mapWidth, mapHeight,
    sceneId: currentScene ? currentScene.id : null,
  }, '*');
}
