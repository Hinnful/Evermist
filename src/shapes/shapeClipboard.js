'use strict';

// Copy, paste and duplicate for rooms, effects and holes. Figma's keys, and its rule that a paste
// lands under the pointer.
// ⚠ THE CLIPBOARD OUTLIVES A SCENE SWITCH - copying a guard post between floors is the case that
// asked for this, so it is a module variable and never anything a scene carries.
// ⚠ ONE CLIPBOARD FOR BOTH COLUMNS AND THE SINGLE MAP: a column's copy goes up to the DM window (panes.js), which
// keeps the latest and hands it to the other column; a paste goes to the column under the pointer.
// ⚠ IT REMEMBERS WHICH LIST IT CAME FROM. A paste goes back to that list even from the other
// placement mode, so an effect pasted in Rooms mode lands among the effects and is drawn faint.

let shapeClip = null;

function _clipList(name) { return shapeListNamed(name); }

function _clipStep() { return gridSize > 0 ? gridSize : 70; }

// A paste the mouse never moved over falls back to the middle of the view.
function _clipDropPoint() {
  const area = mapAreaSize();
  const sx = lastScreenX != null ? lastScreenX : area.w / 2;
  const sy = lastScreenY != null ? lastScreenY : area.h / 2;
  return { x: (sx - panX) / zoom, y: (sy - panY) / zoom };
}

// ⚠ THE FLATTENED OUTLINE: a centre off the anchors sits away from the shape the DM sees.
function _clipCentre(poly, hole) {
  const b = boxFromPoints(boxOutlinePoints(poly, hole));
  return b ? boxCentre(b) : null;
}

// Several shapes are aimed by the middle of the box round all of them, so they land as they sat.
function _clipShapesCentre(polys) {
  const pts = [].concat(...polys.map(p => boxOutlinePoints(p, -1) || []));
  const b = boxFromPoints(pts);
  return b ? boxCentre(b) : null;
}

// A hole's slice of the flat-indexed arrays, rebased to zero for laying down in another shape.
// ⚠ EVERY ENTRY COPIED: a handle object shared with the clipboard lets one edit reach both.
function _clipSlice(arr, from, count) {
  if (!arr) return null;
  const out = [];
  let held = false;
  for (let k = 0; k < count; k++) {
    const v = arr[from + k];
    if (v) held = true;
    out.push(v ? { ...v } : null);
  }
  return held ? out : null;
}

// ⚠ copyShapeRings SPREADS THE RECORD, so the rings are its own and the flat arrays are not: one
// clip pasted twice would put the same cornerRadii array in two live shapes.
function _clipDetach(out) {
  if (out.cornerRadii) out.cornerRadii = out.cornerRadii.slice();
  if (out.handles) out.handles = out.handles.map(h => h ? { ...h } : null);
  if (out.doors) out.doors = out.doors.map(d => ({ ...d }));
  if (out.pictures) out.pictures = out.pictures.slice();
  return out;
}

// The commit paths in tools.js read placeMode, and a paste may land in the OTHER list.
function _clipCommit(listName, toShroud) {
  if (listName !== 'rooms') {
    shapeListChanged(listName);
    scheduleAutoSync();
    scheduleAutoSave();
    scheduleRender();
    return;
  }
  rebuildFogFromPolygons();
  startFogTransition();
  rebuildFogEffect();
  fogDirty = true;
  scheduleRender();
  scheduleAutoSync();
}

// ⚠ THE OUTER RING ALONE, never pointInShape: that XORs the holes out, so a pillar dropped beside
// an existing pillar would find no room under the pointer and paste nothing. Rooms pick as a click does.
function _clipShapeUnder(listName, x, y) {
  const list = _clipList(listName);
  const holds = poly => poly.vertices && poly.vertices.length >= 3 &&
    pointInPolygon(x, y, poly.handles ? flattenRing(poly.vertices, poly.handles, 0) : poly.vertices);
  if (listName === 'rooms') return roomsAt(list, x, y, holds)[0] || null;
  for (let i = list.length - 1; i >= 0; i--) if (holds(list[i])) return list[i];
  return null;
}

// Handles are OFFSETS, radii lengths and a door a fraction along its wall: all three ride a move.
// ⚠ A COPY OF A ROOM STILL ON THE MAP DROPS ITS uid: placed in front of the original, it would keep the uid at the
// next save and the original would reach the other computer as a new room. A cut's paste keeps it.
function _clipMoved(clip, src, dx, dy) {
  const out = _clipDetach(copyShapeRings(src));
  if (_clipList(clip.list).some(s => s.uid && s.uid === out.uid)) delete out.uid;
  out.vertices = out.vertices.map(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
  if (out.holes) out.holes = out.holes.map(h => h.map(v => ({ ...v, x: v.x + dx, y: v.y + dy })));
  return out;
}

// A copied room keeps its pieces: a head whose uid stayed with the original (_clipMoved) takes a new one, and its
// copied pieces follow it.
function _clipRelink(srcs, added) {
  srcs.forEach((src, i) => {
    if (!src.uid || added[i].uid || !added.some(a => a.pieceOf === src.uid)) return;
    added[i].uid = esRandomUid();
    for (const a of added) if (a.pieceOf === src.uid) a.pieceOf = added[i].uid;
  });
}

function _clipRingMoved(ring, dx, dy) {
  return ring.map(v => ({ ...v, x: v.x + dx, y: v.y + dy }));
}

// ─── Copy ─────────────────────────────────────────────────────────────────────

// A hole is read whenever one is picked, at either of its two levels; otherwise every picked shape, the main first.
function _clipRead() {
  const poly = findActiveShape();
  if (!poly) return null;
  const listName = placeMode;
  const holes = polyHoleRings(poly);
  if (shapeEditMode && selectedHoleIndex >= 0 && holes[selectedHoleIndex]) {
    const hi = selectedHoleIndex;
    const { from, count } = boxFlatRange(poly, hi);
    return {
      list: listName,
      kind: 'hole',
      centre: _clipCentre(poly, hi),
      ring: holes[hi].map(v => ({ ...v })),
      cornerRadii: _clipSlice(poly.cornerRadii, from, count),
      handles: _clipSlice(poly.handles, from, count),
      doors: (poly.doors || []).filter(d => d.edge >= from && d.edge < from + count)
                               .map(d => ({ ...d, edge: d.edge - from })),
    };
  }
  const polys = roomPickRecords(activeShapeList(), pickedIds());
  const shapes = polys.map(p => { const c = _clipDetach(copyShapeRings(p)); delete c.id; return c; });
  // The bytes ride along: a paste into another scene finds none of its own.
  return { list: listName, kind: 'shape', centre: _clipShapesCentre(polys), shapes,
           pictures: picturesReferenced(shapes, pictureBlobs) };
}

function copySelectedShape() {
  const clip = _clipRead();
  if (!clip || !clip.centre) return false;
  shapeClip = clip;
  if (isPane && parent !== window) parent.postMessage({ type: 'pane-clip', pane: paneId, clip }, '*');
  return true;
}

// The latest copy, from the DM window: another column's, or the single map's on a column's first load.
function clipboardTake(clip) { shapeClip = clip || null; }
function clipboardHeld() { return shapeClip; }

// Whether the pointer is over this column's page: a key goes to the column that holds the focus, and a paste belongs
// to the one under the pointer.
let _clipPointerIn = false;
function initClipboardPointer() {
  if (!isPane) return;
  document.addEventListener('mousemove', () => { _clipPointerIn = true; }, true);
  document.documentElement.addEventListener('mouseleave', () => { _clipPointerIn = false; });
}

// ─── Paste ────────────────────────────────────────────────────────────────────

// ⚠ APPENDED, never spliced in: a hole added at the end takes flat indices past every one the
// shape already holds, so no corner radius, curve or door moves onto another wall.
function clipAddHole(poly, ring, clip) {
  editHoles(poly, hs => { hs.push(ring); });
  const hi = polyHoleRings(poly).length - 1;
  const { from, count } = boxFlatRange(poly, hi);
  const total = flatVertexCount(poly);
  if (clip.cornerRadii || poly.cornerRadii) {
    editCornerRadii(poly, r => {
      while (r.length < total) r.push(null);
      for (let k = 0; k < count; k++) r[from + k] = clip.cornerRadii ? clip.cornerRadii[k] : null;
    });
  }
  if (clip.handles || poly.handles) {
    editHandles(poly, hs => {
      while (hs.length < total) hs.push(null);
      for (let k = 0; k < count; k++) hs[from + k] = clip.handles ? clip.handles[k] : null;
    });
  }
  if (clip.doors && clip.doors.length) {
    poly.doors = (poly.doors || []).concat(clip.doors.map(d => ({ ...d, edge: d.edge + from })));
  }
  return hi;
}

// The one path a clipped record takes to a live one. `into` names the shape a hole must land in;
// a paste leaves it out and takes whatever sits under the pointer.
function _clipDrop(clip, dx, dy, into) {
  if (clip.kind === 'hole') {
    const ring = _clipRingMoved(clip.ring, dx, dy);
    // ⚠ AIMED BY THE FLATTENED CENTRE, which is what the DM points at, then held to the rule a
    // DRAG obeys: a hole placed where a drag would refuse to leave it is the state to avoid.
    const poly = into || _clipShapeUnder(clip.list, clip.centre.x + dx, clip.centre.y + dy);
    if (!poly || !holeStaysOnRoom(poly, ring)) return false;
    pushUndo();
    const hi = clipAddHole(poly, ring, clip);
    if (clip.list === placeMode) {
      selectedPolygonId = poly.id; extraPickedIds = []; pickSetReset();
      shapeEditMode = true;
      holeEditMode = false;
      selectedVertexIndex = -1;
      selectedHoleIndex = hi;
    }
    _clipCommit(clip.list, poly.mode === 'shroud');
    drawCursor(lastScreenX, lastScreenY);
    return true;
  }
  pushUndo();
  Object.assign(pictureBlobs, clip.pictures);
  const added = clip.shapes.map(src => _clipMoved(clip, src, dx, dy));
  _clipRelink(clip.shapes, added);
  for (const shape of added) {
    shape.id = takeShapeId(clip.list);
    pushShapeTo(clip.list, shape);
  }
  // Figma leaves a paste picked and ready to drag, the first as the main. Only the live list can hold the
  // selection, so an effect pasted from Rooms mode arrives unselected.
  if (clip.list === placeMode) {
    const ids = onePickPerRoom(_clipList(clip.list), added.map(s => s.id));
    selectedPolygonId = ids[0]; extraPickedIds = ids.slice(1); pickSetReset();
    leaveShapeEditMode();
  }
  _clipCommit(clip.list, added.some(s => s.mode === 'shroud'));
  drawCursor(lastScreenX, lastScreenY);
  return true;
}

function pasteShapeAtCursor() {
  // Two maps: the DM window holds no map, and a column with the pointer away asks the other one.
  if (panesActive && !isPane) return paneBroadcast('paste');
  if (isPane && !_clipPointerIn && parent !== window) { parent.postMessage({ type: 'pane-paste', pane: paneId }, '*'); return true; }
  return _clipPaste();
}

// A paste handed over by the DM window lands only in the column under the pointer, which then becomes the selected one.
function paneApplyPaste() {
  if (!_clipPointerIn || !_clipPaste()) return;
  if (parent !== window) parent.postMessage({ type: 'pane-clicked', pane: paneId }, '*');
}

function _clipPaste() {
  if (!shapeClip || !shapeClip.centre) return false;
  const p = _clipDropPoint();
  return _clipDrop(shapeClip, p.x - shapeClip.centre.x, p.y - shapeClip.centre.y);
}

// ─── Cut ──────────────────────────────────────────────────────────────────────

// Delete pushes the one undo step; the copy pushes none.
function cutSelectedShape() {
  if (!copySelectedShape()) return false;
  // ⚠ OR DELETE TAKES THE PICKED CORNER, which the clip never held.
  selectedVertexIndex = -1;
  return deleteSelectedPart();
}

// ─── Alt+drag ─────────────────────────────────────────────────────────────────

// A copy laid over the selection, which then becomes the selection the drag moves: the whole room, every piece. The
// drag's `extras` ({ s, rings }, the room's other pieces) are turned onto their copies.
// ⚠ NO UNDO OF ITS OWN: the drag pushed one, so one Ctrl+Z takes the copy and its move together.
function dragCopyOfSelection(extras) {
  if (worldMapOpen) return false;   // a place is not copied by dragging
  const clip = _clipRead();
  if (!clip) return false;
  if (clip.kind === 'hole') {
    selectedHoleIndex = clipAddHole(findActiveShape(), clip.ring, clip);
    return true;
  }
  const srcs = roomPickRecords(activeShapeList(), pickedIds());
  const added = clip.shapes.map(src => _clipMoved(clip, src, 0, 0));
  _clipRelink(clip.shapes, added);
  for (const shape of added) { shape.id = takeShapeId(clip.list); appendShapeTo(clip.list, shape); }
  for (const o of extras || []) { const k = srcs.indexOf(o.s); if (k >= 0) o.s = added[k]; }
  const shape = added[0];
  selectedPolygonId = shape.id; extraPickedIds = []; pickSetReset();
  leaveShapeEditMode();
  return true;
}

// ─── Duplicate ────────────────────────────────────────────────────────────────

// ⚠ THE CLIPBOARD IS NOT TOUCHED, as in Figma: Ctrl+D must not throw away what Ctrl+C put there.
// ⚠ A HOLE IS DUPLICATED INTO ITS OWN ROOM, or the hit test hands an overlapping neighbour the
// copy. It stops at that room's wall like any hole move, so the offset is tried the other way,
// and ⚠ NEVER IN PLACE - a ring over the original reads as nothing having happened.
function duplicateSelectedShape() {
  const clip = _clipRead();
  if (!clip || !clip.centre) return false;
  const step = _clipStep();
  if (clip.kind !== 'hole') return _clipDrop(clip, step, step);
  const room = findActiveShape();
  if (_clipDrop(clip, step, step, room) || _clipDrop(clip, -step, -step, room)) return true;
  noticeToast('The hole has no room left to be duplicated into.');
  return false;
}

// clipAddHole mutates only the `poly` it is given - no DOM, no globals beyond the room-editing
// helpers it calls. Exported for that reason; every other _clip* helper here reads live app
// state (the selection, the pointer, the map) and stays private.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { clipAddHole };
}
