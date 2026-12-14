'use strict';

// effects.js — map effects: the `effects` array's model and its meshes. The array and its id
// counter live in state.js beside `polygons`.
//
// AN EFFECT IS A POLYGON: the same record as a room, carrying a `material` where a room carries a
// fog `mode`. That is what lets the Select tool, vertex and edge dragging, corner rounding and
// Delete serve both from one set of paths in tools.js.
//
// What crosses to the Player is that record, never pixels — the Player paints the same fire from
// the same material name.
//
// THE LOOK IS A FLAMING FRAME (docs/DECISIONS.md, docs/PRODUCT.md). The outline burns with tongues
// that lick INWARD and dissolve, so the zone reads as holding the hazard rather than spilling it.
// PROCEDURAL, with no image assets: readymade fire clips smear when stretched to a room.
//
// ⚠ THE FIRE IS A SHADER OVER THE POLYGON'S OWN DISTANCE FIELD, never strokes. One PIXI.Mesh per
// effect covers the bounding box, and the fragment shader grows fire in the band just inside the
// edge — which is why it survives any drawn shape, rounded or not.
//
// Effects draw UNDER the fog on both screens, and on the TV only round the cleared part of their own
// zone (_applyFxFog), so an effect in an unexplored room gives nothing away — no stripping guard.

// Flame reach INTO the zone, in map units, tied to the grid so the fire stays proportional to the
// map whatever its resolution. Tongues pack about one grid cell apart, for the same reason.
function _gridCell() { return (typeof gridSize !== 'undefined' && gridSize) ? gridSize : 70; }
// Inward reach scales with the material's heightMul: a tall fire, a low acid rim.
function _flameHeight(mat) { return Math.max(20, Math.min(140, _gridCell() * 0.55 * effectMaterial(mat).look.heightMul)); }
// Cinder seam packs tongues about a third of a cell apart along the edge.
function _flameAlong()  { return 2.2 / Math.max(24, _gridCell()); }

// ─── The effects array ────────────────────────────────────────────────────────

// Called by tools.js when a shape is committed in Effects mode. Takes the SAME vertex list a room
// would have been built from. A placed size passes its `preset` (presetGeometry.js), an additive field.
function addEffect(vertices, preset) {
  pushUndo();
  const id = nextEffectId++;
  const mat = EFFECT_MATERIALS[currentMaterial] ? currentMaterial : 'fire';
  const e = { id, vertices, material: mat, cornerRadius: 0, ...(preset ? { preset } : {}) };
  effects.push(e);
  effectsChanged();
  // Rides the Auto/Manual sync gate exactly as a fog reveal does. scheduleAutoSync sends fog and
  // effects together, so the two never disagree about when the Player updates.
  if (!isPlayer) { scheduleAutoSync(); scheduleAutoSave(); }
  return e;
}

// Replace the whole list — a scene load, an undo, or a Player receiving a push.
function setEffects(list) {
  effects = (list || []).map(copyShapeRings);
  effectsChanged();
}

function clearEffects() {
  if (!effects.length) return;
  effects = [];
  effectsChanged();
}

// The one hook that tells the render path the array changed. A function rather than a shared dirty
// flag, so the graphics bookkeeping stays inside this file.
let _effectSpritesDirty = false, _fxCellSeen = 0;   // the cell the quads were padded for (_fxQuad)
function effectsChanged() {
  _effectSpritesDirty = true;
  // The grid's ember relight (grid.js) lives on the grid canvas, not here, so a change to the
  // effects has to redraw the grid too. On the Player that promotes to a viewport redraw.
  if (typeof gridDirty !== 'undefined') gridDirty = true;
  // ⚠ AND ASK FOR THE FRAME. The fire rides the ticker, but the ember grid is Canvas-2D and only
  // paints inside doRender, which nothing else schedules when a new effect list arrives.
  if (typeof scheduleRender === 'function') scheduleRender();
}

// One PIXI.Mesh per effect, its geometry the shape's bounding box in MAP coordinates. The fragment
// shader does the rest from the polygon's vertices, passed as a uniform.
const _fxInstances = new Map();   // effect id → { mesh, geom, buf, verts:Float32Array, geomKey }
let _fxLayerRef = null;           // which pixiEffectsLayer the meshes were built against

// roundEffectRing (fogGeometry.js) traces the outline as points with the corners rounded, the
// same fillet the fog pipeline draws, sampled into vertices the distance shader can walk.

function _decimate(ring, cap) {
  if (ring.length <= cap) return ring;
  const keep = [], stride = ring.length / cap;
  for (let i = 0; i < cap; i++) keep.push(ring[Math.floor(i * stride)]);
  return keep;
}

// ⚠ EACH RING IS DECIMATED ON ITS OWN, never the concatenation: one stride walks over a ring
// boundary and can leave a small hole with a single point. The budget is shared in proportion to
// raw ring length, with a floor of three points per ring.
function _roundedPolyRings(poly, defaultR, perVertR) {
  const rings = polyRings(poly);
  const rounded = [];
  let offset = 0;
  for (const ring of rings) {
    rounded.push(roundEffectRing(ring, defaultR, perVertR, offset, poly.handles));
    offset += ring.length;
  }
  const total = rounded.reduce((t, r) => t + r.length, 0);
  if (total <= MAX_FX_VERTS) return rounded;
  const floor = 3;
  const spare = MAX_FX_VERTS - floor * rounded.length;
  if (spare <= 0) return rounded.map(r => _decimate(r, Math.max(1, Math.floor(MAX_FX_VERTS / rounded.length))));
  const caps = rounded.map(r => floor + Math.floor(spare * (r.length / total)));
  return rounded.map((r, i) => _decimate(r, caps[i]));
}

// The bounding box, padded to give the atmosphere room: a little on the sides for spark drift and
// the soft edge, and MORE on top (smaller y) so haze can climb above the zone.
function _fxQuad(verts, cell) {
  let loX = Infinity, loY = Infinity, hiX = -Infinity, hiY = -Infinity;
  for (const v of verts) {
    if (v.x < loX) loX = v.x; if (v.x > hiX) hiX = v.x;
    if (v.y < loY) loY = v.y; if (v.y > hiY) hiY = v.y;
  }
  const side = cell * 0.9, top = cell * 2.7;
  loX -= side; hiX += side; hiY += side; loY -= top;
  return new Float32Array([loX, loY, hiX, loY, hiX, hiY, loX, hiY]);
}

// Where a web's spokes meet: the outer ring's area centroid, moved up by 8% of its height.
function _fxHub(ring) {
  let a = 0, cx = 0, cy = 0, loY = Infinity, hiY = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], c = p.x * q.y - q.x * p.y;
    a += c; cx += (p.x + q.x) * c; cy += (p.y + q.y) * c;
    if (p.y < loY) loY = p.y; if (p.y > hiY) hiY = p.y;
  }
  if (Math.abs(a) < 1e-6) return [ring[0].x, ring[0].y];
  return [cx / (3 * a), cy / (3 * a) - (hiY - loY) * 0.08];
}

function _fxGeomKey(e) {
  // Corner radius is part of the shape now, so a rounding change reloads the outline. The material
  // ends the key, or picking Acid for a placed fire keeps its fire uniforms. The cell starts it: the quad pads by cells.
  let k = _gridCell() + '|' + (e.cornerRadius || 0) + '|' + (e.cornerRadii ? e.cornerRadii.join(',') : '') + '|' +
          (e.handles ? JSON.stringify(e.handles) : '') + '|';
  for (const ring of polyRings(e)) {
    for (const v of ring) k += (v.x | 0) + ',' + (v.y | 0) + ';';
    k += '/';
  }
  return k + e.material;
}

// An effect's meshes, one per program it draws with (fxtPrograms): its template base, and a special layer over it.
function _fxMeshes(inst) { return inst.meshes; }

function _ringLength(ring) {
  let len = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

function _destroyFxInstance(inst) {
  _dropFxMask(inst);
  for (const m of _fxMeshes(inst)) {
    if (m.parent) m.parent.removeChild(m);
    if (m.filters) m.filters[0].destroy();
    m.destroy();          // leaves the shared geometry and the cached shader alone
  }
  inst.geom.destroy();
  _dropFxPre(inst);
}

// Load an effect's vertices into both meshes: the polygon into each shader uniform, the bounding
// box into the shared geometry. Called on create and whenever the shape moves.
function _loadFxGeometry(inst, e) {
  const rings = _roundedPolyRings(e, e.cornerRadius || 0, e.cornerRadii || null);
  // ⚠ uBreak IS DERIVED AFTER DECIMATION, or a ring that lost points closes in the wrong place.
  inst.verts.fill(0);
  inst.breaks.fill(0);
  let n = 0;
  for (const ring of rings) {
    if (ring.length < 3 || n >= MAX_FX_VERTS) continue;
    inst.breaks[n] = 1;
    for (const v of ring) {
      if (n >= MAX_FX_VERTS) break;
      inst.verts[n * 2] = v.x; inst.verts[n * 2 + 1] = v.y; n++;
    }
  }
  const mat = effectMaterial(e.material), L = mat.look, ring0 = rings[0] || e.vertices, hub = _fxHub(ring0);
  let cx = 0, cy = 0;
  for (const v of e.vertices) { cx += v.x; cy += v.y; }
  const cen = [cx / e.vertices.length, cy / e.vertices.length], rim = fxtRimSamples(ring0, hub, new Float32Array(FXT_RIM * 4));
  for (const m of inst.meshes) {
    const u = m.shader.uniforms;
    if (m.fxProg.startsWith('template-')) Object.assign(u, _fxtLook(e.material), { uRimS: rim });
    u.uVerts = inst.verts; u.uBreak = inst.breaks; u.uCount = n;
    // The ticks wrap on the outer ring's length, which the shader cannot sum cheaply per pixel.
    u.uPerim = rings[0] ? _ringLength(rings[0]) : 0;
    u.uTint = mat.tint || [1, 1, 1];
    u.uHub = hub;
    u.uInR = ringsInRadius(rings);
    if (!L) continue;
    u.uWarm = mat.warm; u.uCentroid = cen; u.uRamp = effectRamp(e.material);
    u.uDiss = L.diss; u.uSmoke = L.smoke;
    u.uSparkCol = L.sparkCol; u.uSmokeCol = L.smokeCol; u.uSteamCol = L.steamCol; u.uSteam = L.steam;
    u.uToon = L.toon; u.uCore = L.core;
    u.uSpill = L.spill; u.uFlicker = L.flicker; u.uScorch = L.scorch; u.uDrift = L.drift;
    u.uToonSoft = L.toonSoft || 0; u.uToonOut = L.toonOut || 0; u.uBgTong = L.bgTong || 0;
  }
  inst.geom.getBuffer('aVertexPosition').update(_fxQuad(rings[0] || e.vertices, _gridCell()));
}

// A template material's uniforms, built once per material.
const _fxtLooks = {};
function _fxtLook(name) {
  const key = EFFECT_MATERIALS[name] ? name : 'fire';
  return _fxtLooks[key] || (_fxtLooks[key] = fxtLookUniforms(EFFECT_MATERIALS[key]));
}

// An effect's ES 1.00 source as ES 3.00, for a WebGL2 renderer.
// ⚠ PIXIJS LINKS AN ES 1.00 PROGRAM TWICE, the second time only to pin its attribute, which doubled every effect's
// compile on the first launch after an update. An ES 3.00 program carries no name define, so its source alone is
// the cache key.
function _fxEs3(src, frag) {
  return '#version 300 es\n' + (frag
    ? src.replace('precision highp float;', 'precision highp float;\nout vec4 fxColor;').replace(/\bvarying\b/g, 'in')
      .replace(/\bgl_FragColor\b/g, 'fxColor').replace(/\btexture2D\b/g, 'texture')
    : src.replace(/\battribute\b/g, 'in').replace(/\bvarying\b/g, 'out')).trim();
}

// ⚠ ONE FIXED PROGRAM NAME PER PROGRAM AND PASS. PixiJS names an unnamed program by creation order, and the name is
// part of the source the GPU's program cache keys on, so a program first used in another order, or in the TV window,
// compiled again: Thorns froze the window for seconds. A program is a template base ('template-surface') or a kind of
// _FX_KIND_FRAG; the old flame passes and one-pass kinds are gone, so no name is reused for another source.
function _fxSource(kind) { return kind.startsWith('template-') ? fxtSource(kind) : _FX_KIND_FRAG[kind]; }
function _fxProgram(kind, pass) {
  let frag = _fxSource(kind);
  if (pass === '-pre') frag = _FX_PRE_FRAG[kind];
  else if (pass === '' && _fxPreOn(kind)) frag = '#define FX_PRE\n' + frag;
  const es3 = pixiApp.renderer.context.webGLVersion === 2;
  return PIXI.Program.from(es3 ? _fxEs3(_FX_VERT, false) : _FX_VERT, es3 ? _fxEs3(frag, true) : frag, 'fx-' + kind + pass);
}

function _fxShader(kind, pass, verts, breaks) {
  return new PIXI.Shader(_fxProgram(kind, pass), Object.assign(kind.startsWith('template-') ? fxtUniforms(null) : {}, {
    uVerts: verts, uBreak: breaks,
    uCount: 0, uTime: 0, uHeight: 40, uSpeed: FX_LOOK.speed, uAlong: 0.03,
    uDiss: 0, uWarm: 0.30, uFill: FX_LOOK.fill, uG: 70, uRamp: effectRamp('fire'),
    uSmoke: 0, uCentroid: [0, 0],
    uSparkCol: [0, 0, 0], uSmokeCol: [0, 0, 0], uSteamCol: [0, 0, 0], uSteam: 0,
    uToon: 0, uCore: 0, uSpill: 0, uFlicker: 0, uScorch: 0, uDrift: 0,
    uPerim: 0, uTint: [1, 1, 1], uHub: [0, 0], uInR: 1e4, uNodes: PIXI.Texture.EMPTY, uCell0: [0, 0], uL1: 1, uL2: 2,
  }));
}

// Every effect program is compiled under the splash: one placed before an idle warm-up reached it froze the window.
const _fxWarmed = new Set();
function effectsWarm(kinds) {
  if (!pixiApp) return;
  for (const k of kinds) _fxWarmKind(k);
  pixiApp.renderer.shader.reset();
}

// All at once on the driver's threads, then taken up, a late base (FXT_LATE) only when the opened map draws with it;
// bounded by `ms`, past which the rest compiles in the taking-up.
function effectsWarmAll(ms) {
  const now = new Set(effects.flatMap(e => fxtPrograms(effectMaterial(e.material)))), late = new Promise(r => setTimeout(r, ms));
  const kinds = pixiApp ? _fxAllKinds().filter(k => !_fxWarmed.has(k) && (!FXT_LATE.includes(k) || now.has(k))) : [];
  return Promise.race([Promise.all(kinds.map(_fxCompileAside)), late]).then(() => effectsWarm(kinds));
}

// Every program, the longest source first: it takes the longest to compile, so it is ready soonest after the reveal.
function _fxAllKinds() {
  return FXT_BASES.map(b => 'template-' + b).concat(Object.keys(_FX_KIND_FRAG)).sort((a, b) => _fxSource(b).length - _fxSource(a).length);
}

// A kind compiled in this window; in the DM window, in the TV window too (playerWindow.js), which takes it from the
// GPU's program cache while the cache still holds it.
function _fxWarmKind(kind) {
  if (_fxWarmed.has(kind)) return;
  _fxWarmed.add(kind);
  const verts = new Float32Array(MAX_FX_VERTS * 2), breaks = new Float32Array(MAX_FX_VERTS);
  for (const pass of _fxPasses(kind)) {
    const shader = _fxShader(kind, pass, verts, breaks);
    pixiApp.renderer.shader.bind(shader);
    shader.destroy();
  }
  if (!isPlayer) tvWarmEffectKind(kind);
}
function effectsWarmedKinds() { return [..._fxWarmed]; }   // for a TV window to warm from the GPU's cache

function _fxPasses(kind) { return _fxPreOn(kind) ? ['', '-pre'] : ['']; }

// The next kind not yet compiled, in the background while the DM is idle (playerWindow.js); false when none is left.
// ⚠ Without a graphics card a late base (FXT_LATE) waits for a placement: compiled on the processor, it held every window.
function effectsWarmNext() {
  const kind = pixiApp && _fxAllKinds().find(k => !_fxWarmed.has(k) && !(FXT_LATE.includes(k) && pixiRendererIsSoftware()));
  if (!kind) return false;
  return _fxCompileAside(kind).then(() => {
    if (!pixiApp || _fxWarmed.has(kind)) return;
    _fxWarmKind(kind);
    pixiApp.renderer.shader.reset();
  });
}

// ⚠ A KIND'S FIRST COMPILE FROZE THE WINDOW: Thorns took about 1 s on Linux and 5 s on a Windows CI runner, and a
// DM who moved during the idle warm-up met it. Issued through KHR_parallel_shader_compile, the GPU process compiles it
// while both windows keep drawing; PixiJS's own compile of the same source then comes from the GPU's program cache in
// milliseconds. ⚠ THE SOURCES MUST BE PIXIJS'S OWN (vertexSrc, fragmentSrc after its processing), linked as it links
// an ES 3.00 program, or the cache misses and the freeze comes back. Resolves at once with no extension or on WebGL1.
function _fxCompileAside(kind) {
  const r = pixiApp.renderer, gl = r.gl, ext = gl.getExtension('KHR_parallel_shader_compile');
  if (!ext || r.context.webGLVersion !== 2) return Promise.resolve();
  const objs = [];
  for (const pass of _fxPasses(kind)) {
    const p = _fxProgram(kind, pass);
    if (p.glPrograms[r.CONTEXT_UID]) continue;
    const v = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(v, p.vertexSrc); gl.compileShader(v);
    const f = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(f, p.fragmentSrc); gl.compileShader(f);
    const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    objs.push({ v, f, pr });
  }
  return new Promise((done) => {
    const poll = () => {
      if (!gl.isContextLost() && !objs.every(o => gl.getProgramParameter(o.pr, ext.COMPLETION_STATUS_KHR))) { setTimeout(poll, 50); return; }
      // ⚠ ASKED FOR ITS LINK STATUS BEFORE IT GOES: on Windows and the Mac the GPU process stores a program in its
      // cache only then, and without the question PixiJS's compile after it missed and froze the window for seconds.
      for (const o of objs) { gl.getProgramParameter(o.pr, gl.LINK_STATUS); gl.deleteProgram(o.pr); gl.deleteShader(o.v); gl.deleteShader(o.f); }
      done();
    };
    poll();
  });
}

// Runs `step` while the DM has touched nothing for a moment, again after each run until it returns false, so a
// compile's stall never lands under the DM's hand.
const FX_IDLE_MS = 1500;
function fxWhenIdle(step) {
  const evs = ['pointerdown', 'pointermove', 'keydown', 'wheel'];
  let inputAt = performance.now();
  const note = () => { inputAt = performance.now(); };
  for (const ev of evs) window.addEventListener(ev, note, { capture: true, passive: true });
  const next = () => {
    if (performance.now() - inputAt < FX_IDLE_MS) { setTimeout(next, 500); return; }
    const more = step();
    if (more) { Promise.resolve(more).then(() => setTimeout(next, 100)); return; }
    for (const ev of evs) window.removeEventListener(ev, note, true);
  };
  setTimeout(next, 100);
}

// A new effect's meshes over one shared geometry: one per program, the special layer over the template's base.
function _makeFxInstance(progs) {
  const verts = new Float32Array(MAX_FX_VERTS * 2), breaks = new Float32Array(MAX_FX_VERTS);
  const geom = new PIXI.Geometry()
    .addAttribute('aVertexPosition', new Float32Array(8), 2)
    .addIndex([0, 1, 2, 0, 2, 3]);
  // ⚠ EVERY PASS BLENDS NORMALLY. An animated map is a <video> under this canvas on the DM and a
  // sprite inside it on the Player, so ADD only added to the map on the Player: the same effect
  // came out see-through and hue-shifted on the TV. Painted over, it is one look on both.
  const meshes = progs.map((p) => {
    const m = new PIXI.Mesh(geom, _fxShader(p, '', verts, breaks));
    m.blendMode = PIXI.BLEND_MODES.NORMAL;
    m.fxProg = p;
    pixiEffectsLayer.addChild(m);
    return m;
  });
  const preIdx = progs.findIndex(_fxPreOn);
  return { meshes, geom, verts, breaks, geomKey: null, key: progs.join('+'), progs, preIdx, preOn: preIdx >= 0, pre: null };
}

function _syncFxInstances() {
  _effectSpritesDirty = false; _fxCellSeen = _gridCell();
  const live = new Set(effects.map(e => e.id));
  for (const [id, inst] of _fxInstances) {
    if (!live.has(id)) { _destroyFxInstance(inst); _fxInstances.delete(id); }
  }
  for (const e of effects) {
    if (!e.vertices || e.vertices.length < 3) continue;
    const progs = fxtPrograms(effectMaterial(e.material));
    let inst = _fxInstances.get(e.id);
    // A material drawn with other programs gets its meshes built again.
    if (inst && inst.key !== progs.join('+')) { _destroyFxInstance(inst); _fxInstances.delete(e.id); inst = null; }
    if (!inst) { progs.forEach(_fxWarmKind); inst = _makeFxInstance(progs); _fxInstances.set(e.id, inst); }
    const key = _fxGeomKey(e);
    if (inst.geomKey !== key) { inst.geomKey = key; _loadFxGeometry(inst, e); }
  }
}

// ─── Fog on the TV ────────────────────────────────────────────────────────────

// ⚠ THE SHADERS PAINT PAST THE ZONE: smoke and steam climb above it, a glow and a cloud's edge spill round it, and
// that spill landed on cleared ground beside a hidden room. So on the TV an effect draws only round the part of
// its own zone the fog has cleared (tvRevealCanvas, lights.js): none of it hides the effect, all of it shows it
// whole, and part masks it to that part grown by the mesh's padding (_fxQuad).
function _dropFxMask(inst) {
  if (!inst.mask) return;
  for (const m of _fxMeshes(inst)) m.mask = null;
  if (inst.mask.parent) inst.mask.parent.removeChild(inst.mask);
  inst.mask.destroy({ texture: true, baseTexture: true });
  inst.mask = null;
}

function _applyFxFog(inst, e, reveal) {
  _dropFxMask(inst); inst.fogBox = null;
  const meshes = _fxMeshes(inst);
  for (const m of meshes) m.visible = true;
  if (!reveal) return;
  const s = reveal.width / mapWidth, cell = _gridCell() * s;
  const side = Math.ceil(cell * 0.9), top = Math.ceil(cell * 2.7);
  const rings = _roundedPolyRings(e, e.cornerRadius || 0, e.cornerRadii || null);
  let loX = Infinity, loY = Infinity, hiX = -Infinity, hiY = -Infinity;
  for (const ring of rings) for (const v of ring) {
    if (v.x < loX) loX = v.x; if (v.x > hiX) hiX = v.x;
    if (v.y < loY) loY = v.y; if (v.y > hiY) hiY = v.y;
  }
  const ox = Math.floor(loX * s) - 1 - side, oy = Math.floor(loY * s) - 1 - top;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(hiX * s) + 1 + side - ox);
  c.height = Math.max(1, Math.ceil(hiY * s) + 1 + side - oy);
  inst.fogBox = [ox, oy, ox + c.width, oy + c.height];
  const g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(s, 0, 0, s, -ox, -oy);
  g.fillStyle = '#fff';
  g.beginPath();
  for (const ring of rings) {
    ring.forEach((v, i) => { if (i) g.lineTo(v.x, v.y); else g.moveTo(v.x, v.y); });
    g.closePath();
  }
  g.fill('evenodd');
  g.setTransform(1, 0, 0, 1, 0, 0);
  const inZone = () => {
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] >= 128) n++;
    return n;
  };
  const zone = inZone();
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(reveal, -ox, -oy);
  const open = inZone();
  if (!open) { for (const m of meshes) m.visible = false; return; }
  if (open >= zone) return;
  // Grown by doubling shifts of itself: each draw unions the canvas with a copy moved by what is covered so far.
  g.globalCompositeOperation = 'source-over';
  const grow = (dx, dy, n) => {
    for (let done = 0; done < n;) { const k = Math.min(Math.max(1, done), n - done); g.drawImage(c, dx * k, dy * k); done += k; }
  };
  grow(1, 0, side); grow(-1, 0, side); grow(0, -1, top); grow(0, 1, side);
  const mask = new PIXI.Sprite(PIXI.Texture.from(c));
  mask.position.set(ox / s, oy / s);
  mask.scale.set(1 / s);
  pixiEffectsLayer.addChild(mask);
  for (const m of meshes) m.mask = mask;
  inst.mask = mask;
}

// Rebuilt only when the shape, the cell or the cleared ground in its box changed since its mask's reveal (lights.js).
function _pumpFxFog() {
  const reveal = tvRevealCanvas(), cell = _gridCell();
  for (const e of effects) {
    const inst = _fxInstances.get(e.id);
    if (!inst || (inst.fogReveal === reveal && inst.fogKey === inst.geomKey && inst.fogCell === cell)) continue;
    const k = reveal && reveal.change, b = inst.fogBox, last = inst.fogReveal, same = inst.fogKey === inst.geomKey && inst.fogCell === cell;
    inst.fogReveal = reveal; inst.fogKey = inst.geomKey; inst.fogCell = cell;
    const kept = same && b && k && last && last.gen === reveal.gen - 1 && (k[2] <= b[0] || b[2] <= k[0] || k[3] <= b[1] || b[3] <= k[1]);
    if (!kept) _applyFxFog(inst, e, reveal);
  }
}

// Runs on the PixiJS ticker via render.js's pumpDirtyRender, so it shares the app's one clock and
// its frame cap. Returns immediately when nothing is placed.
function pumpEffects() {
  if (!pixiEffectsLayer) return;
  // A renderer teardown leaves every mesh ref pointing at a destroyed display list. Rebuild
  // against the new layer rather than trying to salvage them.
  if (_fxLayerRef !== pixiEffectsLayer) {
    _fxInstances.clear();
    _fxLayerRef = pixiEffectsLayer;
    _effectSpritesDirty = true;
  }
  if (_effectSpritesDirty || _fxCellSeen !== _gridCell()) _syncFxInstances();
  if (!_fxInstances.size) return;
  if (isPlayer) _pumpFxFog();

  const t = performance.now() / 1000;
  const along = _flameAlong(), cell = _gridCell();
  for (const e of effects) {
    const inst = _fxInstances.get(e.id);
    if (!inst) continue;
    const height = effectMaterial(e.material).look ? _flameHeight(e.material) : 0;
    // Only the four that move: the clock, and the three tied to grid size, which the DM can change
    // under a placed effect. The material's look is loaded with the geometry.
    for (const m of _fxMeshes(inst)) {
      const u = m.shader.uniforms;
      u.uTime = t; u.uHeight = height; u.uAlong = along; u.uG = cell;
    }
    if (inst.preOn) _fxPrePass(inst);
    const budget = inst.progs.map(p => _FX_PX_BUDGET[p]).find(Boolean);
    if (!isPlayer && budget) _fxCapCost(inst, budget);
  }
}

// ⚠ THORNS COSTS ABOUT 50 NS A SCREEN PIXEL ON AN RTX 3070, twenty times any other kind: zoomed in until a patch
// filled a 2560 px window, it alone held the DM window near 6 frames a second (BACKLOG 321). Past this many device
// pixels a kind's meshes draw into a smaller texture stretched over the same place, but never below
// _FX_CELL_SAMPLES across a grid cell: Thorns draws in 36ths of a cell, and at one sample to each its canes broke
// into dots at the usual zoom. So the saving starts once a cell is about twice that wide on screen. The DM's
// window and its columns only: the TV keeps the look the DM picked.
const _FX_PX_BUDGET = { thorns: 250000 };
const _FX_CELL_SAMPLES = 72;
const _FX_RES_STEPS = 8;   // the scale moves in eighths, or a zoom asks the texture pool for a new size every frame

function _fxCapCost(inst, budget) {
  const r = pixiApp.renderer, scr = r.screen, dpr = r.resolution;
  for (const m of _fxMeshes(inst)) {
    let k = 1;
    if (m.visible) {
      const b = m.getBounds(), wt = m.worldTransform;
      const w = Math.max(0, Math.min(b.right, scr.right) - Math.max(b.left, scr.left));
      const h = Math.max(0, Math.min(b.bottom, scr.bottom) - Math.max(b.top, scr.top));
      const px = w * h * dpr * dpr, cellPx = _gridCell() * Math.hypot(wt.a, wt.b) * dpr;
      const n = _FX_RES_STEPS;
      k = Math.min(1, Math.max(Math.floor(Math.sqrt(budget / px) * n), Math.ceil(_FX_CELL_SAMPLES / cellPx * n), 1) / n);
    }
    if (k === 1) {
      if (m.filters) { m.filters[0].destroy(); m.filters = null; }
      continue;
    }
    if (!m.filters) m.filters = [new PIXI.AlphaFilter(1)];
    m.filters[0].resolution = k * dpr;
  }
}

// ─── The pre-pass ─────────────────────────────────────────────────────────────

// A kind in _FX_PRE_FRAG reads per-cell work from a float table its pre-pass writes each frame (thorns.js), so the
// work is done once a cell rather than once a pixel. WebGL2 with a float render target only; otherwise the kind's own
// per-pixel source, the same picture.
let _fxPreGl = null, _fxPreOk = false;
function _fxPreOn(kind) {
  if (!_FX_PRE_FRAG[kind]) return false;
  const r = pixiApp.renderer;
  if (_fxPreGl !== r.gl) { _fxPreGl = r.gl; _fxPreOk = r.context.webGLVersion === 2 && !!r.gl.getExtension('EXT_color_buffer_float'); }
  return _fxPreOk;
}

// Past this the table would outgrow GPU memory (a fine grid on a huge map), and the instance draws per pixel instead.
const _FX_PRE_MAX_TEXELS = 1 << 22;

function _dropFxPre(inst) {
  if (!inst.pre) return;
  inst.pre.mesh.destroy();
  inst.pre.geom.destroy();
  inst.pre.rt.destroy(true);
  inst.pre = null;
}

function _fxPreOff(inst) {
  _dropFxPre(inst);
  inst.preOn = false;
  const m = inst.meshes[inst.preIdx], old = m.shader;
  m.shader = new PIXI.Shader(_fxProgram(m.fxProg, '-plain'), old.uniforms);
  old.destroy();
}

// The table covers every cell a drawn pixel's bush loop reaches: a pixel within 26 lab px of the outline, two cells
// round its own, and one more for rounding. It is sized again when the shape or the grid changes.
function _fxPrePass(inst) {
  const pm = inst.meshes[inst.preIdx], u = pm.shader.uniforms;
  if (!pm.visible) return;
  const key = inst.geomKey + '|' + u.uG;
  if (!inst.pre || inst.pre.key !== key) {
    const lab = 36 / u.uG;
    let loX = Infinity, loY = Infinity, hiX = -Infinity, hiY = -Infinity;
    for (let i = 0; i < u.uCount; i++) {
      const x = inst.verts[i * 2] * lab, y = inst.verts[i * 2 + 1] * lab;
      if (x < loX) loX = x; if (x > hiX) hiX = x;
      if (y < loY) loY = y; if (y > hiY) hiY = y;
    }
    const x0 = Math.floor((loX - 26) / 34) - 3, y0 = Math.floor((loY - 26) / 34) - 3;
    const w = (Math.floor((hiX + 26) / 34) + 3 - x0 + 1) * 8, h = (Math.floor((hiY + 26) / 34) + 3 - y0 + 1) * 6;
    const max = pixiApp.renderer.gl.getParameter(pixiApp.renderer.gl.MAX_TEXTURE_SIZE);
    if (!(w * h <= _FX_PRE_MAX_TEXELS && w <= max && h <= max)) { _fxPreOff(inst); return; }
    if (!inst.pre) {
      const geom = new PIXI.Geometry().addAttribute('aVertexPosition', new Float32Array(8), 2).addIndex([0, 1, 2, 0, 2, 3]);
      const mesh = new PIXI.Mesh(geom, _fxShader(pm.fxProg, '-pre', inst.verts, inst.breaks));
      // ⚠ NO BLENDING: blending into a 32-bit float target needs an extension most GPUs lack, and the draw fails.
      mesh.blendMode = PIXI.BLEND_MODES.NONE;
      // ⚠ NEAREST, NO MIPMAPS: a 32-bit float texture filtered linearly is incomplete, and every read returns 0.
      const rt = PIXI.RenderTexture.create({ width: w, height: h, resolution: 1, format: PIXI.FORMATS.RGBA,
        type: PIXI.TYPES.FLOAT, scaleMode: PIXI.SCALE_MODES.NEAREST, mipmap: PIXI.MIPMAP_MODES.OFF });
      inst.pre = { mesh, geom, rt, key: null };
    } else if (inst.pre.rt.width !== w || inst.pre.rt.height !== h) inst.pre.rt.resize(w, h);
    inst.pre.geom.getBuffer('aVertexPosition').update(new Float32Array([0, 0, w, 0, w, h, 0, h]));
    inst.pre.mesh.shader.uniforms.uCell0 = u.uCell0 = [x0, y0];
    u.uNodes = inst.pre.rt;
    inst.pre.key = key;
  }
  const pu = inst.pre.mesh.shader.uniforms;
  pu.uTime = u.uTime; pu.uG = u.uG; pu.uCount = u.uCount;
  pixiApp.renderer.render(inst.pre.mesh, { renderTexture: inst.pre.rt, clear: false });
}
