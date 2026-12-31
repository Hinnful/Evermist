'use strict';
// fogThemes.js - the fog themes' registry: each theme file in this folder registers one record, and the dock's
// dropdown and a scene's saved id read the list here. The library is handed it once, on every page that has fog, and draws each its
// own way (kit/tv/looks.js). Unit-tested.

// A record: id, label, swatch and hex (the picked colour), tint (colour strength, 0..1), anim (the motion: speed, drift, morph, warpStr,
// warpRad, pulse), rise (optional: the clouds climb instead of drifting sideways), doorLight (the colour a lit door glows in, and its
// icon in Map settings), icon (optional: a token for that icon instead).
const FOG_THEMES = [];

function registerFogTheme(rec) { FOG_THEMES.push(rec); }

// An unknown, missing or non-string id is Default, so a record from anywhere loads.
function fogThemeNormalize(id) {
  return typeof id === 'string' && FOG_THEMES.some(t => t.id === id) ? id : 'default';
}

function fogThemeRecord(id) {
  const k = fogThemeNormalize(id);
  return FOG_THEMES.find(t => t.id === k);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FOG_THEMES, registerFogTheme, fogThemeNormalize, fogThemeRecord };
} else {
  // The list itself, so a theme file added after this line is in it.
  kit.answers({ fogs: FOG_THEMES });
}
