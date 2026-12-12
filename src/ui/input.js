'use strict';
// DM mouse and wheel handlers, keyboard shortcuts, shape-tool helpers, and the legend toggle.
// The top-level helpers stay global so toolbar.js can call them. initInput() runs once from
// index.html, after initToolbar and initPlayer.

// ─── Shape tool helpers ───────────────────────────────────────────────────────

let legendVisible = false;
// Where the pointer last was over the map, in client pixels; null once it leaves, so Q pings only what it is over.
let mapPointerClient = null;

// The options row above the toolbar, which carries ONLY what the picked tool uses: the fog clouds and
// the brush size over the Brush; over a shape the clouds in Fog mode, then Snap and Straight walls; in
// Effects mode the shape well, the material and size, then the same two; the door's fields while Door is
// armed; while an edit is open, the edit row alone (editRow.js). Select shows no row otherwise, except in
// Effects mode, whose row stays up with every tool. ONE function owns every visibility decision, called
// from setShape, setShapeOp, setPlaceMode and editRow.js.
function updateContextPanels() {
  const show = (id, on) => {
    const el = document.getElementById(id);
    if (el) el.style.display = on ? 'flex' : 'none';
  };
  // Calibration owns the map's mouse, so the picked tool's options are replaced rather than shown
  // beside it - a strip offering brush size while a drag sets the grid describes nothing. Its own
  // count rides the map in #gridcal-hud, not this row.
  const cal    = gridCalArmed;
  const edit   = editRowOpen();   // an open edit owns the row, Effects mode's included
  const closed = SHAPE_FAMILY.indexOf(shape) >= 0;
  const brush  = !cal && placeMode === 'rooms' && shape === 'brush';
  const fx     = !cal && !edit && placeMode === 'effects' && !worldMapOpen;   // the mode owns the row, whatever tool is in hand
  const door   = !cal && shape === 'door';
  const aids   = !cal && (edit || (!fx && (closed || shape === 'cut')));   // the Effects row has no Snap or Straight walls
  const clouds = !cal && placeMode === 'rooms' && (closed || shape === 'brush');
  const row = document.getElementById('context-row');
  const want = !!(brush || fx || door || aids);
  // ⚠ A LEAVING ROW KEEPS THE CONTROLS IT HAD UNTIL IT HAS GONE: emptied at once, it shrank to a sliver on its way down
  // and the mode frame drew round the sliver. The motion's end empties it.
  const hold = !!row && !want && (row._ctxShown === true || row._ctxLeaving);
  if (!hold) {
    show('wa-mode', clouds);
    show('panel-brush-bottom', brush);
    show('div-brush', brush);
    show('edit-row', edit);
    show('div-er-done', edit);
    show('er-done-grp', edit);
    show('div-aids', aids && (clouds || edit));
    show('fx-aids', aids);
    refreshFogBar();
    show('fx-shapes', fx);
    show('div-fx-shapes', fx);
    show('ctx-effects', fx);
    show('ctx-presets', fx && !!effectsSizeKind());
    refreshPresetRow();
    show('ctx-door', door);
  }
  // ⚠ visibility, NEVER display. A hidden box keeps its place, so the bar below does not jump up
  // by this strip's height every time the DM picks Select and drop back on the next shape.
  if (row) {
    // It rises out of the toolbar and goes back into it (design-system.md, "Motion", bar). The first call only sets it.
    const first = row._ctxShown === undefined;
    if (want !== row._ctxShown) {
      row._ctxShown = want;
      if (want) { row._ctxLeaving = false; row.style.visibility = ''; if (!first) motionShow(row, 'bar'); }
      else if (first) row.style.visibility = 'hidden';
      else {
        row._ctxLeaving = true;
        motionHide(row, 'bar', { done: () => {
          row._ctxLeaving = false;
          if (!row._ctxShown) { row.style.visibility = 'hidden'; updateContextPanels(); }
        } });
      }
    }
    refreshModeFrame(edit ? 'edit' : fx ? 'fx' : null);   // the row's blue or magenta frame (modeFrame.js)
  }
  const cellLabel = document.getElementById('door-cell-label');
  if (cellLabel) cellLabel.textContent = Math.round(gridSize);
}

function setShape(s) {
  if (isPlayer) return;
  paneBroadcast('shape', { shape: s });
  // Picking a tool is the DM asking for the map back, and it is the way out of calibration that
  // needs no button.
  if (gridCalArmed) armGridCalibration(false);
  shape = s;
  // ⚠ ONLY A SHAPE IS RECORDED. The shape button reads this to decide both the glyph it wears
  // and what a left click picks, so recording Brush, Door or Split makes those two disagree.
  if (SHAPE_FAMILY.indexOf(s) >= 0) {
    setModeShape(placeMode, s);
  }
  presetArmed = presetForShape(s);
  TOOL_BUTTONS.forEach(sh => {   // tools.js
    const el = document.getElementById('btn-' + sh);
    if (el) el.classList.toggle('active', sh === s);
  });
  refreshShapeButton();   // the one shape button wears whichever of the four is picked
  refreshEffectsTool();   // and the Effects tool is lit while a shape of its own is in hand
  // ⚠ The Polygon tool and Cut both click their shape out through activePolygon, and a leftover
  // cut path closes as a room on the next Polygon click, so only its owner keeps it.
  if (s !== (activePolygon && activePolygon.cut ? 'cut' : 'poly')) activePolygon = null;
  if (s !== 'cut') splitPickedDisarm();
  // A Room tool picked while a room's edit is open keeps it: what it draws joins that room (commitClosedShape).
  if (s !== 'select' && !(SHAPE_FAMILY.indexOf(s) >= 0 && editedRoom())) leaveShapeEditMode();
  refreshPaintAvailability(); // half is shape-tools only; the brush can't paint it

  circleCenter = null;
  coneApex = null;
  container.style.cursor = cursorFor(s === 'select' ? 'arrow' : (s === 'door' ? 'pointer' : 'crosshair'));
  // The Door tool shows the grid on its own (renderGrid), so picking or dropping it has to
  // repaint that layer. The cursor canvas below is a different one and would not carry it.
  gridDirty = true;
  scheduleRender();
  drawCursor(lastScreenX, lastScreenY);
  updateContextPanels();
  if (worldMapOpen) worldMapToolSync();   // the world map draws with this tool
}

function pickShapeByKey(s) {
  if (shapeInMode(s, placeMode)) setShape(s);
}

function toggleLegend() {
  legendVisible = !legendVisible;
  const root = document.getElementById('shortcut-legend'), veil = document.getElementById('legend-backdrop');
  const win = document.getElementById('legend-win'), btn = document.getElementById('btn-help');
  const show = on => () => { root.style.display = on ? '' : 'none'; veil.style.display = on ? '' : 'none'; };
  if (legendVisible) motionShow(win, 'window', { from: btn, veil, reveal: show(true) });
  else { aboutLicencesClose(); motionHide(win, 'window', { from: btn, glow: true, veil, done: show(false) }); }
}

// ─── Input registration ───────────────────────────────────────────────────────

function initInput() {
  if (!isPlayer) {
    // ⚠ WHOLE DOCUMENT, CAPTURE PHASE. A focused field swallows every map shortcut below, so a
    // click anywhere outside it hands focus back, not just one on the map. Capture because the
    // fields stop this bubbling, and it puts their commit ahead of the clicked control.
    document.addEventListener('mousedown', (e) => {
      const focused = document.activeElement;
      if (!focused || (focused.tagName !== 'INPUT' && focused.tagName !== 'TEXTAREA' && !focused.isContentEditable)) return;
      // A list that answers the field it hangs off (the fight's name suggestions) keeps its focus.
      if (focused.contains(e.target) || e.target.closest('[data-keeps-focus]')) return;
      focused.blur();
    }, true);

    container.addEventListener('mousedown', (e) => {
      if (!mapOffscreen) return;
      const raw = screenToMap(e.clientX, e.clientY);
      if (e.button === 1 && e.ctrlKey) { e.preventDefault(); pingAt(raw.x, raw.y); return; }
      // Alt on a shape under the Select tool drags a copy of it, and under a shape tool it cuts the
      // shape out of the rooms it touches (repairKeys.js); under any other tool it pans, as the
      // middle button always does.
      const altCopy = e.button === 0 && e.altKey && shape === 'select' && !gridCalArmed &&
                      selectGrabsAt(raw);
      const altPan = e.button === 0 && e.altKey && !altCopy && SHAPE_FAMILY.indexOf(shape) < 0 && !editRowPen();
      if (e.button === 1 || altPan) {
        isPanning = true;
        panStartX = e.clientX; panStartY = e.clientY;
        panStartPanX = panX;   panStartPanY = panY;
        boostRender(); // so the first frame of the drag is already at full rate
        e.preventDefault(); return;
      }
      if (e.button !== 0) return;
      if (gridCalArmed) { gridCalMouseDown(raw); return; }
      toolMouseDown(raw, e);
    });

    container.addEventListener('mousemove', (e) => {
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
        panX = panStartPanX + d.x;
        panY = panStartPanY + d.y;
        pixiSetViewport(zoom, panX, panY);
        viewportDirty = true;
        boostRender();                            // re-arms the deadline each event
        scheduleCursor(lastScreenX, lastScreenY); // schedules the render too
        return;
      }
      drawCursor(lastScreenX, lastScreenY);
      const pos = screenToMap(e.clientX, e.clientY);
      if (gridCalArmed) { gridCalMouseMove(pos); return; }
      toolMouseMove(pos, e, lastScreenX, lastScreenY);
    });

    container.addEventListener('mouseup', (e) => {
      if (isPanning) { isPanning = false; return; }
      // Calibration releases on the WINDOW handler below, so a square dragged off the map's edge
      // still commits. Answering here too would commit it twice.
      if (gridCalArmed) return;
      const pos = screenToMap(e.clientX, e.clientY);
      toolMouseUp(pos, e);
    });

    container.addEventListener('mouseleave', () => {
      // The brush ring goes: the cursor is no longer over the map.
      drawCursor(null, null);
      mapPointerClient = null;
      // ⚠ NEITHER A STROKE NOR A PAN ENDS HERE, and lastMapX/lastMapY are kept so a drag that
      // leaves the map and comes back is one continuous stroke. A drag follows the mouse BUTTON,
      // and the bottom toolbar floats over the map, so every stroke along the lower edge crosses it.
      //
      // Clearing isDrawing here also skips the ENTIRE release path, since toolWindowMouseUp() is
      // gated on that flag: the fog stays in brushing mode and the reveal never reaches the Player.
      //
      // The window mouseup owns every release — a stroke, a shape and a pan alike.
    });

    window.addEventListener('mouseup', () => {
      if (worldMapOpen) return;   // the world map releases its own drags
      if (gridCalArmed) { gridCalMouseUp(); if (isPanning) isPanning = false; return; }
      toolWindowMouseUp();
      if (isPanning) { isPanning = false; }
    });

    // A mouse wheel zooms in fixed steps; a pinch zooms in proportion; a two-finger scroll pans.
    const wheelSt = wheelState();
    let sizeAcc = 0;
    container.addEventListener('wheel', (e) => {
      if (!mapOffscreen) return;
      e.preventDefault();
      const kind = classifyWheel(e, wheelSt, e.timeStamp);
      // An armed preset takes the wheel for its sizes and keeps it at both ends, never reaching "by hand" and
      // never falling through to the zoom; a pinch (Ctrl+wheel) still zooms.
      if (presetArmed && kind !== 'pinch') {
        const r = wheelSteps(kind, e.deltaY, sizeAcc);
        sizeAcc = r.acc;
        for (let i = 0; i < Math.abs(r.steps); i++) stepPreset(r.steps > 0 ? 1 : -1, true);
        return;
      }
      if (kind === 'touchpad') {
        const d = turnDelta(-e.deltaX, -e.deltaY);
        panX += d.x;
        panY += d.y;
        pixiSetViewport(zoom, panX, panY);
        viewportDirty = true;
        boostRender();
        scheduleCursor(lastScreenX, lastScreenY);
        return;
      }
      const factor = wheelZoomFactor(kind, e.deltaY, ZOOM_FACTOR);
      const newZoom = Math.max(0.02, Math.min(20, zoom * factor));
      const { x: mx, y: my } = clientToView(e.clientX, e.clientY);
      panX = mx - (mx - panX) * (newZoom / zoom);
      panY = my - (my - panY) * (newZoom / zoom);
      zoom = newZoom;
      pixiSetViewport(zoom, panX, panY);
      viewportDirty = true;
      boostRender();                            // a wheel zoom has no end event —
      scheduleCursor(lastScreenX, lastScreenY); // the deadline is what ends it
    }, { passive: false });

    // A right-click picks the room, effect or light under the pointer and opens its menu (shapeContextMenu.js).
    container.addEventListener('contextmenu', shapeContextMenuOpen);
    initShapeContextMenu();

    container.addEventListener('dblclick', (e) => {
      if (!mapOffscreen) return;
      // A cut path has no closing vertex to click, so the double-click IS its finish. The two
      // mousedowns underneath it have already placed the last point.
      if (shape === 'cut' || (activePolygon && activePolygon.cut)) { commitCutPath(); return; }
      if (shape !== 'select') return;
      const raw = screenToMap(e.clientX, e.clientY);
      if (editRowDblClick(e)) return;
      selectDblClick(raw);
    });

    document.getElementById('legend-backdrop').addEventListener('click', () => {
      if (legendVisible) toggleLegend();
    });
    document.getElementById('legend-close').addEventListener('click', () => {
      if (legendVisible) toggleLegend();
    });
  }

  // ⚠ e.code, THE PHYSICAL KEY - never e.key, which is the character a layout produced.
  document.addEventListener('keydown', e => {
    // A FOCUSED FIELD OWNS ITS OWN UNDO, so it takes every key including the modifiers. A slider or
    // a tick box is no field: it has no undo and no use for letters, so keys still reach the map.
    const tg = e.target;
    if ((tg.tagName === 'INPUT' && !/^(range|checkbox|radio|button|color)$/.test(tg.type)) || tg.tagName === 'TEXTAREA' || tg.isContentEditable) return;
    if (isPlayer) {
      if (e.code === 'KeyF') {
        if (window.electronAPI) window.electronAPI.toggleFullscreen();
        else document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      }
      return;
    }
    // The world map covers this scene, so none of its keys may reach it (worldMap.js catches them first).
    if (worldMapOpen) return;
    // Ahead of the shape shortcuts: while calibration holds the map, Escape means leave it.
    if (gridCalArmed && e.code === 'Escape') { e.preventDefault(); armGridCalibration(false); return; }
    // Two maps: while the selected column's edit is open, its keys go to that column (editRowPane.js).
    if (e.code !== 'Escape' && paneEditRowKey(e)) { e.preventDefault(); return; }
    // Figma's boolean keys on the picked, by the physical key so a Russian layout works. ⚠ RETURNS, so
    // KeyS never sends the map to the TV and KeyE never toggles Effects.
    if (e.altKey && e.shiftKey && EDIT_ALT_SHIFT[e.code]) {
      e.preventDefault();
      if (!paneEditRowSend('op', { op: EDIT_ALT_SHIFT[e.code] })) booleanOnPicked(EDIT_ALT_SHIFT[e.code]);
      return;
    }
    // ⚠ RETURNS WHATEVER THE KEY WAS, or Ctrl+C picks the Cone and Ctrl+R the Rectangle.
    if (e.ctrlKey || e.metaKey) {
      // ⚠ NOT MID-DRAG: undo would pop the drag's own step and the live drag would then write onto the restored room
      // with no step of its own. The key is dropped; the drag lands and the next Ctrl+Z takes it back.
      if ((e.code === 'KeyZ' || e.code === 'KeyY') && (isDrawing || selectDragging())) { e.preventDefault(); return; }
      // With two maps the history is the selected column's; the DM window has none of its own.
      if (e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); if (!paneForward('undo')) undo(); }
      else if (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey)) { e.preventDefault(); if (!paneForward('redo')) redo(); }
      // Figma's keys, on the shapes → shapeClipboard.js. A focused field returned above, so
      // Ctrl+C still copies text out of the name and description.
      else if (e.code === 'KeyC') { e.preventDefault(); copySelectedShape(); }
      else if (e.code === 'KeyV') { e.preventDefault(); pasteShapeAtCursor(); }
      else if (e.code === 'KeyD') { e.preventDefault(); duplicateSelectedShape(); }
      else if (e.code === 'KeyX') { e.preventDefault(); cutSelectedShape(); }
      // A column has no search of its own: the DM window opens it (panes.js).
      else if (e.code === 'KeyF' && !e.target.isContentEditable) {
        e.preventDefault();
        if (isPane && parent !== window) parent.postMessage({ type: 'pane-search-key', pane: paneId }, '*');
        else searchOpen();
      }
      return;
    }
    // Enter finishes a piece drawn into the open edit, else opens the picked shape's edit and closes it (editRow.js).
    // ⚠ A FOCUSED CONTROL KEEPS ITS KEY: a dock or bar button pressed by Enter must press, not open an edit.
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      const control = tg !== container && tg.matches && tg.matches('button, input, select, textarea, a[href], [tabindex], [role="button"]');
      if (!control && (tg === document || tg === document.body || container.contains(tg)) && (editPieceEnter() || editRowEnter())) e.preventDefault();
      return;
    }
    switch (e.code) {
      // ⚠ A KEY FOR A SHAPE THIS MODE DOES NOT OFFER DOES NOTHING - no switch, no fallback, no
      // message, because the bar carries no button for it either. Reveal and Shroud have no key
      // at all: a bare letter means a tool.
      case 'KeyV': if (!editRowSelectKey()) setShape('select'); break;
      case 'KeyE': effectsToolToggle(); break;
      case 'KeyN': document.getElementById('btn-snap').click(); break;
      case 'KeyM':
        if (isPane && parent !== window) parent.postMessage({ type: 'pane-world-key', pane: paneId }, '*');
        else if (!isPane) worldMapToggle();
        break;
      case 'KeyG': document.getElementById('btn-grid').click(); break;
      // The touchpad's ping: Ctrl+middle-click has no button there.
      case 'KeyQ':
        if (mapOffscreen && mapPointerClient) {
          const m = screenToMap(mapPointerClient.x, mapPointerClient.y);
          pingAt(m.x, m.y);
        }
        break;
      // In a column, L asks the DM window, which keeps the eye and both columns in step.
      case 'KeyL':
        if (isPane && parent !== window) parent.postMessage({ type: 'pane-labels-key', pane: paneId }, '*');
        else if (typeof toggleRoomLabels === 'function') toggleRoomLabels();
        break;
      case 'KeyF': if (mapOffscreen) { fitToScreen(); viewportDirty = true; scheduleRender(); } break;
      case 'Delete':
      case 'Backspace':   // a MacBook's delete key
        if (!editPieceBackspace()) deleteSelectedPart();
        break;
      // One press drops one thing, most local first, then puts the bar back to rest - an armed
      // Merge, Trim or Cut has no other way out from the keyboard.
      case 'Escape':
        if (legendVisible) { toggleLegend(); break; }
        if (galleryTakeDown()) break;
        if (dropPreset()) break;
        if (paneEditRowKey(e)) { e.preventDefault(); break; }
        // Door is a tool the room's switcher armed, and Esc ends it before it drops the room.
        if (shape === 'door') { setShape('select'); break; }
        // A Split on the picked ends whole, line and limit, so no later line cuts past the pick.
        if (shape === 'cut' && cutOnlyIds) { setShape('select'); reportPaneTool(); break; }
        if (activePolygon) {
          activePolygon = null;
          drawCursor(null, null);
        } else if (escapeShapeSelection()) {
          // one level per press, handled in shapeSelect.js
        } else {
          const hadOp = shapeOp !== 'new';
          if (hadOp) setShapeOp('new');
          if (shape !== 'select') setShape('select');
          else if (placeMode === 'effects' && !hadOp) effectsToolLeave();   // Select in hand: the next Esc leaves the mode
        }
        break;
      case 'KeyT':
        if (selectedPolygonId != null) toggleSelectedPolygon();
        break;
      case 'BracketLeft':  if (stepPresetKey(-1)) break;
                brushSize = Math.max(5, brushSize - 10);
                document.getElementById('brush-size').value = brushSize;
                document.getElementById('brush-size-label').textContent = brushSize;
                paneBroadcast('brush-size', { size: brushSize }); break;
      case 'BracketRight': if (stepPresetKey(1)) break;
                brushSize = Math.min(300, brushSize + 10);
                document.getElementById('brush-size').value = brushSize;
                document.getElementById('brush-size-label').textContent = brushSize;
                paneBroadcast('brush-size', { size: brushSize }); break;
      // With two maps the Player is the selected column's, as for the Send button.
      case 'KeyS': if (e.shiftKey) { e.preventDefault(); if (!paneForward('send')) sendToPlayerNow(); } break;
      // Space is the live Send at the table, so it must mean one thing wherever focus sits. A
      // toolbar button or a slider keeps focus after a click and Space would press it again, so hand
      // focus back to the map first.
      case 'Space':
        e.preventDefault();
        if (document.activeElement && /^(BUTTON|INPUT)$/.test(document.activeElement.tagName)) {
          document.activeElement.blur();
        }
        if (!paneForward('send')) sendToPlayerNow();
        break;
      case 'Slash': if (e.shiftKey) toggleLegend(); break;
      // A tool's own letter, from its row (TOOL_KEYS, tools.js).
      default: {
        const letter = /^Key([A-Z])$/.exec(e.code);
        if (letter && TOOL_KEYS[letter[1]]) pickShapeByKey(TOOL_KEYS[letter[1]]);
      }
    }
  });
}
