'use strict';
// gridLines.js — the grid's lines over the map and their light at the edge of an effect or a light, on the DM's layer ('grid') or on the
// players' ('under'). `view` is the piece of the map shown and where it lies (srcX … dstH, cw, ch); `grid` is { kind: 'square' |
// 'hex-pointy', cell, x, y, colour, strength, weight, line: 'solid' | 'dashed' | 'dotted' }, its cell and place in map px.

// N map px wide, so a line scales with the zoom; the floor keeps a thin one visible.
const GRID_LEAST_W = 0.75;
const GRID_LEAST_CELL = 4;   // screen px of a cell below which the lines are a smear and are not drawn
const GRID_LIT_WIDER = 1.8;
const GRID_LIT = 0.70;       // how strong its light at an edge is

// Dashes and gaps grow with the line's width and the zoom, so the pattern holds its shape on the map at every zoom; a dot is a
// near-zero dash that the round cap draws as a circle.
function _gridDash(line, weight, scale) {
  const u = Math.max(weight, 1.5) * scale;
  if (line === 'dashed') return [u * 4, u * 3];
  if (line === 'dotted') return [0.001, u * 3];
  return [];
}

// `tone`: every line in this colour, whole and wider, for the light at an edge.
function _gridLines(c, vp, g, tone) {
  const scale = vp.dstW / vp.srcW, weight = g.weight * (tone ? GRID_LIT_WIDER : 1);
  if (g.cell * scale < GRID_LEAST_CELL || vp.srcW <= 0 || vp.srcH <= 0) return;
  c.save();
  c.beginPath();
  c.rect(vp.dstX, vp.dstY, vp.dstW, vp.dstH);
  c.clip();
  c.strokeStyle = tone ? _mapInk(tone) : g.colour;
  c.globalAlpha = tone ? 1 : g.strength;
  c.lineWidth = Math.max(GRID_LEAST_W, g.weight * scale) * (tone ? GRID_LIT_WIDER : 1);
  c.setLineDash(_gridDash(g.line, weight, scale));
  c.lineCap = g.line === 'dotted' ? 'round' : 'butt';
  c.beginPath();
  if (g.kind === 'square') _gridSquares(c, vp, g, scale); else _gridHexes(c, vp, g, scale);
  c.stroke();
  c.restore();
}

function _gridSquares(c, vp, g, scale) {
  const c0 = Math.floor((vp.srcX - g.x) / g.cell), c1 = Math.ceil((vp.srcX - g.x + vp.srcW) / g.cell);
  const r0 = Math.floor((vp.srcY - g.y) / g.cell), r1 = Math.ceil((vp.srcY - g.y + vp.srcH) / g.cell);
  // Each line starts on a grid crossing, never the view's edge: the dash pattern restarts at every subpath, and an edge start
  // would make the dashes crawl as the view pans.
  const sxAt = i => vp.dstX + (g.x + i * g.cell - vp.srcX) * scale, syAt = i => vp.dstY + (g.y + i * g.cell - vp.srcY) * scale;
  for (let i = c0; i <= c1; i++) { c.moveTo(sxAt(i), syAt(r0)); c.lineTo(sxAt(i), syAt(r1)); }
  for (let i = r0; i <= r1; i++) { c.moveTo(sxAt(c0), syAt(i)); c.lineTo(sxAt(c1), syAt(i)); }
}

function _gridHexes(c, vp, g, scale) {
  const hw = g.cell * Math.sqrt(3), rowStep = 1.5 * g.cell;
  const colMin = Math.floor((vp.srcX - g.x - hw) / hw), colMax = Math.ceil((vp.srcX - g.x + vp.srcW + hw) / hw);
  const rowMin = Math.floor((vp.srcY - g.y - g.cell * 2) / rowStep), rowMax = Math.ceil((vp.srcY - g.y + vp.srcH + g.cell * 2) / rowStep);
  for (let row = rowMin; row <= rowMax; row++) for (let col = colMin; col <= colMax; col++) {
    const cx = g.x + col * hw + (row & 1) * hw / 2, cy = g.y + row * rowStep;
    for (let k = 0; k < 6; k++) {
      const angle = Math.PI / 3 * k + Math.PI / 6;
      const px = vp.dstX + (cx + g.cell * Math.cos(angle) - vp.srcX) * scale, py = vp.dstY + (cy + g.cell * Math.sin(angle) - vp.srcY) * scale;
      if (k) c.lineTo(px, py); else c.moveTo(px, py);
    }
    c.closePath();
  }
}

// ── The light at an edge ──
// The grid lit in a shape's own colour, bright at its edge and gone within one cell inward, so the middle shows the plain grid and
// the cells along the edge stay countable. ⚠ It lies HERE, on the grid's own layer: the effects and lights are below it.

function _gridBox(shapes) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const rings of shapes) for (const ring of rings) for (const v of ring) {
    if (v.x < x1) x1 = v.x; if (v.x > x2) x2 = v.x;
    if (v.y < y1) y1 = v.y; if (v.y > y2) y2 = v.y;
  }
  return { x1, y1, x2, y2 };
}

// `x`, `y` in map px stand at the corner, `s` to each map px.
function _gridFill(c, shapes, x, y, s, pad = 0) {
  c.fillStyle = _mapInk('edit');
  for (const rings of shapes) {
    c.beginPath();
    for (const ring of rings) {
      ring.forEach((v, i) => { const px = (v.x - x + pad) * s, py = (v.y - y + pad) * s; if (i) c.lineTo(px, py); else c.moveTo(px, py); });
      c.closePath();
    }
    c.fill('evenodd');
  }
}

// The falloff, in map px and kept per shape and cell: the shape less its own blurred copy, so it is bright at the edge and gone
// within one cell without a distance per pixel.
const GRID_MASK_MAX = 1024;
const _gridMasks = new Map();
function _gridMask(it, box, cell) {
  const kept = _gridMasks.get(it.key);
  if (kept && kept.cell === cell) return kept;
  const w = box.x2 - box.x1 + 2 * cell, h = box.y2 - box.y1 + 2 * cell, s = Math.min(1, GRID_MASK_MAX / Math.max(w, h));
  const W = Math.max(1, Math.ceil(w * s)), H = Math.max(1, Math.ceil(h * s));
  const shape = _mapDrawOn(_mapCanvas(W, H)), blurred = _mapDrawOn(_mapCanvas(W, H)), out = _mapDrawOn(_mapCanvas(W, H));
  _gridFill(shape.c, it.shapes, box.x1, box.y1, s, cell);
  blurred.c.filter = 'blur(' + (cell * 0.35 * s) + 'px)';
  blurred.c.drawImage(shape.el, 0, 0);
  out.c.drawImage(shape.el, 0, 0);
  out.c.globalCompositeOperation = 'destination-out';
  out.c.drawImage(blurred.el, 0, 0);
  // Right at the edge the blurred copy is half there; drawn over itself the edge comes back to full.
  out.c.globalCompositeOperation = 'source-over';
  out.c.drawImage(out.el, 0, 0);
  const m = { canvas: out.el, x: box.x1 - cell, y: box.y1 - cell, s, cell };
  _gridMasks.set(it.key, m);
  return m;
}

const _gridWork = [];   // work canvases kept between drawings: a drag draws on every move, and fresh ones are garbage
function _gridScratch(i, W, H) {
  const l = _gridWork[i] || (_gridWork[i] = _mapDrawOn(_mapCanvas())), { el, c } = l;
  if (el.width < W || el.height < H) _mapFit(el, { w: Math.max(el.width, W), h: Math.max(el.height, H) });
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, W, H);
  return l;
}

function _gridLit(ctx, vp, g, it, o) {
  const scale = vp.dstW / vp.srcW, box = _gridBox(it.shapes);
  // ⚠ THE LINES ARE DRAWN IN THIS SHAPE'S BOX, never the whole view: every cell of the region is walked, and a hex cell is a
  // six-point subpath, so the view would build the entire grid once per effect.
  const mx1 = Math.max(box.x1, vp.srcX), my1 = Math.max(box.y1, vp.srcY);
  const mx2 = Math.min(box.x2, vp.srcX + vp.srcW), my2 = Math.min(box.y2, vp.srcY + vp.srcH);
  if (mx2 <= mx1 || my2 <= my1) return;
  const w = (mx2 - mx1) * scale, h = (my2 - my1) * scale, W = Math.ceil(w) + 2, H = Math.ceil(h) + 2;
  const mask = _gridMask(it, box, g.cell), lines = _gridScratch(0, W, H), l = lines.c;
  _gridLines(l, { srcX: mx1, srcY: my1, srcW: mx2 - mx1, srcH: my2 - my1, dstX: 0, dstY: 0, dstW: w, dstH: h }, g, it.tone);
  l.globalCompositeOperation = 'destination-in';
  l.drawImage(mask.canvas, (mask.x - mx1) * scale, (mask.y - my1) * scale, mask.canvas.width / mask.s * scale, mask.canvas.height / mask.s * scale);
  // The crisp outline, so the lines stop at the edge the effect draws and not at the mask's softer copy.
  const clip = _gridScratch(1, W, H);
  _gridFill(clip.c, it.shapes, mx1, my1, scale);
  l.drawImage(clip.el, 0, 0);
  // On the TV the cells stop where the effect or light itself does: half fog is see-through, and they would give the room away.
  const within = o.cut && fogCleared();
  if (within) l.drawImage(within, -mx1 * scale, -my1 * scale, o.cut.w * scale, o.cut.h * scale);
  ctx.save();
  ctx.globalAlpha = GRID_LIT;
  ctx.drawImage(lines.el, 0, 0, W, H, vp.dstX + (mx1 - vp.srcX) * scale, vp.dstY + (my1 - vp.srcY) * scale, W, H);
  ctx.restore();
}

kit.grid = {
  clear(on) { const { el, c } = _mapLayer(on); c.clearRect(0, 0, el.width, el.height); },
  // `lit`: { shapes: [{ key, tone, shapes: [[ring of { x, y }, holes…]] }], cut: { w, h } }, in map px: the shapes whose edge lights the
  // lines, a shape's key new whenever its outline is; `cut`: the map's size, told where only ground the fog has cleared may be lit.
  draw(on, view, grid, lit) {
    const { c } = _mapLayer(on), live = new Set();
    kit.grid.clear(on);
    _gridLines(c, view, grid);
    for (const it of lit.shapes) { live.add(it.key); _gridLit(c, view, grid, it, lit); }
    for (const k of _gridMasks.keys()) if (!live.has(k)) _gridMasks.delete(k);
  },
  // Cut out where the fog lies, the map being w by h at (x, y): a grid lies over the fog on this screen and under it on the players'.
  cutByFog(on, x, y, w, h) {
    if (!fogBlurCanvas) return;
    const { c } = _mapLayer(on);
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(fogBlurCanvas, x, y, w, h);
    c.restore();
  },
};
