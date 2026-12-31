'use strict';
// effectGround.js — the effect template's ground steps, each spliced into the template's source (effectTemplate.js)
// only for the bases that draw it: cell layers and their cracks (the surface and the pool, Poison ground's etched
// floor), runes in the cells and Acid's pits eaten into the floor (the surface), and Thunder's fissures with the blow
// that bends the edge (the rift base, Thunder's own). Data only.

// Cell layers and the cracks drawn from layers 0 and 1, for the surface and the pool.
const _FXT_CELLS = `
uniform float uCkEdge[2];                     // cracks only that deep from the outline
uniform float uCkFl[2], uCkFr[2], uCkFd[2];   // a crack's light striking cell by cell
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
// The layers this pixel, and each one's scale: in a thin band its cells shrink to about a third of a square, so the
// cracks and runes still show there; the cracks keep their width.
vec4 v0 = vec4(0.), v1 = vec4(0.), v2 = vec4(0.), v3 = vec4(0.);
float gVf0 = 1., gVf1 = 1.;
void cellLayers(vec2 p, vec2 off, float m, float dd, float dep, float t){
  for (int k = 0; k < 4; k++){
    if (k >= uVoN) break;
    float vf = fit(uVoS[k] * .3, .2);
    if (k == 0) gVf0 = vf; else if (k == 1) gVf1 = vf;
    vec2 P = uVoP[k] == 1 ? p + off : p, x = P / (uVoS[k] * vf) + uVoO[k];
    if (uVoWa[k] > 0.) x += (vec2(oct(P * uVoWf[k], 0), oct(P * uVoWf[k] + uVoWo[k], 0)) - .5) * uVoWa[k];
    vec4 v = vor(x, uVoMode[k]);
    if (k == 0) v0 = v; else if (k == 1) v1 = v; else if (k == 2) v2 = v; else v3 = v;
  }
  for (int k = 0; k < 2; k++){
    if (k >= uCkN) break;
    float cr = (k == 0 ? v0.x * gVf0 : v1.x * gVf1) * uCkK[k], gate = m, cf = fit(8., .1);
    if (uCkHash[k] > 0.) gate *= step(.5, hs(floor(p / 60.)));
    if (uCkGate[k] > 0.) gate *= smoothstep(.37, .57, oct((p + off) * .02 + 9., 0)) * smoothstep(-2. * cf, -8. * cf, dd);
    if (uCkEdge[k] > 0.) gate *= smoothstep(uCkEdge[k], uCkEdge[k] * .45, dep);
    over(uCkDC[k], band(cr, uCkDW[k]) * uCkDA[k] * gate);
    float lf = 1.;
    if (uCkFl[k] > 0.){
      // The charge strikes one cell at a time: its whole border lights, flickers and fades, with a halo round it.
      vec2 cid = k == 0 ? v0.yz : v1.yz; float tt = t * uCkFr[k] + hs(cid) * 9., ph = fract(tt);
      float on = step(1. - uCkFd[k], hs(cid + floor(tt) * 7.13)) * smoothstep(0., .06, ph) * exp(-ph * 5.) * (.85 + .15 * sin(ph * 60.));
      lf = mix(1., on, uCkFl[k]);
      over(uCkLC[k], band(cr - uCkLO[k], uCkLW[k] * 5.) * .35 * on * uCkFl[k] * gate);
    }
    over(uCkLC[k], band(cr - uCkLO[k], uCkLW[k]) * uCkLA[k] * gate * lf);
  }
}
`;

// Runes in layer 0's cells and Acid's pits, for the surface base only.
const _FXT_GROUND = `
uniform float uRuneA, uRuneCellEdge, uRuneW;   // runes in layer 0's cells
uniform vec3 uRuneC;
uniform float uPitA, uPitS, uPitR, uPitDen, uPitDark, uPitWob, uPitRate;   // pits eaten into the floor
uniform vec3 uPitC;
uniform float uBloomS;                   // the gas bubbles uBloomS times smaller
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
// Pits the acid eats into the floor: each opens, eats and heals shut once a cycle, somewhere new the next. In a thin band
// they are smaller, set on the band, and never wider than the room round them.
void pits(vec2 p, float t, float m){
  float PS = uPitS * fit(uPitS * .2, .12);
  vec2 gi = floor(p / PS);
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = gi + vec2(float(x), float(y));
    float h0 = hs(c + 71.), cy = t * uPitRate / 6.283 + h0 * 7., kc = floor(cy);
    if (hs(c + 71. + kc * 3.17) > uPitDen) continue;
    // The farthest the pit draws from its centre at its full size; the room only shrinks it.
    float ph = fract(cy), r0 = PS * uPitR * (.55 + .7 * hs(c + 9. + kc * 2.3)) * smoothstep(0., .4, ph) * smoothstep(1., .7, ph);
    float U = r0 + PS * uPitWob * .5 + 2.2;
    vec2 ce = (c + .25 + .5 * h2(c + 3. + kc * 1.71)) * PS;
    if (length(p - ce) > U && gDep > U + 6.) continue;   // missed here, and too deep for one moved onto the band
    ce = onBand(ce, 3., PS, U);
    vec2 v = p - ce;
    if (length(v) > U) continue;
    float L = length(v) + (oct(v * .12 + c * 5., 2) - .5) * PS * uPitWob;
    if (L - r0 > 2.2) continue;   // missed at its full size, and the room only shrinks it: no walk of the outline
    float r = r0 * min(1., roomAt(ce, PS * uPitR * 1.48) * .68 / (PS * uPitR)), ins = smoothstep(.8, -.8, L - r);
    over(vec3(.02, .018, 0.), ins * uPitDark * uPitA * m);
    over(uPitC * .55, band(L - r + 1.6, 1.4) * smoothstep(-.2, .6, dot(v / max(length(v), .1), vec2(.6, .7))) * uPitA * m);
    over(mix(uPitC, vec3(1.), .35), band(L - r, .7) * uPitA * m);
  }
}
`;

// Thunder's fissures and the blow, for the rift base only.
const _FXT_RIFT = `
uniform float uRiftA, uRiftCell, uRiftDen, uRiftW, uRiftPer, uRiftReach, uRiftJag, uRiftWaveA, uRiftKick, uRiftFire;   // fissures
uniform vec3 uRiftC;
// Thunder grows with its shape: cracks, their waves and the blow on the rim keep the size they have in a 10 ft circle
// relative to the shape, so a big room is struck as hard as a small one. A thin shape keeps 1.
float riftScale(){ return clamp(uInR / K / 72., 1., 3.); }
// Fissures: in some cells of a uRiftCell grid one long winding crack runs both ways from a point, forks branching off
// its bends. Each fires on its own clock, on a share (uRiftFire) of its cycles: for a third of a second it trembles and
// glows and the rim draws in, then the blow, a hard front racing out with a dark trough behind, the rim punched out
// and ringing down. Kept for the pixel: the nearest crack's distance past its ragged half-width (riftD), how lately it
// fired (riftEmit), and over the cracks in reach the front (riftWv), the trough (riftDk) and the rim's kick (riftWk).
// ⚠ THE FRONTS AND THE KICK READ THE SMOOTH LINE (dmain), NEVER THE RAGGED ONE: its fine noise jagged the rim's bend.

// ⚠ A PIXEL WALKS ONLY THE CELLS ROUND IT, so each crack's wave fades out before the walk's edge, or it stopped dead on
// a cell's edge in square blocks.
float riftD = 1e3, riftEmit = 0., riftWv = 0., riftWk = 0., riftDk = 0.;
void rifts(vec2 p, float t){
  float rsc = riftScale(), S = uRiftCell * rsc, reach = min(uRiftReach * rsc, S * 1.2);
  vec2 gi = floor(p / S);
  for (int y = -uL2; y <= uL2; y++) for (int x = -uL2; x <= uL2; x++){
    vec2 c0 = gi + vec2(float(x), float(y));
    if (hs(c0 + 81.) > uRiftDen) continue;
    vec2 c = (c0 + .3 + .4 * h2(c0 + 82.)) * S;
    float a0 = hs(c0 + 83.) * 6.2832, W = uRiftW * (.8 + .4 * hs(c0 + 97.)), dmin = 1e3, dmain = 1e3, hh;
    float jag = 1. + uRiftJag * (oct(p * .3 + c0, 2) - .5) + uRiftJag * .8 * (oct(p * .7 + c0 * 3., 2) - .5);
    float tc = t / uRiftPer * (.65 + .7 * hs(c0 + 86.)) + hs(c0 + 87.) * 9., kc = floor(tc);
    float fire = step(hs(c0 + kc * 7.7 + 89.), uRiftFire), ph = (fract(tc) - hs(c0 + kc * 3.1 + 90.) * .45) * uRiftPer;
    float pre = fire > 0. && ph < 0. ? smoothstep(-.35, 0., ph) : 0., fq = floor(t * 22.);
    // In the held breath the crack trembles.
    vec2 pj = p + (vec2(hs(c0 + fq * .37 + 7.), hs(c0 + fq * .53 + 11.)) - .5) * 4.5 * pre;
    for (int sd2 = 0; sd2 < 2; sd2++){
      float a = a0 + (sd2 == 0 ? 0. : 3.1416), wA = W; vec2 P = c;
      for (int k = 0; k < uL3; k++){
        float fk = float(k), seed = fk + float(sd2) * 5.;
        a += (hs(c0 + 100. + seed) - .5) * .7;
        float len = S * (.16 + .12 * hs(c0 + 110. + seed)), wB = W * (1. - (fk + 1.) / 3.2);
        vec2 Q = P + vec2(cos(a), sin(a)) * len;
        float sq = segD(pj, P, Q, hh), wq = mix(wA, wB, hh); dmin = min(dmin, sq - wq * jag); dmain = min(dmain, segD(p, P, Q, hh) - wq);
        if (hs(c0 + 120. + seed) < .6){
          float ab = a + (hs(c0 + 130. + seed) > .5 ? 1. : -1.) * (.5 + .5 * hs(c0 + 140. + seed)), hb;
          vec2 B1 = Q + vec2(cos(ab), sin(ab)) * len * (.6 + .4 * hs(c0 + 150. + seed));
          ab += (hs(c0 + 160. + seed) - .5) * .8;
          vec2 B2 = B1 + vec2(cos(ab), sin(ab)) * len * (.4 + .4 * hs(c0 + 170. + seed));
          float wb0 = max(wB, W * .35) * .6;
          dmin = min(dmin, segD(pj, Q, B1, hb) - mix(wb0, wb0 * .5, hb) * jag);
          dmin = min(dmin, segD(pj, B1, B2, hb) - mix(wb0 * .5, .2, hb) * jag);
        }
        P = Q; wA = wB;
      }
    }
    // A white flash that dies in a tenth of a second and a dim afterglow; the charge before it glows half as bright.
    float emit = ph >= 0. ? (exp(-ph * 16.) * 1.8 + exp(-ph * 3.5) * .35) * fire : pre * .5, nTr = 1. + floor(pow(hs(c0 + kc * 5.3 + 91.), 3.) * 2.99);
    float ampF = (.65 + .35 * hs(c0 + kc * 2.7 + 92.)) * smoothstep(2.3 * S, 1.75 * S, length(p - c)), gapT = .06 + .06 * hs(c0 + kc * 4.1 + 93.);
    if (dmin < riftD){ riftD = dmin; riftEmit = emit; }
    riftWk -= pre * .35 * smoothstep(reach * 1.3, reach * .4, dmain);   // the held breath: the rim draws in
    if (fire > 0. && ph > 0.){
      // ph in seconds: a front crosses its reach in .6 s.
      for (int k = 0; k < uL3; k++){
        if (float(k) >= nTr) break;
        float pk = ph - float(k) * gapT * uRiftPer;
        if (pk <= 0.) continue;
        float q = min(pk / .6, 1.), xw = dmain - (1. - pow(1. - q, 3.)) * reach;
        float wk = pow(1. - q, .8) * smoothstep(0., .02, q) * (k == 0 ? 1. : k == 1 ? .55 : .3) * ampF;
        riftWv += (xw > 0. ? exp(-xw * xw / 2.5) : exp(xw / 4.)) * wk * 1.3;
        riftDk += smoothstep(-2., -9., xw) * smoothstep(-30., -12., xw) * wk;
      }
      float q = min(ph / .6, 1.), xw = dmain - (1. - pow(1. - q, 3.)) * reach;
      riftWk += (xw > 0. ? exp(-xw * xw / 30.) : exp(xw / (reach * .2)) * cos(xw / (reach * .055))) * smoothstep(0., .02, q) * (1. - smoothstep(1., 1.5, ph / .6)) * ampF;
    }
  }
}
// How far the blow moves the edge inward. The rim is pushed out at full strength; only its rebound inward is held to half
// the shape's depth, or a wall or a ring fell apart where both its sides sank in at once.
float riftKick(){ return max(clamp(riftWk, -1., 1.5) * uRiftKick * 1.15 * riftScale(), -.5 * uInR / K); }
// The fissures: the trough behind the front, dark depth, a glow at the floor flaring as a front leaves, the fronts, and
// the rim lit where they cross it.
void riftLayer(float m, float dd, float se){
  float gap = smoothstep(.8, -.8, riftD), wv = min(riftWv, 1.6);
  over(vec3(.02, 0., .05), smoothstep(.1, .8, riftDk) * .5 * (1. - gap) * uRiftWaveA * m);
  over(vec3(.03, .01, .06), gap * .92 * uRiftA * m);
  over(uRiftC, gap * smoothstep(0., -uRiftW, riftD) * (.35 + .65 * riftEmit) * uRiftA * m);
  over(mix(uRiftC, vec3(1.), .5), gap * riftEmit * .6 * uRiftA * m);
  over(mix(uRiftC, vec3(1.), .4), smoothstep(.15, .9, wv) * (1. - gap) * uRiftWaveA * m);
  over(mix(uRiftC, vec3(1.), .7), smoothstep(.9, 1.6, wv) * (1. - gap) * uRiftWaveA * m);
  over(mix(uRiftC, vec3(1.), .5), band(dd + 1.5 * se, 1.6 * se) * min(wv, 1.) * .8 * uRiftWaveA);
}
`;
