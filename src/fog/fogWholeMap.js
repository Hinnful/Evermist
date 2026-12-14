'use strict';
// fogWholeMap.js — the fog edits that act on the whole map: Reveal all, Hide all and Reveal outside rooms, each one
// undo step with the crossfade and the auto sync, and the scratch mask Reveal outside rooms' hover preview reads.

// Resets only the hand-painted brush layer; polygons are preserved and re-applied.

function revealAllFog() {
  if (!baseFogCtx) return;
  baseFogCtx.clearRect(0, 0, baseFogCanvas.width, baseFogCanvas.height);
  if (typeof polygons !== 'undefined') polygons.forEach(p => { p.mode = 'reveal'; });
  rebuildFogFromPolygons();
  // Otherwise the room card's fog pill lies about the fog until the next repaint.
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
}

function shroudAllFog() {
  if (!baseFogCtx) return;
  baseFogCtx.fillStyle = '#1a1a2e';
  baseFogCtx.fillRect(0, 0, baseFogCanvas.width, baseFogCanvas.height);
  if (typeof polygons !== 'undefined') polygons.forEach(p => { p.mode = 'shroud'; });
  rebuildFogFromPolygons();
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
}

// Reveal outside rooms: the brush layer clears and every room keeps its mode.
function revealOutsideFog() {
  if (!baseFogCtx) return;
  baseFogCtx.clearRect(0, 0, baseFogCanvas.width, baseFogCanvas.height);
  rebuildFogFromPolygons();
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
}

// Reveal All and Shroud All as the DM presses them: the whole edit, not just the canvas fill.
function revealAllRooms() { _wholeMapFog(revealAllFog); }
function shroudAllRooms() { _wholeMapFog(shroudAllFog); }
function revealOutsideRooms() { if (polygons.length) _wholeMapFog(revealOutsideFog); }

// What Reveal outside rooms would leave, as the display mask, for its hover preview (fogPreview.js). It paints
// scratch canvases only: the fog, the brush layer and the last build's record stay as they are.
let _fogOutData = null, _fogOutBlur = null;
function fogOutsideMask() {
  if (!fogDataCanvas) return null;
  const w = fogDataCanvas.width, h = fogDataCanvas.height;
  if (!_fogOutData || _fogOutData.width !== w || _fogOutData.height !== h) {
    _fogOutData = document.createElement('canvas'); _fogOutData.width = w; _fogOutData.height = h;
    _fogOutBlur = document.createElement('canvas'); _fogOutBlur.width = w; _fogOutBlur.height = h;
  }
  const c = _fogOutData.getContext('2d', FOG_CTX_OPTS);
  c.clearRect(0, 0, w, h);
  for (let i = polygons.length - 1; i >= 0; i--) applyPolygonToFog(polygons[i], c);
  for (const poly of polygons) applyDoorsToFog(poly, c);
  _blurFogInto(_fogOutData, _fogOutBlur.getContext('2d'));
  return _fogOutBlur;
}

function _wholeMapFog(fill) {
  if (!fogDataCtx) return;
  pushUndo();
  activePolygon = null; clearShapeSelection();
  fill();
  startFogTransition();
  rebuildFogEffect();
  fogDirty = true;
  scheduleRender();
  scheduleAutoSync(true);
}
