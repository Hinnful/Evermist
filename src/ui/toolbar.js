'use strict';
// DM-only UI control wiring: toolbar, sliders, fog colour, anim presets, the scene and backup
// modals, and player controls. Called once from index.html in DM mode.
// ─── Fog paint direction ──────────────────────────────────────────────────────
// The fog-mode segment is pick-exactly-one, so ONE helper owns both `tool` and the highlight.
function setPaintDirection(dir) {
  tool = dir;
  paneBroadcast('paint-direction', { dir });
  refreshFogTrio();
}

// The old fog trio (#ctx-rooms) is the back end behind the row's fog clouds and the selected
// room's own clouds. Pressed with Select in hand and a room selected it sets that room's fog, and
// with a drawing tool or the Brush in hand it sets what gets drawn next. The row's clouds never
// take the first meaning: their click only ever sets the direction (fogBar.js).
function fogTrioRoom() {
  if (shape !== 'select' || placeMode !== 'rooms') return null;
  const linked = paneSelectedRoom();
  if (linked || selectedPolygonId == null) return linked;
  return polygons.find(p => p.id === selectedPolygonId) || null;
}

function refreshFogTrio() {
  const room = fogTrioRoom();
  const lit = room ? room.mode : tool;
  ['reveal', 'half', 'shroud'].forEach(d => {
    const el = document.getElementById('btn-' + d);
    if (el) el.classList.toggle('active', d === lit);
  });
  refreshPaintAvailability();
}

function pressFogTrio(dir) {
  const room = fogTrioRoom();
  if (!room) { setPaintDirection(dir); return; }
  if (paneRoomEdit('mode', { mode: dir })) return;
  setPolygonsMode(pickedIds(), dir);
  refreshFogTrio();   // in place — setPolygonMode deliberately doesn't refresh
}

// Half is shape-tools only: the brush paints into a cleared-or-opaque fog canvas with no third
// value, so the button greys while the brush is picked and a live half falls back to shroud.
// The whole trio greys under Merge and Cut out, which take their fog from the rooms they hit.
// A selected room's own fog is none of these, so the trio is whole while it shows one.
function refreshPaintAvailability() {
  const opPicked = shapeOp !== 'new' && !fogTrioRoom();
  ['reveal', 'half', 'shroud'].forEach(d => {
    const el = document.getElementById('btn-' + d);
    uiDisable(el, opPicked && 'Merge, Cut out and Split take the rooms\' own fog');
  });
  const btn = document.getElementById('btn-half');
  if (!btn) return;
  const brushPicked = shape === 'brush';
  uiDisable(btn, opPicked ? 'Merge, Cut out and Split take the rooms\' own fog' : brushPicked && 'Half is for shapes only');
  if (brushPicked && tool === 'half') { setPaintDirection('shroud'); return; }
  refreshFogBar();   // the row's clouds grey and light from the same two values
}

// What a drawn shape does when no key is held: 'new' makes one, 'join' merges, 'trim' cuts out, 'split'
// divides along its edge. ONE helper owns the value and the highlight. There is no 'new' button; Esc
// and the world map's Shape list are the way back.
function setShapeOp(op) {
  shapeOp = op;
  paneBroadcast('shape-op', { op });
  ['join', 'trim'].forEach(k => {
    const el = document.getElementById('btn-op-' + k);
    if (el) el.classList.toggle('active', k === op);
  });
  refreshPaintAvailability();
  refreshShapeButton();     // on the world map an armed repair is what the Shape button wears
  refreshFogBar();          // the row's clouds grey while a repair is armed
  updateContextPanels();    // and its options row shows while one is armed
  if (worldMapOpen) worldMapToolSync();   // an armed repair changes what the world map's next shape does
}

// ─── Placement mode ───────────────────────────────────────────────────────────
// Which array the next rectangle or circle lands in. Like setPaintDirection, ONE helper owns both
// the value and the highlight.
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
  document.body.classList.toggle('mode-fx', m === 'effects');   // the sliding thumb under the mode in force
  if (m !== 'effects') presetArmed = null;   // a size is an effect's or a light's; Rooms draws by hand
  ['rooms', 'effects'].forEach(k => {
    const el = document.getElementById('btn-place-' + k);
    if (el) el.classList.toggle('active', k === m);
  });
  // ⚠ ONLY WHEN THE CURRENT TOOL IS NOT IN THE MODE BEING ENTERED. Select is in both lists, so
  // an unconditional restore would kick the DM off the tool this app is mostly used with.
  if (!shapeInMode(shape, m)) {
    const want = m === 'effects' ? effectsShape : roomsShape;
    setShape(shapeInMode(want, m) ? want : 'poly');
  }
  refreshModeTools();
  // The strip above is mode-driven too: the fog trio to rooms, the materials to effects.
  updateContextPanels();
  drawCursor(lastScreenX, lastScreenY);   // the shape preview takes the mode's colour
}

// Brush and Room stay on the bar in Effects, and a press on one leaves the mode with it in hand, so the bar never
// changes width. The SHAPES each mode draws with are MODE_SHAPES, read off the tool rows (tools.js).

// The shape each mode last drew with, so a mode switch puts the DM back where they were.
function modeShape(m) { return m === 'effects' ? effectsShape : roomsShape; }
function setModeShape(m, s) { if (m === 'effects') effectsShape = s; else roomsShape = s; }
function shapeInMode(s, m) { return MODE_SHAPES[m].indexOf(s) >= 0; }

// The Door has no wall to mark in Effects, and the Brush leaves the mode. The repairs work on either list.
const ROOMS_ONLY = ['btn-door'];
function refreshModeTools() {
  const fx = placeMode === 'effects';
  const show = (id, on) => { const el = document.getElementById(id); if (el) el.style.display = on ? '' : 'none'; };
  ROOMS_ONLY.forEach(id => show(id, placeMode === 'rooms'));
  SHAPE_FAMILY.filter(s => !shapeInMode(s, 'rooms')).forEach(s => show('btn-' + s, fx));   // the Effects-only shapes
  refreshShapeButton();
  refreshEffectsTool();
}

// ─── Materials ────────────────────────────────────────────────────────────────
// What the next effect is made of. Pick-exactly-one, so ONE helper owns the value and the
// highlight. It never touches a picked effect: that is its popup's (setPickedMaterial).
function initMaterialPicker() {
  setMaterial(currentMaterial);   // the highlight starts where the value does
}

function setMaterial(m) {
  if (isPlayer || (m !== 'light' && !EFFECT_MATERIALS[m])) return;
  currentMaterial = m;
  if (typeof refreshMaterialButton === 'function') refreshMaterialButton();
  if (typeof refreshEffectsTool === 'function') refreshEffectsTool();   // the Effects button wears the material
  paneForward('material', { material: m });
}

// The picked shape's popup (effectPopup.js): that effect or light takes material `m`, a real edit to a stored shape with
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

// Reveal all and Hide all act on the whole map, every room included, through one path whoever asks:
// the bar's eyes (fogBar.js) and the hidden Scene control buttons. Undo and the transition ride along.
// In Auto sync the TV follows at once and nothing takes a reveal back from it, so Auto asks first; in Manual
// the TV waits for the push. Hide all takes no guard.
function revealAllMap() {
  const go = () => { if (!paneForward('reveal-all')) revealAllRooms(); };
  if (!autoSync) { go(); hintsRoomsAsk(); return; }
  confirmDialog({
    title: 'Reveal the whole map?',
    message: 'Updates are Auto, so the players see every room at once.',
    confirmLabel: 'Reveal all',
    onConfirm: () => { go(); hintsRoomsAsk(); },
    onCancel: hintsRoomsAsk,   // either answer shows the hint
  });
}
// Reveal outside rooms: the ground no room covers, every room as it is. Asks in Auto as Reveal all does.
function revealOutsideMap() {
  const go = () => { if (!paneForward('reveal-outside')) revealOutsideRooms(); };
  if (!autoSync) { go(); return; }
  confirmDialog({
    title: 'Reveal the map around the rooms?',
    message: 'Updates are Auto, so the players see the map around the rooms at once. Every room stays as it is.',
    confirmLabel: 'Reveal outside rooms',
    onConfirm: go,
  });
}
function hideAllMap() {
  if (paneForward('shroud-all')) return;
  shroudAllRooms();
}

function initToolbar() {
  // The scene list, the delete's undo, Recently deleted and Two maps wire themselves.
  sceneListInit();
  sceneDeleteInit();
  trashPanelInit();
  twoMapsInit();

  initDragDrop();

  document.getElementById('btn-reveal').onclick = () => pressFogTrio('reveal');
  document.getElementById('btn-half').onclick   = () => pressFogTrio('half');
  document.getElementById('btn-shroud').onclick = () => pressFogTrio('shroud');
  document.getElementById('btn-brush').onclick  = () => {
    if (shape === 'brush') { setShape('select'); return; }   // a second press puts it down
    if (placeMode === 'effects') effectsToolLeave();
    setShape('brush');
  };
  // In Effects mode the row has its own Select, and the bar's leaves the mode (effectsTool.js).
  document.getElementById('btn-select').onclick = () => { if (placeMode === 'effects' && !worldMapOpen) effectsToolLeave(); else setShape('select'); };
  document.getElementById('btn-door').onclick    = () => setShape('door');
  // On the scene bar the hidden Split button arms Ctrl with the Polygon (repairKeys.js); the world map
  // keeps Split as a tool of its own.
  document.getElementById('btn-cut').onclick     = () => {
    if (worldMapOpen) { setShape('cut'); return; }
    setShape(shapeMenuItems().indexOf('poly') >= 0 ? 'poly' : modeShape(placeMode));
    setShapeOp('split');
  };
  // The four shapes and the button that stands for them are shapeMenu.js's; it owns the flyout.
  // Pressing a lit repair disarms it, which is the only way back to 'new' now.
  document.getElementById('btn-op-join').onclick = () => setShapeOp(shapeOp === 'join' ? 'new' : 'join');
  document.getElementById('btn-op-trim').onclick = () => setShapeOp(shapeOp === 'trim' ? 'new' : 'trim');
  document.getElementById('btn-place-rooms').onclick   = () => setPlaceMode('rooms');
  document.getElementById('btn-place-effects').onclick = () => setPlaceMode('effects');
  document.getElementById('btn-help').onclick = () => toggleLegend();
  initMaterialPicker();
  setShapeOp(shapeOp);        // the highlight starts where the value does
  refreshPaintAvailability(); // Select is the tool at load, so half starts live
  refreshModeTools();
  document.getElementById('btn-snap').onclick = function() {
    snapToGrid = !snapToGrid;
    this.classList.toggle('active', snapToGrid);
    paneBroadcast('snap', { on: snapToGrid });
  };
  // Straight walls keeps its state across a restart; the previous release never reads the key.
  const axisBtn = document.getElementById('btn-axislock');
  try { axisLock = localStorage.getItem('evermist.straightWalls') === '1'; } catch (_) { /* storage off: starts off */ }
  axisBtn.classList.toggle('active', axisLock);
  axisBtn.onclick = function() {
    axisLock = !axisLock;
    this.classList.toggle('active', axisLock);
    try { localStorage.setItem('evermist.straightWalls', axisLock ? '1' : '0'); } catch (_) { /* kept for this run only */ }
    paneBroadcast('axislock', { on: axisLock });
  };

  uiSliderWire(document.getElementById('brush-size'), setBrushSize);
  uiNumberWire(document.getElementById('brush-size-num'), Object.assign({ get: () => brushSize, set: setBrushSize }, BRUSH_SIZE));

  document.getElementById('btn-fill-fog').onclick = hideAllMap;
  document.getElementById('btn-clear-fog').onclick = revealAllMap;

  // Draws the rooms from the floor plan the map came with. Enabled only where this scene
  // has one; refreshFloorPlanButton() owns that, on every scene switch.
  document.getElementById('btn-floorplan').onclick = () => {
    if (paneForward('floorplan')) return;
    drawStoredFloorPlan();
  };
  // The load row and the card's head pick a plan the same way; in two-map mode it goes to the column.
  const planInput = document.getElementById('cp-plan-input');
  document.getElementById('cp-src-plan').onclick = () => planInput.click();
  document.getElementById('cp-plan-head').onclick = () => planInput.click();
  planInput.onchange = () => {
    const f = planInput.files[0];
    planInput.value = '';
    if (paneForward('plan-file', { file: f })) return;
    loadPlanFile(f);
  };

  const gridBtn       = document.getElementById('btn-grid');
  const gridSizeInput = document.getElementById('grid-size');
  // ⚠ EVERY HANDLER BELOW ENDS IN commitGridChange() — render, Player push and scene save in one
  // call. A grid control ending any other way loses its value on the next scene switch.
  gridBtn.onclick = function(e) {
    e.stopPropagation();
    gridEnabled = !gridEnabled;
    this.classList.toggle('active', gridEnabled);
    commitGridChange();
  };
  gridSizeInput.oninput = e => {
    gridSize = parseInt(e.target.value);
    document.getElementById('grid-size-num').value = gridSize;
    commitGridChange();
  };
  // A typed size lands when the field is left, or each keystroke ("7" on the way to "70") reaches the TV; the
  // stepper's own input lands at once.
  const gridSizeTyped = e => {
    if (e.isTrusted) return;
    const v = Math.max(10, Math.min(400, parseInt(e.target.value) || 10));
    gridSize = v; gridSizeInput.value = v;
    commitGridChange();
  };
  document.getElementById('grid-size-num').oninput = gridSizeTyped;
  uiNumberWire(document.getElementById('grid-size-num'), { min: 10, max: 400, get: () => Math.round(gridSize), set: v => {
    gridSize = v; gridSizeInput.value = v;
    commitGridChange();
  } });
  // No offset FIELD any more - calibration sets the phase, and a typed number cannot be aimed.
  (['sq', 'hptop']).forEach(m => {
    document.getElementById('btn-grid-' + m).onclick = () => {
      gridMode = m === 'sq' ? 'square' : 'hex-pointy';
      document.querySelectorAll('.grid-mode-btn').forEach(b => b.classList.remove('active'));
      document.getElementById('btn-grid-' + m).classList.add('active');
      commitGridChange();
    };
  });
  document.getElementById('grid-color').oninput = e => {
    gridColor = e.target.value;
    commitGridChange();
  };
  uiSliderWire(document.getElementById('grid-opacity'), v => {
    gridOpacity = v / 100;
    document.getElementById('grid-opacity-num').value = v;
    commitGridChange();
  });
  document.getElementById('grid-opacity-num').oninput = e => {
    if (e.target.value.trim() === '') return;
    const v = Math.max(0, Math.min(100, parseInt(e.target.value) || 0));
    gridOpacity = v / 100; uiSliderSet(document.getElementById('grid-opacity'), v);
    commitGridChange();
  };
  uiNumberWire(document.getElementById('grid-opacity-num'), { min: 0, max: 100, get: () => Math.round(gridOpacity * 100), set: v => {
    gridOpacity = v / 100; uiSliderSet(document.getElementById('grid-opacity'), v);
    commitGridChange();
  } });
  document.getElementById('grid-thickness').oninput = e => {
    gridLineWidth = parseInt(e.target.value);
    commitGridChange();
  };
  document.getElementById('btn-grid-reset').onclick = () => {
    gridSize      = GRID_DEFAULT_SIZE;
    gridOffsetX   = 0;
    gridOffsetY   = 0;
    gridColor     = '#ffffff';
    gridOpacity   = 0.25;
    gridMode      = 'square';
    gridLineWidth = 1;
    gridLineStyle = 'solid';
    document.getElementById('grid-size').value          = GRID_DEFAULT_SIZE;
    document.getElementById('grid-size-num').value      = GRID_DEFAULT_SIZE;
    document.getElementById('grid-color').value         = '#ffffff';
    uiSliderSet(document.getElementById('grid-opacity'), 25);
    document.getElementById('grid-opacity-num').value   = 25;
    document.getElementById('grid-thickness').value     = 1;
    document.querySelectorAll('.grid-mode-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('btn-grid-sq').classList.add('active');
    commitGridChange();
  };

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
    const btn = document.getElementById('btn-auto-sync');
    btn.classList.toggle('active', autoSync);
    btn.textContent = autoSync ? 'Auto' : 'Manual';
    localStorage.setItem('evermist-auto-sync', autoSync ? '1' : '0');
  }
  document.getElementById('btn-auto-sync').onclick = () => setAutoSync(!autoSync);
  setAutoSync(localStorage.getItem('evermist-auto-sync') !== '0');

  initFogControls();

  document.getElementById('btn-fullscreen-player').onclick = () => {
    if (panesActive) { stageFullscreen(); return; }
    if (!playerWindow || playerWindow.closed) return;
    playerWindow.postMessage({ type: 'fullscreen' }, '*');
  };

  document.getElementById('btn-sync-view').onclick = () => {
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
  };

  window.addEventListener('message', e => {
    if (!playerWindow || e.source !== playerWindow) return;
    const msg = e.data;
    if (!msg) return;
    if (msg.type === 'PLAYER_READY' || msg.type === 'need-map') {
      if (msg.screenW && msg.screenH) {
        playerScreenW = msg.screenW;
        playerScreenH = msg.screenH;
        minimapRefreshAspect();
      }
      if (msg.scr) playerScreenInfo = msg.scr;
      // ⚠ BEFORE tvPlayerLoaded: a warm window's own fullscreen report was dropped before adoption, and a
      // stale value makes the wanted fullscreen skip and the controls read inverted.
      if (typeof msg.fullScreen === 'boolean' && msg.fullScreen !== playerIsFullscreen) {
        playerIsFullscreen = msg.fullScreen;
        if (typeof refreshPlayerControlUI === 'function') refreshPlayerControlUI();
      }
      if (typeof tvPlayerLoaded === 'function') tvPlayerLoaded();
      const replayed = onPlayerResyncRequest();
      // A need-map retry asks for the map alone: a picture re-sent with it cross-fades on the TV every 5 s.
      if (msg.type === 'need-map') return;
      // A replay carries the theme the TV last had; the live one waits for Send.
      if (!replayed) syncFogThemeToPlayer(true);
      tvOverlaysResend();
      companionSendToTv();
      return;
    }
    if (msg.type === 'PLAYER_SCREEN') {
      if (msg.screenW && msg.screenH) {
        playerScreenW = msg.screenW;
        playerScreenH = msg.screenH;
        minimapRefreshAspect();
      }
      if (msg.scr) playerScreenInfo = msg.scr;
      return;
    }
    if (msg.type === 'PLAYER_MODE') {
      if (msg.mode === 'freelook' && msg.mapCX != null) {
        minimapSyncFromPlayer(msg);
      }
      return;
    }
    if (msg.type === 'PLAYER_FULLSCREEN') {
      playerIsFullscreen = !!msg.fullScreen;
      if (typeof refreshPlayerControlUI === 'function') refreshPlayerControlUI();
      return;
    }
    if (msg.type === 'PLAYER_VIEW') {
      minimapSyncFromPlayer(msg);
    }
  });

  document.getElementById('btn-player').onclick = () => {
    // One Player screen serves both columns, so this button owns the shell rather than a column.
    if (panesActive) { toggleStageWindow(); return; }
    togglePlayerWindow();
  };

  // Under the splash, so the window answers the moment it shows and the TV opens warm.
  bootUnderSplash();

  // ⚠ WRAPPED, never assigned bare: a bare handler receives the click event, which lands in
  // sendToPlayer's fogOnly parameter and is truthy, so the button would send fog without the view.
  document.getElementById('btn-send').onclick = () => {
    if (paneForward('send')) return;
    sendToPlayerNow();
  };

  // The Room tab → roomCard.js.
  if (typeof initRoomPanel === 'function') initRoomPanel();
  initCornerField();
  initRoomSwitcher();   // the selected room's own clouds and door → roomSwitcher.js
  initPlayersView();    // hold H: the map as the TV shows it → playersView.js
  initRepairKeys();     // Shift, Alt and Ctrl while a shape is drawn → repairKeys.js
  if (!isPane) initFogBar();   // the bar, which a column does not show
  // A column builds the effects row too, hidden, for the palette its own effect popup opens.
  initEffectsRow();
  initEffectPopup();
  initEditRow();   // a column holds the edit's keys and reports its row (editRowPane.js)
  initEffectsTool();   // the Effects switch

  updateContextPanels(); // init: Select is the tool at load, so the strip starts blank

  // Tabbed Fog/Grid/Player control-panel UI (drives the wiring above). Runs after
  // all legacy controls are wired so its buttons can delegate to them.
  if (typeof initControlPanel === 'function') initControlPanel();
}
