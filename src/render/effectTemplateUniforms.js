'use strict';
// effectTemplateUniforms.js — a template material's record (effectMaterials.js) turned into the uniforms of the effect
// template (effectTemplate.js): the steps it lists, the noise its base reads, and zeros for everything else.

// The octave sets oct() reads: 0 the kinds' fbm, 1 sN, 2 one noise, 3 the soft two-octave noise, 4 the flame's fbm.
// Each is a step matrix (columns), the weights (first, ratio after the first, ratio after that, the matrix's scale on
// later steps) and the offsets (first step, later steps).
function _fxtOctaves() {
  const sets = [
    [[1.624, -1.218, 1.218, 1.624], [0.5, 0.5, 0.5, 1], [0, 0, 0, 0], 4],
    [[2.03, 0, 0, 2.03], [0.6, 0.28 / 0.6, 0.12 / 0.28, 4.1 / 2.03 / 2.03], [3, 3, 7 - 3 * 4.1 / 2.03, 7 - 3 * 4.1 / 2.03], 3],
    [[1, 0, 0, 1], [1, 0, 0, 1], [0, 0, 0, 0], 1],
    [[2.03, 0, 0, 2.03], [0.65, 0.35 / 0.65, 1, 1], [3, 3, 3, 3], 2],
    [[2.03, 0, 0, 2.03], [0.5, 0.5, 0.5, 1], [11, 7, 11, 7], 5],
  ];
  return { uOctM: new Float32Array(sets.flatMap(x => x[0])), uOctW: new Float32Array(sets.flatMap(x => x[1])),
    uOctC: new Float32Array(sets.flatMap(x => x[2])), uOctN: new Int32Array(sets.map(x => x[3])) };
}

// Every uniform the template declares, by name: its type and array length.
const _FXT_DECLS = (() => {
  const out = {};
  for (const m of _FXT_FRAG.matchAll(/uniform\s+(?:highp\s+)?(int|float|vec2|vec3|vec4)\s+([^;]+);/g)) {
    for (const part of m[2].split(',')) {
      const a = part.trim().match(/^(\w+)(?:\[(.+)\])?$/);
      if (a) out[a[1]] = { type: m[1], n: a[2] ? Number(a[2]) || MAX_FX_VERTS : 1 };
    }
  }
  return out;
})();
const _FXT_SIZE = { int: 1, float: 1, vec2: 2, vec3: 3, vec4: 4 };

// A record's array steps: its prefix in the uniform names, the uniform its length goes to, and its first slot.
const FXT_ARRAYS = { samples: ['Smp', 'uSmpN', 0], fields: ['Wf', null, 0], cells: ['Vo', 'uVoN', 0],
  cracks: ['Ck', 'uCkN', 0], sparkles: ['Sk', 'uSkN', 0], sparklesEnd: ['Sk', 'uSkEndN', 2] };

// A base's noise requests (requests() in the template), from the record's settings: [slot, base point, matrix or scale,
// offset, velocity, octave set]. A term the material leaves at 0 is skipped.
function _fxtRequests(rec, u) {
  const L = [], S = rec.steps || {}, g = (k) => { for (const st of Object.values(S)) if (!Array.isArray(st) && k in st) return st[k]; return 0; };
  const q = (slot, b, m, o, v, set) => L.push([slot, b, typeof m === 'number' ? [m, 0, 0, m] : m, o || [0, 0], v || [0, 0], set]);
  if (rec.base === 'surface') {
    if (g('OffA')) { q(0, 0, 0.01, [0, 0], [0.12, 0.12], 0); q(1, 0, 0.01, [5, 5], [-0.1, -0.1], 0); }
    if (g('Flow')) q(2, 0, 0.005, [0, 0], [0.025, -0.02], 2);
    if (g('Tongue')) { q(3, 0, 0.07, [0, 0], [0.16, -0.12], 2); q(4, 0, 0.03, [0, 2], [-0.1, 0], 2); }
    if (g('PgWa')) { q(5, 0, g('PgWf'), [0, 0], g('PgWv1'), 0); q(6, 0, g('PgWf'), g('PgWo2'), g('PgWv2'), 0); }
    if (g('Ice')) {
      q(12, 0, 0.015, [0, 0], [0.02, 0.02], 0); q(13, 0, 0.11, 0, 0, 0); q(14, 0, 0.035, 0, 0, 0); q(15, 0, 0.045, 0, 0, 0);
      q(16, 1, 0.025, [7, 11.9], 0, 2); q(17, 1, 0.08, [1, 1.7], 0, 2); q(18, 1, 0.2, [4, 6.8], 0, 2);
      q(19, 0, 0.05, [0, 11], [0.04, 0.06], 2); q(20, 0, 0.7, [3, 3], 0, 2); q(21, 0, 0.23, [7, 7], 0, 2);
      q(22, 0, 0.12, [0, 0], [0.05, 0.05], 0); q(23, 0, 0.08, [5, 5], 0, 2);
    }
    if (g('GlowFl')) q(9, 0, 0.05, [0, 0], [1.1, 0.7], 2);
    if (g('GlMode')) for (const [slot, G] of [[7, g('Gl1')], [8, g('Gl2')]]) q(slot, 0, G[0], [0, G[3]], [G[1], G[2]], 2);
  } else if (rec.base === 'cloud') {
    if (g('Bloom')) q(0, 1, 0.045, [0, 0], [0.05, -0.04], 1);
    if (g('HzA')) { q(1, 2, 0.009, [5, 5], 0, 1); q(2, 2, 0.022, [9, 9], 0, 1); }
  } else if (rec.base === 'flame' && rec.look) {
    const k = rec.look, sp = typeof FX_LOOK !== 'undefined' ? FX_LOOK.speed : 1, es = k.edgeSpeed || 0, ef = k.edgeFreq || 0;
    if (k.toon) { q(0, 1, 0.9, [0, 0], [0.03 * sp, -0.05 * sp], 4); q(1, 1, 0.9, [17, 17], [-0.04 * sp, -0.03 * sp], 4); }
    q(2, 2, 1, [0, 0], [0.9 * sp, 0], 4); q(3, 2, 2.6, [0, 5], [2.2 * sp, 0], 4);
    if (k.core) q(4, 2, 1.7, [0, 30], [1.8 * sp, 0], 4);
    if (k.liquid) q(5, 1, 1.1, [0, 0], [0.05, 0.03], 4);
    if (k.flicker) q(6, 4, [0, 0.004, 0, 0], [0, 0], [5, 0], 2);
    if (k.edgeReach) {
      q(7, 1, 5, [0, 0], [0.6 * es, -0.4 * es], 2);
      q(12, 1, ef * 1.3, [0, 0], [0.07 * es, -0.05 * es], 2); q(13, 1, ef * 2.7, [0, 0], [-0.11 * es, -0.04 * es], 2);
      q(14, 3, ef * 3, [0, 3], [0.18 * es, 0], 2); q(19, 1, 3.2, 0, 0, 4);
    }
    if (k.haze) q(15, 1, 1.6, [0, 0], [0.15, -0.6 * sp], 4);
    if (k.smoke) { q(16, 2, 0.85, [40, 0], [0.5 * sp, 0], 4); q(17, 2, 1.9, [0, 20], [1.1 * sp, 0], 4); }
    if (k.scorch) q(18, 1, 1.3, 0, 0, 4);
  }
  u.uNqS.fill(-1);
  for (const [slot, b, m, o, v, set] of L) {
    u.uNqB[slot] = b; u.uNqS[slot] = set; u.uNqM.set(m, slot * 4); u.uNqOV.set([...o, ...v], slot * 4);
    u.uNqN = Math.max(u.uNqN, slot + 1);
  }
}

const _FXT_KIND_HASH = [0.1031, 0.1031, 0.1031];

// A template material's uniforms: every one the template declares, the record's steps set and the rest 0. A step's
// setting is named by its uniform without the u (`RimDC`); an array step's entries by the name after its prefix.
function fxtUniforms(rec) {
  const u = {};
  for (const [name, { type, n }] of Object.entries(_FXT_DECLS)) {
    const len = _FXT_SIZE[type] * n;
    u[name] = n > 1 || len > 1 ? (type === 'int' ? new Int32Array(len) : new Float32Array(len)) : 0;
  }
  const put = (name, v, slot) => {
    const dc = _FXT_DECLS[name];
    if (!dc) throw new Error('effect template has no uniform ' + name);
    if (typeof u[name] === 'number') u[name] = v;
    else u[name].set(Array.isArray(v) ? v : [v], (slot || 0) * _FXT_SIZE[dc.type]);
  };
  Object.assign(u, _fxtOctaves(), { uL1: 1, uL2: 2, uL3: 3, uL5: 5, uHashK: new Float32Array(_FXT_KIND_HASH) });
  for (const [step, set] of Object.entries((rec && rec.steps) || {})) {
    const arr = FXT_ARRAYS[step];
    if (!arr) { for (const [k, v] of Object.entries(set)) put('u' + k, v); continue; }
    set.forEach((entry, i) => { for (const [k, v] of Object.entries(entry)) put('u' + arr[0] + k, v, arr[2] + i); });
    if (arr[1]) put(arr[1], set.length);
  }
  if (rec) _fxtRequests(rec, u);
  return u;
}

// A material's uniforms without those a mesh sets itself: the shape, the clock and the flame's look (effects.js).
const _FXT_OWN = new Set([..._FX_KIND_COMMON.concat(_FXT_FLAME).matchAll(/uniform\s+\w+\s+([^;]+);/g)]
  .flatMap(m => m[1].split(',').map(x => x.trim().replace(/\[.*$/, ''))).concat('uRimS'));
function fxtLookUniforms(rec) {
  const u = fxtUniforms(rec);
  for (const k of _FXT_OWN) delete u[k];
  return u;
}

// The outer ring sampled FXT_RIM times by arc length, into `out` as the bolts read it (inPt in the template): each
// sample's point and the normal of its edge, turned toward `hub`. Set once per shape, so no pixel walks the outline.
function fxtRimSamples(ring, hub, out) {
  out.fill(0);
  const n = ring.length;
  let per = 0;
  for (let i = 0; i < n; i++) per += Math.hypot(ring[(i + 1) % n].x - ring[i].x, ring[(i + 1) % n].y - ring[i].y);
  if (n < 2 || !(per > 0)) return out;
  let i = 0, acc = 0;
  for (let k = 0; k < FXT_RIM; k++) {
    const s = k * per / FXT_RIM;
    let a = ring[i], b = ring[(i + 1) % n], len = Math.hypot(b.x - a.x, b.y - a.y);
    while (acc + len < s && i < n - 1) { acc += len; i++; a = ring[i]; b = ring[(i + 1) % n]; len = Math.hypot(b.x - a.x, b.y - a.y); }
    const f = len > 0 ? Math.min(1, (s - acc) / len) : 0, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
    let nx = len > 0 ? -(b.y - a.y) / len : 0, ny = len > 0 ? (b.x - a.x) / len : 0;
    if (nx * (hub[0] - x) + ny * (hub[1] - y) < 0) { nx = -nx; ny = -ny; }
    out.set([x, y, nx, ny], k * 4);
  }
  return out;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { fxtUniforms, fxtLookUniforms, fxtRimSamples, FXT_ARRAYS };
