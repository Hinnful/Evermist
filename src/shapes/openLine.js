'use strict';
// openLine.js — what the room editor shows of a picked road: an open line has no fill and no closing wall, so its chrome is the
// line itself, and in edit mode its corners and the selected corner's curve handles.

function drawOpenLineChrome(poly, isSelected, selectedVertIdx) {
  if (!isSelected) return;
  // Open for editing it shows whole; picked only, it shows as far as the place it enters.
  const pts = shapeEditMode ? wrSamples(poly) : worldRoadVisible(poly) || wrSamples(poly);
  kit.marks.line(pts.map(viewPoint), shapeEditMode);
  if (!shapeEditMode) return;
  poly.vertices.forEach((v, i) => { const p = viewPoint(v); kit.marks.corner(p.x, p.y, i === selectedVertIdx ? 'picked' : 'bare'); });
  drawHandleMarkers(poly);
}

// Curve handles, for the SELECTED vertex alone. Drawn last so a handle sitting over a wall or a
// neighbouring corner stays grabbable.
function drawHandleMarkers(poly) {
  for (const h of selectedHandlePoints(poly)) kit.marks.handle(viewPoint(h.anchor), viewPoint(h));
}
