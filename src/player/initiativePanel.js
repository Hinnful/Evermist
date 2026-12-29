'use strict';
// initiativePanel.js — the fight's turn order on the TV: a chain of names at every TV edge but the DM's own, each copy
// facing its edge, over a mist that flows along the chain in the map's fog theme. initiativeTv.js sends the slots and
// the DM's seat; initiativePlan.js lays the copies out. One window-sized canvas of its own, in the Player window or the
// two-map shell. It never touches the map canvases or doRender, and its frame loop runs only while the panel is shown.

// Everything is laid out in a reference TV 1080 units high, so names are 2.7% of the window's height whatever its
// size or the map's zoom; INP_S scales the glyph passes from that.
const INP_REF_H = 1080, INP_U = 0.027 * INP_REF_H, INP_S = INP_U / 38;
const INP_FPS_MS = 33;
const INP_FONT = 'Alegreya, Georgia, "Times New Roman", serif';
const INP_NAME_FONT = '700 ' + INP_U + 'px ' + INP_FONT;
// ⚠ Monsters are red in every fog theme, by the DM's call; everything else on the panel takes the theme.
const INP_MONSTER_RED = [222, 46, 38];
const INP_LINE = 50, INP_CELL = 4.8, INP_DIAMOND = 5;
// Start fight and End fight run one wave along the chain: a front p * 1.75 - 0.2, the mist's edge 0.14 wide, a name's
// 0.1 wide and 0.3 behind the mist coming in, ahead of it going out.
const INP_WAVE_MS = 2400, INP_BREATH_S = 14;

let _inp = null;

const _inpMix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const _inpLum = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
const _inpRgba = (c, a) => 'rgba(' + c.map(v => Math.round(Math.max(0, Math.min(255, v)))).join(',') + ',' + (a == null ? 1 : a) + ')';
const _inpSs = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _inpCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

// The colours, from the theme's own record: hex is the fog, rim its living edge, doorLight the door glow.
function _inpPalette(id) {
  const th = typeof fogThemeRecord === 'function' ? fogThemeRecord(id) : null;
  const hex = th ? th.hex : '#1a1a2e', fog = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const door = (th ? th.doorLight : [0.804, 0.824, 0.961]).map(v => v * 255), rim = (th ? th.rim : [0.6, 0.64, 0.85]).map(v => v * 255);
  // Blood's rim is black (a dark edge); the panel takes its light from the door glow instead.
  const accent = _inpLum(rim) > 0.15 ? rim : door.map(v => v * 0.85);
  const lit = fog.map(v => v * 1.55), grey = c => Array(3).fill(_inpLum(c) * 255);
  // Every theme's core gets the same darkness, so legibility never depends on the theme.
  const dense = fog.map(v => v * Math.min(1.6, 0.17 / _inpLum(fog)));
  const wisp = _inpMix(lit, accent, 0.35);
  return {
    body: _inpMix(_inpMix(dense, grey(dense), 0.35), accent, 0.04),
    wisp: _inpMix(wisp, grey(wisp), 0.4),
    pale: _inpMix(_inpMix(accent, [255, 255, 255], 0.2), grey(accent), 0.3),
    accent, name: _inpMix([255, 255, 255], door, 0.16), num: _inpMix(accent, [255, 255, 255], 0.35), halo: fog.map(v => v * 0.28),
  };
}

// Value noise in 0..1, three octaves, enough for a slow drift.
const _inpPerm = (() => {
  const p = Array.from({ length: 256 }, (_, i) => i), out = new Uint8Array(512);
  let s = 7;
  for (let i = 255; i > 0; i--) { s = s * 16807 % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) out[i] = p[i & 255];
  return out;
})();
const _inpHash = (x, y) => _inpPerm[(_inpPerm[x & 255] + y) & 511] / 255;
function _inpVn(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = _inpHash(xi, yi), b = _inpHash(xi + 1, yi), c = _inpHash(xi, yi + 1), d = _inpHash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const _inpFbm = (x, y) => _inpVn(x, y) * 0.55 + _inpVn(x * 2.1 + 5.2, y * 2.1 + 1.3) * 0.3 + _inpVn(x * 4.3 + 9.1, y * 4.3 + 7.7) * 0.15;

// How much of a thing at chain position s shows at wave progress p.
function _inpWave(s, p, dir, name) {
  const w = name ? 0.1 : 0.14, f = p * 1.75 - 0.2, lag = name ? 0.3 : 0;
  return dir === 'out' ? _inpSs(f + lag - w, f + lag + w, s) : 1 - _inpSs(f - lag - w, f - lag + w, s);
}

// ─── The mist: a coarse field per copy, drawn up to size ─────────────────────

// One copy's field, once per layout: the cells' mask (each line's own share and its chain position, for the wave) and
// the fade away from the edge. Cells outside every line's reach stay clear for good.
function _inpMistInit(cp) {
  const L = cp.lines, ox = Math.min(...L.map(l => l.x0)) - 240, len = Math.max(...L.map(l => l.x1)) + 240 - ox;
  const depth = L[0].d + INP_LINE * 2.4, cols = Math.ceil(len / INP_CELL), rows = Math.ceil(depth / INP_CELL), n = cols * rows;
  const c = _inpCanvas(cols, rows), g = c.getContext('2d');
  const mk = { cols, rows, ox, depth, c, g, img: g.createImageData(cols, rows), m0: new Float32Array(n), jit: null,
    fall: new Float32Array(rows), per: L.map(() => ({ v: new Float32Array(n), s: new Float32Array(n) })), noise: null };
  for (let j = 0; j < rows; j++) {
    const d = depth - (j + 0.5) * INP_CELL;
    mk.fall[j] = 1 - 0.25 * _inpSs(0, depth, d);
    for (let i = 0; i < cols; i++) {
      const x = ox + (i + 0.5) * INP_CELL, k = j * cols + i;
      L.forEach((ln, l) => {
        const v = _inpSs(ln.x0 - 240, ln.x0 - 12, x) * (1 - _inpSs(ln.x1 + 12, ln.x1 + 240, x)) * (1 - _inpSs(ln.d - 4.8, ln.d + INP_LINE * 2.1, d));
        mk.per[l].v[k] = v;
        mk.per[l].s[k] = (ln.li + Math.min(1, Math.max(0, (x - ln.x0) / Math.max(1, ln.x1 - ln.x0)))) / ln.n;
        if (v > mk.m0[k]) mk.m0[k] = v;
      });
    }
  }
  return mk;
}

// The wave's ragged front, built only when a wave plays.
function _inpMistJit(mk) {
  const jit = mk.jit = new Float32Array(mk.cols * mk.rows);
  for (let j = 0; j < mk.rows; j++) {
    const d = mk.depth - (j + 0.5) * INP_CELL;
    for (let i = 0; i < mk.cols; i++) jit[j * mk.cols + i] = (_inpFbm((mk.ox + (i + 0.5) * INP_CELL) / 48, d / 48) - 0.5) * 0.08;
  }
  return jit;
}

// The drifting noise is read off a ring of grid points one cell apart, so a frame costs four reads a cell rather than
// three octaves of noise. The drift only walks down in a and b; the ring fills the columns and rows it walks onto.
const INP_NG = INP_CELL / 84, INP_DRIFT = 0.09 / INP_NG, INP_RISE = 0.015 / INP_NG, INP_SLACK = 16;
const _inpMod = (v, n) => ((v % n) + n) % n;
function _inpNoiseFill(N, a0, a1, b0, b1) {
  for (let b = b0; b < b1; b++) {
    const row = _inpMod(b, N.nv) * N.nu;
    for (let a = a0; a < a1; a++) N.data[row + _inpMod(a, N.nu)] = _inpFbm(a * INP_NG, b * INP_NG);
  }
}
function _inpNoiseRing(mk, aBase, bBase) {
  let N = mk.noise;
  const lowA = aBase, lowB = bBase - mk.rows + 1;
  if (!N || aBase + mk.cols + 1 >= N.a0 + N.nu || bBase + 1 >= N.b0 + N.nv || lowA < N.a0 - N.nu || lowB < N.b0 - N.nv) {
    N = mk.noise = { nu: mk.cols + 2 + INP_SLACK * 2, nv: mk.rows + 2 + INP_SLACK * 2, a0: lowA - INP_SLACK, b0: lowB - INP_SLACK };
    N.data = new Float32Array(N.nu * N.nv);
    _inpNoiseFill(N, N.a0, N.a0 + N.nu, N.b0, N.b0 + N.nv);
    return N;
  }
  if (lowA < N.a0) { const a0 = lowA - INP_SLACK; _inpNoiseFill(N, a0, N.a0, N.b0, N.b0 + N.nv); N.a0 = a0; }
  if (lowB < N.b0) { const b0 = lowB - INP_SLACK; _inpNoiseFill(N, N.a0, N.a0 + N.nu, b0, N.b0); N.b0 = b0; }
  return N;
}

// A mist cell's colour for its density a, in 1024 steps: denser is the body, thinner the wisp, a pale rim between.
function _inpMistLut(P) {
  if (P.lut) return P.lut;
  const lut = new Uint32Array(1024), b = new Uint8ClampedArray(lut.buffer);
  for (let i = 0; i < 1024; i++) {
    const a = i / 1023, r = (a - 0.35) / 0.14, rim = Math.exp(-r * r) * 0.5, mix = a > 0.75 ? 0 : (0.75 - a) / 0.75;
    for (let c = 0; c < 3; c++) b[i * 4 + c] = P.body[c] + (P.wisp[c] - P.body[c]) * mix + (P.pale[c] - P.body[c]) * rim * 0.5;
    b[i * 4 + 3] = Math.min(0.9, a * 0.86 + rim * 0.12) * 255;
  }
  return (P.lut = lut);
}

// Two columns' tables stacked by weight, A's at step 0 and B's at the last, built once per pair of themes.
const INP_MIX_Q = 32, INP_MIX_HALF = 40;
function _inpMixLut(s, A, B) {
  const key = A + '>' + B;
  if (s.mix[key]) return s.mix[key];
  const a = new Uint8ClampedArray(_inpMistLut(_inpPal(s, A)).buffer), b = new Uint8ClampedArray(_inpMistLut(_inpPal(s, B)).buffer);
  const lut = new Uint32Array(INP_MIX_Q * 1024), o = new Uint8ClampedArray(lut.buffer);
  for (let q = 0; q < INP_MIX_Q; q++) {
    const w = q / (INP_MIX_Q - 1);
    for (let i = 0; i < 4096; i++) o[q * 4096 + i] = a[i] + (b[i] - a[i]) * w;
  }
  return (s.mix[key] = lut);
}

// The table a copy's mist reads and, when the copy crosses the split, each cell's step in it. The steps hang on the
// split, so they are rebuilt only when the DM's divider moves.
function _inpMistLook(s, cp, col) {
  const mk = cp.mist || (cp.mist = _inpMistInit(cp));
  if (col.x == null || col.A === col.B) return { lut: _inpMistLut(_inpPal(s, col.A)), wq: null };
  if (mk.wx !== col.x) {
    const { cols, rows } = mk, wq = mk.wq || (mk.wq = new Uint8Array(cols * rows)), T = _inpEdgeT(cp.edge, s.W, INP_REF_H);
    let lo = INP_MIX_Q, hi = -1;
    for (let j = 0; j < rows; j++) {
      const y = -mk.depth + (j + 0.5) * INP_CELL;
      for (let i = 0; i < cols; i++) {
        const x = mk.ox + (i + 0.5) * INP_CELL, q = Math.round(_inpSs(col.x - INP_MIX_HALF, col.x + INP_MIX_HALF, T[0] * x + T[2] * y + T[4]) * (INP_MIX_Q - 1));
        wq[j * cols + i] = q; if (q < lo) lo = q; if (q > hi) hi = q;
      }
    }
    mk.wx = col.x; mk.wAll = lo === hi ? lo : -1;
  }
  if (mk.wAll === 0) return { lut: _inpMistLut(_inpPal(s, col.A)), wq: null };
  if (mk.wAll === INP_MIX_Q - 1) return { lut: _inpMistLut(_inpPal(s, col.B)), wq: null };
  return { lut: _inpMixLut(s, col.A, col.B), wq: mk.wq };
}

// One copy's mist at time t, in its edge's own frame: x along the edge, y negative into the TV. `p` is the wave's
// progress, or 1 once it has settled.
function _inpMist(cp, look, t, p, dir) {
  const mk = cp.mist, { cols, rows, m0, per, fall } = mk, { lut, wq } = look;
  const breath = 0.88 + 0.12 * Math.sin(t * Math.PI * 2 / INP_BREATH_S), settled = p >= 1;
  const jit = settled ? null : mk.jit || _inpMistJit(mk);
  const px = mk.px32 || (mk.px32 = new Uint32Array(mk.img.data.buffer));
  // The noise drifts along the reading direction, so the flow says which way the turns go.
  const U0 = mk.ox / INP_CELL + 0.5 - t * INP_DRIFT, V0 = mk.depth / INP_CELL - 0.5 - t * INP_RISE;
  const aBase = Math.floor(U0), bBase = Math.floor(V0), fu = U0 - aBase, fv = V0 - bBase, N = _inpNoiseRing(mk, aBase, bBase), nd = N.data;
  const col = mk.col || (mk.col = new Int32Array(cols + 1));
  for (let i = 0; i <= cols; i++) col[i] = _inpMod(aBase + i, N.nu);
  for (let j = 0; j < rows; j++) {
    const r0 = _inpMod(bBase - j, N.nv) * N.nu, r1 = _inpMod(bBase - j + 1, N.nv) * N.nu;
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      let m = m0[k];
      if (m <= 0) continue;
      if (!settled) {
        m = 0;
        for (const ln of per) if (ln.v[k] > 0) m = Math.max(m, ln.v[k] * _inpWave(ln.s[k] + jit[k], p, dir, false));
        if (m <= 0) { px[k] = 0; continue; }
      }
      m *= breath * fall[j];
      const c0 = col[i], c1 = col[i + 1], n0 = nd[r0 + c0] + (nd[r0 + c1] - nd[r0 + c0]) * fu, n1 = nd[r1 + c0] + (nd[r1 + c1] - nd[r1 + c0]) * fu;
      let u = (m * 1.05 + (n0 + (n1 - n0) * fv - 0.5) * 1.1 - 0.12) / 0.78, z = m * 5;
      u = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u); z = z >= 1 ? 1 : z * z * (3 - 2 * z);
      px[k] = lut[(wq ? wq[k] << 10 : 0) + ((u * z * 1023 + 0.5) | 0)];
    }
  }
  mk.g.putImageData(mk.img, 0, 0);
  return [mk.c, mk.ox, -mk.depth, cols * INP_CELL, rows * INP_CELL];
}

// ─── The words: each name and the diamond drawn once per theme and size ──────

const _inpLabel = s => s.name != null ? s.name : (s.word || 'Monster') + (s.count > 1 ? ' ×' + s.count : '');

// A sprite at device resolution: the accent glow, the dark halo, then the glyph, as the sheets drew them.
function _inpSprite(st, key, w, paint) {
  const hit = st.sprites.get(key);
  if (hit) return hit;
  const D = st.D, pad = 14 * INP_S, h = INP_LINE, c = _inpCanvas(Math.ceil((w + pad * 2) * D), Math.ceil((h + pad * 2) * D));
  const g = c.getContext('2d'), P = _inpPal(st, key.split('|')[0]);
  g.setTransform(D, 0, 0, D, pad * D, (pad + h / 2) * D);
  for (const [sh, bl] of [[_inpRgba(P.accent, 0.08), 11], [_inpRgba(P.halo, 0.85), 5], [null, 0]]) {
    g.shadowColor = sh || 'transparent'; g.shadowBlur = bl * INP_S * D;
    paint(g, P);
  }
  const sp = { c, pad, w: c.width / D, h: c.height / D };
  st.sprites.set(key, sp);
  return sp;
}

function _inpNameSprite(st, theme, slot, w) {
  return _inpSprite(st, theme + '|n|' + (slot.name != null ? 'a' : 'm') + _inpLabel(slot), w, (g, P) => {
    g.font = INP_NAME_FONT; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillStyle = _inpRgba(slot.name != null ? P.name : INP_MONSTER_RED);
    g.fillText(_inpLabel(slot), 0, 1);
  });
}

function _inpDiamondSprite(st, theme) {
  return _inpSprite(st, theme + '|d', INP_DIAMOND * 2, (g, P) => {
    const r = INP_DIAMOND;
    g.fillStyle = _inpRgba(P.num, 0.85);
    g.beginPath(); g.moveTo(r, -r); g.lineTo(r * 2, 0); g.lineTo(r, r); g.lineTo(0, 0); g.closePath(); g.fill();
  });
}

// ─── On screen ───────────────────────────────────────────────────────────────

// This window's fog theme. A two-map half answers for its own column; the shell asks each half.
function initiativePanelTheme() {
  return typeof fogTheme === 'string' ? (fogThemePending || fogTheme) : 'default';
}

// The two columns' themes and the split's x in reference units, read live from the shell; a single Player has one
// column and no split.
function _inpColumns(W) {
  if (typeof stageFrameWindow !== 'function') { const t = initiativePanelTheme(); return { A: t, B: t, x: null }; }
  const of = id => {
    try { const w = stageFrameWindow(id); return (w && typeof w.initiativePanelTheme === 'function' && w.initiativePanelTheme()) || 'default'; } catch (_) { return 'default'; }
  };
  return { A: of('A'), B: of('B'), x: _stageSplit * W };
}

const _inpPal = (s, th) => s.pal[th] || (s.pal[th] = _inpPalette(th));

// Each edge's frame: x along the edge as its reader reads, y negative into the TV.
const _inpEdgeT = (e, W, H) => ({ b: [1, 0, 0, 1, 0, H], t: [-1, 0, 0, -1, W, 0], l: [0, 1, -1, 0, 0, 0], r: [0, -1, 1, 0, W, H] })[e];

function _inpEnsure() {
  if (_inp) return _inp;
  const canvas = document.createElement('canvas');
  canvas.id = 'initiative-tv';
  canvas.className = 'ui-turns';
  canvas.hidden = true;
  document.body.appendChild(canvas);
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  _inp = { canvas, ctx: canvas.getContext('2d'), slots: null, seat: 0, dir: 'in', t0: 0, raf: 0, last: 0, copies: [],
    size: '', D: 1, W: 0, themes: '', pal: {}, mix: {}, sprites: new Map(), dirty: false, fontReady: false, mq };
  window.addEventListener('resize', () => { _inp.size = ''; });
  // ⚠ Canvas text never waits for a web font: a name drawn before Alegreya lands stays in the fallback for good.
  document.fonts.load(INP_NAME_FONT).catch(() => {}).then(() => {
    _inp.fontReady = true;
    _inp.size = '';
    _inpRun();
  });
  return _inp;
}

function _inpRun() {
  const s = _inp;
  if (s.slots && s.fontReady && !s.raf) { s.last = 0; s.raf = requestAnimationFrame(_inpFrame); }
}

// The slots from the DM and the DM's seat, or null slots to take the panel down. Coming up plays the wave in; a
// change while shown redraws at once; going down plays the wave out and then clears.
function initiativePanelShow(slots, seat) {
  if (!Array.isArray(slots) && !(_inp && _inp.slots)) return;
  const s = _inpEnsure();
  if (!Array.isArray(slots)) {
    if (s.dir !== 'out') Object.assign(s, { dir: 'out', t0: performance.now(), dirty: true });
  } else {
    if (!s.slots || s.dir === 'out') Object.assign(s, { dir: 'in', t0: performance.now() });
    Object.assign(s, { slots, seat: seat || 0, size: '', dirty: true });
  }
  s.canvas.hidden = false;
  _inpRun();
}

function _inpFrame(now) {
  const s = _inp;
  if (!s.slots) { s.raf = 0; return; }
  s.raf = requestAnimationFrame(_inpFrame);
  const still = !!(s.mq && s.mq.matches), p = still ? 1 : Math.min(1, (now - s.t0) / INP_WAVE_MS);
  if (s.dir === 'out' && p >= 1) {
    cancelAnimationFrame(s.raf);
    Object.assign(s, { slots: null, raf: 0, copies: [], sprites: new Map() });
    s.canvas.hidden = true;
    return;
  }
  const Wp = window.innerWidth, Hp = window.innerHeight, dpr = window.devicePixelRatio || 1, size = Wp + 'x' + Hp + '@' + dpr;
  if (size !== s.size) {
    s.canvas.width = Math.round(Wp * dpr); s.canvas.height = Math.round(Hp * dpr);
    s.D = Hp / INP_REF_H * dpr; s.W = INP_REF_H * Wp / Hp; s.size = size; s.sprites = new Map();
    s.ctx.font = INP_NAME_FONT;
    s.copies = initiativeChain(s.slots, s.seat, s.W, INP_REF_H, sl => s.ctx.measureText(_inpLabel(sl)).width);
    s.dirty = true;
  }
  const col = _inpColumns(s.W), key = col.A + '|' + col.B + '|' + col.x;
  if (key !== s.themes) { s.themes = key; s.dirty = true; }
  // Each name and diamond takes the column under its own centre.
  const themeAt = (T, x, y) => col.x == null || T[0] * x + T[2] * y + T[4] < col.x ? col.A : col.B;
  if (!s.dirty && (still || now - s.last < INP_FPS_MS)) return;
  s.dirty = false; s.last = now;
  const t = still ? 0 : now / 1000, ctx = s.ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, s.canvas.width, s.canvas.height);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  s.copies.forEach(cp => {
    const T = _inpEdgeT(cp.edge, s.W, INP_REF_H);
    ctx.setTransform(s.D, 0, 0, s.D, 0, 0);
    ctx.transform(...T);
    const [c, x, y, w, h] = _inpMist(cp, _inpMistLook(s, cp, col), t, p, s.dir);
    ctx.globalAlpha = 1;
    ctx.drawImage(c, x, y, w, h);
    for (const ln of cp.lines) for (const it of ln.items) {
      const a = p >= 1 ? 1 : _inpWave(it.s, p, s.dir, true);
      if (a <= 0.01) continue;
      const th = themeAt(T, it.sep ? it.x : it.x + it.w / 2, -ln.d);
      const sp = it.sep ? _inpDiamondSprite(s, th) : _inpNameSprite(s, th, it.slot, it.w), x0 = it.sep ? it.x - INP_DIAMOND : it.x;
      ctx.globalAlpha = a;
      ctx.drawImage(sp.c, x0 - sp.pad, -ln.d - INP_LINE / 2 - sp.pad, sp.w, sp.h);
    }
  });
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
