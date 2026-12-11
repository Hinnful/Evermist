'use strict';
// effectGround.js — the effect template's steps the surface base alone holds: cell layers and their runes, Thunder's
// fissures sending waves that bend the edge, and Acid's pits eaten into the floor. Its GLSL is spliced into the
// template's source (effectTemplate.js) for the surface base only, never the pool's. Data only.

const _FXT_GROUND = `
uniform float uCkEdge[2], uRuneA, uRuneCellEdge, uRuneW;   // cracks only that deep from the outline; runes in layer 0's cells
uniform vec3 uRuneC;
uniform float uCkFl[2], uCkFr[2], uCkFd[2];   // a crack's light striking cell by cell
uniform float uRiftA, uRiftCell, uRiftDen, uRiftW, uRiftPer, uRiftReach, uRiftJag, uRiftWaveA, uRiftKick, uRiftShake, uRiftFire;   // fissures
uniform vec3 uRiftC;
uniform float uPitA, uPitS, uPitR, uPitDen, uPitDark, uPitWob, uPitRate;   // pits eaten into the floor
uniform vec3 uPitC;
uniform float uBloomS;                   // the gas bubbles uBloomS times smaller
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
// Fissures: in some cells of a uRiftCell grid one long winding crack runs both ways from a point, forks branching off
// its bends, all tapering to tips. Each fires on its own clock, on a share (uRiftFire) of its cycles, one ring mostly,
// now and then two or three. Kept for the pixel: the nearest crack's distance past its ragged half-width (riftD), how
// lately it fired (riftEmit), and over the cracks in reach the rings' crest (riftWv) and the rim's kick (riftWk).
// ⚠ THE RINGS AND THE KICK READ THE SMOOTH LINE (dmain), NEVER THE RAGGED ONE: its fine noise jagged the rim's bend.
float riftD = 1e3, riftEmit = 0., riftWv = 0., riftWk = 0.;
void rifts(vec2 p, float t){
  float S = uRiftCell, reach = min(uRiftReach, S * 1.2);
  vec2 gi = floor(p / S);
  for (int y = -uL2; y <= uL2; y++) for (int x = -uL2; x <= uL2; x++){
    vec2 c0 = gi + vec2(float(x), float(y));
    if (hs(c0 + 81.) > uRiftDen) continue;
    vec2 c = (c0 + .3 + .4 * h2(c0 + 82.)) * S;
    float a0 = hs(c0 + 83.) * 6.2832, W = uRiftW * (.8 + .4 * hs(c0 + 97.)), dmin = 1e3, dmain = 1e3, hh;
    float jag = 1. + uRiftJag * (oct(p * .3 + c0, 2) - .5) + uRiftJag * .8 * (oct(p * .7 + c0 * 3., 2) - .5);
    for (int sd2 = 0; sd2 < 2; sd2++){
      float a = a0 + (sd2 == 0 ? 0. : 3.1416), wA = W; vec2 P = c;
      for (int k = 0; k < uL3; k++){
        float fk = float(k), seed = fk + float(sd2) * 5.;
        a += (hs(c0 + 100. + seed) - .5) * .7;
        float len = S * (.16 + .12 * hs(c0 + 110. + seed)), wB = W * (1. - (fk + 1.) / 3.2);
        vec2 Q = P + vec2(cos(a), sin(a)) * len;
        float sq = segD(p, P, Q, hh), wq = mix(wA, wB, hh); dmin = min(dmin, sq - wq * jag); dmain = min(dmain, sq - wq);
        if (hs(c0 + 120. + seed) < .6){
          float ab = a + (hs(c0 + 130. + seed) > .5 ? 1. : -1.) * (.5 + .5 * hs(c0 + 140. + seed)), hb;
          vec2 B1 = Q + vec2(cos(ab), sin(ab)) * len * (.6 + .4 * hs(c0 + 150. + seed));
          ab += (hs(c0 + 160. + seed) - .5) * .8;
          vec2 B2 = B1 + vec2(cos(ab), sin(ab)) * len * (.4 + .4 * hs(c0 + 170. + seed));
          float wb0 = max(wB, W * .35) * .6;
          dmin = min(dmin, segD(p, Q, B1, hb) - mix(wb0, wb0 * .5, hb) * jag);
          dmin = min(dmin, segD(p, B1, B2, hb) - mix(wb0 * .5, .2, hb) * jag);
        }
        P = Q; wA = wB;
      }
    }
    float tc = t / uRiftPer * (.65 + .7 * hs(c0 + 86.)) + hs(c0 + 87.) * 9., kc = floor(tc);
    float fire = step(hs(c0 + kc * 7.7 + 89.), uRiftFire), ph = (fract(tc) - hs(c0 + kc * 3.1 + 90.) * .45) * uRiftPer;
    float emit = ph >= 0. ? exp(-ph * 4.5) * fire : 0., nTr = 1. + floor(pow(hs(c0 + kc * 5.3 + 91.), 3.) * 2.99);
    float ampF = .65 + .35 * hs(c0 + kc * 2.7 + 92.), gapT = .06 + .06 * hs(c0 + kc * 4.1 + 93.);
    if (dmin < riftD){ riftD = dmin; riftEmit = emit; }
    if (fire > 0. && ph > 0.){
      // ph in seconds: a ring crosses its reach in .8 s.
      for (int k = 0; k < uL3; k++){
        if (float(k) >= nTr) break;
        float pk = ph - float(k) * gapT * uRiftPer;
        if (pk <= 0.) continue;
        float q = min(pk / .8, 1.), xw = dmain - (1. - (1. - q) * (1. - q)) * reach;
        riftWv += exp(-xw * xw / 10.) * pow(1. - q, .6) * smoothstep(0., .03, q) * (k == 0 ? 1. : k == 1 ? .65 : .4) * ampF;
      }
      float q = min(ph / .8, 1.), xw = dmain - (1. - (1. - q) * (1. - q)) * reach;
      riftWk += (xw < 0. ? exp(xw / (reach * .35)) : exp(-xw * xw / 60.)) * smoothstep(0., .03, q) * (1. - smoothstep(1., 1.6, ph / .8)) * ampF;
    }
  }
}
// The fissures: dark depth, a glow at the floor flaring as a ring leaves, the rings, and the rim lit where they cross it.
void riftLayer(float m, float dd, float se){
  float gap = smoothstep(.8, -.8, riftD), wv = min(riftWv, 1.6);
  over(vec3(.03, .01, .06), gap * .92 * uRiftA * m);
  over(uRiftC, gap * smoothstep(0., -uRiftW, riftD) * (.35 + .65 * riftEmit) * uRiftA * m);
  over(mix(uRiftC, vec3(1.), .5), gap * riftEmit * .6 * uRiftA * m);
  over(mix(uRiftC, vec3(1.), .4), smoothstep(.15, .9, wv) * (1. - gap) * uRiftWaveA * m);
  over(mix(uRiftC, vec3(1.), .7), smoothstep(.9, 1.6, wv) * (1. - gap) * uRiftWaveA * m);
  over(mix(uRiftC, vec3(1.), .5), band(dd + 1.5 * se, 1.6 * se) * min(wv, 1.) * .8 * uRiftWaveA);
}
// Pits the acid eats into the floor: each opens, eats and heals shut once a cycle, somewhere new the next.
void pits(vec2 p, float t, float m){
  vec2 gi = floor(p / uPitS);
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = gi + vec2(float(x), float(y));
    float h0 = hs(c + 71.), cy = t * uPitRate / 6.283 + h0 * 7., kc = floor(cy);
    if (hs(c + 71. + kc * 3.17) > uPitDen) continue;
    vec2 ce = (c + .25 + .5 * h2(c + 3. + kc * 1.71)) * uPitS, v = p - ce;
    float L = length(v) + (oct(v * .12 + c * 5., 2) - .5) * uPitS * uPitWob, ph = fract(cy);
    float r = uPitS * uPitR * (.55 + .7 * hs(c + 9. + kc * 2.3)) * smoothstep(0., .4, ph) * smoothstep(1., .7, ph), ins = smoothstep(.8, -.8, L - r);
    over(vec3(.02, .018, 0.), ins * uPitDark * uPitA * m);
    over(uPitC * .55, band(L - r + 1.6, 1.4) * smoothstep(-.2, .6, dot(v / max(length(v), .1), vec2(.6, .7))) * uPitA * m);
    over(mix(uPitC, vec3(1.), .35), band(L - r, .7) * uPitA * m);
  }
}
`;
