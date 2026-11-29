'use strict';
// effectMaterials.js — what an effect is made of: the colour ramp it burns through, its warmth,
// the grid colour inside it, and the look its shader passes draw. One record per material.

// A material is a warmth (0 = red ember, 1 = white-hot), the six-stop ramp its border burns
// through (coolest first, then three rising stops, then the two the hottest core mixes between
// under `warm`), the grid relight colour, and `look`: the uniforms effectShader.js reads.
//
// ⚠ EVERY NUMBER HERE IS A LOOK THE DM PICKED in `.claude/private/design/item-46/acid-lab.html`.
// Change one only on a fresh look call. A term a material does not use is 0, which skips it.
// `kind` picks the shader: 'flame' reads ramp and look, 'ward' reads `tint`, the rest carry their own colours.
// `edge` (= `grid`) is its one colour everywhere; `group` its palette section: ground, cloud or marks.
const EFFECT_MATERIALS = {
  fire: {
    kind: 'flame', label: 'Fire', group: 'ground', warm: 0.30, grid: '#ff8a3d', edge: '#ff8a3d',
    ramp: [[0.06, 0.0, 0.0], [0.62, 0.05, 0.0], [1.0, 0.30, 0.03],
           [1.0, 0.64, 0.14], [1.0, 0.84, 0.42], [1.0, 0.97, 0.85]],
    look: { heightMul: 0.80, diss: 0.60, smoke: 0.35, haze: 0, spark: 0,
            sparkCol: [1.0, 0.66, 0.28], smokeCol: [0.035, 0.03, 0.03],
            steam: 0.95, steamCol: [0.055, 0.05, 0.045], liquid: 0, bub: 0, bubSize: 0,
            toon: 0.8, core: 0.45, spill: 0.35, flicker: 0.6, scorch: 0.6, drift: 1.0 },
  },
  acid: {
    kind: 'flame', label: 'Acid', group: 'ground', warm: 0.45, grid: '#d8f040', edge: '#d8f040',
    ramp: [[0.04, 0.03, 0.0], [0.25, 0.30, 0.02], [0.60, 0.80, 0.05],
           [0.85, 1.0, 0.2], [0.95, 1.0, 0.5], [1.0, 1.0, 0.85]],
    look: { heightMul: 0.28, diss: 0.30, smoke: 0.20, haze: 0, spark: 0.45,
            sparkCol: [0.94, 1.0, 0.5], smokeCol: [0.05, 0.05, 0.0],
            steam: 0.95, steamCol: [0.75, 0.8, 0.45], liquid: 0.28, bub: 0.35, bubSize: 0.55,
            toon: 0, core: 0, spill: 0, flicker: 0, scorch: 0, drift: 0,
            // The living edge picked on `.claude/private/design/item-319/` (acid-B1); a flame without it has none.
            edgeReach: 0.07, edgeFreq: 2.2, edgeSpeed: 2, edgeBreath: 0.6, edgeBorder: 0.3 },
  },
  // Picked in `.claude/private/design/item-187/materials-lab-5.html` (Bezel with glyphs, Heaving ground).
  area: { kind: 'ward', label: 'Area', group: 'marks', edge: '#ffd173', grid: '#ffd173', tint: [1.0, 0.82, 0.45] },
  terrain: { kind: 'rough', label: 'Difficult terrain', group: 'ground', edge: '#e0bf8a', grid: '#e0bf8a' },
  // Picked on `.claude/private/design/item-286/` round 4.
  ice: { kind: 'frost', label: 'Ice', group: 'ground', edge: '#4d9ef5', grid: '#4d9ef5' },
  web: { kind: 'orbweb', label: 'Web', group: 'ground', edge: '#ece8dc', grid: '#ece8dc' },
  grease: { kind: 'tar', label: 'Grease', group: 'ground', edge: '#dca04a', grid: '#dca04a' },
  // Picked on item 294's boards 2 (A) and 4 (B).
  radiant: { kind: 'radiance', label: 'Radiant ground', group: 'ground', edge: '#fff2c6', grid: '#fff2c6' },
  tentacles: { kind: 'tentacles', label: 'Tentacles', group: 'ground', edge: '#e6669e', grid: '#e6669e' },
  thorns: { kind: 'thorns', label: 'Thorns', group: 'ground', edge: '#d0563f', grid: '#d0563f' },
  darkness: { kind: 'billows', label: 'Darkness', group: 'cloud', edge: '#a57cff', grid: '#a57cff' },
  // Picked on `.claude/private/design/item-294/` round 6.
  fogcloud: { kind: 'fogbank', label: 'Fog cloud', group: 'cloud', edge: '#d8e6f6', grid: '#d8e6f6' },
  // Picked on `.claude/private/design/item-294-poison/` round 6.
  poisoncloud: { kind: 'miasma', label: 'Poison cloud', group: 'cloud', edge: '#8fe060', grid: '#8fe060' },
};

// The record for a stored name. An unknown one, from a newer release, burns as fire.
function effectMaterial(name) { return EFFECT_MATERIALS[name] || EFFECT_MATERIALS.fire; }

// The ramp as the shader wants it: six vec3s end to end.
function effectRamp(name) {
  const stops = (effectMaterial(name).ramp || EFFECT_MATERIALS.fire.ramp);
  const out = new Float32Array(18);
  for (let i = 0; i < 6; i++) {
    out[i * 3] = stops[i][0]; out[i * 3 + 1] = stops[i][1]; out[i * 3 + 2] = stops[i][2];
  }
  return out;
}

// What every material shares. The grid relight is separate, in grid.js, because the map grid is
// a canvas above this layer.
const FX_LOOK = { speed: 1.00, fill: 0.20, gridGlow: 0.70 };

// A material's editing outline and tint, for a selected or previewed effect: separate from the
// burning render, and a different colour family from POLY_EDGE_COLORS so an effect never reads as
// a fourth fog state.
function effectEdgeColor(name) { return effectMaterial(name).edge; }

// The same colour as "r,g,b", for the rgba() tint.
function effectEdgeRgb(name) {
  const h = effectEdgeColor(name);
  return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
}

// A shape crossing between the effects and the lights (the picked shape's popup), as the list it lands in stores
// one: outline, rounding, curves and `preset` kept. A light has no name, material or uid; an effect no `light`.
function shapeAsLight(rec) {
  const out = { ...rec, light: true };
  delete out.material; delete out.name; delete out.uid;
  return out;
}
function shapeAsEffect(rec, m) {
  const mat = EFFECT_MATERIALS[m] ? m : 'fire';
  const out = { ...rec, material: mat, name: EFFECT_MATERIALS[mat].label + ' ' + rec.id };
  delete out.light;
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EFFECT_MATERIALS, effectMaterial, effectEdgeColor, effectEdgeRgb, effectRamp, shapeAsLight, shapeAsEffect };
}
