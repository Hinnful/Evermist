'use strict';
// tools.js — which tool is in hand, the state every tool shares, and the dispatch that hands a
// click to it. A tool's own behaviour lives in its own file.

// ─── Tool state ───────────────────────────────────────────────────────────────
// tool, shape, brushSize, circleCenter, coneApex, activePolygon, snapToGrid and axisLock live in state.js.
let isDrawing = false;
let pendingBrushOps = [];
let fogModifiedThisStroke = false;
// The brush alone paints the fog mid-drag, so only its stroke shows the raw mask and uploads it each frame (render.js).
let fogPainting = false;
let lastMapX, lastMapY;
let rectStartX, rectStartY;
// Where an effect preset's aiming drag began. Same lifetime as coneApex.
let presetPress = null;
// Direction snap for a cone, in degrees, when straighten-walls is on. 15 is what table tools
// settled on: eight compass points plus the halves between them.
const CONE_SNAP_DEG = 15;

// ─── Drawing aids ─────────────────────────────────────────────────────────────
const AXIS_LOCK_PX = 12;   // screen px of slack before the snap lets go

// ─── Polygon helpers ──────────────────────────────────────────────────────────

function snapVertex(mapX, mapY) {
  if (!snapToGrid || !gridEnabled) return { x: mapX, y: mapY };
  if (gridMode !== 'square') return { x: mapX, y: mapY };
  return {
    x: Math.round((mapX - gridOffsetX) / gridSize) * gridSize + gridOffsetX,
    y: Math.round((mapY - gridOffsetY) / gridSize) * gridSize + gridOffsetY,
  };
}

// Straighten the point being placed against the one just placed. AXIS_LOCK_PX over zoom keeps
// the slack constant on screen. Only the nearer axis snaps, and only when the wall is nearly
// straight, so a diagonal can still be drawn.
function axisLockDraw(pos) {
  if (!axisLock || !activePolygon || !activePolygon.vertices.length) return pos;
  const prev = activePolygon.vertices[activePolygon.vertices.length - 1];
  return snapToAxis(pos, [prev], AXIS_LOCK_PX / zoom);
}

// getPolyBBox lives in fogGeometry.js (pure geometry kernel, loaded first).

function segmentsIntersect(p1, p2, p3, p4) {
  const d1x = p2.x - p1.x, d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x, d2y = p4.y - p3.y;
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-10) return null;
  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom;
  const u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom;
  if (t > 0.001 && t < 0.999 && u > 0.001 && u < 0.999) {
    return { x: p1.x + t * d1x, y: p1.y + t * d1y };
  }
  return null;
}

// ─── The tools ────────────────────────────────────────────────────────────────
// ⚠ ONE ROW PER TOOL, AND THE ROW IS THE WHOLE CONTRACT: a new tool is a file and a row, and a tool of the bar
// (toolbar.js) when it is no shape; every list below reads the rows in their order. `modes`: the bars that offer it (none: never
// picked). `label`, `icon` and `key`: a shape the Room button wears, its name, picture and letter. `hand`: Shift, Alt and Ctrl
// repair with it (repairKeys.js). `preview(sx, sy, tone)`: its outline under the pointer.
// The mouse: with no `drags` it acts on the click (`down`); a dragging one gets start, move and finish, with the fog
// settled around it, and `paints` writes the fog mid-drag. Line, Wall and Ring arm a size, whose click is `preset`'s.
const BOTH_MODES = ['rooms', 'effects'];
const TOOLS = {
  select: { modes: BOTH_MODES, down: (raw, e) => editRowMouseDown(raw, e) || selectMouseDown(raw, e) },   // an open edit's Pen first (editRow.js)
  poly:   { modes: BOTH_MODES, label: 'Polygon', icon: 'polygon', key: 'P', hand: true, down: (raw, e) => toolPolyDown(raw, e) },
  rect:   { modes: BOTH_MODES, label: 'Rectangle', icon: 'rect', key: 'R', hand: true, preview: (sx, sy, tone) => toolRectPreview(sx, sy, tone),
            drags: true, start: pos => toolRectStart(pos),   finish: (pos, e) => toolRectFinish(pos, e) },
  circle: { modes: BOTH_MODES, label: 'Circle', icon: 'circle', key: 'O', hand: true, preview: (sx, sy, tone) => toolCirclePreview(sx, sy, tone),
            drags: true, start: pos => toolCircleStart(pos), finish: (pos, e) => toolCircleFinish(pos, e) },
  cone:   { modes: ['effects'], label: 'Cone', icon: 'cone', key: 'C', hand: true, preview: (sx, sy, tone) => toolConePreview(sx, sy, tone),
            drags: true, start: pos => toolConeStart(pos),   finish: (pos, e) => toolConeFinish(pos, e) },
  line:   { modes: ['effects'], label: 'Line', icon: 'line' },
  wall:   { modes: ['effects'], label: 'Wall', icon: 'wall' },
  ring:   { modes: ['effects'], label: 'Ring', icon: 'ring' },
  brush:  { modes: ['rooms'], key: 'B', preview: (sx, sy, tone) => toolBrushPreview(sx, sy, tone),
            drags: true, paints: true, start: pos => toolBrushStart(pos),  move: pos => toolBrushMove(pos) },
  door:   { modes: ['rooms'], down: raw => doorMouseDown(raw.x, raw.y) },
  cut:    { modes: BOTH_MODES, down: raw => cutMouseDown(raw.x, raw.y) },
  preset: { drags: true, start: pos => toolPresetStart(pos), finish: (pos, e) => toolPresetFinish(pos, e) },
};

// ─── What the rows answer ─────────────────────────────────────────────────────
function toolNames(has) { return Object.keys(TOOLS).filter(n => has(TOOLS[n])); }

// The tools each mode's bar offers (toolbar.js), and the shapes the Room tool can wear.
const MODE_SHAPES = { rooms: toolNames(r => (r.modes || []).indexOf('rooms') >= 0),
                      effects: toolNames(r => (r.modes || []).indexOf('effects') >= 0) };
const SHAPE_FAMILY = toolNames(r => r.label);
const SHAPE_ROWS = {};
SHAPE_FAMILY.forEach(s => { SHAPE_ROWS[s] = [TOOLS[s].label, TOOLS[s].key || '']; });
function shapeIcon(s) { return TOOLS[s].icon; }
const HAND_SHAPES = toolNames(r => r.hand);
// The tool a bare letter picks (input.js reads it off the physical key, so a Russian layout works).
const TOOL_KEYS = {};
toolNames(r => r.key).forEach(n => { TOOL_KEYS[TOOLS[n].key] = n; });

// The Effects well's shapes: those with a size first, then those drawn only by hand (the Polygon).
function fxShapeOrder(sized) {
  const fx = SHAPE_FAMILY.filter(s => MODE_SHAPES.effects.indexOf(s) >= 0);
  return fx.filter(s => sized(s)).concat(fx.filter(s => !sized(s)));
}

// ─── Tool mouse handlers ──────────────────────────────────────────────────────
// Called from index.html with pre-converted MAP coordinates; panning and conversion are its job.

// An armed preset takes the click from whichever shape tool picked it.
function activeTool() { return TOOLS[presetArmed ? 'preset' : shape]; }

function toolMouseDown(raw, e) {
  const t = activeTool();
  if (!t || !(t.drags || t.down)) return;
  if (!t.drags) {
    t.down(raw, e);
    const v = clientToView(e.clientX, e.clientY);
    drawCursor(v.x, v.y);
    return;
  }
  isDrawing = true;
  fogPainting = !!t.paints;
  if (!isPlayer && fogPainting) kit.fog.brushing(true);
  fogModifiedThisStroke = false;
  t.start(raw);
}

function toolMouseMove(pos, e, screenX, screenY) {
  if (shape === 'select' && !selectDragging()) kit.map.pointer(turnCursor(editRowHoverCursor() || selectHoverCursor(pos, e), seatTurn));
  if (selectMouseMove(pos, screenX, screenY, e)) return;

  if (!isDrawing) return;
  const t = activeTool();
  if (t && t.move) t.move(pos);
  scheduleRender();
}

function toolMouseUp(pos, e) {
  if (selectMouseUp()) return;
  const t = activeTool();
  if (!t || !t.drags || !isDrawing) return;
  isDrawing = false;
  _fogPaintingEnd();
  lastMapX = lastMapY = null;
  if (t.finish) t.finish(pos, e);
  settleFogAfterStroke();
}

function _fogPaintingEnd() {
  if (!isPlayer && fogPainting) kit.fog.brushing(false);
  fogPainting = false;
}

// Catches a drag released outside the canvas. Nothing is committed there - the shape in progress
// is dropped - but the fog the stroke already touched still has to settle.
function toolWindowMouseUp() {
  selectMouseUp();
  if (!isDrawing) return;
  isDrawing = false; lastMapX = lastMapY = null;
  _fogPaintingEnd();
  circleCenter = null;
  coneApex = null;
  presetPress = null;
  settleFogAfterStroke();
}

// What a finished stroke leaves: the stencil rebuilt where fog was touched, then the transition
// that shows it. Gated on the stroke having touched fog, so drawing an effect rebuilds nothing.
// ⚠ The queued tail is painted first: painted after the rebuild, it reaches the TV and not the DM's fog.
function settleFogAfterStroke() {
  flushBrushOps();
  if (fogModifiedThisStroke && polygons.length > 0) rebuildFogFromPolygons();
  if (fogModifiedThisStroke) {
    startFogTransition();
    rebuildFogEffect();
    scheduleAutoSync();
  }
  fogModifiedThisStroke = false;
  fogDirty = true;
  scheduleRender();
  // Once the stroke is done, never mid-stroke. Show on TV goes first, and Rooms waits for the next stroke.
  if (shape === 'brush' && !hintsShowOnTvAsk()) hintsRoomsAsk();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { segmentsIntersect, TOOLS, MODE_SHAPES, SHAPE_FAMILY, SHAPE_ROWS, HAND_SHAPES, TOOL_KEYS, fxShapeOrder };
}
