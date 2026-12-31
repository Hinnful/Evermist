'use strict';
// blood.js - the Blood fog theme as the DM picks it. How it is drawn is kit/tv/looks/blood.js.

(typeof registerFogTheme === 'function' ? registerFogTheme : require('./fogThemes').registerFogTheme)({
  id: 'blood',
  label: 'Blood',
  swatch: '#2a0c10',
  hex: '#2a0c10',
  tint: 0.18,
  anim: { speed: 0.48, drift: 0.32, morph: 0.15, warpStr: 0.10, warpRad: 0.06, pulse: 0.0 },
  doorLight: [0.902, 0.157, 0.118],
  icon: '--r-text',   // its door light is too dark to read on a grey plate
});
