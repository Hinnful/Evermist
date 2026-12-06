// effectArmPlan.js — pure kernel for what an effect pick arms: each material's shape and size in feet, the last it
// was placed with, else its record's `arm`. A size of null is the shape drawn by hand. Under Node, by require.

'use strict';

// Loaded after effectMaterials.js, whose table it reads at load.
const _FXA = typeof module !== 'undefined' && module.exports
  ? Object.assign({}, require('./presetGeometry'), require('../render/effectMaterials'))
  : { PRESET_MIN, PRESET_HAS_HAND, presetSizeOk, EFFECT_MATERIALS };

// Light is no material record, so its default sits here.
const LIGHT_ARM = { shape: 'circle', size: 40 };

function effectArmDefaults() {
  const out = { light: LIGHT_ARM };
  for (const m of Object.keys(_FXA.EFFECT_MATERIALS)) out[m] = _FXA.EFFECT_MATERIALS[m].arm;
  return out;
}

// A size needs a shape that takes one; null needs a shape drawn by hand, the Polygon included.
function effectArmOk(a) {
  if (!a || typeof a !== 'object') return false;
  if (a.size === null) return a.shape === 'poly' || !!_FXA.PRESET_HAS_HAND[a.shape];
  return !!_FXA.PRESET_MIN[a.shape] && _FXA.presetSizeOk(a.shape, a.size);
}

// The stored memory (a JSON string, or null when none) over the defaults: an entry that names an unknown material,
// shape or size falls back to its material's default, and unreadable text to them all.
function effectArmParse(text) {
  const out = effectArmDefaults();
  let saved = null;
  try { saved = JSON.parse(text); } catch (_) { return out; }
  if (!saved || typeof saved !== 'object') return out;
  for (const m of Object.keys(out)) {
    const a = Object.prototype.hasOwnProperty.call(saved, m) ? saved[m] : null;
    if (effectArmOk(a)) out[m] = { shape: a.shape, size: a.size };
  }
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LIGHT_ARM, effectArmDefaults, effectArmOk, effectArmParse };
}
