'use strict';
// render.js — what the map is made of on this page, its frame (the dirty-flag dispatcher, the layers' size) and the marks over it

// ─── The library's map ────────────────────────────────────────────────────────
// What it reads of the open map whenever it draws: one record filled again at each asking, so a frame makes no garbage.
const _mapFacts = {};
function mapFacts() {
  const f = _mapFacts;
  f.x = panX; f.y = panY; f.zoom = zoom;
  f.w = mapWidth; f.h = mapHeight;
  f.cell = gridSize;
  f.screen = displayInfo;
  f.players = playersViewOn;
  f.drawing = isDrawing;
  return f;
}
// Asked for once a tick, by the drift alone.
Object.defineProperty(_mapFacts, 'rise', { get: () => !!fogThemeRecord(fogTheme).rise });
function mapChanged(what) {
  if (what === 'all') viewportDirty = true;
  else if (what === 'fog') fogDirty = true;
  else if (what === 'grid') gridDirty = true;
  scheduleRender();
}

function initMap() {
  kit.map.on('canvas-container', {
    names: { view: 'pixi-canvas', grid: 'grid-canvas', marks: 'cursor-canvas', dim: 'dm-switch-veil', shade: 'dm-shade', cover: 'scene-fade', empty: 'landing' },
    tv: isPlayer, facts: mapFacts, changed: mapChanged,
    told: line => _diagAppend(line === 'startVideoLoop' ? line + ' ' + _diagWhat() : line),
  });
  kit.map.start({
    rate: APP_MAX_FPS, frame: pumpDirtyRender,
    // No WebGL at all: the splash says why and stays (main.js, which hears only the DM window), and the start stops there.
    failed() {
      if (window.electronAPI && window.electronAPI.bootFailed) {
        window.electronAPI.bootFailed({
          title: t('This computer can\'t draw the map'),
          text: t('Update the graphics driver. On a virtual machine, turn on 3D acceleration.'),
          button: t('Close'),
        });
      }
    },
  });
  kit.fog.look({ base: fogBaseColor, tint: fogTintColor, strength: FOG_TINT_ALPHA });
  if (!isPlayer) kit.effects.warm.compiled(tvWarmEffectKind);   // the TV's window takes each one from the GPU's cache
}

// ─── Canvas sizing ────────────────────────────────────────────────────────────
function syncSize() {
  const { w, h } = mapAreaSize();
  kit.map.seat(seatTurn, w, h);
  kit.map.fit(w, h);
}

// ─── Rendering — split into per-layer functions ───────────────────────────────

// ⚠ This loop RIDES THE LIBRARY'S TICKER, never its own requestAnimationFrame. pumpDirtyRender runs
// just before the picture is presented (kit.map.start), which is what makes the frame cap safe.
// doRender paints the flat layers AND moves the camera, and the map's picture appears
// at the next present. Two independently-throttled loops share an interval but not a phase, so the
// 2D layers lead the map by most of a frame and the grid slides against it during a pan.
//
// ⚠ The cap lives on the ticker (APP_MAX_FPS). Never add a second gate here: a throttle on top of
// a throttle is the phase problem this replaced.
let _lastRenderTs   = -Infinity;
let _playerFast     = false;   // the Player's ticker is at APP_TRANSITION_FPS
let _rafFallbackId  = null;

function scheduleRender() {
  if (renderScheduled) return;
  renderScheduled = true;
  // No ticker to ride yet (pre-init) or the renderer was torn down — fall back to rAF
  // so an early render is never silently dropped.
  if (!kit.map.running() && _rafFallbackId == null) {
    _rafFallbackId = kit.nextFrame(_rafFallbackTick);
  }
}

// ─── Render boost ─────────────────────────────────────────────────────────────
// Lift the frame cap for the length of a DM viewport gesture. boostRender() may be called as often
// as the gesture likes, and nothing has to call a matching stop.
//
// DM-only: the Player runs a TV, where the sync path and not the frame rate is the limit.
function boostRender() {
  if (isPlayer) return;
  renderBoostUntil = performance.now() + RENDER_BOOST_MS;
  kit.map.rate(0);
}

function endRenderBoost() {
  renderBoostUntil = 0;
  kit.map.rate(APP_MAX_FPS);
}

// Called by the PixiJS ticker every allowed frame, just before the stage is presented. The ticker
// runs whether or not anything is dirty, so an expired boost is noticed here with no timer.
function pumpDirtyRender() {
  if (renderBoostUntil && performance.now() >= renderBoostUntil) endRenderBoost();
  // What moves by itself is drawn on every tick, never by the dirty flags: the effects, the weather, the lights.
  if (!isPlayer) weatherTick();
  kit.lights.held(lightInHand());
  kit.map.step();
  // ⚠ The TV's fog pass is drawn every frame, so its uniforms must be too: fogAnimTick dirties the fog at
  // ~15 fps on an animated map, and a reveal, the cover and the theme effects then step at that rate.
  if (isPlayer && kit.tv.fog.ready()) { fogDirty = true; renderScheduled = true; }
  // The TV runs at 60 only while a fog change or the cover moves, and drops back when the last ends.
  if (isPlayer) {
    const fast = kit.tv.fog.changing() || fogCoverRafId !== null;
    if (fast !== _playerFast) { _playerFast = fast; kit.map.rate(fast ? APP_TRANSITION_FPS : APP_MAX_FPS); }
  }
  if (renderScheduled) doRender(); // doRender clears renderScheduled
}

function _rafFallbackTick(ts) {
  _rafFallbackId = null;
  if (kit.map.running()) return;       // ticker has taken over; it will pick this up
  if (ts - _lastRenderTs < APP_FRAME_MS) {
    _rafFallbackId = kit.nextFrame(_rafFallbackTick); // defer, never drop
    return;
  }
  _lastRenderTs = ts;
  doRender();
}

// Request an overlay repaint on the shared clock instead of painting inline.
//
// ⚠ THE VIEWPORT GESTURES MUST USE THIS, NOT drawCursor() DIRECTLY. A pan handler runs once per
// mouse event while every other layer is capped, so painting inline puts the outlines, labels and
// room card on a different clock from the map. It also walks every polygon and lays out every
// label, delaying the rAF callbacks the capped layers depend on.
//
// The non-gesture callers still call drawCursor() directly: they fire on discrete edits.
let _cursorX = null, _cursorY = null;

function scheduleCursor(screenX, screenY) {
  _cursorX = screenX;
  _cursorY = screenY;
  cursorDirty = true;
  scheduleRender();
}

function getViewportSize() { return kit.map.view(); }

function calcViewport() {
  const { w: vpW, h: vpH } = getViewportSize();
  return calcViewportRect(panX, panY, zoom, mapWidth, mapHeight, vpW, vpH);
}

function doRender() {
  renderScheduled = false;
  flushBrushOps();
  if (!isPlayer && isDrawing && fogPainting) kit.fog.live();

  // Ahead of the early returns so the flag always clears — drawCursor() guards the no-map case.
  if (cursorDirty) drawCursor(_cursorX, _cursorY);
  if (!isPlayer && typeof refreshRoomSwitcher === 'function') refreshRoomSwitcher();   // selection, tool and view changes need no mouse move
  if (!isPlayer && typeof refreshEditRow === 'function') refreshEditRow();
  if (!isPlayer && typeof refreshEffectPopup === 'function') refreshEffectPopup();

  // ⚠ AHEAD OF THE NO-MAP RETURN. In two-map mode this window holds no map at all and the
  // preview draws a COLUMN's, so below the return it froze on its last paint - a drag moved the
  // Player and the picture never moved with it.
  if (!isPlayer && minimapDirty) drawMinimap();

  if (!kit.film.shown() && !mapOffscreen && !kit.map.hasPicture()) return;

  const vp = calcViewport();
  if (!kit.film.shown() && vp.srcW <= 0 && vp.srcH <= 0) return;

  kit.film.place();

  // In Player view the grid lives on the map canvas, so any grid change needs
  // a full map redraw rather than just the grid layer.
  if (isPlayer && gridDirty) viewportDirty = true;

  if (viewportDirty) {
    kit.map.camera(zoom, panX, panY);
    if (isPlayer) renderPlayerGrid(vp);
    if (isPlayer) renderFog();
    renderGrid(vp);
    viewportDirty = fogDirty = gridDirty = false;
    if (!isPlayer) minimapDirty = true;
  } else {
    if (fogDirty)  { if (isPlayer) renderFog(); fogDirty = false; if (!isPlayer) minimapDirty = true; }
    if (gridDirty) { renderGrid(vp); gridDirty = false; if (!isPlayer) minimapDirty = true; }
  }

}

// ─── Cursor overlay ───────────────────────────────────────────────────────────
// Doors outline throughout Rooms mode, dimmed unless their own tool is picked, or a room gives no
// sign it has any. That tool also ticks each wall at its cell boundaries — the only way a diagonal
// wall's cells are predictable, since it has no world grid to read.
const DOOR_TICK_MIN_PX = 8;   // screen px per grid cell, below which the wall ticks are dropped

function drawDoorHandles(active) {
  const cell = doorCellForGrid(gridSize, gridMode);
  const size = doorSizeForCell(cell, doorWidthPct, doorDepthPct);
  if (!(size.width > 0)) return;
  const square = gridMode === 'square', at = p => ({ x: p.x * zoom + panX, y: p.y * zoom + panY });

  // ⚠ One tick per cell per wall: at the grid's smallest size on a big map that is tens of
  // thousands of segments on every mouse move, and a smear rather than a guide. The grid's own lines
  // stop at 4px for the same reason, so the grid itself is already gone by here.
  if (active && gridSize * zoom >= DOOR_TICK_MIN_PX) {
    kit.marks.ticks(add => {
      for (const poly of polygons) {
        if (poly.vertices.length < 3) continue;
        for (let e = 0, edges = flatVertexCount(poly); e < edges; e++) {
          const b = doorCellBounds(poly, e, cell, gridOffsetX, gridOffsetY, square);
          if (!b) continue;
          const f = b.frame, tick = 6 / zoom;
          for (const a of b.at) {
            const px = f.a.x + f.ux * a, py = f.a.y + f.uy * a;
            add((px - f.n.x * tick) * zoom + panX, (py - f.n.y * tick) * zoom + panY, (px + f.n.x * tick) * zoom + panX, (py + f.n.y * tick) * zoom + panY);
          }
        }
      }
    });
  }

  kit.marks.doors(add => {
    for (const poly of polygons) {
      for (const d of poly.doors || []) {
        const c = doorNotchCorners(poly, d, size.width, size.depth, size.depth);
        if (c) add([at(c.innerL), at(c.outerL), at(c.outerR), at(c.innerR)]);
      }
    }
  }, active);
}

function drawCursor(screenX, screenY) {
  // Any direct paint satisfies a pending scheduleCursor(), so a discrete caller cannot be undone
  // by a stale scheduled repaint a tick later.
  cursorDirty = false;
  _cursorX = screenX;
  _cursorY = screenY;
  if (worldMapOpen) { worldMapDrawOverlay(); return; }

  kit.marks.clear(seatTurn);
  if (!mapOffscreen && !kit.film.isOpen()) return;

  // BOTH lists are outlined, so the DM sees a fire while drawing the room around it, but only the
  // list the placement mode names can be SELECTED. The other is DIMMED, so it stops offering
  // handles it would refuse.
  const roomsLive = placeMode === 'rooms', fxLive = placeMode === 'effects';
  // Every other record of a picked room draws held: the other picks and the main's own pieces.
  const extras = new Set(roomPickRecords(activeShapeList(), pickedIds()).filter(s => s.id !== selectedPolygonId));
  for (const poly of polygons) {
    const isSel = roomsLive && poly.id === selectedPolygonId;
    drawPolyOutline(poly, isSel, isSel ? selectedVertexIndex : -1, !roomsLive, extras.has(poly));
  }
  // Player-side guard: effects DO cross to the Player, and its view carries no editing chrome.
  if (!isPlayer) {
    for (const e of effects) {
      const isSel = fxLive && e.id === selectedPolygonId;
      drawPolyOutline(e, isSel, isSel ? selectedVertexIndex : -1, !fxLive, extras.has(e));
    }
  }
  // The editing outlines are Effects mode's alone, so a room whose light has the same shape is
  // never mistaken for it.
  if (!isPlayer && fxLive && !lightsHidden) {
    for (const l of lightShapes) {
      // Only the picked light is drawn at full strength; the rest wait, dimmed.
      const isSel = l.id === selectedPolygonId;
      drawPolyOutline(l, isSel, isSel ? selectedVertexIndex : -1, !isSel && !extras.has(l), extras.has(l));
    }
  }
  // The bounding box, above every outline and below the labels. It draws only where there is one
  // to draw, so an edit-mode selection reaches it and paints nothing.
  if (!isPlayer && selectedPolygonId != null) {
    const sel = activeShapeList().find(s => s.id === selectedPolygonId);
    if (sel && sel === boxedShape()) { drawShapeBox(sel); drawCornerCircles(sel); }
  }
  // Editing chrome, never sent to the Player; the notch itself is fog and reads the same on both
  // screens. Effects mode has no doors to show.
  if (!isPlayer && roomsLive) drawDoorHandles(shape === 'door');
  drawDoorGhost(screenX, screenY);
  // Second pass, so labels paint above every outline rather than under the next room's.
  // roomPanel.js loads after this file, hence the guards.
  if (typeof drawRoomLabels === 'function') drawRoomLabels();
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
  if (typeof refreshRoomSwitcher === 'function') refreshRoomSwitcher();
  if (typeof refreshEditRow === 'function') refreshEditRow();
  if (typeof refreshEffectPopup === 'function') refreshEffectPopup();

  // Calibration owns the map's mouse, so its square and magnifier replace every cursor shape below
  // rather than sharing the canvas with them.
  if (gridCalArmed) { drawGridCalibration(); return; }

  drawRepairTag(screenX, screenY);   // repairKeys.js: the repair in force, by the pointer
  drawEditPenMarker(screenX, screenY);   // editRow.js: the wall point the Pen's next click takes
  if (activePolygon && activePolygon.vertices.length > 0) {
    drawActivePolyPreview(screenX, screenY);
    return; // skip other cursor shapes while drawing polygon
  }

  if (screenX == null) return;
  if (presetArmed) { drawPresetPreview(screenX, screenY); return; }
  const row = TOOLS[shape];
  if (row && row.preview) row.preview(screenX, screenY, toolPreviewTone(tool));   // the tool's own outline (tools.js)
}
