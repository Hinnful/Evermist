'use strict';
// looks.js — how each of the players' fogs is drawn: one record a file (looks/), under the id its facts go by (fog/themes/), which say
// its colour, its strength and its motion. The shaders, the passage of a change and the turn order's mist all read it here.

// A record: passCol, a colour multiplier on each of the three passes of the clouds; rim, the living edge's colour; shaderFns, GLSL
// helpers it needs; shader, its own fragment code, run in its own branch, and shaderWarp, an offset of the fog's sampling; trans, how
// the fog opens and closes: dur [reveal, hide] ms; front (r, g, b) and tint, the moving front's colour and how far it tints the fog
// instead of glowing; glsl, its fogStep (local progress, 1 = the new fog) and screenRank; rank(u, v, n, f, dir, w, vn), the CPU's rank of a
// changed pixel (fogTransitionPlan.js fogShapeRank; vn is value noise).
const FOG_LOOKS = {};
function fogLook(id, rec) { FOG_LOOKS[id] = rec; }
// The facts of the fog `id` names, as the app handed them (`kit.answers`, frame.js); Default's for an id nobody has.
const fogFacts = id => _kitAsk.fogs.find(f => f.id === id) || _kitAsk.fogs.find(f => f.id === 'default');

if (typeof module !== 'undefined' && module.exports) module.exports = { FOG_LOOKS, fogLook };
