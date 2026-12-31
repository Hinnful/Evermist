'use strict';
// editRow.js — the edit row: what an open edit offers on the single map, over the toolbar inside a blue
// frame. A well of Select, Pen and Bend; Split and the four booleans on the picked (greyed until a
// Shift+click picks one more); Snap and Straight walls, shared with the other rows (toolbar.js); Done.
// Several picked show it too, with no shape's edit open. Done, Enter and Esc close it and keep every pick;
// a press on empty map closes it keeping every pick, and the next press there deselects. A held Ctrl
// lights Bend while it is down. A two-map column runs it the same; editRowPane.js draws its row in the DM
// window. The Campaign keeps editing as it always did.

const ER_TOOLS = [
  { value: 'select', icon: 'select', title: 'Select - drag a corner or a wall. Double-click a wall to add a corner' },
  { value: 'pen', icon: 'pen', title: 'Pen - click the new corners, then click on a wall, the first point or double-click' },
  { value: 'bend', icon: 'bend', title: 'Bend (hold Ctrl) - drag a wall into a curve. Click a curved wall to straighten it' },
];
// What is done to the picked: each but Split needs two of them.
const ER_OPS = [
  { at: 'split', icon: 'split', title: 'Split - draw a line across the picked' },
  { at: 'union', icon: 'merge', title: 'Merge (Alt+Shift+U) - the picked become one' },
  { at: 'difference', icon: 'cutout', title: 'Cut out (Alt+Shift+S) - the others are cut out of the first pick' },
  { at: 'intersect', icon: 'intersect', title: 'Intersect (Alt+Shift+I) - only the shared part stays' },
  { at: 'xor', icon: 'exclude', title: 'Exclude (Alt+Shift+E) - the shared part goes, the rest becomes one' },
];
const EDIT_ALT_SHIFT = { KeyU: 'union', KeyS: 'difference', KeyI: 'intersect', KeyE: 'xor' };

let editTool = 'select';     // the well's pick: 'select' | 'pen' | 'bend'
let editCtrlHeld = false;    // a held Ctrl lights Bend over the pick, and its release gives the pick back
let _erOpen = false, _erKey = '';   // whether it was open when last looked at, and what it was drawn for
let _erPicks = false;        // the row is up for several picked; a press on empty map takes it down

function editRowOpen() {
  if (panesActive) return !!paneEditRow();   // the DM window over two maps holds none: the selected column's report
  if (selectedPolygonId == null || shape !== 'select' || worldMapOpen || gridCalArmed ||
      !findActiveShape()) return false;
  return shapeEditMode || (_erPicks && pickedExtras().length > 0);
}

// A Shift+click that picked one more (shapeSelect.js) brings the row up; any other change of the pick takes it down.
function editRowShowPicks() { _erPicks = true; }
function editRowForgetPicks() { _erPicks = false; }

function editRowPen() { return editRowOpen() && editToolNow() === 'pen'; }

// Pen and Bend act on the one open shape, so several picked put Select in hand.
function editToolNow() {
  if (pickedExtras().length) return 'select';
  return editCtrlHeld ? 'bend' : editTool;
}

function editRowBend() { return editRowOpen() && editToolNow() === 'bend'; }

function initEditRow() {
  kit.heldKeys(e => {
    if (!e.away && !/^(Control|Meta)$/.test(e.key)) return;
    if (e.down === editCtrlHeld) return;
    editCtrlHeld = e.down;
    refreshEditRow();
  });
}

// The row's own part of what stands over the toolbar, and what its presses do.
function editRowParts() {
  const { lit, many } = _erNow();
  return kit.toolGroup([
    kit.well({ name: 'er-well', tint: true, snug: true, value: lit, act: 'editTool',
      items: ER_TOOLS.map(i => ({ ...i, disabled: many && i.value !== 'select' && 'Pick only one shape' })) }),
    kit.sep({ v: true }),
    ...ER_OPS.map(o => kit.tool({ ...o, act: 'editOp', disabled: !many && o.at !== 'split' && t(o.title) + ' - ' + t('pick one more: Shift+click') })),
  ], { name: 'edit-row', apart: true });
}
const editRowDone = () => kit.press({ name: 'btn-edit-done', kind: 'primary', label: 'Done', title: 'Done (Enter or Esc)', act: 'editDone' });
// ⚠ Each lets the keys go: a button that kept them would take the next Enter, which closes the edit.
const editRowActs = {
  editTool(k) { kit.keysOff(); _erPickTool(k); },
  editOp(op) {
    kit.keysOff();
    if (paneEditRowSend('op', { op })) return;
    if (op === 'split') splitPickedArm(); else booleanOnPicked(op);
  },
  editDone() { kit.keysOff(); editRowClose(); },
};

// The tool lit in the well, and whether several are picked: this map's, or what the selected column last said.
function _erNow() {
  const pane = paneEditRow();
  return pane ? { lit: pane.tool, many: pane.many } : { lit: editToolNow(), many: pickedExtras().length > 0 };
}

function _erPickTool(k) {
  if (paneEditRowSend('tool', { tool: k })) return;
  if (editToolNow() === 'select' && pickedExtras().length && k !== 'select') return;
  editTool = k;
  if (activePolygon && activePolygon.pen) activePolygon = null;
  refreshEditRow();
  drawCursor(lastScreenX, lastScreenY);
}

// V with an edit open puts the well's Select in hand and keeps the edit. True when it acted.
function editRowSelectKey() {
  if (!editRowOpen()) return false;
  _erPickTool('select');
  return true;
}

// Called on every cursor paint and render: opening or closing an edit, a change of
// pick or of the picked count draws the row again.
function refreshEditRow() {
  const open = editRowOpen();
  paneReportEditRow(open);
  if ((_erOpen && !open) || (open && editTool !== 'select' && _erNow().many)) {
    editTool = 'select';
    if (activePolygon && activePolygon.pen) activePolygon = null;
  }
  _erOpen = open;
  const now = open && _erNow(), key = open ? now.lit + '|' + now.many : '';
  if (key === _erKey) return;
  _erKey = key;
  updateContextPanels();
}

function editRowClose() {
  if (paneEditRowSend('done')) return;
  if (activePolygon && activePolygon.pen) activePolygon = null;
  leaveShapeEditMode();
  pickSetReset();
  drawCursor(lastScreenX, lastScreenY);
  scheduleRender();
}

// Enter: closes an open edit, or opens the picked shape's. True when it acted.
function editRowEnter() {
  if (editRowOpen()) { editRowClose(); return true; }
  if (selectedPolygonId == null || shape !== 'select' || worldMapOpen || panesActive || gridCalArmed) return false;
  if (!findActiveShape()) return false;
  if (pickedExtras().length) _erPicks = true;
  else enterShapeEditMode(selectedPolygonId);
  drawCursor(lastScreenX, lastScreenY);
  scheduleRender();
  return true;
}

// Delete or Backspace takes the last point of whatever is being drawn, a Split's line and a new room's outline too, and the
// whole of it with its first; never the room. True when it acted.
function editPieceBackspace() {
  if (!activePolygon) return false;
  activePolygon.vertices.pop();
  if (!activePolygon.vertices.length) activePolygon = null;
  drawCursor(lastScreenX, lastScreenY);
  return true;
}

// Enter finishes what is being drawn as its closing click would: a Split's line from two points, a room or a piece from
// three; a shorter one waits. True when it acted.
function editPieceEnter() {
  if (!activePolygon) return false;
  if (activePolygon.cut) { if (activePolygon.vertices.length > 1) commitCutPath(); return true; }
  if (activePolygon.vertices.length < 3) return true;
  if (activePolygon.pen) _erPenFinish(null);
  else closeActivePolygon(null);
  return true;
}

// Something of the open shape's, or a shape, under the press. Anything else is empty map.
// A hole's middle lies outside its room, so selectGrabsAt answers for it.
function _erHitsShape(raw) {
  const boxed = boxedShape();
  return selectGrabsAt(raw) || selectHandleHit(raw) || !!(boxed && findBoxHandleAt(boxed, raw.x, raw.y));
}

// The press with Select in hand, ahead of the selection's own. True when the edit took it: every Pen click,
// and a press on empty map, which closes the edit and keeps every pick, so the next press there deselects.
function editRowMouseDown(raw, e) {
  if (!editRowOpen()) return false;
  if (editToolNow() === 'pen') { _erPenClick(raw, e); return true; }
  if (_erHitsShape(raw)) return false;
  leaveShapeEditMode();
  pickSetReset();
  drawCursor(lastScreenX, lastScreenY);
  scheduleRender();
  return true;
}

// A double-click: the Pen's finishes its piece; anywhere else it is the selection's.
function editRowDblClick(e) {
  if (!editRowPen()) return false;
  if (activePolygon && activePolygon.pen) _erPenFinish(e);
  return true;
}

function editRowHoverCursor() {
  return editRowPen() ? 'crosshair' : null;
}

// The Pen's first and last click reach a wall from twice the selection's 10px, and a corner from 12px.
const PEN_WALL_PX = 20, PEN_CORNER_PX = 12;

// The point on the open shape's wall the Pen would take at `raw`, or null: a corner nearby, else the nearest wall.
function _erWallPoint(poly, raw) {
  const rings = polyRings(poly);
  let best = null, bestD = PEN_CORNER_PX / zoom, flat = 0;
  rings.forEach((ring, r) => ring.forEach(v => {
    const d = ringIsLive(r) ? Math.hypot(raw.x - v.x, raw.y - v.y) : Infinity;
    if (d < bestD) { bestD = d; best = { x: v.x, y: v.y }; }
  }));
  if (best) return best;
  let edge = null;
  bestD = PEN_WALL_PX / zoom;
  rings.forEach((ring, r) => ring.forEach((v, i) => {
    const d = ringIsLive(r) ? distToEdge(poly, ring, i, flat, raw.x, raw.y) : Infinity;
    if (d < bestD) { bestD = d; edge = { ring, i, flat }; }
    flat++;
  }));
  if (!edge) return null;
  const near = closestOnEdge(poly, edge.ring, edge.i, edge.flat, raw.x, raw.y);
  return { x: near.pt.x, y: near.pt.y };
}

// The wall point the Pen's next click would take, marked while the Pen is in hand and that click may land on a
// wall: the first, or the last once two points exist. Painted by drawCursor; null when nothing qualifies.
let editPenHover = null;
function drawEditPenMarker(screenX, screenY) {
  editPenHover = null;
  if (screenX == null || !editRowOpen() || editToolNow() !== 'pen') return;
  const pen = activePolygon && activePolygon.pen ? activePolygon : null;
  if (pen && pen.vertices.length < 2) return;
  const pt = _erWallPoint(findActiveShape(), { x: (screenX - panX) / zoom, y: (screenY - panY) / zoom });
  if (!pt) return;
  editPenHover = pt;
  const { sx, sy } = toScreen(pt.x, pt.y);
  kit.marks.corner(sx, sy, 'first');
}

// The Pen, on the Polygon tool's clicks: it starts anywhere (a wall's point when the click lands on one), adds a
// corner per click (grid snap, then Straight walls), and closes on a wall once two points exist, on its own first
// point, or on a double-click. The piece joins the shape; Alt on the closing click cuts it out instead.
function _erPenClick(raw, e) {
  const poly = findActiveShape();
  const wall = _erWallPoint(poly, raw);
  const pen = activePolygon && activePolygon.pen ? activePolygon : null;
  if (!pen) {
    activePolygon = { vertices: [wall || snapVertex(raw.x, raw.y)], mode: poly.mode || tool, pen: true };
    return;
  }
  const n = pen.vertices.length, first = pen.vertices[0], last = pen.vertices[n - 1];
  if (n >= 3 && Math.hypot(raw.x - first.x, raw.y - first.y) < PEN_CORNER_PX / zoom) { _erPenFinish(e); return; }
  const pos = wall && n >= 2 ? wall : axisLockDraw(snapVertex(raw.x, raw.y));
  if (Math.hypot(pos.x - last.x, pos.y - last.y) * zoom < 2) return;
  pen.vertices.push(pos);
  if (pos === wall) _erPenFinish(e);
}

function _erPenFinish(e) {
  const verts = activePolygon.vertices;
  activePolygon = null;
  if (verts.length >= 3) joinPieceToPicked(verts, e && e.altKey ? 'trim' : 'join');
  drawCursor(lastScreenX, lastScreenY);
}
