'use strict';
// toxic.js - the Toxic fog theme as the DM picks it. How it is drawn is kit/tv/looks/toxic.js.

(typeof registerFogTheme === 'function' ? registerFogTheme : require('./fogThemes').registerFogTheme)({
  id: 'toxic',
  label: 'Toxic',
  swatch: '#22361a',
  hex: '#22361a',
  tint: 0.22,
  anim: { speed: 0.75, drift: 0.7, morph: 0.32, warpStr: 0.10, warpRad: 0.06, pulse: 0.22 },
  doorLight: [0.549, 1, 0.275],
});
