'use strict';
// cornerRound.js — rounding a picked shape's corners by hand, Figma's way. A focused shape shows a
// circle in every corner while the pointer is on it; edit mode shows the picked corner's alone.

const CORNER_INSET_PX = 20, CORNER_HIT_PX = 8, CORNER_MIN_SHAPE_PX = 70;

let cornerHover = false;   // the pointer is over the focused shape
let cornerHot = -1;        // flat index of the circle under the pointer
let cornerAlt = false;
let cornerDrag = null;
let cornerField = null;

function _cornerAt(poly, flat) {
  const ref = flatVertexRef(poly, flat);
  if (!ref) return null;
  const rings = polyRings(poly);
  let offset = 0;
  for (let r = 0; r < ref.ring; r++) offset += rings[r].length;
  const verts = rings[ref.ring];
  const h = cornerHandle(verts, poly.handles, offset, ref.i, cornerRadiusAt(poly, flat), CORNER_INSET_PX / zoom, !!poly.open);
  return h && { ...h, flat, v: verts[ref.i] };
}

function cornerCircles(poly) {
  if (isPlayer || shape !== 'select' || !poly) return [];
  const b = getPolyBBox(poly.vertices);
  // A line is long and thin, so it is its longer side that must be big enough to hold a circle.
  const span = poly.open ? Math.max(b.maxX - b.minX, b.maxY - b.minY) : Math.min(b.maxX - b.minX, b.maxY - b.minY);
  if (span * zoom < CORNER_MIN_SHAPE_PX) return [];
  let flats;
  if (shapeEditMode) {
    if (selectedVertexIndex < 0) return [];
    flats = [selectedVertexIndex];
  } else if (cornerDrag && cornerDrag.solo) {
    flats = [cornerDrag.flat];
  } else if (cornerDrag || cornerHover || cornerField) {
    flats = poly.vertices.map((_, i) => i);
  } else {
    return [];
  }
  return flats.map(f => _cornerAt(poly, f)).filter(Boolean);
}

function _cornerHitAt(poly, p) {
  const r = CORNER_HIT_PX / zoom;
  return cornerCircles(poly).find(h => Math.hypot(p.x - h.x, p.y - h.y) <= r) || null;
}

const _cornerAlong = (h, p) => (p.x - h.v.x) * h.dir.x + (p.y - h.v.y) * h.dir.y;

function drawCornerCircles(poly) {
  const cs = cornerCircles(poly);
  const solo = shapeEditMode || (cornerDrag ? cornerDrag.solo : cornerAlt);
  for (const h of cs) {
    const s = toScreen(h.x, h.y);
    const lit = !!cornerDrag || (cornerHot >= 0 && (!solo || cornerHot === h.flat));
    kit.marks.rounder(s.sx, s.sy, lit && (solo ? 'one' : 'all'));
  }
  const held = cornerDrag && cs.find(h => h.flat === cornerDrag.flat);
  if (held) {
    // Below and right of the circle as the DM sees it, whichever way the seat turns the map.
    const s = toScreen(held.x, held.y), d = turnDelta(40, 20);
    kit.marks.measure(s.sx + d.x, s.sy + d.y, Math.round(cornerRadiusAt(poly, held.flat)) + ' px', cornerDrag.solo ? 'cornerOne' : 'cornerAll');
  }
  _cornerPlaceField(poly);
}

// From selectHoverCursor: tracks the pointer over the focused shape and answers a cursor over a circle.
// A line has no inside, so its circles show while the pointer is near it or on one of them.
function _cornerHoverOnLine(poly, pos) {
  if (wrNearest(wrSamples(poly), pos).d < 24 / zoom) return true;
  const was = cornerHover;
  cornerHover = true;
  const on = !!_cornerHitAt(poly, pos);
  cornerHover = was;
  return on;
}

function cornerRoundHover(poly, pos, e) {
  const was = [cornerHover, cornerHot, cornerAlt].join();
  cornerHover = !!poly && !shapeEditMode && (poly.open ? _cornerHoverOnLine(poly, pos) : pointInShape(pos.x, pos.y, poly));
  cornerAlt = !!(e && e.altKey);
  const h = poly ? _cornerHitAt(poly, pos) : null;
  cornerHot = h ? h.flat : -1;
  if ([cornerHover, cornerHot, cornerAlt].join() !== was) drawCursor(lastScreenX, lastScreenY);
  return h ? 'pointer' : null;
}

function cornerRoundDown(poly, raw, e) {
  if (cornerField) cornerFieldClose();
  cornerAlt = !!(e && e.altKey);
  const h = poly ? _cornerHitAt(poly, raw) : null;
  if (!h) return false;
  cornerDrag = {
    flat: h.flat, solo: shapeEditMode || !!(e && e.altKey), h,
    r0: Math.min(cornerRadiusAt(poly, h.flat), h.maxR), along0: _cornerAlong(h, raw), wrote: false,
  };
  return true;
}

function cornerRoundMove(poly, pos) {
  if (!cornerDrag) return false;
  const d = cornerDrag;
  if (poly) {
    const r = cornerDragRadius(d.h, d.r0, _cornerAlong(d.h, pos) - d.along0);
    if (d.wrote || r !== d.r0) {
      if (!d.wrote) { pushUndo(); d.wrote = true; }
      _cornerWrite(poly, d.solo ? [d.flat] : null, r);
    }
  }
  drawCursor(lastScreenX, lastScreenY);
  return true;
}

function cornerRoundUp() {
  if (!cornerDrag) return false;
  const wrote = cornerDrag.wrote;
  cornerDrag = null;
  if (wrote) persistShapeEdit();
  drawCursor(lastScreenX, lastScreenY);
  return true;
}

function cornerRoundDragging() { return !!cornerDrag; }
function cornerRoundWrote() { return !!cornerDrag && cornerDrag.wrote; }

// `flats` null writes every corner.
function _cornerWrite(poly, flats, r) {
  if (flats) {
    const n = flatVertexCount(poly);
    editCornerRadii(poly, rs => { while (rs.length < n) rs.push(null); for (const f of flats) rs[f] = r; });
  } else {
    setAllCornerRadii(poly, r);
  }
  shapeGeometryChanged();
  fogDirty = true;
  scheduleRender();
}

// ─── The number field ─────────────────────────────────────────────────────────
// A double-click on a circle opens it. Its two presses already ran through cornerRoundDown, which wrote nothing.
let _cornerNum = null, _cornerShown = { one: false, value: '', ph: '' };

function initCornerField() {
  _cornerNum = kit.onMap('corner-field', {
    show: () => kit.mapNumber({ name: 'corner-field-num', icon: _cornerShown.one ? 'cornerOne' : 'cornerAll', part: _cornerShown.one, unit: 'px',
      value: _cornerShown.value, ph: _cornerShown.ph, act: 'leave', does: { type: 'typed' } }),
    acts: { typed: (at, { value }) => _cornerFieldInput(value), leave: cornerFieldClose },
    stand: () => _cornerPlaceField(_cornerFieldPoly()),
  });
  kit.map.left(() => {
    if (!cornerHover && cornerHot < 0) return;
    cornerHover = false; cornerHot = -1;
    drawCursor(lastScreenX, lastScreenY);
  });
}

function cornerRoundDblClick(poly, raw) {
  const h = poly ? _cornerHitAt(poly, raw) : null;
  if (!h) return false;
  const one = shapeEditMode || cornerAlt;
  const flats = one ? [h.flat] : null;
  const all = Array.from({ length: flatVertexCount(poly) }, (_, i) => i);
  const vals = new Set((flats || all).map(f => cornerRadiusAt(poly, f)));
  cornerField = { id: poly.id, flat: h.flat, flats, pushed: false };
  _cornerShown = vals.size === 1 ? { one, value: [...vals][0], ph: '' } : { one, value: '', ph: t('Mixed') };
  _cornerNum.open(() => _cornerFieldAt);
  kit.set('corner-field-num', { value: _cornerShown.value });   // over what was typed there last
  kit.keysTo('corner-field-num', true);
  return true;
}

let _cornerFieldAt = null;   // the circle it was placed beside: it grows from there and goes back into it
function _cornerPlaceField(poly) {
  if (!cornerField) return;
  if (!poly || poly.id !== cornerField.id) { cornerFieldClose(); return; }
  const h = _cornerAt(poly, cornerField.flat);
  if (!h) return;
  // On the far side of the circle from its corner, so the corner's own dot stays in sight.
  const s = toScreen(h.x, h.y), v = toScreen(h.v.x, h.v.y);
  _cornerFieldAt = viewToClient(s.sx, s.sy);
  _cornerNum.off(_cornerFieldAt, viewToClient(v.sx, v.sy), 10);
}

function _cornerFieldPoly() {
  return cornerField ? activeShapeList().find(s => s.id === cornerField.id) || null : null;
}

function _cornerFieldInput(typed) {
  const digits = typed.replace(/[^0-9]/g, '');
  kit.set('corner-field-num', { value: digits });
  const poly = _cornerFieldPoly();
  if (!poly || digits === '') return;
  if (!cornerField.pushed) { pushUndo(); cornerField.pushed = true; }
  _cornerWrite(poly, cornerField.flats, parseInt(digits, 10));
  drawCursor(lastScreenX, lastScreenY);
}

// What was typed is on the corner already; leaving the field saves it.
function cornerFieldClose() {
  if (!cornerField) return;
  const f = cornerField, poly = _cornerFieldPoly();
  cornerField = null;
  _cornerNum.shut(_cornerFieldAt);
  if (poly && f.pushed) persistShapeEdit();
  drawCursor(lastScreenX, lastScreenY);
}
