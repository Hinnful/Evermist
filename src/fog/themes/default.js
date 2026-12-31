'use strict';
// default.js - the Default fog theme as the DM picks it. How it is drawn is kit/tv/looks/default.js.

(typeof registerFogTheme === 'function' ? registerFogTheme : require('./fogThemes').registerFogTheme)({
  id: 'default',
  label: 'Default',
  swatch: '#1a1a2e',
  hex: '#1a1a2e',
  tint: 0.18,
  anim: { speed: 0.60, drift: 0.5, morph: 0.20, warpStr: 0.10, warpRad: 0.06, pulse: 0.15 },
  doorLight: [0.804, 0.824, 0.961],
});
