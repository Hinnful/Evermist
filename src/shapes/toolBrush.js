'use strict';
// toolBrush.js — the fog brush: the strokes queued while the pointer moves, and the one pass that
// paints them into the fog.

// The brush's size across, in screen px: the slider, the number beside it and [ ] all set it here.
const BRUSH_SIZE = { min: 5, max: 300 };
function setBrushSize(n) {
  brushSize = Math.max(BRUSH_SIZE.min, Math.min(BRUSH_SIZE.max, n));
  kit.set('brush-size', { value: brushSize });
  kit.set('brush-size-num', { value: brushSize });
  paneBroadcast('brush-size', { size: brushSize });
}

// The brush's ring under the pointer, with the dot where it paints.
function toolBrushPreview(screenX, screenY, tone) { kit.marks.brush(screenX, screenY, brushSize / 2, tone); }

// ─── Brush flush ──────────────────────────────────────────────────────────────

function flushBrushOps() {
  if (!pendingBrushOps.length || !kit.fog.has()) return;
  const ops = pendingBrushOps;
  pendingBrushOps = [];
  kit.fog.stroke(ops, (brushSize / 2) / zoom, ops[0].mode === 'reveal');
  fogDirty = true;
}

// The press itself paints: a click with no movement still clears a circle of fog.
function toolBrushStart(pos) {
  pushUndo();
  fogModifiedThisStroke = true;
  kit.fog.press(pos.x, pos.y, (brushSize / 2) / zoom, tool === 'reveal');
  lastMapX = pos.x; lastMapY = pos.y;
  fogDirty = true;
  scheduleRender();
}

// Queued, never painted here. flushBrushOps lays the whole stroke down in one pass.
function toolBrushMove(pos) {
  pendingBrushOps.push({ x1: lastMapX, y1: lastMapY, x2: pos.x, y2: pos.y, mode: tool });
  lastMapX = pos.x; lastMapY = pos.y;
}
