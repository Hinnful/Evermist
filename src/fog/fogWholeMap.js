'use strict';
// fogWholeMap.js — the fog edits that act on the whole map: Reveal all, Hide all and Reveal outside rooms, each one
// undo step with the crossfade and the auto sync.

// Resets only the hand-painted brush layer; polygons are preserved and re-applied.

function _wholeMapAs(mode) {
  kit.fog.base(mode === 'reveal');
  polygons.forEach(p => { p.mode = mode; });
  rebuildFogFromPolygons();
  // Otherwise the room card's fog pill lies about the fog until the next repaint.
  refreshRoomPanel();
}
function revealAllFog() { _wholeMapAs('reveal'); }
function shroudAllFog() { _wholeMapAs('shroud'); }

// Reveal outside rooms: the brush layer clears and every room keeps its mode.
function revealOutsideFog() {
  kit.fog.base(true);
  rebuildFogFromPolygons();
  refreshRoomPanel();
}

// Reveal All and Shroud All as the DM presses them: the whole edit, not just the canvas fill.
function revealAllRooms() { _wholeMapFog(revealAllFog); }
function shroudAllRooms() { _wholeMapFog(shroudAllFog); }
function revealOutsideRooms() { if (polygons.length) _wholeMapFog(revealOutsideFog); }

function _wholeMapFog(fill) {
  if (!kit.fog.has()) return;
  pushUndo();
  activePolygon = null; clearShapeSelection();
  fill();
  startFogTransition();
  rebuildFogEffect();
  fogDirty = true;
  scheduleRender();
  scheduleAutoSync(true);
}
