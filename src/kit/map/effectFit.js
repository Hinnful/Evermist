'use strict';
// effectFit.js — the effect template fitted to its shape: a figure with too little room moved onto the shape's band,
// and the effect's own light, shadow or stain on the floor past the line. Figures sized by the shape's depth use fit()
// (effectShaderKinds.js). Its GLSL is spliced into the template's source (effectTemplate.js) for every base but the
// flame's. Data only.

const _FXT_FIT = `
uniform float uPastA, uPastR, uPastN, uPastV, uPastFl, uPastSpd;   // past the line: strength, reach, patchiness, drift, flicker
uniform vec3 uPastC;
// This pixel, its depth in the shape and whether the body's mask hides it (main sets them). The depth is 1-Lipschitz,
// so a point c lies between gDep - |c - gP| and gDep + |c - gP| deep: where that settles a question, or the pixel is
// hidden and draws nothing anyway, the outline is not walked.
// ⚠ THE WALK IS EVERY EDGE OF THE SHAPE: once per figure cell on every pixel it made a ripple step 80% dearer.
vec2 gP = vec2(0.);
float gDep = 0.;
bool gOff = false;
// The depth of c in the shape, as -sdLab(c) but without the arc length, and on squared distances until the end.
void depSeg(vec2 p, vec2 a, vec2 b, inout float best, inout float s){
  vec2 e = b - a, w = p - a, q = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.);
  best = min(best, dot(q, q));
  bool c1 = p.y >= a.y, c2 = p.y < b.y, c3 = e.x * w.y > e.y * w.x;
  if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
}
float depthAt(vec2 c){
  vec2 p = c * K, ringStart = uVerts[0], vprev = uVerts[0]; float best = 1e24, s = 1.;
  for (int i = 1; i < ${MAX_FX_VERTS}; i++){
    if (i >= uCount) break;
    vec2 va = uVerts[i];
    if (uBreak[i] > .5){ depSeg(p, vprev, ringStart, best, s); ringStart = va; } else depSeg(p, vprev, va, best, s);
    vprev = va;
  }
  depSeg(p, vprev, ringStart, best, s);
  return -s * sqrt(best) / K;
}
float gRoom = 0.;   // the room onBand measured round the centre it kept, or below -1e8 when it measured none
// The room round c, the centre onBand just gave: exact where it is under cap, at least cap otherwise.
float roomAt(vec2 c, float cap){
  float lb = gDep - length(c - gP) - .01;
  return gRoom > -1e8 ? gRoom : lb >= cap || gOff ? max(lb, cap) : depthAt(c);
}
// A figure's centre with less than need of room moved onto the shape's middle, beside where it was on the outline, so a
// 1 ft wall or ring still shows the figure inside its band. A centre farther out than reach stays: it is not this shape's.
// u is how far the figure reaches from its centre: a pixel deeper than a moved centre plus u cannot see where it went.
vec2 onBand(vec2 ce, float need, float reach, float u){
  float r = length(ce - gP) + .01;
  gRoom = -1e9;
  // Past u plus the farthest a move can carry it, neither this centre nor a moved one reaches this pixel.
  if (gOff || gDep - r >= need || gDep + r < -reach || gDep > u + need * 1.5 + 1. || r > u + reach + need * 2.5 + 4.) return ce;
  float room = depthAt(ce);
  if (room >= need || room < -reach){ gRoom = room; return ce; }
  float pc; sdLab(ce, pc);   // the arc length only for a centre that moves
  return inPt(pc * K, min(1., need * 1.5 * K / uInR));
}
// The effect's light, shadow or stain on the floor past the line, from the living edge dd (its wobble, tongues, a
// cloud's roll), never the still outline, and laid UNDER what is drawn, so no line shows where it starts. A strength
// of 0 adds nothing. ⚠ THE REACH NEVER REACHES 0: smoothstep with equal edges is undefined, and its NaN blacked the pixel.
void pastLine(vec2 p, float dd, float t){
  float fl = mix(1., .7 + .5 * noise(p * .04 - vec2(t * uPastSpd * .5, t * uPastSpd * .2) + 17.), uPastFl);
  float sp = smoothstep(max(uPastR * 36., 1.), 0., max(dd, 0.)) * smoothstep(-8., 0., dd);
  float pt = mix(1., smoothstep(.25, .8, noise(p * .05 + vec2(t * uPastV, -t * uPastV * .6) + 31.)), uPastN);
  float a = clamp(sp * sp * uPastA * fl * pt, 0., 1.);
  col += vec4(uPastC * a, a) * (1. - col.a);
}
`;
