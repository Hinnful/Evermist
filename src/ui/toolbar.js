'use strict';
// toolbar.js — the bar of tools and the row over it: two screens drawn from what the DM holds (which tool, which mode, what is picked),
// and the settings behind them: the paint direction, the repair, the mode, the material, snap and straight walls. DM only.
// `updateContextPanels()` draws both, and whatever changed something either shows calls it.

let _tools = null;   // the bar and its row, none in a column: the DM window's drives it

// ─── The bar ──────────────────────────────────────────────────────────────────
// The same tools stand in both modes, so the bar never moves or changes width; Brush or Room pressed in Effects mode leaves it.

const _findTool = (name, title) => kit.tool({ name, icon: 'search', title, on: searchIsOpen(), act: 'find' });

function _barShow() {
  if (worldMapOpen) return _barOfCampaign();
  const fx = placeMode === 'effects';
  return [
    // In Effects mode the row has a Select of its own, and the bar's leaves the mode.
    kit.tool({ name: 'btn-select', icon: 'select', title: fx ? 'Select - leave Effects' : 'Select (V)', on: !fx && shape === 'select', act: 'select' }),
    kit.tool({ name: 'btn-brush', icon: 'brush', title: 'Brush (B) - paint to reveal or hide', on: shape === 'brush', act: 'brush' }),
    shapeTool(),
    effectsTool(),
    kit.sep({ v: true }),
    wholeMapTools(),
    kit.sep({ v: true }),
    _findTool('tb-find', 'Find - maps, rooms, notes, monsters, fights, music, pictures (Ctrl+F)'),
  ];
}

// The Campaign's own tools; with no maps yet, those that can act.
function _barOfCampaign() {
  const { hand, empty } = worldMapBar();
  const one = (name, icon, label, title, act, on) => kit.tool({ kind: 'labeled', name, icon, label, title, act, on });
  return [
    kit.tool({ name: 'btn-select', icon: 'select', title: 'Select (V)', on: hand === 'select', act: 'select' }),
    one('wm-add', 'plus', 'Map', 'Add maps - pick one or more files', 'addMaps'),
    ...(empty ? [] : [
      shapeTool(),
      one('wm-road', 'roadDraw', 'Road', 'Road - click points along the way, double-click to finish', 'road', hand === 'road'),
      one('wm-marker', 'marker', 'Marker', 'Party marker - where the party is now', 'marker', hand === 'marker'),
      kit.sep({ v: true }),
      _findTool('wm-find', 'Find (Ctrl+F)'),
    ]),
  ];
}

const _barActs = {
  ...shapeToolActs, ...effectsToolActs, ...wholeMapActs,
  select: () => { if (placeMode === 'effects' && !worldMapOpen) effectsToolLeave(); else setShape('select'); },
  brush() {
    if (shape === 'brush') { setShape('select'); return; }   // a second press puts it down
    if (placeMode === 'effects') effectsToolLeave();
    setShape('brush');
  },
  find: () => searchToggle(),
  addMaps: () => worldMapAddAsk(),
  road: () => worldMapRoadToolToggle(),
  marker: () => worldMapMarkerToolToggle(),
};

// ─── The row over it ──────────────────────────────────────────────────────────
// ONLY what the picked tool uses: the fog clouds and the brush size over the Brush; over a shape the clouds in Fog mode, then Snap and
// Straight walls; the door's fields while Door is in hand; in Effects mode its own row, up with every tool, Select included; while an
// edit is open, the edit's. Select has none otherwise. Fitting the grid owns the map's mouse, so the row is away then, and the Campaign
// has none of it.
function _rowShow() {
  if (gridCalArmed || worldMapOpen) return null;
  const edit = editRowOpen(), rooms = placeMode === 'rooms', drawn = SHAPE_FAMILY.includes(shape);
  const fx = !edit && !rooms, brush = rooms && shape === 'brush', clouds = rooms && (drawn || brush);
  const aids = edit || (!fx && (drawn || shape === 'cut'));   // the Effects row has no Snap or Straight walls
  const parts = [
    clouds && fogModeWell(),
    fx && effectsRowParts(),
    shape === 'door' && doorRowParts(),
    edit && editRowParts(),
    aids && [(clouds || edit) && kit.sep({ v: true }), _drawingAids()],
    edit && [kit.sep({ v: true }), editRowDone()],
    brush && [kit.sep({ v: true }), _brushSize()],
  ].filter(Boolean);
  return parts.length ? { parts, frame: edit ? 'edit' : fx ? 'fx' : null } : null;
}

const _drawingAids = () => kit.toolGroup([
  kit.tool({ name: 'btn-snap', icon: 'snap', title: 'Snap to grid (N) - corners land on the grid', on: snapToGrid, act: 'snap' }),
  kit.tool({ name: 'btn-axislock', icon: 'straight', title: 'Straight walls - walls stay horizontal or vertical while you draw and edit', on: axisLock, act: 'straight' }),
], { name: 'fx-aids' });

const _BRUSH_TIP = 'Brush size ([ and ])';
const _brushSize = () => kit.toolGroup([
  kit.slider({ name: 'brush-size', ...BRUSH_SIZE, value: brushSize, title: _BRUSH_TIP, act: 'brushSlid' }),
  kit.toolNumber({ name: 'brush-size-num', unit: 'px', value: brushSize, title: _BRUSH_TIP, act: 'brushTyped' }),
], { name: 'panel-brush-bottom', apart: 'far' });

const _rowActs = {
  ...effectsRowActs, ...editRowActs, ...doorRowActs,
  fog: dir => setPaintDirection(dir),
  snap: () => snapToggle(),
  straight: () => straightToggle(),
  brushSlid: (at, { value }) => setBrushSize(value),
  brushTyped(at, { value }) { const n = kit.number(value, BRUSH_SIZE); setBrushSize(n === null ? brushSize : n); },
};

// The Campaign takes the row away at once, with the map it is for.
function updateContextPanels() { if (_tools) _tools.draw(worldMapOpen); }
// The frame round the row, ready under the splash, so the first press of Effects after an update shows it at once.
function toolsWarm() { if (_tools) _tools.warm(); }

// ─── What the next stroke or shape does ───────────────────────────────────────

function setPaintDirection(dir) {
  tool = dir;
  paneBroadcast('paint-direction', { dir });
  updateContextPanels();
}

// What a drawn shape does when no key is held: 'new' makes one, 'join' merges, 'trim' cuts out, 'split'
// divides along its edge. Esc is the way back to 'new'.
function setShapeOp(op) {
  shapeOp = op;
  paneBroadcast('shape-op', { op });
  updateContextPanels();
  if (worldMapOpen) worldMapToolSync();   // an armed repair changes what the Campaign's next shape does
}

function snapToggle() {
  snapToGrid = !snapToGrid;
  paneBroadcast('snap', { on: snapToGrid });
  updateContextPanels();
}

// Straight walls keeps its state across a restart; the previous release never reads the key.
function straightToggle() {
  axisLock = !axisLock;
  try { localStorage.setItem('evermist.straightWalls', axisLock ? '1' : '0'); } catch (_) { /* kept for this run only */ }
  paneBroadcast('axislock', { on: axisLock });
  updateContextPanels();
}

// ─── Placement mode ───────────────────────────────────────────────────────────
// Which array the next rectangle or circle lands in.
function setPlaceMode(m) {
  paneBroadcast('place-mode', { mode: m });
  if (placeMode !== m) {
    // ⚠ THE SELECTION IS SCOPED TO THE MODE. Ids are numbered per list, so one left over from the
    // other list resolves against whichever shape shares the number.
    clearShapeSelection();
    activePolygon = null;
  }
  placeMode = m;
  if (m === 'effects') hintClose('effects');
  if (m !== 'effects') presetArmed = null;   // a size is an effect's or a light's; Rooms draws by hand
  // ⚠ ONLY WHEN THE CURRENT TOOL IS NOT IN THE MODE BEING ENTERED. Select is in both lists, so
  // an unconditional restore would kick the DM off the tool this app is mostly used with.
  if (!shapeInMode(shape, m)) {
    const want = m === 'effects' ? effectsShape : roomsShape;
    setShape(shapeInMode(want, m) ? want : 'poly');
  }
  updateContextPanels();
  drawCursor(lastScreenX, lastScreenY);   // the shape preview takes the mode's colour
}

// The shape each mode last drew with, so a mode switch puts the DM back where they were. The shapes a mode draws with are
// MODE_SHAPES, read off the tool rows (tools.js).
function modeShape(m) { return m === 'effects' ? effectsShape : roomsShape; }
function setModeShape(m, s) { if (m === 'effects') effectsShape = s; else roomsShape = s; }
function shapeInMode(s, m) { return MODE_SHAPES[m].indexOf(s) >= 0; }

// ─── Materials ────────────────────────────────────────────────────────────────
// What the next effect is made of. It never touches a picked effect: that is its own bar's (setPickedMaterial).
function setMaterial(m) {
  if (isPlayer || (m !== 'light' && !EFFECT_MATERIALS[m])) return;
  currentMaterial = m;
  updateContextPanels();   // the row and the Effects tool wear the material
  paneForward('material', { material: m });
}

// A picked effect's own bar (effectPopup.js): that effect or light takes material `m`, a real edit to a stored shape with
// the full path - undo, repaint, push, save. Light on an effect, or a material on a light, moves it to the other list
// under the same id, so it stays picked. The next effect's material stays as it was.
function setPickedMaterial(m) {
  if (isPlayer || (m !== 'light' && !EFFECT_MATERIALS[m]) || placeMode !== 'effects' || selectedPolygonId == null) return;
  const e = effects.find(x => x.id === selectedPolygonId), l = !e && lightShapes.find(x => x.id === selectedPolygonId);
  if ((!e && !l) || (e && e.material === m) || (l && m === 'light')) return;
  // An effect of several pieces changes on every piece, and never turns into a light.
  const room = e ? piecesOf(effects, e) : [];
  if (e && m === 'light' && room.length > 1) return;
  pushUndo();
  if (e && m !== 'light') for (const p of room) p.material = m;
  else if (e) {
    effects = effects.filter(x => x !== e);
    lightShapes.push(shapeAsLight(e));
    lightsHidden = false;   // as addLightShape: a light moved in while they are hidden would be invisible
  } else {
    lightShapes = lightShapes.filter(x => x !== l);
    effects.push(shapeAsEffect(l, m));
  }
  shapeListChanged('effects');
  scheduleAutoSync();   // rides the Auto/Manual gate exactly as a fog edit does
  scheduleAutoSave();
}

// ─── The TV's own presses ─────────────────────────────────────────────────────
// Manual or Auto: whether a change reaches the TV at once or waits for Send.
function setAutoSync(enabled) {
  autoSync = enabled;
  // Manual to Auto with anything waiting sends it all at once; a deleted scene's hold stays.
  if (enabled && tvUnsent() && !tvHeld) deliverToPlayer();
  // ⚠ MANUAL CANCELS A PUSH ALREADY QUEUED. scheduleAutoSync debounces by 300ms, so a reveal
  // made just after the switch used to ride out on the timer the previous edit armed.
  if (!enabled) clearTimeout(autoSyncTimer);
  // A new map's push still waiting for the TV's fog to close now waits for Send, marked.
  if (!enabled && scenePushTimer) { clearTimeout(scenePushTimer); scenePushTimer = 0; tvHold('scene'); }
  paneBroadcast('auto-sync', { on: enabled });
  localStorage.setItem('evermist-auto-sync', autoSync ? '1' : '0');
}

// The Player window opened, or shut. One Player screen serves both columns, so with two maps it is the shell's.
function tvWindowToggle() {
  if (panesActive) toggleStageWindow(); else togglePlayerWindow();
}

function tvFullscreen() {
  if (panesActive) { stageFullscreen(); return; }
  if (!playerWindow || playerWindow.closed) return;
  playerWindow.tell({ type: 'fullscreen' });
}

function tvSend() {
  if (!paneForward('send')) sendToPlayerNow();
}

// The TV brought to what the DM sees.
function tvSyncView() {
  if (paneForward('sync-view')) return;
  if (!playerWindow || playerWindow.closed) return;
  // Send the REGION the DM can read, never the DM's zoom: the Player refits it, so a bigger TV
  // shows the same map rather than more of it. Same helper as a manual Send.
  const v = dmVisibleRegion();
  // ⚠ Manual: the framing waits for Send as a view-snap, the one message that brings a free-look TV back.
  if (!autoSync) tvHold('view');
  else tvPost({ type: 'view-snap', ...v });
  // ⚠ minimapView.zoom is ALWAYS in Player-canvas terms, so convert before handing it over.
  // Passing the DM's own zoom leaves the dotted TV frame wrong until the next drag.
  const tvSideways = tvFit.turn % 180 !== 0;
  const playerZoom = tvSideways ? zoomToFitRegion(v.viewW, v.viewH, playerScreenH, playerScreenW)
                                : zoomToFitRegion(v.viewW, v.viewH, playerScreenW, playerScreenH);
  minimapSetView({ mapCX: v.mapCX, mapCY: v.mapCY, zoom: playerZoom ?? v.zoom });
}

// ─── The start ────────────────────────────────────────────────────────────────

function initToolbar() {
  // The scene list, the delete's undo, Recently deleted and Two maps wire themselves.
  sceneListInit();
  sceneDeleteInit();
  trashPanelInit();
  initDragDrop();

  try { axisLock = localStorage.getItem('evermist.straightWalls') === '1'; } catch (_) { /* storage off: starts off */ }
  initFogControls();
  if (!isPane) _tools = kit.toolBar('tools-wrapper', { bar: { name: 'toolbar-bottom', show: _barShow, acts: _barActs }, row: { name: 'context-row', show: _rowShow, acts: _rowActs } });
  updateContextPanels();

  setAutoSync(localStorage.getItem('evermist-auto-sync') !== '0');
  kit.pages.heardFrom(() => playerWindow, _playerSaid);

  // Under the splash, so the window answers the moment it shows and the TV opens warm.
  bootUnderSplash();

  // The Room tab → roomCard.js.
  if (typeof initRoomPanel === 'function') initRoomPanel();
  initCornerField();
  initRoomSwitcher();   // the selected room's own clouds and door → roomSwitcher.js
  initEffectPopup();    // a picked effect's material and size → effectPopup.js
  initPlayersView();    // hold H: the map as the TV shows it → playersView.js
  initRepairKeys();     // Shift, Alt and Ctrl while a shape is drawn → repairKeys.js
  initEditRow();        // a column holds the edit's keys and reports its row (editRowPane.js)

  setInterval(() => tvRefresh(), 1000);   // a Player window can close without telling us
  initSettings();
  initMapSettings();
}

// What the Player's window says of itself.
function _playerSaid(msg) {
  const screen = () => {
    if (msg.screenW && msg.screenH) {
      playerScreenW = msg.screenW;
      playerScreenH = msg.screenH;
      minimapRefreshAspect();
    }
    if (msg.scr) playerScreenInfo = msg.scr;
  };
  if (msg.type === 'PLAYER_READY' || msg.type === 'need-map') {
    screen();
    // ⚠ BEFORE tvPlayerLoaded: a warm window's own fullscreen report was dropped before adoption, and a
    // stale value makes the wanted fullscreen skip and the controls read inverted.
    if (typeof msg.fullScreen === 'boolean' && msg.fullScreen !== playerIsFullscreen) {
      playerIsFullscreen = msg.fullScreen;
      tvRefresh();
    }
    if (typeof tvPlayerLoaded === 'function') tvPlayerLoaded();
    const replayed = onPlayerResyncRequest();
    // A need-map retry asks for the map alone: a picture re-sent with it cross-fades on the TV every 5 s.
    if (msg.type === 'need-map') return;
    // A replay carries the theme the TV last had; the live one waits for Send.
    if (!replayed) syncFogThemeToPlayer(true);
    tvOverlaysResend();
    companionSendToTv();
  } else if (msg.type === 'PLAYER_SCREEN') screen();
  else if (msg.type === 'PLAYER_MODE') { if (msg.mode === 'freelook' && msg.mapCX != null) minimapSyncFromPlayer(msg); }
  else if (msg.type === 'PLAYER_FULLSCREEN') {
    playerIsFullscreen = !!msg.fullScreen;
    tvRefresh();
  } else if (msg.type === 'PLAYER_VIEW') minimapSyncFromPlayer(msg);
}
