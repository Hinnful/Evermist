'use strict';
// gridCalibrate.js — fitting the grid to the map by hand. How the gesture works: ARCHITECTURE.md.
// `gridCalArmed` lives in state.js because grid.js and input.js read it.
//
// ⚠ A LIVE DRAG WRITES THE GLOBALS AND RENDERS. Only a finished gesture calls commitGridChange,
// which rebuilds fog for the new cell size and pushes to the Player - per mouse move that would
// resize every placed door and repaint the TV once a frame.

const GRIDCAL_MAG_FACTOR = 4;    // the magnifier shows this many times what the screen shows
const GRIDCAL_MAG_FLOOR  = 2;    // ...but never below this many screen px per map px
const GRIDCAL_HIT_PX     = 12;   // grab radius on the correction handle, screen px
const GRIDCAL_REFINE_MIN = 3;    // cells clear of the square before the handle offers itself
const GRIDCAL_HUD_GAP    = 14;   // screen px between the square and the count HUD
const GRIDCAL_HUD_MARGIN = 12;   // ...and between the HUD and the window edge
const GRIDCAL_HUD_LIFT   = 14;   // ...above the bottom toolbar, where it waits with no square yet

let gridCalSpan   = null;   // {ax, ay, bx, by, n} the committed square, MAP coords
let gridCalDrag   = null;   // {which:'span'|'refine', ...}
let gridCalRefine = null;   // {x, y, n, m} the hovered or dragged intersection
let _gridCalBar = null;     // the count and Done, standing by the square

function initGridCalibrate() {
  if (isPlayer) return;
  _gridCalBar = kit.onMap('gridcal-hud', {
    bar: true,
    show: () => kit.mapBar([
      gridCalSpan ? kit.stepper({ name: 'gridcal-count', names: ['gridcal-count-dec', 'gridcal-count-inc'], value: gridCalSpan.n, unit: t.plural(gridCalSpan.n, 'cell', 'cells'),
        about: 'Cells the square spans', less: 'Fewer cells', more: 'More cells', act: 'count', step: 'step' })
        : kit.note('Drag a square across the map\'s own cells', { name: 'gridcal-hint', kind: 'line', tag: 'span' }),
      kit.press({ name: 'gridcal-done', kind: 'primary', label: 'Done', title: 'Keep this fit and hand the map back', act: 'done' })]),
    acts: {
      done: () => armGridCalibration(false),
      step: by => gridCalNudgeCount(+by),
      count: (at, { value }) => {
        const v = parseInt(value, 10);
        if (gridCalSpan && v !== gridCalSpan.n && gridCalCellFits(gridCalSpanReach(gridCalSpan), v)) {
          gridCalSpan.n = v; gridCalApplySpan(); gridCalCommit();
        }
        gridCalRefreshUI();
      },
    },
    stand: gridCalPlaceHud,
  });
}

// ─── Arming ───────────────────────────────────────────────────────────────────
// ⚠ gridEnabled is NEVER touched here. It is the scene's and it reaches the TV, so toggling it
// to calibrate would change what the players see; renderGrid hides the DM's grid for the
// duration instead, and the shape draws its own cells.
function armGridCalibration(on) {
  if (isPlayer) return;
  if (on && !mapWidth) return;   // nothing to calibrate against
  if (on === gridCalArmed) return;
  gridCalArmed = on;
  dockHoldForCalibration(on);
  if (isPane) paneTellShell({ type: 'pane-calibrate', on });
  // A drag that already moved the grid live and never committed goes back, or the DM keeps a grid the TV never got.
  if (!on && gridCalDrag && gridCalDrag.before) applyGridConfig(gridCalDrag.before);
  gridCalDrag = null;
  gridCalRefine = null;
  if (on) {
    gridCalSpan = null;
    kit.map.pointer('crosshair');   // Select leaves it the arrow, which reads as no tool
    kit.map.hold();
  } else {
    kit.map.pointer(shape === 'select' ? 'arrow' : (shape === 'door' ? 'pointer' : 'crosshair'));
    kit.map.release();
  }
  mapSettingsDraw(undefined, on);
  updateContextPanels();
  gridCalRefreshUI();
  gridDirty = true;
  scheduleRender();
  drawCursor(lastScreenX, lastScreenY);
}

// ─── Square or hexagon ────────────────────────────────────────────────────────
// One span record, two readings. A square span is a corner and its opposite corner. A hex span
// is corner to opposite corner of one BIG hex holding n hexes across: each spans 2R through its
// centre and a shared wall of R separates neighbours, so the diagonal is (3n - 1) R. An even n
// centres the big hex on a wall, so only its two pressed corners sit on the grid.
function gridCalIsHex() {
  return gridMode === 'hex-pointy';
}

// Off the grid's own lines (kit/gridLines.js): gridSize is the circumradius, and rows carry the 1.5R step.
const GRID_CAL_HEX = { a0: Math.PI / 6, stepX: Math.sqrt(3), stepY: 1.5 };

// What the DM dragged out: a square's side, or a hex line's corner-to-corner length.
function gridCalSpanReach(s) {
  return gridCalIsHex() ? Math.hypot(s.bx - s.ax, s.by - s.ay) : Math.abs(s.bx - s.ax);
}

function gridCalCellOf(reach, n) {
  return gridCalIsHex() ? reach / (3 * n - 1) : reach / n;
}

function gridCalGuessCount(reach) {
  if (!gridCalIsHex()) return Math.round(reach / gridSize);
  return Math.max(1, Math.round((reach / gridSize + 1) / 3));
}

// Corner to opposite corner only runs along one of the six corner directions, so the drag snaps
// to the nearest one; a line a few degrees off would put every centre after the first off-lattice.
function gridCalHexEnd(ax, ay, mx, my) {
  const g = GRID_CAL_HEX;
  const step = Math.PI / 3;
  const a = g.a0 + Math.round((Math.atan2(my - ay, mx - ax) - g.a0) / step) * step;
  const d = Math.max(0, (mx - ax) * Math.cos(a) + (my - ay) * Math.sin(a));
  return { bx: ax + d * Math.cos(a), by: ay + d * Math.sin(a) };
}

function gridCalHexPoly(cx, cy, r) {
  const a0 = GRID_CAL_HEX.a0, v = [];
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 3 * k + a0;
    v.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return v;
}

// The big hex, centred between the two corners.
function gridCalHexOutline(s) {
  const reach = gridCalSpanReach(s);
  return gridCalHexPoly((s.ax + s.bx) / 2, (s.ay + s.by) / 2, reach / 2);
}

// The point gridCalWrite phases the lattice on: the pressed corner for a square, and for a hex
// the centre of the hex that corner belongs to, one circumradius along the diagonal - a hex
// grid's offset names a centre, and the big hex's own centre is one only for an odd count.
function gridCalAnchor(s) {
  const reach = gridCalSpanReach(s);
  const n = s.n != null ? s.n : gridCalGuessCount(reach);
  if (!gridCalIsHex() || !(reach > 0) || n < 1) return { x: s.ax, y: s.ay };
  const r = reach / (3 * n - 1);
  return { x: s.ax + (s.bx - s.ax) / reach * r, y: s.ay + (s.by - s.ay) / reach * r };
}

// The cells inside it, laid from the anchor, for the drawing to clip to the outline.
function gridCalHexInner(s) {
  const reach = gridCalSpanReach(s);
  const n = s.n != null ? s.n : gridCalGuessCount(reach);
  if (!(reach > 0) || n < 1) return [];
  const g = GRID_CAL_HEX, r = reach / (3 * n - 1), o = gridCalAnchor(s);
  const mx = (s.ax + s.bx) / 2, my = (s.ay + s.by) / 2;
  const px = r * g.stepX, py = r * g.stepY, k = n + 2, out = [];
  for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
    const x = o.x + i * px + (j & 1) * px / 2;
    const y = o.y + j * py;
    if (Math.hypot(x - mx, y - my) <= reach / 2 + r) out.push(gridCalHexPoly(x, y, r));
  }
  return out;
}

// ─── The maths ────────────────────────────────────────────────────────────────
// The control's own range is the clamp, so a widened stepper cannot disagree with a gesture.
const gridCalCellRange = () => MS_CELL;

// The dominant axis is the one being dragged. Near a diagonal drag the two are equal anyway, so
// the square never appears to jump between them.
function gridCalSquareEnd(ax, ay, mx, my) {
  const dx = mx - ax, dy = my - ay;
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return { bx: ax + (dx < 0 ? -side : side), by: ay + (dy < 0 ? -side : side) };
}

function gridCalPhase(v, step) {
  return ((v % step) + step) % step;
}

// ⚠ A HEX LATTICE STAGGERS every other row by half a step, so the x phase depends on the anchor's
// row - a plain modulo lands half a cell off.
function gridCalWrite(cell, ax, ay) {
  const r = gridCalCellRange();
  gridSize = Math.max(r.min, Math.min(r.max, cell));
  if (!gridCalIsHex()) {
    gridOffsetX = gridCalPhase(ax, gridSize);
    gridOffsetY = gridCalPhase(ay, gridSize);
  } else {
    const px = gridSize * GRID_CAL_HEX.stepX, py = gridSize * GRID_CAL_HEX.stepY;
    gridOffsetY = gridCalPhase(ay, py);
    const row = Math.round((ay - gridOffsetY) / py);
    gridOffsetX = gridCalPhase(ax - (row & 1) * px / 2, px);
  }
  gridDirty = true;
  scheduleRender();
}

// Finished path. Through applyGridConfig so the sliders and number chips move with the globals,
// then commitGridChange so the scene keeps it and the Player gets it.
// ⚠ The grid is hidden while armed, so the shape's own cells are the only feedback, and a stepper
// click never moves the mouse to redraw them.
function gridCalCommit() {
  applyGridConfig({ ...captureGridConfig(), cellSize: gridSize, offsetX: gridOffsetX, offsetY: gridOffsetY });
  commitGridChange();
  gridCalRefreshUI();
  drawCursor(lastScreenX, lastScreenY);
}

// gridCalWrite's clamp paints a 10px lattice over the whole map, so a span that small is refused.
function gridCalCellFits(reach, n) {
  return n >= 1 && gridCalCellOf(reach, n) >= gridCalCellRange().min;
}

function gridCalApplySpan() {
  const s = gridCalSpan;
  if (!s || !s.n) return;
  const at = gridCalAnchor(s);
  gridCalWrite(gridCalCellOf(gridCalSpanReach(s), s.n), at.x, at.y);
}

// The count is GUESSED from the size already set, so a map whose size is far out guesses wrong and
// the stepper is the way back.
// ⚠ A hex guess never drops below 1, so a click (reach 0) only stops at gridCalCellFits.
function gridCalCommitSpan(ax, ay, bx, by) {
  const reach = gridCalSpanReach({ ax, ay, bx, by });
  const n = gridCalGuessCount(reach);
  if (!gridCalCellFits(reach, n)) return;
  gridCalSpan = { ax, ay, bx, by, n };
  gridCalApplySpan();
  gridCalCommit();
}

function gridCalNudgeCount(by) {
  const s = gridCalSpan;
  if (!s) return;
  const n = Math.max(1, s.n + by);
  if (!gridCalCellFits(gridCalSpanReach(s), n)) return;
  s.n = n;
  gridCalApplySpan();
  gridCalCommit();
}

// n cells across and m down are two readings of one number. Least squares over both weights the
// longer axis, which is the reason to correct at a distance at all, and survives n or m being 0.
function gridCalSolveCell(n, m, w, h) {
  const d = n * n + m * m;
  return d ? (n * w + m * h) / d : 0;
}

// Correcting inside the square just measured says nothing new, so the handle keeps clear of it.
function gridCalRefineMinCells() {
  return gridCalSpan ? Math.max(GRIDCAL_REFINE_MIN, gridCalSpan.n + 1) : GRIDCAL_REFINE_MIN;
}

function gridCalFindRefine(pos) {
  if (!gridCalSpan || gridMode !== 'square') return null;
  const n = Math.round((pos.x - gridCalSpan.ax) / gridSize);
  const m = Math.round((pos.y - gridCalSpan.ay) / gridSize);
  if (Math.max(Math.abs(n), Math.abs(m)) < gridCalRefineMinCells()) return null;
  const px = gridCalSpan.ax + n * gridSize, py = gridCalSpan.ay + m * gridSize;
  const s = toScreen(px, py), c = toScreen(pos.x, pos.y);
  if (Math.hypot(s.sx - c.sx, s.sy - c.sy) > GRIDCAL_HIT_PX * 2) return null;
  return { x: px, y: py, n, m };
}

function gridCalApplyRefine(tx, ty) {
  const s = gridCalSpan;
  const cell = gridCalSolveCell(gridCalRefine.n, gridCalRefine.m, tx - s.ax, ty - s.ay);
  if (!cell) return;
  gridCalWrite(cell, s.ax, s.ay);
  // The square redraws to the new cell size, so the box on screen never lies about the count it
  // claims. The handle rides the intersection it is solving for rather than the cursor: one number
  // is being fitted to two axes, and the gap shows how far the two disagree.
  s.bx = s.ax + (s.bx < s.ax ? -1 : 1) * s.n * gridSize;
  s.by = s.ay + (s.by < s.ay ? -1 : 1) * s.n * gridSize;
  gridCalRefine.x = s.ax + gridCalRefine.n * gridSize;
  gridCalRefine.y = s.ay + gridCalRefine.m * gridSize;
}

// ─── What the pointer is over ─────────────────────────────────────────────────
// The far corner wins over the body, or a square small on screen could never be resized.
function gridCalHitPart(pos) {
  const s = gridCalSpan;
  if (!s) return null;
  const c = toScreen(pos.x, pos.y), b = toScreen(s.bx, s.by);
  if (Math.hypot(c.sx - b.sx, c.sy - b.sy) <= GRIDCAL_HIT_PX) return 'resize';
  if (gridCalIsHex()) return pointInPolygon(pos.x, pos.y, gridCalHexOutline(s)) ? 'move' : null;
  const inX = pos.x >= Math.min(s.ax, s.bx) && pos.x <= Math.max(s.ax, s.bx);
  const inY = pos.y >= Math.min(s.ay, s.by) && pos.y <= Math.max(s.ay, s.by);
  return (inX && inY) ? 'move' : null;
}

function gridCalPartCursor(part) {
  if (part === 'move') return 'move';
  if (part !== 'resize') return 'crosshair';
  if (gridCalIsHex()) return 'grab';   // a corner snapped to six directions, no box diagonal to point along
  const s = gridCalSpan;
  return ((s.bx - s.ax < 0) !== (s.by - s.ay < 0)) ? 'nesw' : 'nwse';
}

// The window mouseup carries no coordinates, and the hover magnifier runs before any drag.
function gridCalLastMapPos() {
  return { x: (lastScreenX - panX) / zoom, y: (lastScreenY - panY) / zoom };
}

// ─── Mouse, routed from input.js ──────────────────────────────────────────────
function gridCalMouseDown(raw) {
  // The correction handle wins over every other grab, or it could never be taken. It is only set
  // while the pointer sits on it, so its presence is the hit test.
  const part = gridCalRefine ? 'refine' : gridCalHitPart(raw);
  if (part === 'refine') {
    gridCalDrag = { which: 'refine', ox: gridCalRefine.x - raw.x, oy: gridCalRefine.y - raw.y };
  } else if (part === 'resize') {
    gridCalDrag = { which: 'resize' };
  } else if (part === 'move') {
    gridCalDrag = { which: 'move', ox: gridCalSpan.ax - raw.x, oy: gridCalSpan.ay - raw.y };
  } else {
    gridCalDrag = { which: 'span', ax: raw.x, ay: raw.y, bx: raw.x, by: raw.y };
  }
  if (part) gridCalDrag.before = captureGridConfig();   // every grab but a new square writes the grid live
  // The magnifier's dot is the aim for a drag setting one point; a move aims with the whole span.
  kit.map.pointer(part === 'move' ? 'grabbing' : 'none');
  drawCursor(lastScreenX, lastScreenY);
}

function gridCalMouseMove(pos) {
  if (!gridCalDrag) {
    gridCalRefine = gridCalFindRefine(pos);
    kit.map.pointer(gridCalRefine ? 'grab' : turnCursor(gridCalPartCursor(gridCalHitPart(pos)), seatTurn));
  } else if (gridCalDrag.which === 'span') {
    const sq = gridCalIsHex() ? gridCalHexEnd(gridCalDrag.ax, gridCalDrag.ay, pos.x, pos.y)
                              : gridCalSquareEnd(gridCalDrag.ax, gridCalDrag.ay, pos.x, pos.y);
    gridCalDrag.bx = sq.bx; gridCalDrag.by = sq.by;
  } else if (gridCalDrag.which === 'move') {
    // The cell size holds and only the offset follows - sliding onto the map's lines is the point.
    const s = gridCalSpan;
    const w = s.bx - s.ax, h = s.by - s.ay;
    s.ax = pos.x + gridCalDrag.ox; s.ay = pos.y + gridCalDrag.oy;
    s.bx = s.ax + w; s.by = s.ay + h;
    const at = gridCalAnchor(s);
    gridCalWrite(gridSize, at.x, at.y);
  } else if (gridCalDrag.which === 'resize') {
    const s = gridCalSpan;
    const sq = gridCalIsHex() ? gridCalHexEnd(s.ax, s.ay, pos.x, pos.y)
                              : gridCalSquareEnd(s.ax, s.ay, pos.x, pos.y);
    const reach = gridCalSpanReach({ ax: s.ax, ay: s.ay, bx: sq.bx, by: sq.by });
    if (gridCalCellFits(reach, s.n)) {
      s.bx = sq.bx; s.by = sq.by;
      gridCalApplySpan();   // the count holds and the cell size follows
    }
  } else {
    gridCalApplyRefine(pos.x + gridCalDrag.ox, pos.y + gridCalDrag.oy);
  }
  drawCursor(lastScreenX, lastScreenY);
}

function gridCalMouseUp() {
  if (!gridCalDrag) return;
  const d = gridCalDrag;
  gridCalDrag = null;
  if (d.which === 'span') gridCalCommitSpan(d.ax, d.ay, d.bx, d.by);
  else gridCalCommit();
  kit.map.pointer(turnCursor(gridCalPartCursor(gridCalHitPart(gridCalLastMapPos())), seatTurn));
  drawCursor(lastScreenX, lastScreenY);
}

// ─── The count HUD ────────────────────────────────────────────────────────────
// Contents and visibility; WHERE it goes is gridCalPlaceHud. The px stays on the square's label.
function gridCalRefreshUI() {
  if (!_gridCalBar) return;
  if (!gridCalArmed) { _gridCalBar.shut(); return; }
  _gridCalBar.open();
  if (gridCalSpan) kit.set('gridcal-count', { value: gridCalSpan.n });   // over a number typed and refused
}

// Under the square, flipped above near the window's bottom. Called from the draw path, so it
// tracks a pan, a zoom and a live drag alike.
function gridCalPlaceHud() {
  if (!_gridCalBar) return;
  const s = (gridCalDrag && gridCalDrag.which === 'span') ? gridCalDrag : gridCalSpan;
  const { width, height } = kit.size();
  // A column's bottom lies under the DM window's bar, so the HUD stays above that bar there.
  const view = { left: 0, top: 0, right: width, bottom: isPane ? Math.min(height, gridCalBarTop()) : height };
  if (!s) {
    const box = kit.map.box(), cx = box.left + box.width / 2, y = gridCalBarTop() - GRIDCAL_HUD_LIFT;
    _gridCalBar.beside({ left: cx, top: y, right: cx, bottom: y }, { view, side: 'above', align: 'center', margin: GRIDCAL_HUD_MARGIN });
  } else {
    // ⚠ The magnifier sits on a corner of the shape during a drag, so the HUD clears its radius
    // as well as the shape, or it covers the view being aimed through.
    const sb = gridCalScreenBox(s), gap = kit.marks.loupeR + GRIDCAL_HUD_GAP;
    _gridCalBar.beside(viewRectToClient(sb.x, sb.y, sb.w, sb.h), { view, side: 'below', gap, align: 'center', margin: GRIDCAL_HUD_MARGIN });
  }
}

// The top of the bottom toolbar in this window's coordinates. The toolbar's own box is the measure, so a taller
// context row carries the HUD with it; a column measures the DM window's, which it does not own.
function gridCalBarTop() {
  const top = kit.topOf('tools-wrapper');
  return top === null ? kit.size().height - 60 : top;
}

// ─── Drawing, from drawCursor ─────────────────────────────────────────────────
// Screen box of what is drawn: the square, or the big hex, which reaches past its two corners.
function gridCalScreenBox(s) {
  const pts = gridCalIsHex() ? gridCalHexOutline(s) : [{ x: s.ax, y: s.ay }, { x: s.bx, y: s.by }];
  const sp = pts.map(q => toScreen(q.x, q.y));
  const x = Math.min(...sp.map(q => q.sx)), y = Math.min(...sp.map(q => q.sy));
  return { x, y, w: Math.max(...sp.map(q => q.sx)) - x, h: Math.max(...sp.map(q => q.sy)) - y };
}

// Relative to what the screen already shows, so it keeps magnifying as the DM zooms in. A fixed
// multiple of the map's own pixels matched the map exactly at 2x zoom and shrank it above that.
// The floor keeps it above the map's own resolution when the whole map is on screen.
function gridCalMagnifier(p) {
  const at = viewPoint(p);
  if ((mapOffscreen || kit.film.isOpen()) && mapWidth) kit.marks.loupe(at.x, at.y, mapOffscreen, { x: p.x, y: p.y, wide: mapWidth, scale: Math.max(zoom * GRIDCAL_MAG_FACTOR, GRIDCAL_MAG_FLOOR) });
}

function drawGridCalibration() {
  if (!gridCalArmed) return;
  kit.map.heldAt(panX, panY, mapWidth * zoom, mapHeight * zoom);
  gridCalPlaceHud();
  const s = (gridCalDrag && gridCalDrag.which === 'span') ? gridCalDrag : gridCalSpan;
  if (!s) {
    // The press is aimed at a corner in the map art, so the magnifier rides the pointer first.
    if (!gridCalDrag && lastScreenX != null) gridCalMagnifier(gridCalLastMapPos());
    return;
  }
  const n = s.n != null ? s.n : gridCalGuessCount(gridCalSpanReach(s));
  kit.marks.fitting({
    from: viewPoint({ x: s.ax, y: s.ay }), to: viewPoint({ x: s.bx, y: s.by }), box: gridCalScreenBox(s), cells: n,
    hexes: gridCalIsHex() ? { outer: gridCalHexOutline(s).map(viewPoint), inner: gridCalHexInner(s).map(v => v.map(viewPoint)) } : null,
    // The count is on the HUD, so the label carries only what the count works out to. A committed
    // span reads gridSize, the clamped number the grid is drawn at; a live drag has written nothing
    // yet, so it previews.
    words: n >= 1 ? (s.n != null ? gridSize : gridCalCellOf(gridCalSpanReach(s), n)).toFixed(1) + ' px' : '',
    correct: gridCalRefine && viewPoint(gridCalRefine),
  });

  if (!gridCalDrag) return;
  // A move aims with the anchor corner; every other drag aims with the point it is setting.
  const grab = gridCalDrag.which;
  if (grab === 'span' || grab === 'resize') gridCalMagnifier({ x: s.bx, y: s.by });
  else if (grab === 'move') gridCalMagnifier({ x: s.ax, y: s.ay });
  else if (gridCalRefine) gridCalMagnifier(gridCalRefine);
}
