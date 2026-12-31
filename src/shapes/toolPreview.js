'use strict';
// toolPreview.js — what a tool shows while it is still being used: the outline of the shape under the pointer, before anything
// is committed.

// A preview wears the colour of what it makes, the tone its room is outlined in once it is saved. A held key or an armed repair says
// itself, since it edits rooms already there; in Effects mode it is the material's, or the only thing saying where the next drag lands
// is a toolbar button the DM is not looking at.
function toolPreviewTone(mode) {
  const repair = repairShown();
  if (repair && (activePolygon || SHAPE_FAMILY.indexOf(shape) >= 0)) return repair;
  return placeMode === 'effects' ? effectPreviewEdge() : mode;
}

// The outline being clicked out. An open split path is that repair's, whatever key is down.
function drawActivePolyPreview(screenX, screenY) {
  const verts = activePolygon.vertices, cut = !!activePolygon.cut;
  if (!verts.length) return;
  let tip = null;
  if (screenX != null) {
    tip = { x: screenX, y: screenY };
    // With axis-lock on, preview where the click will land so the wall does not jump on release.
    // Gated on axisLock, so grid-snap-only drawing keeps its free-cursor preview.
    if (axisLock) {
      const m = axisLockDraw(snapVertex((screenX - panX) / zoom, (screenY - panY) / zoom));
      tip = viewPoint(m);
    }
  }
  // A cut path never closes, nor does the Pen's, which ends on a wall.
  const closes = !cut && !activePolygon.pen && verts.length >= 3 && POLY_CLOSE_RADIUS;
  kit.marks.path(verts.map(viewPoint), cut ? 'split' : toolPreviewTone(activePolygon.mode || tool), { tip, closes });
}
