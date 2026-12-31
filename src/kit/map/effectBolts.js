'use strict';
// effectBolts.js — the effect template's lightning step: bolts struck between points of the outline, their branches,
// the flash and the edge lighting with each strike. Its GLSL is spliced into the template's source (effectTemplate.js)
// for the surface and cloud bases, never the flame's. Data only.

// How many outline samples the bolts read their ends from (uRimS, fxtRimSamples).
const FXT_RIM = 32;

// A point inside the shape read off the outline's samples: the bolts' ends, and the pool's figures (effectPool.js).
const _FXT_RIM_PT = `
// A point f of the way in from the outline at arc length s: off the edge along its inward normal by f times the shape's
// inner radius, so a thin wall is crossed and a circle reached to its middle. ⚠ Read off uRimS, never a walk of the
// outline per pixel, which costs a weak machine every bolt end of every pixel. ⚠ Never pulled toward the hub: a long
// wall's points then all gather at its middle.
vec2 inPt(float s, float f){
  float x = fract(s / uPerim) * ${FXT_RIM}.; int i = int(min(floor(x), ${FXT_RIM - 1}.));
  vec4 e = mix(uRimS[i], uRimS[i == ${FXT_RIM - 1} ? 0 : i + 1], fract(x));
  return (e.xy + e.zw / max(length(e.zw), 1e-3) * f * uInR) / K;
}
`;

const _FXT_BOLTS = `
// Lightning: uBoltN bolts, each striking in its own time window. Mode 1 a short arc anywhere inside, 2 a short arc at
// the edge. x the glow, y the core, z a flash round the bolt's middle.
// A joint of a bolt: a slow wander, a finer one and a little jitter, pinned at both ends. ⚠ Never a fresh random offset
// per joint alone: neighbours then swing to opposite sides and the bolt reads as a saw.
vec2 boltP(vec2 A, vec2 B, vec2 nv, float L, vec2 sd, float i, float ns){
  float f = i / ns, env = sin(3.14159 * f) * min(1., uInR / K * 2.5 / max(L, 1.));   // the wander kept inside a thin band
  return mix(A, B, f) + nv * ((nz(vec2(f * 3.5, sd.x * .37 + sd.y)) - .5) * .55 + (nz(vec2(f * 11., sd.y * .53 + 7.)) - .5) * .2 + (hs(sd * 7. + i * 2.1) - .5) * .05) * L * env;
}
float boltAll = 0.;   // the brightest strike anywhere this frame, for the edge's flash
vec3 bolts(vec2 p, float t){
  float gl = 0., co = 0., fz = 0., hq;
  for (int j = 0; j < uL5; j++){
    if (float(j) >= uBoltN) break;
    float fj = float(j), tt = t * uBoltRate * (.8 + .4 * hs(vec2(fj, 3.))) + hs(vec2(fj, 11.)) * 9., idx = floor(tt), ph = fract(tt);
    vec2 sd = vec2(idx * 1.7 + fj * 13., fj * 7. + 1.);
    if (hs(sd) < .25) continue;
    // Both ends come off the outline and step inward, so a bolt covers any shape: a thin wall, a cone, a room.
    float P = uPerim, s1 = hs(sd + 2.) * P, f1, s2, f2, sg = hs(sd + 5.) < .5 ? -1. : 1.;
    if (uBoltMode < 1.5){ f1 = .08 + .8 * hs(sd + 4.); s2 = s1 + sg * uBoltLen * K * fit(40., .3) * (.6 + .8 * hs(sd + 6.)); f2 = clamp(f1 + (hs(sd + 7.) - .5) * .4, .05, .95); }
    else { f1 = (uBoltIn > 0. ? .08 : .03) + .1 * hs(sd + 4.); s2 = s1 + sg * uBoltLen * K; f2 = uBoltIn > 0. ? f1 + .05 * hs(sd + 7.) : f1 + (hs(sd + 7.) - .6) * .15; }
    vec2 A = inPt(s1, f1), B = inPt(s2, f2);
    float L = length(B - A); vec2 mid = (A + B) * .5, dm2 = p - mid;
    // A soft strike: it rises in a moment and fades with a slight shimmer, never a hard blink, which a TV turns to strobing.
    float fl = smoothstep(0., .05, ph) * exp(-ph * 5.) * (.85 + .15 * sin(ph * 70.));
    fz = max(fz, fl * exp(-dot(dm2, dm2) / (L * L * .35 + 900.))); boltAll = max(boltAll, fl);
    float vis = step(hs(sd + 8.), uBoltVis);
    if (fl < .02 || vis < .5 || dot(dm2, dm2) > (L * .7 + 24.) * (L * .7 + 24.)) continue;
    vec2 nv = vec2(B.y - A.y, A.x - B.x) / max(L, .01), prev = A; float dm = 1e9, db = 1e9, ns = float(uL5 * 3);
    for (int i = 1; i <= uL5 * 3; i++){ vec2 P2 = boltP(A, B, nv, L, sd, float(i), ns); dm = min(dm, segD(p, prev, P2, hq)); prev = P2; }
    // Branches fork off the joints, each in three jagged pieces, the last thinning out.
    for (int k = 0; k < uL3; k++){
      float fk = float(k), i0 = 2. + fk * 4. + floor(hs(sd + fk + 20.) * 3.);
      vec2 Pb = boltP(A, B, nv, L, sd, i0, ns), bp = Pb;
      float ba = atan(B.y - A.y, B.x - A.x) + (hs(sd + fk + 9.) < .5 ? -1. : 1.) * (.45 + .5 * hs(sd + fk + 30.)), bl = L * (.12 + .16 * hs(sd + fk + 40.));
      for (int q = 1; q <= uL3; q++){
        float fq = float(q);
        vec2 P2 = Pb + vec2(cos(ba), sin(ba)) * bl * fq / 3. + vec2(-sin(ba), cos(ba)) * (hs(sd + fk * 5. + fq) - .5) * bl * .5;
        db = min(db, segD(p, bp, P2, hq) + fq * .25 * uBoltW); bp = P2;
      }
    }
    gl = max(gl, fl * max(exp(-dm * dm / uBoltGlow), .6 * exp(-db * db / uBoltGlow)));
    co = max(co, fl * max(smoothstep(uBoltW + .5, uBoltW - .4, dm), .8 * smoothstep(uBoltW * .6 + .5, uBoltW * .6 - .4, db)));
  }
  return vec3(gl, co, fz);
}
// The bolts laid over the body: the flash, the edge lighting with each strike, the glow and the white core.
void boltLayer(vec2 p, float t, float m, float n, float dd, float d){
  vec3 bz = bolts(p, t);
  if (uFlashA > 0.) over(uFlashC, bz.z * uFlashA * m * (.35 + .65 * n));   // the body lit from within
  // A bolt fades out past the line before the shape's reach ends, or stays inside the body.
  float bm = uBoltIn > 0. ? m * smoothstep(0., -14. * fit(14., .2), dd) : smoothstep(uOut, uOut * .3, d);
  if (uBoltEdge > 0.) over(uBoltC, exp(-(dd + 4.) * (dd + 4.) / 70.) * boltAll * uBoltEdge);   // the edge lights with each strike
  over(uBoltC, min(bz.x, 1.) * .7 * uBoltA * bm);
  over(uBoltCore, min(bz.y, 1.) * uBoltA * bm);
}
`;
