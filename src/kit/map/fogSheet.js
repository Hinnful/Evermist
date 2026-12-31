'use strict';
// fogSheet.js — the fog of the open map as pictures: what the brush painted (`base`), the whole of it with every shape and door laid on
// (`data`), and the soft mask both screens show. All at 1/FOG_SCALE of the map, and all of it alpha: the colour in them carries it and
// is never what the eye sees. The app says which shapes there are and how each one stands; here they are painted.

const FOG_SCALE = 4;
// ⚠ Read back on every push to the players' screen, and a GPU canvas stalls the thread both screens share for each read.
const FOG_CTX_OPTS = { willReadFrequently: true };
const FOG_BLUR = 8, FOG_FEATHER = 12;   // px at FOG_SCALE, tuned on maps ~6000 px wide and scaled to the map's size
const FOG_SIZE_REF = 1500;              // the longer side of the fog of such a map
const FOG_EDGE = 2;                     // px always fogged round the map's edge, so a reveal that reaches it fades into it and never stops short
const FOG_HALF = 0.5;                   // how much fog REMAINS over a 'half' shape. One value: half is one state with one density
const FOG_WALL_TOL = 0.5;               // how near another shape's outline runs to be the same wall, as a fraction of the feather

let fogDataCanvas = null, fogDataCtx = null;
let baseFogCanvas = null, baseFogCtx = null;
let fogBlurCanvas = null, fogBlurCtx = null;

let _fogInkValue = '';
const _fogInk = () => _fogInkValue || (_fogInkValue = _mapValue('--fog-base'));
const _fogCanvas = (w, h) => { const l = _mapCanvas(w, h); return [l, l.getContext('2d', FOG_CTX_OPTS)]; };
function _fogFill(c) { c.fillStyle = _fogInk(); c.fillRect(0, 0, c.canvas.width, c.canvas.height); }
const _fogWipe = c => c.clearRect(0, 0, c.canvas.width, c.canvas.height);
const _fogRing = ring => ring.map(v => ({ x: v.x / FOG_SCALE, y: v.y / FOG_SCALE }));

const _fogScaleNow = () => (fogDataCanvas ? fogSizeScale(Math.max(fogDataCanvas.width, fogDataCanvas.height), FOG_SIZE_REF) : 1);
const _fogFeather = () => scaledRadius(FOG_FEATHER, _fogScaleNow());

// ── A sealed picture of the fog, for the one who keeps it ──
const _fogPics = new WeakMap();
class _KitFogPicture { constructor(el) { this.width = el.width; this.height = el.height; _fogPics.set(this, el); Object.freeze(this); } }
_KitFogPicture.prototype.constructor = null;
function _fogCopy(el) { const c = _mapCanvas(el.width, el.height); c.getContext('2d').drawImage(el, 0, 0); return c; }

// ── Painting a shape ──
// One canvas for every shape's mask: sized to each, never made anew.
let _fogScratch = null, _fogScratchCtx = null;
function _fogMask(w, h) {
  if (!_fogScratch) [_fogScratch, _fogScratchCtx] = _fogCanvas();
  _fogScratch.width = Math.max(1, w);   // a canvas sized again is empty
  _fogScratch.height = Math.max(1, h);
  return _fogScratchCtx;
}

// A shape's path in fog px, its rounding, holes and curves with it. ⚠ EVERY PATH CARRIES THE HOLES, so a courtyard stays fogged inside a
// revealed keep.
function _fogShape(s) {
  const r = (s.cornerRadius || 0) / FOG_SCALE;
  return { verts: _fogRing(s.vertices), holes: polyHoleRings(s).map(_fogRing), handles: scaleHandles(s.handles, 1 / FOG_SCALE), r,
    radii: s.cornerRadii ? s.cornerRadii.map(v => (v !== null && v !== undefined ? v : (s.cornerRadius || 0)) / FOG_SCALE) : null };
}
const _fogTrace = (c, f, at) => { c.beginPath(); buildRoundedPolyPath(c, at(f.verts), f.r, f.radii, f.holes.map(at), f.handles); };
const _fogHere = ring => ring;

function _fogShroud(out, f) {
  out.save();
  _fogTrace(out, f, _fogHere);
  out.fillStyle = _fogInk();
  out.fill();
  // Grown a px, so two hidden shapes that share a wall leave no hairline of the map between them.
  out.lineWidth = 2;
  out.lineJoin = 'round';
  out.strokeStyle = _fogInk();
  out.stroke();
  out.restore();
}

// The inside of a shape, a feather in from its walls. ⚠ THE HOLES GO OUT while the outline goes in, or the band along an inner wall
// clears. ⚠ CLIPPED TO THE SHAPE FIRST: an arm thinner than the feather insets inside out, and a curve's handles can carry the inset
// past the wall. Each corner keeps its own radius less the feather, or it pokes past the arc.
function _fogInside(f, feather) {
  const step = insetPolyRings({ vertices: f.verts, holes: f.holes }, feather);
  return { any: step.vertices.length >= 3, trace(c, at) {
    _fogTrace(c, f, at);
    c.clip();
    c.beginPath();
    buildRoundedPolyPath(c, at(step.vertices), Math.max(0, f.r - feather), f.radii && f.radii.map(r => Math.max(0, r - feather)), step.holes.map(at), f.handles);
  } };
}

// A 'reveal' or 'half' shape: its feathered mask is taken out of the fog, and half paints fog back through the same mask. ⚠ ERASED
// WHOLE, THEN PAINTED BACK, never erased in part: a partial erase only multiplies and could not touch ground the brush had cleared,
// so half would not be one density.
function _fogOpen(out, s, shapes) {
  const f = _fogShape(s), half = s.mode === 'half', bb = shapeBBox(s), feather = _fogFeather(), pad = Math.ceil(feather) + 2;
  const bx = Math.floor(bb.minX / FOG_SCALE) - pad, by = Math.floor(bb.minY / FOG_SCALE) - pad;
  const m = _fogMask(Math.ceil((bb.maxX - bb.minX) / FOG_SCALE) + pad * 2, Math.ceil((bb.maxY - bb.minY) / FOG_SCALE) + pad * 2);
  const at = ring => ring.map(v => ({ x: v.x - bx, y: v.y - by }));
  m.filter = `blur(${feather}px)`;
  m.fillStyle = _mapInk('edit');
  _fogTrace(m, f, at);
  m.fill();
  m.filter = 'none';
  _fogRag(m, bx, by);

  // Back to the shape, so the soft edge fades inward only and never clears the fog outside.
  m.save();
  m.globalCompositeOperation = 'destination-in';
  m.fillStyle = _mapInk('edit');
  _fogTrace(m, f, at);
  m.fill();
  m.restore();

  // The rag leaves specks inside. A reveal clears them below; half paints through this mask, where they read as blotches, so its inside
  // is made whole here, the soft band left alone.
  const inside = _fogInside(f, feather);
  if (half && inside.any) { m.save(); inside.trace(m, at); m.fillStyle = _mapInk('edit'); m.fill(); m.restore(); }
  _fogSharedWalls(m, s, f, shapes, feather, bx, by);

  out.save();
  out.globalCompositeOperation = 'destination-out';
  out.globalAlpha = 1;
  out.drawImage(m.canvas, bx, by);
  out.restore();
  if (half) {
    m.save();
    m.globalCompositeOperation = 'source-in';   // the mask in the fog's ink, its alpha kept
    _fogFill(m);
    m.restore();
    out.save();
    out.globalAlpha = FOG_HALF;
    out.drawImage(m.canvas, bx, by);
    out.restore();
  } else if (inside.any) {
    out.save();
    inside.trace(out, _fogHere);
    out.clip();
    out.clearRect(bb.minX / FOG_SCALE - 1, bb.minY / FOG_SCALE - 1, (bb.maxX - bb.minX) / FOG_SCALE + 2, (bb.maxY - bb.minY) / FOG_SCALE + 2);
    out.restore();
  }
}

// The edge worn with cloud noise, so a revealed room's border is ragged and not geometry.
// ⚠ The tile is a CPU copy at the size it is drawn: the clouds live on the GPU, and drawn from there once a tile they were read back
// every time and stalled the click.
let _fogErodeCvs = null, _fogErodeSrc = null;
function _fogRag(m, bx, by) {
  if (!cloudCanvas) return;
  const size = Math.max(8, Math.round(48 * _fogScaleNow()));
  if (!_fogErodeCvs || _fogErodeSrc !== cloudCanvas || _fogErodeCvs.width !== size) {
    let c;
    [_fogErodeCvs, c] = _fogCanvas(size, size);
    c.drawImage(cloudCanvas, 0, 0, size, size);
    _fogErodeSrc = cloudCanvas;
  }
  m.save();
  m.globalCompositeOperation = 'destination-out';
  m.globalAlpha = 0.22;
  const from = v => -(((v % size) + size) % size);
  for (let x = from(bx); x < m.canvas.width; x += size) for (let y = from(by); y < m.canvas.height; y += size) m.drawImage(_fogErodeCvs, x, y);
  m.restore();
}

// Where a wall is another open shape's too, the soft edge is made whole, or fog stands in the doorless middle of one space. ⚠ AFTER the
// mask is cut to the shape, so it reaches a little OUTSIDE the wall: two shapes traced a px apart leave a sliver neither covers. A
// wall facing hidden ground is a real border and keeps its soft edge.
function _fogSharedWalls(m, s, f, shapes, feather, bx, by) {
  if (!(feather > 0)) return;
  const how = x => (x.mode === 'shroud' || x.mode === 'half' ? x.mode : 'reveal'), mine = how(s);
  const open = shapes.filter(x => x !== s && x.vertices.length >= 3 && how(x) !== 'shroud');
  if (!open.length) return;
  const tol = feather * FOG_SCALE * FOG_WALL_TOL, step = feather * FOG_SCALE, into = feather * 1.6;
  const scaled = { vertices: f.verts, holes: f.holes, handles: f.handles }, edges = flatVertexCount(s);
  m.save();
  m.fillStyle = _mapInk('edit');
  m.beginPath();
  // ⚠ Out over the wall ONLY where the neighbour stands as this one does: between a revealed shape and a half one, whichever is
  // painted last would win a strip on the wrong side.
  for (const [group, out] of [[open.filter(x => how(x) === mine), feather * 0.25], [open.filter(x => how(x) !== mine), 0]]) {
    if (!group.length) continue;
    for (let e = 0; e < edges; e++) {
      const spans = sharedWallSpans(s, e, group, tol, step), frame = spans.length ? doorEdgeFrame(scaled, e) : null;
      if (!frame) continue;
      for (const sp of spans) {
        // Pulled in at both ends by its outward reach, or a tab of cleared ground sticks out of the block at a wall's end.
        const s0 = sp.from / FOG_SCALE + out, s1 = sp.to / FOG_SCALE - out;
        if (!(s1 > s0)) continue;
        // Both ends are read off the wall itself, so the band follows a bent one and does not cut across its chord.
        const p0 = doorFramePoint(frame, s0 / frame.len), p1 = doorFramePoint(frame, s1 / frame.len);
        m.moveTo(p0.x + p0.nx * out - bx, p0.y + p0.ny * out - by);
        m.lineTo(p1.x + p1.nx * out - bx, p1.y + p1.ny * out - by);
        m.lineTo(p1.x - p1.nx * into - bx, p1.y - p1.ny * into - by);
        m.lineTo(p0.x - p0.nx * into - bx, p0.y - p0.ny * into - by);
        m.closePath();
      }
    }
  }
  m.fill();
  m.restore();
}

function _fogPaint(s, o, out = fogDataCtx) {
  if (s.vertices.length < 3) return;
  if (s.mode === 'shroud') _fogShroud(out, _fogShape(s)); else _fogOpen(out, s, o.shapes);
}

// ── A shape's doors ──
// Notches cut through its walls, all as a reveal, with no rag: that is for a long border and only makes a tab this small patchy.
const _fogDoorSize = o => ({ width: o.door.width / FOG_SCALE, depth: o.door.depth / FOG_SCALE });
const _fogDoorIn = (depth, feather) => Math.max(depth, feather * 1.5 + 3);

function _fogDoors(s, o, out = fogDataCtx) {
  const size = _fogDoorSize(o);
  if (!s.doors || !s.doors.length || s.vertices.length < 3 || !(size.width > 0) || !(size.depth > 0)) return;
  const open = s.doors.filter(d => o.opens(s, d));
  if (!open.length) return;
  // Holes and handles with it, so a door on an inner wall cuts its notch there and one on a bent wall lies on the curve.
  const f = _fogShape(s), scaled = { vertices: f.verts, holes: f.holes, handles: f.handles };
  // ⚠ Held under the notch's own depth: the feather is meant for a room's edge and rounds a door into a blob.
  const feather = Math.min(_fogFeather(), size.depth * 0.35);
  // ⚠ Deeper on the OWNER's side only, and only where that side is cleared already and it cannot be seen: it joins the notch to the
  // worn edge. On both sides it would set the depth of every door whose owner is the hidden shape of a shared wall.
  const inward = s.mode !== 'shroud' ? _fogDoorIn(size.depth, _fogFeather()) : size.depth;
  const cuts = open.map(d => doorNotchCorners(scaled, d, size.width, size.depth, inward)).filter(Boolean);
  if (!cuts.length) return;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of cuts) for (const p of [c.outerL, c.outerR, c.innerL, c.innerR]) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const pad = Math.ceil(feather) + 2, bx = Math.floor(minX) - pad, by = Math.floor(minY) - pad;
  const m = _fogMask(Math.ceil(maxX - minX) + pad * 2, Math.ceil(maxY - minY) + pad * 2);
  m.filter = feather > 0 ? `blur(${feather}px)` : 'none';
  m.fillStyle = _mapInk('edit');
  for (const c of cuts) {
    m.beginPath();
    [c.innerL, c.outerL, c.outerR, c.innerR].forEach((p, i) => (i ? m.lineTo(p.x - bx, p.y - by) : m.moveTo(p.x - bx, p.y - by)));
    m.closePath();
    m.fill();
  }
  m.filter = 'none';
  out.save();
  out.globalCompositeOperation = 'destination-out';
  out.globalAlpha = 1;
  out.drawImage(m.canvas, bx, by);
  out.restore();
}

// ── All of them ──
function _fogGround() { if (baseFogCanvas) fogDataCtx.drawImage(baseFogCanvas, 0, 0); else _fogFill(fogDataCtx); }

// What the last build drew: the canvases and measures it read, and each shape as { id, sig, box }. ⚠ Whatever paints the fog outside a
// build drops it, or a repaint of a part would trust px a whole build no longer makes.
let _fogBuilt = null;

function _fogBuild(o) {
  if (!fogDataCtx) return;
  _fogWipe(fogDataCtx);
  _fogGround();
  // Backwards: the first in the list is painted last and wins.
  for (let i = o.shapes.length - 1; i >= 0; i--) _fogPaint(o.shapes[i], o);
  // ⚠ DOORS AFTER EVERY SHAPE: a door straddles its wall, and a hidden neighbour painted later would lie over it.
  for (const s of o.shapes) _fogDoors(s, o);
  _fogBuilt = _fogNow(o);
}

// Every px a shape's own paint and its doors' notches can reach, grown a px, with every door counted whether it is open now or not.
function _fogBox(s, feather, size) {
  if (!s.vertices || s.vertices.length < 3) return null;
  const pad = Math.ceil(feather) + 3, bb = shapeBBox(s);
  const box = { x0: Math.floor(bb.minX / FOG_SCALE) - pad, y0: Math.floor(bb.minY / FOG_SCALE) - pad, x1: Math.ceil(bb.maxX / FOG_SCALE) + pad, y1: Math.ceil(bb.maxY / FOG_SCALE) + pad };
  if (!s.doors || !s.doors.length || !(size.width > 0) || !(size.depth > 0)) return box;
  const f = _fogShape(s), scaled = { vertices: f.verts, holes: f.holes, handles: f.handles };
  for (const d of s.doors) {
    const c = doorNotchCorners(scaled, d, size.width, size.depth, _fogDoorIn(size.depth, feather));
    if (!c) continue;
    for (const p of [c.outerL, c.outerR, c.innerL, c.innerR]) {
      box.x0 = Math.min(box.x0, Math.floor(p.x) - pad); box.y0 = Math.min(box.y0, Math.floor(p.y) - pad);
      box.x1 = Math.max(box.x1, Math.ceil(p.x) + pad); box.y1 = Math.max(box.y1, Math.ceil(p.y) + pad);
    }
  }
  return box;
}
function _fogNow(o) {
  const feather = _fogFeather(), size = _fogDoorSize(o);
  try {
    return { key: [fogDataCanvas, baseFogCanvas, cloudCanvas, fogDataCanvas.width, fogDataCanvas.height, size.width, size.depth, o.reach],
      shapes: o.shapes.map(s => ({ id: s.id, sig: JSON.stringify(s), box: _fogBox(s, feather, size) })) };
  } catch (_) { return null; }
}

// After a change to shapes alone, only the box the changed ones covered before and after is cleared and painted again, with every shape
// that touches it, in the whole walk's order, so every px is what a whole build makes. Anything else is built whole.
function _fogRebuild(o) {
  if (!fogDataCtx) return;
  const was = _fogBuilt, now = _fogNow(o), same = was && now && was.key.every((k, i) => k === now.key[i]);
  const plan = same ? fogDirtyRegion(was.shapes, now.shapes, Math.ceil(o.reach / FOG_SCALE) + 1, fogDataCanvas.width, fogDataCanvas.height) : { full: true };
  if (plan.full) { _fogBuild(o); return; }
  _fogBuilt = now;
  const r = plan.rect, c = fogDataCtx;
  if (!r) return;
  c.save();
  c.beginPath();
  c.rect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  c.clip();
  c.clearRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
  _fogGround();
  const near = i => fogBoxesMeet(now.shapes[i].box, r, 0);
  for (let i = o.shapes.length - 1; i >= 0; i--) if (near(i)) _fogPaint(o.shapes[i], o);
  for (let i = 0; i < o.shapes.length; i++) if (near(i)) _fogDoors(o.shapes[i], o);
  c.restore();
}

// ── The soft mask both screens show ──
let _fogPadded = null, _fogPaddedCtx = null;   // never _fogScratch, which is sized to every shape
function _fogSoften(src, dst) {
  const w = src.width, h = src.height, blur = scaledRadius(FOG_BLUR, _fogScaleNow());
  // Blurred with fog round it, 3× the radius for the whole of the tail, so the map's edge samples fog and not nothing.
  const pad = blur * 3, pw = w + pad * 2, ph = h + pad * 2, rim = pad + FOG_EDGE;
  if (!_fogPadded || _fogPadded.width !== pw || _fogPadded.height !== ph) { _fogPadded = _mapCanvas(pw, ph); _fogPaddedCtx = _fogPadded.getContext('2d'); } else _fogPaddedCtx.clearRect(0, 0, pw, ph);
  const c = _fogPaddedCtx;
  c.drawImage(src, pad, pad);
  c.fillStyle = _fogInk();
  c.fillRect(0, 0, pw, rim);
  c.fillRect(0, ph - rim, pw, rim);
  c.fillRect(0, 0, rim, ph);
  c.fillRect(pw - rim, 0, rim, ph);
  dst.clearRect(0, 0, w, h);
  dst.filter = `blur(${blur}px)`;
  dst.drawImage(_fogPadded, -pad, -pad);
  dst.filter = 'none';
}
function _fogLay() {
  if (!fogDataCanvas) return;
  const { width: w, height: h } = fogDataCanvas;
  if (!fogBlurCanvas || fogBlurCanvas.width !== w || fogBlurCanvas.height !== h) { fogBlurCanvas = _mapCanvas(w, h); fogBlurCtx = fogBlurCanvas.getContext('2d'); }
  _fogSoften(fogDataCanvas, fogBlurCtx);
  if (!_map.tv) pixiUpdateFogBlurTexture();
}

// What would be left were the brush's layer cleared and every shape kept, as a mask. ⚠ On canvases of its own: the fog, the brush's
// layer and the last build's record stay as they are.
let _fogOutData = null, _fogOutBlur = null;
function _fogOutside(o) {
  if (!fogDataCanvas) return null;
  const { width: w, height: h } = fogDataCanvas;
  if (!_fogOutData || _fogOutData.width !== w || _fogOutData.height !== h) { _fogOutData = _mapCanvas(w, h); _fogOutBlur = _mapCanvas(w, h); }
  const c = _fogOutData.getContext('2d', FOG_CTX_OPTS);
  _fogWipe(c);
  for (let i = o.shapes.length - 1; i >= 0; i--) _fogPaint(o.shapes[i], o, c);
  for (const s of o.shapes) _fogDoors(s, o, c);
  _fogSoften(_fogOutData, _fogOutBlur.getContext('2d'));
  return _fogOutBlur;
}

// ── The brush ──
const _fogCut = (c, reveal, x, y, w, h) => { if (reveal) { c.clip(); c.clearRect(x, y, w, h); } else { c.fillStyle = _fogInk(); c.fill(); } };
// One round of it, in fog px.
function _fogRound(c, x, y, r, reveal) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  _fogCut(c, reveal, x - r, y - r, r * 2, r * 2);
  c.restore();
}
// A stroke's pieces as one path, so a long one is painted once. `r` and the points in map px.
function _fogStroke(c, pieces, r, reveal) {
  const fr = r / FOG_SCALE;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  c.save();
  c.beginPath();
  for (const p of pieces) {
    const steps = Math.max(1, Math.floor(Math.hypot(p.x2 - p.x1, p.y2 - p.y1) / (r / 4)));
    for (let i = 0; i <= steps; i++) {
      const k = i / steps, x = (p.x1 + (p.x2 - p.x1) * k) / FOG_SCALE, y = (p.y1 + (p.y2 - p.y1) * k) / FOG_SCALE;
      c.moveTo(x + fr, y);
      c.arc(x, y, fr, 0, Math.PI * 2);
      x0 = Math.min(x0, x - fr); y0 = Math.min(y0, y - fr); x1 = Math.max(x1, x + fr); y1 = Math.max(y1, y + fr);
    }
  }
  _fogCut(c, reveal, x0, y0, x1 - x0, y1 - y0);
  c.restore();
}

// ── The cleared ground ──
// Hidden and half-hidden ground shows no light and no effect on the players' screen: a mask the size of the fog, null before any fog
// came. On the DM's it is there only while the DM looks as the players do. Half is the fog's own partial alpha, so the cut lies just above 0.
const FOG_CLEARED_MOST = 3;
let _fogBits = null, _fogCleared = null, _fogClearedOld = false, _fogClearedGen = 0;

function _fogBitsMask(bits, w, h) {
  const el = _mapCanvas(w, h), c = el.getContext('2d'), img = c.createImageData(w, h);
  for (let i = 0; i < bits.length; i++) if (bits[i]) img.data[i * 4 + 3] = 255;
  c.putImageData(img, 0, 0);
  return el;
}
function _fogClearedRead() {
  _fogClearedOld = false;
  if (!fogDataCtx) return;
  const { width: w, height: h } = fogDataCanvas, px = fogDataCtx.getImageData(0, 0, w, h).data, bits = new Uint8Array(w * h);
  const old = _fogBits && _fogCleared && _fogCleared.width === w && _fogBits.length === bits.length ? _fogBits : null;
  // The box of what changed, [x0, y0, x1, y1) in fog px: an effect outside it keeps its mask.
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < bits.length; i++) {
    const b = px[i * 4 + 3] <= FOG_CLEARED_MOST ? 1 : 0;
    bits[i] = b;
    if (old && old[i] !== b) {
      const x = i % w, y = (i - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
    }
  }
  if (old && x1 < 0) return;
  _fogBits = bits;
  _fogCleared = _fogBitsMask(bits, w, h);
  _fogCleared.gen = ++_fogClearedGen;
  _fogCleared.change = old ? [x0, y0, x1 + 1, y1 + 1] : null;
  if (_map.tv) { _lightsOld = true; _map.changed('grid'); }   // the lights and the grid lit at an edge follow the same cut
}
// ⚠ A whole fog read back: asked for only where something is drawn that needs it, and read only after the fog changed.
function fogCleared() {
  if (_map.tv && _fogClearedOld) _fogClearedRead();
  return _fogCleared;
}

const _fogPng = el => new Promise(resolve => el.toBlob(b => resolve(b || null), 'image/png'));

// ── The fog, to the app ──
// A build takes { shapes: [{ id, vertices, holes, handles, cornerRadius, cornerRadii, mode: 'shroud' | 'half' | 'reveal', doors }], the
// first lying over the rest, door: { width, depth } in map px, opens(shape, door): whether a door is cut now, reach: how far in map px a
// door looks for a neighbour }.
kit.fog = {
  scale: FOG_SCALE,
  // A map w by h starts, wholly fogged; `bare`: its fog is about to be loaded.
  make(w, h, bare) {
    const fw = Math.ceil(w / FOG_SCALE), fh = Math.ceil(h / FOG_SCALE);
    [fogDataCanvas, fogDataCtx] = _fogCanvas(fw, fh);
    [baseFogCanvas, baseFogCtx] = _fogCanvas(fw, fh);
    if (!bare) { _fogFill(fogDataCtx); _fogFill(baseFogCtx); }
  },
  drop() { fogDataCanvas = fogDataCtx = baseFogCanvas = baseFogCtx = null; },
  // Whether a map's fog is here: on the DM's screen, or come to the players'.
  has: () => !!fogDataCanvas,
  build: _fogBuild,
  rebuild: _fogRebuild,
  // The mask made again from the fog, and shown.
  lay: _fogLay,

  // ── By hand ──
  // The brush pressed at (x, y), `r` round, and its stroke's pieces: [{ x1, y1, x2, y2 }]; all in map px.
  press(x, y, r, reveal) {
    _fogBuilt = null;
    for (const c of [fogDataCtx, baseFogCtx]) if (c) _fogRound(c, x / FOG_SCALE, y / FOG_SCALE, r / FOG_SCALE, reveal);
  },
  stroke(pieces, r, reveal) { for (const c of [fogDataCtx, baseFogCtx]) if (c) _fogStroke(c, pieces, r, reveal); },
  // The brush's layer, all of it cleared or all of it fogged; the shapes stay until the next build.
  base(reveal) { if (reveal) _fogWipe(baseFogCtx); else _fogFill(baseFogCtx); },

  // ── Kept, saved and given back ── the brush's layer alone, since the shapes are kept as shapes.
  copy: () => new _KitFogPicture(_fogCopy(baseFogCanvas)),
  put(picture) { baseFogCanvas = _fogCopy(_fogPics.get(picture)); baseFogCtx = baseFogCanvas.getContext('2d', FOG_CTX_OPTS); },
  // As a PNG Blob; `picture`: of a sealed one, the open map's without it. Null when there is none.
  bytes: picture => { const el = picture ? _fogPics.get(picture) : baseFogCanvas; return el ? _fogPng(el) : Promise.resolve(null); },
  // The open map's from a Blob or an address, wholly fogged when there is none or it will not decode. ⚠ The canvases are taken at the
  // call: a decode that lands after a newer map made its own would draw this fog into that one's, and its next save would keep the blend.
  async load(from) {
    const to = [fogDataCtx, baseFogCtx], url = from instanceof Blob ? URL.createObjectURL(from) : from || null;
    let img = null;
    try { if (url) img = await _stageImage(url); } catch (_) { img = null; }
    for (const c of to) { if (img) c.drawImage(img, 0, 0, c.canvas.width, c.canvas.height); else _fogFill(c); }
    if (from instanceof Blob) URL.revokeObjectURL(url);
  },
  // The fog of a map w by h map px that is not open, from a Blob or a sealed picture; wholly fogged when there is none.
  async picture(from, w, h) {
    const el = _mapCanvas(Math.ceil(w / FOG_SCALE), Math.ceil(h / FOG_SCALE)), c = el.getContext('2d');
    try {
      const src = from instanceof Blob ? await createImageBitmap(from) : _fogPics.get(from);
      c.drawImage(src, 0, 0, el.width, el.height);
      if (src.close) src.close();
    } catch (_) { _fogFill(c); }
    return new _KitFogPicture(el);
  },
  // On a sealed picture, in fog px: { round: [x, y, r] }, { box: [x, y, w, h] }, or all of it; hard-edged, as the brush is.
  paint(picture, area, reveal) {
    const c = _fogPics.get(picture).getContext('2d'), box = area.box || [0, 0, picture.width, picture.height];
    if (area.round) _fogRound(c, ...area.round, reveal);
    else if (reveal) c.clearRect(...box);
    else { c.fillStyle = _fogInk(); c.fillRect(...box); }
  },
  // A number that differs when the fog does, by its alpha alone: a PNG and back keeps alpha exactly but not colour.
  print(picture) {
    const px = _fogPics.get(picture).getContext('2d').getImageData(0, 0, picture.width, picture.height).data;
    let h = 0x811c9dc5;
    for (let i = 3; i < px.length; i += 4) h = Math.imul(h ^ px[i], 16777619);
    return h >>> 0;
  },

  // ── To the players' screen ── as it lies, px for px. ⚠ NEVER ENCODED: a PNG of a big map's fog took 60 ms and more on the click's own path.
  pixels: () => fogDataCtx.getImageData(0, 0, fogDataCanvas.width, fogDataCanvas.height),
  // The fog of a map w by h arrived. ⚠ BOTH SIDES are compared: two maps can share a width, and a kept canvas would squash the new mask.
  take(px, w, h) {
    const fw = Math.ceil(w / FOG_SCALE), fh = Math.ceil(h / FOG_SCALE);
    if (!fogDataCanvas || fogDataCanvas.width !== fw || fogDataCanvas.height !== fh) { fogDataCanvas = _mapCanvas(fw, fh); fogDataCtx = fogDataCanvas.getContext('2d'); }
    if (px.width === fw && px.height === fh) fogDataCtx.putImageData(px, 0, 0);
    else {
      const c = _mapCanvas(px.width, px.height);
      c.getContext('2d').putImageData(px, 0, 0);
      _fogWipe(fogDataCtx);
      fogDataCtx.drawImage(c, 0, 0, fw, fh);
    }
    _fogClearedOld = true;
  },
  // The mask, for the one who draws the map small, and the ground it leaves clear.
  mask: () => fogBlurCanvas,
  cleared: () => fogCleared(),
  // Whether the brush's layer has any cleared ground, read off 64 px so a huge map costs nothing.
  touched() {
    if (!baseFogCanvas) return false;
    const c = _mapCanvas(64, 64).getContext('2d', FOG_CTX_OPTS);
    c.imageSmoothingQuality = 'high';
    c.drawImage(baseFogCanvas, 0, 0, 64, 64);
    const px = c.getImageData(0, 0, 64, 64).data;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 255) return true;
    return false;
  },
};
