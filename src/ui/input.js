'use strict';
// input.js — the tool in hand, and what the mouse, the wheel and the keys mean on the map. They are heard by the library (kit/mapHands.js),
// which tells them as facts; the order in which they are asked, and what each does, is here. initInput() runs once from index.html,
// after initToolbar and initPlayer.

// Where the pointer last was over the map, in client pixels; null once it leaves, so Q pings only what it is over.
let mapPointerClient = null;

function setShape(s) {
  if (isPlayer) return;
  paneBroadcast('shape', { shape: s });
  // Picking a tool is the DM asking for the map back, and it is the way out of calibration that
  // needs no button.
  if (gridCalArmed) armGridCalibration(false);
  shape = s;
  // ⚠ ONLY A SHAPE IS RECORDED. The Room tool reads this to decide both the glyph it wears
  // and what a press picks, so recording Brush, Door or Split makes those two disagree.
  if (SHAPE_FAMILY.indexOf(s) >= 0) {
    setModeShape(placeMode, s);
  }
  presetArmed = presetForShape(s);
  // ⚠ The Polygon tool and Cut both click their shape out through activePolygon, and a leftover
  // cut path closes as a room on the next Polygon click, so only its owner keeps it.
  if (s !== (activePolygon && activePolygon.cut ? 'cut' : 'poly')) activePolygon = null;
  if (s !== 'cut') splitPickedDisarm();
  // A Room tool picked while a room's edit is open keeps it: what it draws joins that room (commitClosedShape).
  if (s !== 'select' && !(SHAPE_FAMILY.indexOf(s) >= 0 && editedRoom())) leaveShapeEditMode();
  // Half is for shapes only: the Brush paints into a cleared-or-opaque fog, with no third value.
  if (s === 'brush' && tool === 'half') setPaintDirection('shroud');

  circleCenter = null;
  coneApex = null;
  kit.map.pointer(s === 'select' ? 'arrow' : (s === 'door' ? 'pointer' : 'crosshair'));
  // The Door tool shows the grid on its own (renderGrid), so picking or dropping it has to
  // repaint that layer. The cursor canvas below is a different one and would not carry it.
  gridDirty = true;
  scheduleRender();
  drawCursor(lastScreenX, lastScreenY);
  updateContextPanels();
  if (worldMapOpen) worldMapToolSync();   // the Campaign draws with this tool
}

function pickShapeByKey(s) {
  if (s === 'brush' && placeMode === 'effects') effectsToolLeave();   // as its button
  if (!shapeInMode(s, placeMode)) return;
  // The key of the tool in hand puts it down, as its button does.
  if (s === shape && s !== 'select') { if (shapeOp !== 'new') setShapeOp('new'); setShape('select'); } else setShape(s);
  reportPaneTool();
}

// ─── The mouse and the wheel ─────────────────────────────────────────────────

function _mapPress(e) {
  if (!mapOffscreen) return false;
  const raw = screenToMap(e.clientX, e.clientY);
  if (e.button === 1 && e.ctrlKey) { pingAt(raw.x, raw.y); return true; }
  // Alt on a shape under the Select tool drags a copy of it, and under a shape tool it cuts the
  // shape out of the rooms it touches (repairKeys.js); under any other tool it pans, as the
  // middle button always does.
  const altCopy = e.button === 0 && e.altKey && shape === 'select' && !gridCalArmed && selectGrabsAt(raw);
  const altPan = e.button === 0 && e.altKey && !altCopy && SHAPE_FAMILY.indexOf(shape) < 0 && !editRowPen();
  if (e.button === 1 || altPan) {
    isPanning = true;
    panStartX = e.clientX; panStartY = e.clientY;
    panStartPanX = panX;   panStartPanY = panY;
    boostRender(); // so the first frame of the drag is already at full rate
    return true;
  }
  if (e.button !== 0) return false;
  if (gridCalArmed) gridCalMouseDown(raw); else toolMouseDown(raw, e);
  return false;
}

function _mapMove(e) {
  if (!mapOffscreen) return;
  const v = clientToView(e.clientX, e.clientY);
  lastScreenX = v.x;
  lastScreenY = v.y;
  mapPointerClient = { x: e.clientX, y: e.clientY };
  // ⚠ Panning is checked BEFORE the hover repaint, and hands the overlay to the render clock
  // rather than painting here. Otherwise the hover paint fires on every pan event with stale
  // pan values, and the pan branch repaints a second time — two off-clock overlay repaints per
  // mouse event, which is what slides the room outlines against the map. Hover keeps its
  // inline paint so the brush ring tracks the pointer at full rate.
  if (isPanning) {
    const d = turnDelta(e.clientX - panStartX, e.clientY - panStartY);
    _mapViewTo(zoom, panStartPanX + d.x, panStartPanY + d.y);
    return;
  }
  drawCursor(lastScreenX, lastScreenY);
  const pos = screenToMap(e.clientX, e.clientY);
  if (gridCalArmed) gridCalMouseMove(pos); else toolMouseMove(pos, e, lastScreenX, lastScreenY);
}

function _mapViewTo(z, x, y) {
  zoom = z; panX = x; panY = y;
  kit.map.camera(zoom, panX, panY);
  viewportDirty = true;
  boostRender();                            // a pan re-arms the deadline each event; a wheel has no end event, the deadline is what ends it
  scheduleCursor(lastScreenX, lastScreenY); // schedules the render too
}

// A press let go over the map itself.
function _mapLift(e) {
  if (isPanning) { isPanning = false; return; }
  // Calibration releases in _mapEnd below, so a square dragged off the map's edge
  // still commits. Answering here too would commit it twice.
  if (gridCalArmed) return;
  toolMouseUp(screenToMap(e.clientX, e.clientY), e);
}

// The pointer off the map: the brush ring goes, and Q has nothing to ping.
// ⚠ NEITHER A STROKE NOR A PAN ENDS HERE, and lastMapX/lastMapY are kept so a drag that
// leaves the map and comes back is one continuous stroke. A drag follows the mouse BUTTON,
// and the toolbar floats over the map, so every stroke along the lower edge crosses it.
//
// Clearing isDrawing here also skips the ENTIRE release path, since toolWindowMouseUp() is
// gated on that flag: the fog stays in brushing mode and the reveal never reaches the Player.
function _mapLeft() {
  drawCursor(null, null);
  mapPointerClient = null;
}

// Every release, wherever the pointer is: a stroke, a shape and a pan alike.
function _mapEnd() {
  if (worldMapOpen) return;   // the Campaign releases its own drags
  if (gridCalArmed) gridCalMouseUp(); else toolWindowMouseUp();
  isPanning = false;
}

// A mouse wheel zooms in fixed steps; a pinch zooms in proportion; a two-finger scroll pans.
const _mapWheelTurn = wheelState();
let _mapSizeRest = 0;
function _mapWheel(e) {
  if (!mapOffscreen) return false;
  const kind = classifyWheel(e, _mapWheelTurn, e.timeStamp);
  // An armed preset takes the wheel for its sizes and keeps it at both ends, never reaching "by hand" and
  // never falling through to the zoom; a pinch (Ctrl+wheel) still zooms.
  if (presetArmed && kind !== 'pinch') {
    const r = wheelSteps(kind, e.deltaY, _mapSizeRest);
    _mapSizeRest = r.acc;
    for (let i = 0; i < Math.abs(r.steps); i++) stepPreset(r.steps > 0 ? 1 : -1, true);
    return true;
  }
  if (kind === 'touchpad') {
    const d = turnDelta(-e.deltaX, -e.deltaY);
    _mapViewTo(zoom, panX + d.x, panY + d.y);
    return true;
  }
  const z = Math.max(0.02, Math.min(20, zoom * wheelZoomFactor(kind, e.deltaY, ZOOM_FACTOR)));
  const { x: mx, y: my } = clientToView(e.clientX, e.clientY);
  _mapViewTo(z, mx - (mx - panX) * (z / zoom), my - (my - panY) * (z / zoom));
  return true;
}

function _mapDouble(e) {
  if (!mapOffscreen) return;
  // A cut path has no closing vertex to click, so the double-click IS its finish. The two
  // presses underneath it have already placed the last point.
  if (shape === 'cut' || (activePolygon && activePolygon.cut)) { commitCutPath(); return; }
  if (shape === 'poly' && activePolygon) { polyDblClick(); return; }
  if (shape !== 'select') return;
  const raw = screenToMap(e.clientX, e.clientY);
  if (!editRowDblClick(e)) selectDblClick(raw);
}

function initInput() {
  if (isPlayer) {
    kit.mapKeys(k => { if (k.code === 'KeyF') { if (window.electronAPI) window.electronAPI.toggleFullscreen(); else kit.fullscreen(); } });
    return;
  }
  kit.fieldsLetGo('notes-window');
  kit.mapHands({ press: _mapPress, move: _mapMove, lift: _mapLift, left: _mapLeft, end: _mapEnd, wheel: _mapWheel, double: _mapDouble,
    right: shapeContextMenuOpen,   // picks what is under the pointer and opens its menu (shapeContextMenu.js)
    drag: { on: () => !worldMapOpen && selectDragWrote(), cancel: selectDragCancel } });
  kit.mapEsc(_mapEsc, () => !worldMapOpen);
  kit.mapKeys(_mapKey);
}

// ─── The keys ─────────────────────────────────────────────────────────────────
// ⚠ k.code, THE PHYSICAL KEY - never k.key, which is the character a layout produced. Each answers true for a key it took.

function _mapKey(k) {
  // The Campaign covers this scene, so none of its keys may reach it (worldMap.js catches them first).
  if (worldMapOpen) return false;
  // Two maps: while the selected column's edit is open, its keys go to that column (editRowPane.js).
  if (paneEditRowKey(k)) return true;
  // Figma's boolean keys on the picked. ⚠ RETURNS, so KeyS never sends the map to the TV and KeyE never toggles Effects.
  if (k.altKey && k.shiftKey && EDIT_ALT_SHIFT[k.code]) {
    if (!paneEditRowSend('op', { op: EDIT_ALT_SHIFT[k.code] })) booleanOnPicked(EDIT_ALT_SHIFT[k.code]);
    return true;
  }
  // ⚠ RETURNS WHATEVER THE KEY WAS, or Ctrl+C picks the Cone and Ctrl+R the Rectangle.
  if (k.ctrlKey || k.metaKey) return _mapKeyCtrl(k);
  // Enter finishes a piece drawn into the open edit, else opens the picked shape's edit and closes it (editRow.js).
  // ⚠ A FOCUSED CONTROL KEEPS ITS KEY: a dock or bar button pressed by Enter must press, not open an edit.
  if (k.code === 'Enter' || k.code === 'NumpadEnter') return k.ground && (editPieceEnter() || editRowEnter());
  const act = _MAP_KEYS[k.code];
  if (act) return act(k) === true;
  // A tool's own letter, from its row (TOOL_KEYS, tools.js).
  // ⚠ A KEY FOR A SHAPE THIS MODE DOES NOT OFFER DOES NOTHING - no switch, no fallback, no
  // message, because the bar carries no button for it either. Reveal and Shroud have no key
  // at all: a bare letter means a tool.
  const letter = /^Key([A-Z])$/.exec(k.code);
  if (letter && TOOL_KEYS[letter[1]] && !k.repeat) pickShapeByKey(TOOL_KEYS[letter[1]]);
  return false;
}

function _mapKeyCtrl(k) {
  const back = k.code === 'KeyZ' && !k.shiftKey, forth = k.code === 'KeyY' || (k.code === 'KeyZ' && k.shiftKey);
  if (back || forth) {
    // ⚠ NOT MID-DRAG: undo would pop the drag's own step and the live drag would then write onto the restored room
    // with no step of its own. The key is dropped; the drag lands and the next Ctrl+Z takes it back.
    // With two maps the history is the selected column's; the DM window has none of its own.
    if (!isDrawing && !selectDragging() && !paneForward(back ? 'undo' : 'redo')) { if (back) undo(); else redo(); }
    return true;
  }
  const act = _MAP_KEYS_CTRL[k.code];
  if (act) act();
  return !!act;
}

// Figma's keys, on the shapes (shapeClipboard.js). A field in use keeps its own, so Ctrl+C still copies text out of a name.
const _MAP_KEYS_CTRL = {
  KeyC: () => copySelectedShape(),
  KeyV: () => pasteShapeAtCursor(),
  KeyD: () => duplicateSelectedShape(),
  KeyX: () => cutSelectedShape(),
  KeyF: () => _mapAsk('pane-search-key', searchOpen),   // a column has no search of its own: the DM window opens it (panes.js)
};

// What the DM window alone does, or keeps in step for both columns, asked of it from inside one.
function _mapAsk(type, run) { if (isPane) paneTellShell({ type }); else run(); }

// With two maps the Player is the selected column's, as for the Send button.
function _mapSend() { if (!paneForward('send')) sendToPlayerNow(); return true; }

const _MAP_KEYS = {
  KeyV: () => { if (!editRowSelectKey()) pickShapeByKey('select'); },
  KeyE: k => { if (!k.repeat) effectsToolToggle(); },
  KeyN: () => _mapAsk('pane-snap-key', snapToggle),
  KeyM: () => _mapAsk('pane-world-key', worldMapToggle),
  KeyG: () => { gridSet({ gridEnabled: !gridEnabled }); },
  // The touchpad's ping: Ctrl+middle-click has no button there.
  KeyQ: () => {
    if (!mapOffscreen || !mapPointerClient) return;
    const m = screenToMap(mapPointerClient.x, mapPointerClient.y);
    pingAt(m.x, m.y);
  },
  KeyL: () => _mapAsk('pane-labels-key', toggleRoomLabels),
  KeyF: () => { if (mapOffscreen) { fitToScreen(); viewportDirty = true; scheduleRender(); } },
  Delete: () => { if (!editPieceBackspace()) deleteSelectedPart(); },
  Backspace: () => _MAP_KEYS.Delete(),   // a MacBook's delete key
  KeyT: () => { if (selectedPolygonId != null) toggleSelectedPolygon(); },
  BracketLeft: () => _mapStep(-1),
  BracketRight: () => _mapStep(1),
  KeyS: k => (k.shiftKey ? _mapSend() : false),
  // Space is the live Send at the table, so it must mean one thing wherever the keys are. A
  // button or a slider keeps them after a press and Space would press it again, so they go back to the map first.
  Space: () => { kit.buttonLetsGo(); return _mapSend(); },
  Slash: k => { if (k.shiftKey) _mapAsk('pane-help-key', toggleLegend); },
};
function _mapStep(way) { if (!stepPresetKey(way) && !effectPopupStep(way)) setBrushSize(brushSize + way * 10); }

// ─── Esc on the map ──────────────────────────────────────────────────────────

// Each answers true when it put something down; which goes first is escape.js's list.
const _mapEsc = {
  calibration: () => gridCalArmed && (armGridCalibration(false), true),
  picture: () => galleryTakeDown(),
  size: () => dropPreset(),
  column: e => !!paneEditRow() && paneEditRowSend('key', { code: e.code, shift: e.shiftKey }),
  drawing() {
    if (!activePolygon || _splitPicked()) return false;
    activePolygon = null;
    drawCursor(null, null);
    return true;
  },
  // Door is a tool the room's switcher armed, and Esc ends it before it drops the room. A Split on the picked ends whole,
  // line and limit, so no later line cuts past the pick.
  armed() {
    const split = _splitPicked();
    if (shape !== 'door' && !split) return false;
    setShape('select');
    reportPaneTool();
    return true;
  },
  pick: e => (paneSelectedRoom() ? paneKeySend(e) : escapeShapeSelection()),
  tool() {
    if (shapeOp === 'new' && shape === 'select') return false;
    if (shapeOp !== 'new') setShapeOp('new');
    if (shape !== 'select') setShape('select');
    reportPaneTool();
    return true;
  },
  mode: () => placeMode === 'effects' && (effectsToolLeave(), true),
  window: () => kit.closeTopWindow(),
};
const _splitPicked = () => shape === 'cut' && !!cutOnlyIds;
