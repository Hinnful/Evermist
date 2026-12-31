'use strict';
// fire.js - the Fire fog theme as the DM picks it. How it is drawn is kit/tv/looks/fire.js.

(typeof registerFogTheme === 'function' ? registerFogTheme : require('./fogThemes').registerFogTheme)({
  id: 'fire',
  label: 'Fire',
  swatch: '#33190f',
  hex: '#33190f',
  tint: 0.20,
  anim: { speed: 0.60, drift: 0.6, morph: 0.25, warpStr: 0.10, warpRad: 0.06, pulse: 0.18 },
  // The clouds climb instead of drifting sideways (fogAnim.js).
  rise: true,
  doorLight: [1, 0.588, 0.157],
});
