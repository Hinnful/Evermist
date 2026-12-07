'use strict';
// effectTemplate.js — the effect template: one fragment source of steps, each written once, its look set by uniforms
// from a material's record (effectMaterials.js); a step a record does not list stays 0, which skips it. A new material
// made of existing steps adds no program, so the build at start-up stops growing (BACKLOG 324).
// ⚠ EVERY STEP'S CODE MUST COMPILE ONCE: loops run to a uniform (uL1..uL5) so the compiler cannot unroll them, and every
// noise read off a point goes through requests(). Ten kinds glued as they were built in 18 s on the Windows runner
// against 5 s apart (docs/decisions/map-effects.md). Units are the kinds' lab pixels (effectShaderKinds.js); the flame
// step (effectFlame.js) works in map units.

// How many noise requests a base may make (requests()).
const FXT_NQ = 24;

const _FXT_FRAG = _FX_KIND_COMMON + `
uniform int uL1, uL2, uL3, uL5;          // 1, 2, 3, 5: loop bounds the compiler cannot unroll
uniform vec3 uHashK;                     // the hash's constants: the kinds' or the flame's, so each keeps its own noise
// Octave sets: 0 fbm, 1 sN, 2 noise, 3 two-octave soft noise, 4 the flame's fbm (_fxtOctaves).
uniform vec4 uOctM[5], uOctW[5], uOctC[5];
uniform int uOctN[5];

uniform float uOut, uTmul, uSwRef;       // reach past the outline, clock rate, the fit of the soft edge
uniform float uChurn, uWDrift;           // the point the body rides: churned, drifting
uniform float uFlow, uOffA;              // a surface's turning flow; terrain's heave
uniform int uSmpN;                       // field samples: 0-2 the body and its lighting, 3 the body alone, 4 pockets
uniform int uSmpP[5], uSmpF[5], uSmpCfg[5];
uniform float uSmpMul[5], uSmpT[5];
uniform vec2 uSmpOff[5];
uniform float uRelF;                     // a surface's relief: its fbm frequency
uniform float uWfF[2], uWfDq[2], uWfS1[2], uWfA[2];   // warped noise fields
uniform vec2 uWfA1[2], uWfB1[2], uWfA2[2], uWfB2[2], uWfC[2], uWfO[2];
uniform int uWfSet1[2], uWfSet2[2];
uniform float uNrmS, uNrmS2, uLitLin;    // lighting from the samples
uniform vec3 uLDir;
uniform float uTongue, uEdgeAmp, uEdgeF, uEdgeWob, uEdgeCloud;   // the edge
uniform vec2 uEdgeFit, uEdgeO;
uniform int uEdgeSet;
uniform vec3 uM;                         // where the body fades out at the edge
uniform float uAir, uCe3;        // a cloud's body
uniform vec3 uCc0, uCc1, uCc2, uCc3, uCs1, uCe2, uCA;
uniform vec2 uCe1;
uniform float uPatch, uPDrift, uPhA, uVeilA, uPkA, uDeepA, uDeepLate;   // faint patches and what rides them
uniform vec3 uPhC, uVeilC, uPkC, uDeepC;
uniform vec2 uDeepE;
uniform float uBloom, uHzA;              // gas rings and a haze on its own drift
uniform vec3 uBloomSC, uBloomRC, uHzC;
uniform float uFillA, uFillB;            // a surface's fill
uniform vec3 uFillC, uFillC2;
uniform vec2 uFillE;
uniform float uShA0, uShA1, uHiA, uSpA1, uSpP1, uSpA2, uSpP2;   // its lighting
uniform vec3 uShC, uHiC, uSpC1, uSpC2;
uniform vec2 uShE, uHiE;
uniform float uPgA1, uPgA2, uPgWa, uPgWf;   // patterns over it: pools, spots, sheen, shafts, undergrowth
uniform vec4 uPgM;
uniform vec2 uPgO, uPgV, uPgWv1, uPgWo2, uPgWv2, uPgE1, uPgE2;
uniform vec3 uPgC1, uPgC2;
uniform int uVoN;                        // cell layers: cracks, a honeycomb
uniform int uVoMode[4], uVoP[4];
uniform float uVoS[4], uVoWa[4], uVoWf[4];
uniform vec2 uVoO[4], uVoWo[4];
uniform int uCkN;                        // cracks drawn from layers 0 and 1
uniform float uCkK[2], uCkDW[2], uCkDA[2], uCkLO[2], uCkLW[2], uCkLA[2], uCkHash[2], uCkGate[2];
uniform vec3 uCkDC[2], uCkLC[2];
uniform float uIce;                      // Ice's frost: a sweep, a honeycomb, rime and spikes, rime past the line
uniform int uSkN, uSkEndN;               // sparkles, mid and at the end
uniform int uSkB[4], uSkM[4];
uniform float uSkT[4], uSkC[4], uSkR[4], uSkA[4];
uniform vec2 uSkO[4], uSkV[4];
uniform vec3 uSkCol[4];
uniform float uLeaf, uRipA, uBubA;
uniform vec3 uLeafC1, uLeafC2, uRipC, uBubC, uBubHC, uBubLC, uBubPC;
uniform float uGlowA, uGlowO, uGlowW, uGlowOut, uRadInA, uInA, uInO, uInW;   // glow, inner bands
uniform vec3 uGlowC, uRadInC, uInC;
uniform float uRimSe, uRimDO, uRimDW, uRimDA, uRimO, uRimW, uRimA, uGlMode, uGlA;   // the rim and its glint
uniform vec3 uRimDC, uRimC, uGlC;
uniform vec4 uGl1, uGl2;                 // xy: frequency, velocity; zw: offset
uniform vec2 uGlowFl, uGlowBr;           // the glow past the line flickering in patches, and breathing: alpha, width
uniform float uMoteA, uMoteCell, uMoteDen, uMoteTravel, uMoteStar;   // motes rising at the edge and drifting out
uniform vec2 uMoteSrc, uMoteSz, uMoteRate, uMoteFade;
uniform vec3 uMoteC;
uniform float uMoteStreak, uMoteUp;      // motes drawn as sparks: stretched along their path, which bends upward
uniform float uPulseA, uPulseG, uPulseN;   // pulses of light running round the rim
uniform vec2 uPulseV;
uniform vec3 uPulseC, uPulseGC;
uniform float uClodA, uClodCell, uClodDen, uClodRate, uClodReach;   // clods pushed up past the line and sinking back
uniform vec2 uClodSz;
uniform vec3 uClodC1, uClodC2;
#ifdef FXT_SURFACE
uniform float uCkEdge[2], uRuneA, uRuneCellEdge, uRuneW;   // cracks only that deep from the outline; runes in layer 0's cells
uniform vec3 uRuneC;
#else
uniform float uSkullA, uSkullS, uSkullN, uSkullPer, uSkullLife, uSkullStag, uSkullRise;   // skulls surfacing in a cloud
uniform vec3 uSkullC;
#endif

// How far a drift whose direction turns slowly has carried by t: the integral of (cos .05t, sin .05t).
// ⚠ Never a turning direction times t: that speeds up with the clock, which on the TV reaches hours.
vec2 drift(float t){ float a = t * .05; return vec2(sin(a), 1. - cos(a)) / .05; }
float star(vec2 r, float s){ float a = exp(-abs(r.x)*1.1/s) * exp(-r.y*r.y/(.6*s)); float b = exp(-abs(r.y)*1.1/s) * exp(-r.x*r.x/(.6*s));
  return max(a, b) + exp(-dot(r, r)/(2.*s)); }
float hs(vec2 p){ vec3 p3 = fract(vec3(mod(p, 289.).xyx) * uHashK); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h2(vec2 p){ return vec2(hs(p), hs(p + 17.3)); }
float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
// A sum of noise octaves, set s: each octave's point is the last one stepped by a matrix and an offset, the first step
// and the later ones each with their own; each weight the last one times a ratio. No array is read in the loop.
float oct(vec2 q, int s){
  mat2 M = mat2(uOctM[s].xy, uOctM[s].zw); vec4 W = uOctW[s], C = uOctC[s];
  float v = 0., w = W.x; int n = uOctN[s];
  for (int k = 0; k < n; k++){
    v += w * nz(q);
    if (k == 0){ q = M * q + C.xy; w *= W.y; } else { q = M * q * W.w + C.zw; w *= W.z; }
  }
  return v;
}

// Noise read straight off a point, gathered into one loop so the noise is built once: request i is oct() of base point
// uNqB[i] through matrix uNqM[i], offset and velocity uNqOV[i], set uNqS[i] (-1 skips it), into component i of nq0..nq5.
// Which request means what is the base's own (_fxtRequests); the bases are the points each base passes in.
uniform int uNqN;
uniform int uNqB[${FXT_NQ}], uNqS[${FXT_NQ}];
uniform vec4 uNqM[${FXT_NQ}], uNqOV[${FXT_NQ}];
// A slot the base skips stays 0 and costs only its test.
vec4 nq0 = vec4(0.), nq1 = vec4(0.), nq2 = vec4(0.), nq3 = vec4(0.), nq4 = vec4(0.), nq5 = vec4(0.);
void requests(vec2 b0, vec2 b1, vec2 b2, vec2 b3, vec2 b4, float t){
  for (int i = 0; i < uNqN; i++){
    int s = uNqS[i], b = uNqB[i];
    if (s < 0) continue;
    float v = oct(mat2(uNqM[i].xy, uNqM[i].zw) * (b == 0 ? b0 : b == 1 ? b1 : b == 2 ? b2 : b == 3 ? b3 : b4) + uNqOV[i].xy + uNqOV[i].zw * t, s);
    ${Array.from({ length: FXT_NQ }, (_, i) => 'if (i == ' + i + ') nq' + (i >> 2) + '.' + 'xyzw'[i & 3] + ' = v;').join(' else ')}
  }
}
// One edge of the shape: nearest distance and point, the crossing-parity flip, the arc length along the outer ring.
void tSeg(vec2 p, vec2 a, vec2 b, bool outer, inout float best, inout vec2 near, inout float s, inout float bestO, inout float per, inout float acc){
  vec2 e = b - a, w = p - a; float len = length(e);
  float tt = clamp(dot(w, e) / max(len * len, 1e-6), 0., 1.), dd = length(w - e * tt);
  if (dd < best){ best = dd; near = a + e * tt; }
  if (outer){ if (dd < bestO){ bestO = dd; per = acc + tt * len; } acc += len; }
  bool c1 = p.y >= a.y, c2 = p.y < b.y, c3 = e.x*w.y > e.y*w.x;
  if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
}
// Signed distance in map units over every ring (each closes at its own first point, uBreak), the arc length along the
// outer ring at its nearest edge, and the nearest outline point.
float tplPoly(vec2 p, out float per, out vec2 near){
  float best = 1e12, s = 1., bestO = 1e12, acc = 0.; per = 0.; near = p; bool outer = true;
  vec2 ringStart = uVerts[0], vprev = uVerts[0];
  for (int i = 1; i < ${MAX_FX_VERTS}; i++){
    if (i >= uCount) break;
    vec2 va = uVerts[i];
    if (uBreak[i] > .5){ tSeg(p, vprev, ringStart, outer, best, near, s, bestO, per, acc); outer = false; ringStart = va; }
    else tSeg(p, vprev, va, outer, best, near, s, bestO, per, acc);
    vprev = va;
  }
  tSeg(p, vprev, ringStart, outer, best, near, s, bestO, per, acc);
  return s * best;
}
// A warped noise field, config c: the drifting point, warped by two noises of set uWfSet1, read by set uWfSet2.
float wf(vec2 x, float tm, int c){
  vec2 Q = x * uWfF[c] + drift(tm) * uWfDq[c], w = vec2(0.);
  if (uWfA[c] != 0.) w = vec2(oct(Q * uWfS1[c] + uWfA1[c] + uWfB1[c] * tm, uWfSet1[c]), oct(Q * uWfS1[c] + uWfA2[c] + uWfB2[c] * tm, uWfSet1[c]));
  return oct(Q + w * uWfA[c] + uWfC[c] * tm + uWfO[c], uWfSet2[c]);
}
// Soft round bumps at two sizes, each swelling and sinking on its own timer, summed so neighbours merge.
float puffH(vec2 q, float t){
  float hsum = 0.;
  for (int L = 0; L < uL2; L++){
    float size = L == 0 ? 88. : 46.;
    vec2 qq = q + float(L) * 31.;
    vec2 i = floor(qq / size);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 c = i + vec2(float(x), float(y));
      float h = hs(c + float(L) * 11.);
      vec2 ce = (c + .5 + .6 * (h2(c + float(L) * 11. + 3.) - .5)) * size;
      float r = size * (.42 + .16 * h) * (.85 + .15 * sin(t * .35 + h * 40.));
      vec2 v = qq - ce;
      hsum += (L == 0 ? 1. : .55) * exp(-dot(v, v) / (r * r));
    }
  }
  return hsum + (oct(q * .03 + t * .03, 1) - .5) * .06;
}
// Each point orbits a small circle out of phase with its neighbours, and eddies twist one way then back.
vec2 churn(vec2 p, float t){
  float ph = nz(p * .006) * 12.566;
  vec2 orb = vec2(cos(t * .45 + ph), sin(t * .45 + ph)) * 20.;
  vec2 i = floor(p / 120.), q = p;
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = i + vec2(float(x), float(y));
    vec2 ce = (c + .5 + .4 * (h2(c) - .5)) * 120.;
    vec2 v = p - ce; float fall = exp(-dot(v, v) / 3600.);
    float a = 1.1 * sin(t * .22 + hs(c) * 6.2832) * fall;
    float cs = cos(a), sn = sin(a);
    q += mat2(cs, sn, -sn, cs) * v - v;
  }
  return q + orb;
}
// Faint patches riding pp: each cell may hold one, opening and closing on its own timer. 0 none, 1 open.
float cellsT(vec2 pp, float t){
  vec2 i = floor(pp / 115.); float o = 0.;
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = i + vec2(float(x), float(y));
    float h = hs(c + 7.);
    if (h < .1) continue;
    vec2 ce = (c + .25 + .5 * h2(c + 3.)) * 115.;
    float r = 60. * smoothstep(0., .6, sin(t * .12 + h * 40.));
    if (r < 1.) continue;
    vec2 v = pp - ce;
    float dist = length(v) + (oct(v * .03 + c * 5. + t * .1, 1) - .5) * 27.;
    o = max(o, smoothstep(r, r - 48., dist));
  }
  return o;
}
// Rings of gas swelling out from points: a lit lip on the light side, shade on the far side.
void bloomRings(vec2 q, float t, out float ring, out float shade){
  ring = 0.; shade = 0.;
  for (int L = 0; L < uL2; L++){
    float size = L == 0 ? 74. : 52., fl = float(L);
    vec2 qq = q + fl * 37.;
    vec2 i = floor(qq / size);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 c = i + vec2(float(x), float(y));
      float h = hs(c + fl * 13.), ph = fract(t * (.09 + .04 * h) + h * 7.);
      vec2 ce = (c + .25 + .5 * h2(c + fl * 5.)) * size, v = qq - ce;
      float r = ph * size * .8;
      float dist = length(v) + (oct(v * .05 + c * 3., 1) - .5) * 22. * ph;
      float fade = smoothstep(0., .15, ph) * (1. - ph) * (1. - ph);
      float disk = smoothstep(r + 4., r - 8. - 18. * ph, dist);
      float lip = smoothstep(r - 24. * ph - 4., r - 2., dist) * disk;
      float side = dot(v / max(length(v), 1.), normalize(vec2(-.6, -.7)));
      ring = max(ring, (disk * .4 + lip * max(side, 0.) * 1.2) * fade);
      shade = max(shade, lip * max(-side, 0.) * 1.3 * fade);
    }
  }
}
// The two nearest of a jittered grid's points, x in cells. Mode 0 sets each point on a circle, 1 jitters it, 2 offsets
// every other row (a honeycomb). Returns f2 - f1, the nearest point and its hash.
vec4 vor(vec2 x, int mode){
  vec2 i = floor(x), f = fract(x), id = vec2(0.); float f1 = 9., f2 = 9., ih = 0.;
  for (int y = -uL1; y <= uL1; y++) for (int xx = -uL1; xx <= uL1; xx++){
    vec2 g = vec2(float(xx), float(y)), c = i + g;
    float h1 = hs(c);
    vec2 j;
    if (mode == 0) j = .35 * vec2(sin(6.28 * h1), cos(6.28 * hs(c + 19.7)));
    else { j = vec2(h1, hs(c + 17.3)) - .5; j = mode == 1 ? .76 * j : .3 * j + vec2(mod(c.y, 2.) * .5 - .25, 0.); }
    vec2 pt = g + .5 + j; float dd = length(pt - f);
    if (dd < f1){ f2 = f1; f1 = dd; id = i + pt; ih = h1; } else if (dd < f2) f2 = dd;
  }
  return vec4(f2 - f1, id, ih);
}
float sparkleT(vec2 p, float t, float cell, float rate){
  vec2 c = floor(p / cell); float h = hs(c);
  vec2 sp = (c + .2 + .6 * vec2(hs(c + 1.), hs(c + 2.))) * cell;
  return star(p - sp, 1.) * pow(max(0., sin(t * 1.6 + h * 40.)), 14.) * step(1. - rate, h);
}
#ifdef FXT_SURFACE
// A rune in a cell, q in cell units: a stem and up to three strokes between points of a 3 x 3 lattice, picked by h.
float runeD(vec2 q, float h){
  float hh, d = segD(q, vec2(0., -.3), vec2(0., .3), hh);
  for (int i = 0; i < uL3; i++){
    float a = hs(vec2(h * 91. + float(i) * 7.3, 3.1)), b = hs(vec2(h * 37. + float(i) * 3.7, 8.9));
    vec2 A = vec2(floor(a * 2.999) - 1., floor(fract(a * 7.) * 2.999) - 1.) * vec2(.2, .3), B = vec2(floor(b * 2.999) - 1., floor(fract(b * 7.) * 2.999) - 1.) * vec2(.2, .3);
    if (length(A - B) > .01) d = min(d, segD(q, A, B, hh));
  }
  return d;
}
#endif
#ifndef FXT_CLOUD
// Motes rising at the edge and drifting out, as an alpha. ⚠ ONLY WHERE ITS REACH TOUCHES THE PIXEL: each cell measures the outline.
float motes(vec2 p, float d, float t){
  if (d <= uMoteSrc.x - uMoteTravel - uMoteCell || d >= uMoteFade.x) return 0.;
  vec2 hub = uHub / K, ci = floor(p / uMoteCell); float acc = 0.;
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = ci + vec2(float(x), float(y)), c0 = (c + .5) * uMoteCell; float hh = hs(c + 41.);
    if (hh < 1. - uMoteDen) continue;
    float s0 = sdLab(c0), ph = fract(t * (uMoteRate.x + uMoteRate.y * hs(c + 9.)) + hh * 7.);
    if (s0 < uMoteSrc.x || s0 > uMoteSrc.y) continue;
    vec2 dir = normalize(normalize(c0 - hub + .001) + (h2(c + 5.) - .5) * .9);
    if (uMoteUp > 0.) dir = normalize(mix(dir, vec2((h2(c + 8.).x - .5) * .6, -1.), uMoteUp));
    vec2 v = p - c0 - (h2(c) - .5) * 5. - dir * ph * uMoteTravel - vec2(sin(t * .9 + hh * 20.), cos(t * .7 + hh * 13.));
    float life = sin(3.14159 * ph), r = uMoteSz.x + uMoteSz.y * hs(c + 2.);
    vec2 vs = uMoteStreak > 0. ? vec2(dot(v, dir) / (1. + uMoteStreak), dot(v, vec2(-dir.y, dir.x))) : v;
    acc = max(acc, max(exp(-dot(vs, vs) / (r * r * 2.)), star(v, .35) * uMoteStar * step(.8, hs(c + 6.))) * life);
  }
  return min(acc * 1.3, 1.) * smoothstep(uMoteFade.x, uMoteFade.y, max(d, 0.));
}
#endif
vec3 airC(vec3 c, float k){ float l = dot(c, vec3(.3, .55, .15)); return mix(c, vec3(l) * vec3(.92, 1.05, .9), .25 * k) * (1. + .15 * k); }
#ifdef FXT_FLAME
` + _FXT_FLAME + `
#endif
void main(){
  K = uG / 36.;
#ifdef FXT_FLAME
  float perM; vec2 nearM;
  flame(vMap, tplPoly(vMap, perM, nearM), nearM);
#else
  float perM, sdM = sdPolyP(vMap, perM);
  vec2 p = vMap / K;
  float d = sdM / K, per = perM / K, dep = -d;
  if (d > uOut) discard;
  float t = uTime * uTmul;
  float sw = fit(uSwRef, .12), se = fit(8., .4);
  vec2 W = p, off = vec2(0.), fd0 = off, fd1 = off;
  float bl = 0., h = 0., hx = 0., hy = 0., n = 0., pk = 0., o = 0., dd = d, fro = 0., fo = 0., rOut = 0.;
#ifdef FXT_CLOUD
  if (uChurn > 0.) W = churn(p, t);
  W -= drift(t) * uWDrift;
  // The haze drifts on a slower, offset path of its own, rebased so it starts where the body does.
  requests(p, W, p - (drift(t * .8 + 40.) - drift(40.)) * 3.5, p, p, t);
#else
  float P = uPerim / K;
  float ra = per / P * 6.28318;
  // Noise along the outline is read round a circle as long as the outline, so it closes on itself.
  requests(p, vec2(cos(ra), sin(ra)) * (P / 6.28318), p, p, p, t);
  if (uFlow > 0.){
    // Each region flows its own way and the directions turn slowly; two layers cross-fade so it never resets.
    float a = nq0.z * 10. + t * .05;
    vec2 fd = vec2(cos(a), sin(a)) * 34.;
    float ph0 = fract(t * .07);
    bl = abs(ph0 - .5) * 2.; fd0 = fd * ph0; fd1 = fd * fract(t * .07 + .5) - vec2(31., 17.);
  }
  off = nq0.xy * uOffA;
#endif
  // The body's field and two neighbours for its light; the body alone; pockets.
  for (int i = 0; i < uL5; i++){
    if (i >= uSmpN) break;
    vec2 x = (uSmpP[i] == 0 ? p + off : W) * uSmpMul[i] + uSmpOff[i];
#ifdef FXT_CLOUD
    float tm = t * uSmpT[i], v = uSmpF[i] == 1 ? wf(x, tm, uSmpCfg[i]) : puffH(x, tm);
#else
    float v = oct((x - fd0) * uRelF, 0);
    if (bl > 0.) v = mix(v, oct((x - fd1) * uRelF, 0), bl);
#endif
    if (i == 0) h = v; else if (i == 1) hx = v; else if (i == 2) hy = v; else if (i == 3) n = v; else pk = v;
  }
  if (uSmpN < 4) n = h;
  vec3 nrm = normalize(vec3((h - hx) * uNrmS, (h - hy) * uNrmS, 1.));
  float lit = uLitLin != 0. ? ((h - hx) + (h - hy)) * uLitLin : dot(uNrmS2 > 0. ? normalize(vec3(nrm.xy * uNrmS2, 1.)) : nrm, uLDir);

  // The edge: tongues past the line, then a wobble or a roll driven by the body.
#ifdef FXT_SURFACE
  if (uTongue > 0.) dd -= uTongue * smoothstep(.45, .82, nq0.w * .7 + nq1.x * .4);
#endif
  if (uEdgeAmp > 0.){
    vec2 ex = p * uEdgeF + uEdgeO + vec2(sin(t * .05), cos(t * .043)) * 1.5 * uEdgeWob + (n * 1.5 - drift(t) * .22) * uEdgeCloud;
    dd += (oct(ex, uEdgeSet) - .5) * uEdgeAmp * fit(uEdgeFit.x, uEdgeFit.y);
  }
  float msc = mix(1., sw, uM.z), m = smoothstep(uM.x * msc, uM.y * msc, dd);

  // The body: a cloud lit by its own field, or a surface with its fill, relief, patterns and cracks.
#ifdef FXT_CLOUD
  if (uPatch > 0.) o = cellsT(W - drift(t) * uPDrift, t) * uPatch * smoothstep(-20., -46., dd);
  {
    vec3 c = mix(uCc0, uCc1, smoothstep(uCe1.x, uCe1.y, lit * uCs1.x + (n - .5) * uCs1.y + n * uCs1.z));
    c = mix(c, uCc2, smoothstep(uCe2.x, uCe2.y, lit) * uCe2.z);
    c = mix(c, uCc3, smoothstep(0., -.5, lit) * uCe3);
    c = airC(c, uAir);
    over(c, m * mix(uCA.x, uCA.y, smoothstep(-4. * sw, -34. * sw, dd)) * mix(1., .9 + .1 * smoothstep(.25, 1.2, h), uCA.z) * (1. - o * .82));
  }
#else
  if (uFillA + uFillB > 0.) over(mix(uFillC, uFillC2, smoothstep(uFillE.x, uFillE.y, h)), m * (uFillA + uFillB * smoothstep(0., 80., dep)));
  if (uShA0 + uShA1 > 0.) over(uShC, (uShA0 + smoothstep(uShE.x, uShE.y, lit) * uShA1) * m);
  if (uHiA > 0.) over(uHiC, smoothstep(uHiE.x, uHiE.y, lit) * uHiA * m);
  if (uPgA1 + uPgA2 > 0.){
    vec2 wp = vec2(0.);
    wp = nq1.yz * uPgWa;
    mat2 PM = mat2(uPgM.xy, uPgM.zw);
    vec2 pv = uPgO + uPgV * t + wp;
    float g = oct(PM * (p - fd0) + pv, 0);
    if (bl > 0.) g = mix(g, oct(PM * (p - fd1) + pv, 0), bl);
    over(uPgC1, smoothstep(uPgE1.x, uPgE1.y, g) * uPgA1 * m);
    over(uPgC2, smoothstep(uPgE2.x, uPgE2.y, g) * uPgA2 * m);
  }
  if (uSpA1 > 0.){ float lh = max(lit, 0.); over(uSpC1, pow(lh, uSpP1) * uSpA1 * m); over(uSpC2, pow(lh, uSpP2) * uSpA2 * m); }
  vec4 v0 = vec4(0.), v1 = v0, v2 = v0, v3 = v0;
  for (int k = 0; k < 4; k++){
    if (k >= uVoN) break;
    vec2 P = uVoP[k] == 1 ? p + off : p, x = P / uVoS[k] + uVoO[k];
    if (uVoWa[k] > 0.) x += (vec2(oct(P * uVoWf[k], 0), oct(P * uVoWf[k] + uVoWo[k], 0)) - .5) * uVoWa[k];
    vec4 v = vor(x, uVoMode[k]);
    if (k == 0) v0 = v; else if (k == 1) v1 = v; else if (k == 2) v2 = v; else v3 = v;
  }
  for (int k = 0; k < 2; k++){
    if (k >= uCkN) break;
    float cr = (k == 0 ? v0.x : v1.x) * uCkK[k], gate = m;
    if (uCkHash[k] > 0.) gate *= step(.5, hs(floor(p / 60.)));
    if (uCkGate[k] > 0.) gate *= smoothstep(.37, .57, oct((p + off) * .02 + 9., 0)) * smoothstep(-2., -8., dd);
    if (uCkEdge[k] > 0.) gate *= smoothstep(uCkEdge[k], uCkEdge[k] * .45, dep);
    over(uCkDC[k], band(cr, uCkDW[k]) * uCkDA[k] * gate);
    over(uCkLC[k], band(cr - uCkLO[k], uCkLW[k]) * uCkLA[k] * gate);
  }
  if (uRuneA > 0.){   // a rune in each lit cell of layer 0 near the edge, each lighting on its own clock
    float hc = hs(v0.yz * 1.7), rd = runeD((p / uVoS[0] + uVoO[0] - v0.yz) * 1.15, hc) * uVoS[0];
    float on = smoothstep(.2, .9, sin(t * .8 + hc * 40.)) * step(.35, hc) * smoothstep(uRuneCellEdge, uRuneCellEdge * .5, dep) * uRuneA;
    over(uRuneC * .6, exp(-rd * rd / (uRuneW * 8.)) * on * .55 * m);
    over(mix(uRuneC, vec3(1.), .5), smoothstep(uRuneW + .7, uRuneW - .7, rd) * on * m);
  }
  if (uIce > 0.){
    float sc = fit(45., .15), deps = dep / sc;
    float sa = .65 + .55 * sin(t * .05);
    float g = mod(dot(p, vec2(cos(sa), sin(sa))) - t * 55., 1100.) - 550.;
    over(vec3(.9, .97, 1.), exp(-g * g / 800.) * .4 * m);
    float zone = smoothstep(10., 20., deps) * smoothstep(66., 36., deps) * smoothstep(.25, .5, nq3.x);
    float hl = smoothstep(.55, 1., sin(t * .5 + hs(v2.yz) * 6.2832));
    float ln = smoothstep(.13, 0., v2.x) * (.35 + .65 * hs(v2.yz)) * zone;
    over(vec3(.75, .9, 1.), ln * (.4 + .55 * hl) * .8 * m);
    float fr = nq3.y * .6 + nq3.z * .6;
    float thr = .18 + deps / 42. + .02 * sin(t * .4);
    float rime = smoothstep(thr, thr + .06, fr) * m;
    float grow = .8 + .2 * sin(t * .25 + per / P * 6.28318 * floor(P * .01 / 6.28318 + .5));
    float cl = smoothstep(.4, .65, nq4.x);
    float spikes = (pow(1. - abs(nq4.y * 2. - 1.), 4.5) * 26. + pow(1. - abs(nq4.z * 2. - 1.), 4.) * 10.) * cl;
    float reach = 2. * se + spikes * grow * sc;
    float fing = smoothstep(reach + 1.2, reach - 1.2, dep) * m;
    fro = max(rime * (1. - fing * .3), fing);
    over(vec3(.25, .48, .78), fro * .45);
    over(vec3(.76, .89, 1.), fro * .85);
    over(vec3(.5, .74, .98), fing * band(dep - reach * .55, .6) * smoothstep(6., 12., reach) * .6);
    float fl = abs(fract(nq3.w * 9.) - .5);
    over(vec3(.9, .97, 1.), band(fl * 24., .5) * smoothstep(40., 8., deps) * m * .5);
  }
  for (int i = 0; i < 2; i++){
    if (i >= uSkN) break;
    float msk = uSkM[i] == 1 ? fro : m;
    over(uSkCol[i], sparkleT((uSkB[i] == 1 ? W : p) + uSkO[i] + uSkV[i] * t, t * uSkT[i], uSkC[i], uSkR[i]) * uSkA[i] * msk);
  }
  if (uLeaf > 0.){
    vec2 lc = floor(p / 5.); float lh = hs(lc + 12.);
    vec2 lq = p - (lc + .5 + .4 * (h2(lc) - .5)) * 5.; float la = lh * 6.28;
    vec2 lr = vec2(dot(lq, vec2(cos(la), sin(la))), dot(lq, vec2(-sin(la), cos(la))));
    float leaf = smoothstep(1., .4, length(lr * vec2(.55, 1.2))) * step(.6, lh);
    over(mix(uLeafC1, uLeafC2, hs(lc + 5.)), leaf * .8 * m);
  }
  if (uRipA > 0.){
    vec2 rc0 = floor(p / 39.); float ring = 0.;
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 ci = rc0 + vec2(float(x), float(y));
      vec2 oc = (ci + .3 + .4 * h2(ci + 3.)) * 39.;
      float ph = fract(t * .25 + hs(ci));
      ring = max(ring, band(length(p - oc) - 6. - ph * 22., .8) * (1. - ph));
    }
    over(uRipC, ring * uRipA * m);
  }
  if (uBubA > 0.){
    vec2 gi = floor(p / 34.);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 c = gi + vec2(float(x), float(y));
      if (hs(c) > .62) continue;
      float ph = fract(t * (.1 + .1 * hs(c + 3.)) + hs(c + 5.));
      vec2 ce = (c + .25 + .5 * vec2(hs(c + 1.), hs(c + 2.))) * 34.;
      float room = -sdLab(ce) - 1.5;
      if (room < 2.) continue;
      float r = min(5. + 6. * hs(c + 4.), room) * smoothstep(0., .8, ph);
      vec2 v = p - ce; float L = length(v);
      float live = step(ph, .86);
      float ins = smoothstep(.7, -.7, L - r) * live;
      vec2 nv = v / max(r, .1);
      vec3 bn = normalize(vec3(nv, sqrt(max(0., 1. - dot(nv, nv)))));
      over(vec3(0.), band(L - r - 1., 1.3) * live * .5 * m);
      over(uBubC, ins * uBubA * m);
      over(uBubHC, ins * smoothstep(.86, .96, dot(bn, normalize(vec3(-.5, -.6, .65)))) * m);
      over(uBubLC, band(L - r + .6, .5) * live * .45 * m * smoothstep(.1, .4, ph));
      float pp = (ph - .86) / .14;
      over(uBubPC, band(L - r * (1. + pp * 1.3), .7) * step(.86, ph) * (1. - pp) * .7 * m);
    }
  }
#endif
  // What rides the patches, and a cloud's depth.
#ifdef FXT_CLOUD
  if (uDeepA > 0. && uDeepLate < .5) over(uDeepC, smoothstep(uDeepE.x * sw, uDeepE.y * sw, dd) * uDeepA * m * (1. - o));
  if (uPhA > 0.) over(uPhC, o * (1. - o) * 4. * uPhA * m);
  if (uVeilA > 0.) over(uVeilC, o * uVeilA * m);
  if (uPkA > 0.) over(uPkC, smoothstep(.58, .74, pk) * uPkA * m * (.65 + .35 * sin(t * .8 + n * 6.)));
  if (uDeepA > 0. && uDeepLate > .5) over(uDeepC, smoothstep(uDeepE.x * sw, uDeepE.y * sw, dd) * uDeepA * m * (1. - o));
  if (uBloom > 0.){
    float ring, shade; bloomRings(W, t, ring, shade);
    ring *= mix(.55, 1., smoothstep(.3, .62, nq0.x));
    over(uBloomSC, shade * .55 * m);
    over(uBloomRC, min(ring * 1.35, 1.) * m * (1. - o * .6));
  }
  if (uHzA > 0.){
    over(uHzC, smoothstep(.45, .8, nq0.y * .65 + nq0.z * .35) * uHzA * m);
  }
  if (uSkullA > 0.){
    // Skulls in waves: every uSkullPer seconds each slot shows one for uSkullLife, uSkullStag after the slot before it.
    vec2 hb = uHub / K; float R = uInR / K * .6, sk = 0., eye = 0., deepM = smoothstep(-18., -48., dd);
    for (int j = 0; j < uL5; j++){
      if (float(j) >= uSkullN) break;
      float fj = float(j), idx = floor(t / uSkullPer), ph = (fract(t / uSkullPer) * uSkullPer - fj * uSkullStag) / uSkullLife;
      if (hs(vec2(idx, fj * 5. + 2.)) < .15 || ph < 0. || ph > 1.) continue;
      // Each slot its own sector round the middle, so two skulls of one wave never land on each other; each its own
      // size, width, tilt, jaw and eyes.
      float on = smoothstep(0., .3, ph) * smoothstep(1., .6, ph), ang = hs(vec2(idx, 41.)) * 6.283 + fj * 6.283 / uSkullN + (hs(vec2(idx, fj + 23.)) - .5) * 1.2;
      vec2 c = hb + vec2(cos(ang), sin(ang)) * R * (.4 + .6 * hs(vec2(idx, fj + 17.))) - vec2(0., ph * uSkullRise);
      float v1 = hs(vec2(idx, fj + 31.)), v2 = hs(vec2(idx, fj + 37.)), v3 = hs(vec2(idx, fj + 43.)), v4 = hs(vec2(idx, fj + 47.));
      float tl = (v1 - .5) * .7, cs = cos(tl), sn = sin(tl);
      vec2 q = mat2(cs, sn, -sn, cs) * (p - c) / (uSkullS * .3 * (.8 + .45 * v2)) * vec2(.85 + .3 * v3, 1.)
        + (vec2(oct(W * .06 + t * .15, 1), oct(W * .06 + 9. - t * .12, 1)) - .5) * .35;
      float cr = .46 + .12 * v4, jw = .17 + .12 * v1, jh = .07 + .08 * v3, er = .1 + .07 * v2, ex = .15 + .09 * v4, skull = length(q - vec2(0., -.15)) - cr;
      if (v3 > .25) skull = min(skull, length(max(abs(q - vec2(0., .3 + jh)) - vec2(jw, jh), 0.)) - .06);
      float holes = min(min(length(q - vec2(-ex, -.05)) - er, length((q - vec2(ex, -.05)) * vec2(1., .85 + .3 * v1)) - er), length((q - vec2(0., .16)) * vec2(1.6, 1.)) - .07);
      sk = max(sk, smoothstep(.12, -.12, skull) * on); eye = max(eye, smoothstep(.06, -.06, holes) * on);
    }
    over(uSkullC, sk * .55 * uSkullA * m * deepM); over(vec3(0.), eye * .6 * uSkullA * m * deepM);
  }
#endif
  // Light round the edge.
  if (uGlowA > 0.){
    float x = uGlowOut > 0. ? max(dd, 0.) : dd + uGlowO * se;
    over(uGlowC, exp(-x * x / (uGlowW * (uGlowOut > 0. ? 1. : se * se))) * uGlowA * (uGlowOut > 0. ? step(0., d) : 1.));
  }
#ifdef FXT_SURFACE
  if (uRadInA > 0.) over(uRadInC, smoothstep(18., 0., dep) * step(0., dep) * uRadInA);
  if (uInA > 0.) over(uInC, band(dd + uInO * se, uInW * se) * uInA);
  if (uIce > 0.){
    // Rime grows past the line in patches, with feathery teeth. ⚠ EVERY TERM PAST THE LINE IS A FIELD OVER THE MAP,
    // NEVER 'per': past each corner of the outline 'per' stands still, and the rime and cracks fanned out in wedges.
    rOut = 4.5 * smoothstep(.3, .85, nq4.w) * (.55 + .45 * nq5.x * nq5.y);
    float D = d - rOut;
    fo = smoothstep(.8, -.8, D) * step(-.5, d);
    over(vec3(.25, .48, .78), fo * .45);
    over(vec3(.76, .89, 1.), fo * .85);
    over(vec3(.7, .86, 1.), smoothstep(4., 0., D) * step(0., D) * (.35 + .65 * nq5.z) * .3);
    float cr3 = v3.x * 4., cReach = (2.5 + 2.5 * nq5.w) * (.5 + .5 * sin(t * .3 + v3.w * 20.));
    float crk = band(cr3, .35) * step(.35, v3.w) * step(-1., D) * smoothstep(cReach, cReach - 1., D);
    over(vec3(.02, .06, .16), crk * .5);
    over(vec3(.82, .94, 1.), crk * .9);
  }
#endif
#ifdef FXT_SURFACE
  // What lives on the line: motes, the glow breathing and flickering, pulses round the rim, clods, each only in its reach.
  o = max(d, 0.);
  if (uMoteA > 0.) over(uMoteC, motes(p, d, t) * uMoteA);
  if (uGlowBr.x > 0.) over(uGlowC, exp(-o * o / uGlowBr.y) * step(0., d) * uGlowBr.x * (.5 + .5 * sin(t * .9)));
  if (uPulseA > 0. && abs(d) < 9.){
    // Round the hub, not along the outline: the angle runs on past corners and round a hole, and closes on itself.
    vec2 hq = p - uHub / K;
    float ph = atan(hq.y, hq.x), n3 = max(floor(uPerim / K / uPulseN), 2.);
    // ⚠ Gone within two squares of the hub: where the rim passes by it (a thin wall) every pulse meets there in a star.
    float pulse = (pow(.5 + .5 * sin(ph * n3 - t * uPulseV.x), 16.) + pow(.5 + .5 * sin(ph * (n3 + 2.) + t * uPulseV.y + 1.), 22.) * .7)
      * smoothstep(36., 72., length(hq));
    over(uPulseGC, exp(-(d + 1.6) * (d + 1.6) / 22.) * pulse * uPulseG);
    over(uPulseC, band(dd + 1.6 * se, 1.6 * se) * step(-6., -abs(d)) * pulse * uPulseA);
  }
  if (uGlowFl.x > 0.) over(uGlowC, exp(-o * o / uGlowFl.y) * step(0., d) * uGlowFl.x * smoothstep(.35, .8, nq2.y));
  if (uClodA > 0. && d > -6. && d < uClodReach + 6.){
    vec2 cc = floor(p / uClodCell);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 c = cc + vec2(float(x), float(y));
      float hh = hs(c + 61.);
      if (hh < 1. - uClodDen) continue;
      vec2 c0 = (c + .5 + .6 * (h2(c + 2.) - .5)) * uClodCell;
      float s0 = sdLab(c0);
      if (s0 < .5 || s0 > uClodReach) continue;
      float ph = fract(t * uClodRate * (.7 + .6 * hs(c + 4.)) + hh * 9.);
      float r = (uClodSz.x + uClodSz.y * hs(c + 7.)) * pow(sin(3.14159 * ph), .6);
      vec2 v = p - c0; float L = length(v);
      over(vec3(0.), smoothstep(r + 1.6, r - .4, length(v - vec2(.8, 1.))) * .55 * uClodA);
      vec3 nn = normalize(vec3(v / max(r, .1), sqrt(max(0., 1. - L * L / max(r * r, .01)))));
      over(mix(uClodC1, uClodC2, clamp(dot(nn, uLDir), 0., 1.)), smoothstep(r + .5, r - .5, L) * uClodA);
    }
  }
#endif
  // The rim, and a glint running along it or a wave lighting it.
  float E = dd - rOut, rs = mix(1., se, uRimSe);
  if (uRimDA > 0.) over(uRimDC, band(E + uRimDO * rs, uRimDW * rs) * uRimDA);
  vec3 rc = uRimC; float gl = 0.;
#ifdef FXT_SURFACE
  if (uGlMode > 0.){
    if (uGlMode > 1.5) rc = mix(rc, uGlC, smoothstep(.7, 1., nq1.w) * (.55 + .45 * nq2.x));
    else gl = smoothstep(.78, .97, nq1.w) + smoothstep(.6, .85, nq2.x) * .4;
  }
#endif
  if (uRimA > 0.) over(rc, band(E + uRimO * rs, uRimW * rs) * uRimA);
  if (gl > 0.) over(uGlC, band(E + uRimO * rs, .35) * gl * uGlA);
  for (int i = 0; i < 2; i++){
    if (i >= uSkEndN) break;
    int j = i + 2;
    float msk = uSkM[j] == 2 ? fo : uSkM[j] == 3 ? band(E + 1.2, 2.) : smoothstep(-10. * sw, -30. * sw, d);
    over(uSkCol[j], sparkleT((uSkB[j] == 1 ? W : p) + uSkO[j] + uSkV[j] * t, t * uSkT[j], uSkC[j], uSkR[j]) * uSkA[j] * msk);
  }
  if (col.a <= .001) discard;
  gl_FragColor = col;
#endif
}`;

// The bases the template compiles as, one program each: a surface on the ground, a cloud, a flame. A base keeps only its
// own steps, since one program holding all three built too slowly on the Windows runner (BACKLOG 324).
const FXT_BASES = ['surface', 'cloud', 'flame'];

// The programs a material draws with: every template material shares its base's, so their number does not grow with
// the materials; a special layer (Thorns' bushes, Tentacles' tentacles) or a kind of its own (Web, Area) adds its own.
function fxtPrograms(rec) {
  if (rec.kind !== 'template') return [rec.kind];
  return rec.layer ? ['template-' + rec.base, rec.layer] : ['template-' + rec.base];
}

// A template program's fragment source, by its name.
function fxtSource(prog) { return '#define FXT_' + prog.slice(9).toUpperCase() + '\n' + _FXT_FRAG; }

if (typeof module !== 'undefined' && module.exports) module.exports = { fxtPrograms, fxtSource, FXT_BASES };
