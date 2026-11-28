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
  const e = { id, vertices, material: mat, cornerRadius: 0,
              name: EFFECT_MATERIALS[mat].label + ' ' + id, ...(preset ? { preset } : {}) };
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
let _effectSpritesDirty = false;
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
  // ends the key, or picking Acid for a placed fire keeps its fire uniforms.
  let k = (e.cornerRadius || 0) + '|' + (e.cornerRadii ? e.cornerRadii.join(',') : '') + '|' +
          (e.handles ? JSON.stringify(e.handles) : '') + '|';
  for (const ring of polyRings(e)) {
    for (const v of ring) k += (v.x | 0) + ',' + (v.y | 0) + ';';
    k += '/';
  }
  return k + e.material;
}

// A flame has two passes; the other kinds have one, in meshLight.
function _fxMeshes(inst) { return inst.meshDark ? [inst.meshLight, inst.meshDark] : [inst.meshLight]; }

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
    m.destroy();          // leaves the shared geometry and the cached shader alone
  }
  inst.geom.destroy();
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
  const mat = effectMaterial(e.material), L = mat.look;
  if (mat.kind !== 'flame') {
    // The ticks wrap on the outer ring's length, which the shader cannot sum cheaply per pixel.
    const u = inst.meshLight.shader.uniforms;
    u.uVerts = inst.verts; u.uBreak = inst.breaks; u.uCount = n;
    u.uPerim = rings[0] ? _ringLength(rings[0]) : 0;
    u.uTint = mat.tint || [1, 1, 1];
    u.uHub = _fxHub(rings[0] || e.vertices);
    u.uInR = ringsInRadius(rings);
    inst.geom.getBuffer('aVertexPosition').update(_fxQuad(rings[0] || e.vertices, _gridCell()));
    return;
  }
  const ramp = effectRamp(e.material);
  let cx = 0, cy = 0;
  for (const v of e.vertices) { cx += v.x; cy += v.y; }
  const cen = [cx / e.vertices.length, cy / e.vertices.length];
  for (const m of _fxMeshes(inst)) {
    const u = m.shader.uniforms;
    u.uVerts = inst.verts; u.uBreak = inst.breaks; u.uCount = n;
    u.uWarm = mat.warm; u.uCentroid = cen; u.uRamp = ramp;
    u.uDiss = L.diss; u.uSpark = L.spark; u.uSmoke = L.smoke; u.uHaze = L.haze;
    u.uSparkCol = L.sparkCol; u.uSmokeCol = L.smokeCol; u.uSteamCol = L.steamCol; u.uSteam = L.steam;
    u.uLiquid = L.liquid; u.uBub = L.bub; u.uBubSize = L.bubSize; u.uToon = L.toon; u.uCore = L.core;
    u.uSpill = L.spill; u.uFlicker = L.flicker; u.uScorch = L.scorch; u.uDrift = L.drift;
  }
  inst.geom.getBuffer('aVertexPosition').update(_fxQuad(rings[0] || e.vertices, _gridCell()));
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

// ⚠ ONE FIXED PROGRAM NAME PER KIND AND PASS. PixiJS names an unnamed program by creation order, and the name is
// part of the source the GPU's program cache keys on, so a kind first used in another order, or in the TV window,
// compiled again: Thorns froze the window for seconds.
function _fxProgram(kind, pass) {
  const frag = kind !== 'flame' ? _FX_KIND_FRAG[kind] : pass === '-dark' ? _FX_FRAG_DARK : _FX_FRAG_LIGHT;
  const es3 = pixiApp.renderer.context.webGLVersion === 2;
  return PIXI.Program.from(es3 ? _fxEs3(_FX_VERT, false) : _FX_VERT, es3 ? _fxEs3(frag, true) : frag, 'fx-' + kind + pass);
}

function _fxShader(kind, pass, verts, breaks) {
  return new PIXI.Shader(_fxProgram(kind, pass), {
    uVerts: verts, uBreak: breaks,
    uCount: 0, uTime: 0, uHeight: 40, uSpeed: FX_LOOK.speed, uAlong: 0.03,
    uDiss: 0, uWarm: 0.30, uFill: FX_LOOK.fill, uG: 70, uRamp: effectRamp('fire'),
    uSpark: 0, uSmoke: 0, uHaze: 0, uCentroid: [0, 0],
    uSparkCol: [0, 0, 0], uSmokeCol: [0, 0, 0], uSteamCol: [0, 0, 0], uSteam: 0, uLiquid: 0,
    uBub: 0, uBubSize: 0, uToon: 0, uCore: 0, uSpill: 0, uFlicker: 0, uScorch: 0, uDrift: 0,
    uPerim: 0, uTint: [1, 1, 1], uHub: [0, 0], uInR: 1e4,
  });
}

// Effect programs compiled ahead of their first placement, which froze the window for up to a third of a second a kind.
// The open map's kinds go under the splash (playerWindow.js, and the TV window's the same in player.js), every other
// kind after it while the DM is idle (effectsWarmNext): all of them under the splash held the first launch after an
// update seconds.
const _fxWarmed = new Set();
function effectsWarm(kinds) {
  if (!pixiApp) return;
  for (const k of kinds) _fxWarmKind(k);
  pixiApp.renderer.shader.reset();
}

// Every kind, the longest source first: it takes the longest to compile, so it is ready soonest after the reveal.
function _fxAllKinds() {
  const len = k => (k === 'flame' ? _FX_FRAG_LIGHT + _FX_FRAG_DARK : _FX_KIND_FRAG[k]).length;
  return ['flame'].concat(Object.keys(_FX_KIND_FRAG)).sort((a, b) => len(b) - len(a));
}

// A kind compiled in this window; in the DM window, in the TV window too (playerWindow.js), which takes it from the
// GPU's program cache while the cache still holds it.
function _fxWarmKind(kind) {
  if (_fxWarmed.has(kind)) return;
  _fxWarmed.add(kind);
  const verts = new Float32Array(MAX_FX_VERTS * 2), breaks = new Float32Array(MAX_FX_VERTS);
  for (const pass of kind === 'flame' ? ['-light', '-dark'] : ['']) {
    const shader = _fxShader(kind, pass, verts, breaks);
    pixiApp.renderer.shader.bind(shader);
    shader.destroy();
  }
  if (!isPlayer) tvWarmEffectKind(kind);
}

// The kinds the open map's effects draw with, and the kinds this window has compiled (a TV window warms those).
function effectsKindsOnMap() { return [...new Set(effects.map(e => effectMaterial(e.material).kind))]; }
function effectsWarmedKinds() { return [..._fxWarmed]; }

// The next kind not yet compiled, compiled now; false when none is left. playerWindow.js runs it while the DM is idle.
function effectsWarmNext() {
  const kind = pixiApp && _fxAllKinds().find(k => !_fxWarmed.has(k));
  if (!kind) return false;
  _fxWarmKind(kind);
  pixiApp.renderer.shader.reset();
  return true;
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
    if (step()) { setTimeout(next, 100); return; }
    for (const ev of evs) window.removeEventListener(ev, note, true);
  };
  setTimeout(next, 100);
}

// A new effect's meshes over one shared geometry. A flame is two passes; any other kind is one.
function _makeFxInstance(kind) {
  const verts = new Float32Array(MAX_FX_VERTS * 2);
  const breaks = new Float32Array(MAX_FX_VERTS);
  const geom = new PIXI.Geometry()
    .addAttribute('aVertexPosition', new Float32Array(8), 2)
    .addIndex([0, 1, 2, 0, 2, 3]);
  // ⚠ EVERY PASS BLENDS NORMALLY. An animated map is a <video> under this canvas on the DM and a
  // sprite inside it on the Player, so ADD only added to the map on the Player: the same effect
  // came out see-through and hue-shifted on the TV. Painted over, it is one look on both.
  const meshLight = new PIXI.Mesh(geom, _fxShader(kind, kind === 'flame' ? '-light' : '', verts, breaks));
  meshLight.blendMode = PIXI.BLEND_MODES.NORMAL;
  pixiEffectsLayer.addChild(meshLight);
  // The dark pass goes on top so its smoke reads over the fire.
  let meshDark = null;
  if (kind === 'flame') {
    meshDark = new PIXI.Mesh(geom, _fxShader(kind, '-dark', verts, breaks));
    meshDark.blendMode = PIXI.BLEND_MODES.NORMAL;
    pixiEffectsLayer.addChild(meshDark);
  }
  return { meshLight, meshDark, geom, verts, breaks, geomKey: null, kind };
}

function _syncFxInstances() {
  _effectSpritesDirty = false;
  const live = new Set(effects.map(e => e.id));
  for (const [id, inst] of _fxInstances) {
    if (!live.has(id)) { _destroyFxInstance(inst); _fxInstances.delete(id); }
  }
  for (const e of effects) {
    if (!e.vertices || e.vertices.length < 3) continue;
    const kind = effectMaterial(e.material).kind;
    let inst = _fxInstances.get(e.id);
    // A material of another kind draws with other shaders, so its meshes are built again.
    if (inst && inst.kind !== kind) { _destroyFxInstance(inst); _fxInstances.delete(e.id); inst = null; }
    if (!inst) { _fxWarmKind(kind); inst = _makeFxInstance(kind); _fxInstances.set(e.id, inst); }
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
  _dropFxMask(inst);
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

// Rebuilt only when the cleared ground, the shape or the grid cell changed.
function _pumpFxFog() {
  const reveal = tvRevealCanvas(), cell = _gridCell();
  for (const e of effects) {
    const inst = _fxInstances.get(e.id);
    if (!inst || (inst.fogReveal === reveal && inst.fogKey === inst.geomKey && inst.fogCell === cell)) continue;
    inst.fogReveal = reveal; inst.fogKey = inst.geomKey; inst.fogCell = cell;
    _applyFxFog(inst, e, reveal);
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
  if (_effectSpritesDirty) _syncFxInstances();
  if (!_fxInstances.size) return;
  if (isPlayer) _pumpFxFog();

  const t = performance.now() / 1000;
  const along = _flameAlong(), cell = _gridCell();
  for (const e of effects) {
    const inst = _fxInstances.get(e.id);
    if (!inst) continue;
    const height = inst.kind === 'flame' ? _flameHeight(e.material) : 0;
    // Only the four that move: the clock, and the three tied to grid size, which the DM can change
    // under a placed effect. The material's look is loaded with the geometry.
    for (const m of _fxMeshes(inst)) {
      const u = m.shader.uniforms;
      u.uTime = t; u.uHeight = height; u.uAlong = along; u.uG = cell;
    }
  }
}
