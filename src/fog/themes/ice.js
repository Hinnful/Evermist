'use strict';
// ice.js - the Ice fog theme as the DM picks it. How it is drawn is kit/tv/looks/ice.js.

(typeof registerFogTheme === 'function' ? registerFogTheme : require('./fogThemes').registerFogTheme)({
  id: 'ice',
  label: 'Ice',
  swatch: '#22344a',
  hex: '#22344a',
  tint: 0.20,
  // The frozen core is the near-still motion; the warp stays Default's.
  anim: { speed: 0.08, drift: 0.03, morph: 0.02, warpStr: 0.10, warpRad: 0.06, pulse: 0.05 },
  doorLight: [0.843, 0.941, 1],
});
