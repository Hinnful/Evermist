'use strict';
// effectPool.js — the effect template's pool base steps, for Psychic and Poison on the ground: the psychic layer (an ink
// blot, whirlpools, faces, eyes and mouths surfacing in a warped space), flat bubbles that swell, sag and burst, and a
// low haze drawn as a cloud's body over the pool. Its GLSL is spliced into the template's source (effectTemplate.js) for
// the pool base only. Data only.

const _FXT_POOL = `
uniform float uPsBlur, uMwA, uMwN, uMwSw2, uMwSwS, uMwFit, uMwFast;   // the psychic space: softness, warp, whirlpools
uniform float uBlA, uBlS, uBlTh, uBlEdge;                            // an ink blot
uniform vec3 uBlC, uBlC2, uBlE;
uniform float uFcA, uFcS, uFcN, uFcPer, uFcLife, uFcStag;             // faces surfacing
uniform vec3 uFcC;
uniform float uE3A, uE3Cell, uE3Den, uE3Size, uE3Life, uE3Mood, uE3Soft, uE3Follow;   // eyes, one per cell
uniform vec3 uE3C, uE3W;
uniform float uGrA, uGrS, uGrN, uGrPer, uGrLife, uGrLaugh, uGrSoft;   // mouths
uniform vec3 uGrC;
uniform float uGoA, uGoS, uGoDen, uGoRate, uGoFoam, uGoSag;           // flat bubbles
uniform vec3 uGoC, uGoC2, uGoHC;
uniform float uHzT, uHzDrift, uHzSw, uHzLit;                          // the haze: its clock, drift, edge fit and light
uniform vec2 uHzM;
uniform vec4 uHzE;                                                    // its edge: amplitude, frequency, fit

float sq(float x){ return x * x; }
// Every figure's softness, and the flow's size and speed fitted to the shape's depth: a thin wall gets small, fast swirls.
float gBlur = 1., gSc = 1., gTs = 1.;
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
// A slot's timer: its wave index, phase through its life (0-1, past 1 off), and its fade.
vec3 slot(float t, float per, float life, float stag, float fj){
  float tt = t / per - fj * stag, idx = floor(tt), ph = fract(tt) * per / life;
  return vec3(idx, ph, smoothstep(0., .3, ph) * smoothstep(1., .65, ph));
}
// A mood: x how open, y the upper lid's tilt, z the lower lid raised, w the pupil's size.
vec4 mood(float k){
  float h = hs(vec2(k, 71.));
  return h < .2 ? vec4(.46, 0., 0., .15) : h < .4 ? vec4(.3, .34, .1, .08) : h < .6 ? vec4(.66, -.05, 0., .05)
       : h < .8 ? vec4(.34, -.3, .04, .17) : vec4(.17, .12, .16, .11);
}
float e2White = 0., e2Iris = 0., e2Pupil = 0., e2Crease = 0., e2Halo = 0.;
void eyeOne(vec2 q, vec4 md, vec2 lk, float side, float on, float fib){
  float x = q.x, xx = 1. - x * x; if (xx <= 0.) { e2Halo = max(e2Halo, exp(-dot(q, q) * 1.2) * on * .5); return; }
  float sl = md.y * side;
  float yu = -md.x * xx + sl * xx * x, yl = max(md.x * .72 - md.z, .02) * xx;
  float inE = smoothstep(-.06 * gBlur, .06 * gBlur, q.y - yu) * smoothstep(.06 * gBlur, -.06 * gBlur, q.y - yl);
  float r = length(q - lk), pr = md.w * (1. + .15 * sin(fib * 3.));
  e2White = max(e2White, inE * on);
  e2Iris = max(e2Iris, smoothstep(.365 + .035 * gBlur, .365 - .035 * gBlur, r) * inE * on * (.85 + .15 * sin(atan(q.y - lk.y, q.x - lk.x) * 11. + fib * 2.)));
  e2Pupil = max(e2Pupil, smoothstep(pr + .03 * gBlur, pr - .02 * gBlur, length((q - lk) * vec2(mix(1., 2.2, smoothstep(.1, .3, md.y * side * side)), 1.))) * inE * on);
  e2Crease = max(e2Crease, exp(-sq((q.y - (yu - .16 + sl * .4 * x)) / (.07 * gBlur))) * smoothstep(1.1, .6, abs(x)) * on);
  e2Halo = max(e2Halo, exp(-dot(q, q) * 1.2) * on);
}
// Eyes, one per cell of a jittered grid, each its own life, mood and gaze; uE3Follow of them turn to one wandering point.
void eyes3(vec2 p, float t, float m){
  e2White = 0.; e2Iris = 0.; e2Pupil = 0.; e2Crease = 0.; e2Halo = 0.;
  float E3C = uE3Cell * fit(uE3Cell * .3, .35);   // more, smaller cells along a thin band
  vec2 ci = floor(p / E3C), hb = uHub / K;
  float gk = floor(t * .22);
  vec2 tgt = hb + (vec2(hs(vec2(gk, 4.)), hs(vec2(gk, 8.))) - .5) * uInR / K * 1.6;
  vec2 tg0 = hb + (vec2(hs(vec2(gk - 1., 4.)), hs(vec2(gk - 1., 8.))) - .5) * uInR / K * 1.6;
  tgt = mix(tg0, tgt, smoothstep(0., .1, fract(t * .22)));
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = ci + vec2(float(x), float(y)); float h = hs(c + 91.);
    if (h > uE3Den) continue;
    vec2 ce = onBand((c + .3 + .4 * h2(c + 3.)) * E3C, 4.4, E3C, 1e4);   // its eyes sit in the warped space, so no reach bound
    float ph = fract(t / uE3Life * (.8 + .4 * hs(c + 7.)) + h * 9.), on = smoothstep(0., .25, ph) * smoothstep(1., .7, ph);
    float S0 = E3C * uE3Size * (.7 + .6 * hs(c + 5.));
    // Shut, or past its halo's last visible step at its full size: the outline is not walked for it.
    if (on <= 0. || length(p - ce) > S0 * (4.5 + uE3Soft)) continue;
    float S = min(S0, roomAt(ce, E3C * uE3Size * 1.63) * .8);
    if (S < min(3.5, uInR / K * .45)) continue;
    float mt = t / uE3Mood * (.8 + .4 * hs(c + 2.)) + h * 13., mk = floor(mt);
    vec4 md = mix(mood(mk - 1. + h * 50.), mood(mk + h * 50.), smoothstep(0., .25, fract(mt)));
    md.x *= on * (1. - smoothstep(.9, 1., pow(max(0., sin(t * (.7 + .5 * hs(c + 6.)) + h * 40.)), 30.)));
    float gt = t * (.35 + .3 * hs(c + 1.)) + h * 17., gq = floor(gt);
    vec2 own = mix(vec2(hs(vec2(gq - 1., h)), hs(vec2(gq - 1., h + 3.))), vec2(hs(vec2(gq, h)), hs(vec2(gq, h + 3.))), smoothstep(0., .08, fract(gt))) - .5;
    vec2 at = tgt - ce, fol = at / max(length(at), 1.) * .5;
    vec2 lk = mix(own, fol, step(hs(c + 13.), uE3Follow)) * vec2(.75, .35) * min(md.x / .45, 1.);
    vec2 w = (vec2(oct(p * .05 + t * .08, 1), oct(p * .05 + 5. - t * .07, 1)) - .5) * uE3Soft;
    eyeOne((p - ce) / S + w, md, lk, hs(c + 19.) < .5 ? -1. : 1., on, oct(p * .3, 2) * 6.);
  }
  float mist = .55 + .45 * smoothstep(.3, .7, oct(p * .05 + t * .06, 1));
  over(uE3C * .5, e2Halo * .18 * uE3A * m);
  over(vec3(.02, 0., .03), e2Crease * .3 * uE3A * m);
  over(uE3W, e2White * .3 * mist * uE3A * m);
  over(uE3C, e2Iris * .75 * mist * uE3A * m);
  over(vec3(0.), e2Pupil * .8 * uE3A * m);
}
float fcHole = 0.;
float faces(vec2 p, float t){
  float face = 0.; fcHole = 0.;
  for (int j = 0; j < uL5; j++){
    if (float(j) >= uFcN) break;
    float fj = float(j); vec3 sl = slot(t, uFcPer, uFcLife, uFcStag, fj);
    if (sl.y > 1. || hs(vec2(sl.x, fj * 3. + 1.)) < .08) continue;
    float v1 = hs(vec2(sl.x, fj + 21.)), v2 = hs(vec2(sl.x, fj + 29.));
    float S = min(uFcS * (.8 + .4 * hs(vec2(sl.x, fj + 5.))), uInR / K * .85);
    vec2 c = inPt((fj + .15 + .7 * hs(vec2(sl.x, fj + 9.))) / uFcN * uPerim, min(.55 + .4 * hs(vec2(sl.x, fj + 13.)), .95) * min(1., S * 1.2 * K / uInR + .3));
    vec2 q = (p - c) / S * (1.1 - .1 * sl.y);
    q += (vec2(oct(p * .05 + t * .2, 1), oct(p * .05 + 7. - t * .17, 1)) - .5) * .3;
    float head = length(q * vec2(1.12, .9)) - 1., tl = (v1 - .5) * .7;
    vec2 e1 = rot2(tl) * (q - vec2(-.36, -.14)), e2 = rot2(-tl) * (q - vec2(.36, -.14));
    float eye = min(length(e1 * vec2(1., 1.8)) - .15, length(e2 * vec2(1., 1.8)) - .15);
    float open = .5 + .5 * sin(t * (1.1 + v2) + v1 * 6.);
    float mouth = length((q - vec2(0., .5)) / vec2(.13 + .1 * v2, .06 + .24 * open)) - 1.;
    float hd = smoothstep(.15, -.3, head) * sl.z;
    face = max(face, hd * (.55 + .45 * smoothstep(-.7, .05, head)));
    fcHole = max(fcHole, max(smoothstep(.04, -.04, eye), smoothstep(.15, -.15, mouth)) * hd);
  }
  return face;
}
// Mouths, each slot its own: a wide grin, an open mouth, a smirk pulled to one side; soft lips, the inside dark.
void grins(vec2 p, float t, float m){
  float lipU = 0., lipL = 0., ins = 0., deep = 0., hal = 0.;
  for (int j = 0; j < uL5; j++){
    if (float(j) >= uGrN) break;
    float fj = float(j); vec3 sl = slot(t, uGrPer, uGrLife, 1. / max(uGrN, 1.), fj);
    if (sl.y > 1.) continue;
    float v1 = hs(vec2(sl.x, fj + 41.)), v2 = hs(vec2(sl.x, fj + 47.)), kind = floor(hs(vec2(sl.x, fj + 53.)) * 2.999);
    float S = min(uGrS * (.75 + .5 * hs(vec2(sl.x, fj + 5.))), uInR / K * .7);
    vec2 c = inPt((fj + .2 + .6 * hs(vec2(sl.x, fj + 13.))) / uGrN * uPerim, min(.95, S * 1.2 * K / uInR + .15 + .3 * v2));
    c += vec2(sin(t * .2 + fj * 3.), cos(t * .17 + fj)) * S * .25;
    vec2 q = rot2((v1 - .5) * .7 + sin(t * .3 + fj) * .12) * (p - c) / S;
    q += (vec2(oct(p * .06 + t * .15, 1), oct(p * .06 + 9. - t * .13, 1)) - .5) * uGrSoft;
    float open = (.5 + .5 * sin(t * (1.2 + v2) + v1 * 6.)) * uGrLaugh, d, up;
    if (kind < 1.){
      float A = length(q - vec2(0., -.6)) - .95, B = length(q - vec2(0., -.98 - .28 * open)) - 1.;
      d = max(A, -B); up = smoothstep(-.1, .1, -(q.y - (-.4 + .25 * q.x * q.x)));
    } else if (kind < 2.){
      d = (length(q / vec2(.62, .28 + .3 * open)) - 1.) * .4; up = step(q.y, 0.);
    } else {
      vec2 k = q; k.y += k.x * .35 * (v2 < .5 ? 1. : -1.);
      float A = length(k - vec2(0., -.7)) - .95, B = length(k - vec2(0., -.93 - .12 * open)) - 1.;
      d = max(A, -B); up = smoothstep(-.1, .1, -(k.y - (-.4 + .25 * k.x * k.x)));
    }
    float on = sl.z, inM = smoothstep(.03 * gBlur, -.03 * gBlur, d);
    ins = max(ins, inM * on);
    deep = max(deep, smoothstep(0., -.18 * gBlur, d) * on);
    float lb = smoothstep(.16 * gBlur, .05, d) * smoothstep(-.02 * gBlur, .03, d) * on / gBlur;
    lipU = max(lipU, lb * up); lipL = max(lipL, lb * (1. - up));
    hal = max(hal, exp(-dot(q * vec2(.7, 1.5), q * vec2(.7, 1.5)) * 1.3) * on);
  }
  float mist = .6 + .4 * smoothstep(.3, .7, oct(p * .05 + t * .06, 1));
  over(uGrC * .5, hal * .2 * uGrA * m);
  over(uGrC * .55, lipU * .8 * mist * uGrA * m);
  over(mix(uGrC, vec3(1.), .3), lipL * .85 * mist * uGrA * m);
  over(vec3(.12, .01, .08), ins * .85 * uGrA * m);
  over(vec3(.01, 0., .02), deep * .8 * uGrA * m);
}
// The space round the hub breathing, and smeared by slow noise; identity when uMwA and uMwN are 0.
vec2 mwWarp(vec2 p, float t){
  vec2 h = uHub / K;
  vec2 n = (vec2(oct(p * .012 / gSc + t * .05 * gTs, 1), oct(p * .012 / gSc + 7. - t * .04 * gTs, 1)) - .5) * uMwN * max(gSc, .06);
  return h + (p - h) * (1. + uMwA * .04 * fit(30., .05) * sin(t * .7)) + n;
}
// Whirlpools over the inside, each twisting the space round its own centre, some each way, their twist breathing.
vec2 whirls(vec2 p, float t){
  float S = max(uMwSwS * gSc, 10.); vec2 ci = floor(p / S), o = p;
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = ci + vec2(float(x), float(y)); float h = hs(c + 77.);
    if (h > .6) continue;
    vec2 ce = (c + .3 + .4 * h2(c + 5.)) * S, v = o - ce; float r = S * .5;
    float a = uMwSw2 * fit(20., .15) * exp(-dot(v, v) / (r * r)) * (h < .3 ? 1. : -1.) * (1.1 + .6 * sin(t * .5 * gTs + h * 20.));
    p = ce + rot2(a) * (p - ce);
  }
  return p;
}
// An ink blot slowly reshaping, kept off the outline by depth so it fills a wall as it fills a room; its edge lit.
void blot(vec2 p, float t, float m, float dep){
  vec2 q = p - uHub / K;
  float n = (oct(q * uBlS / gSc + vec2(0., t * .04 * gTs), 0) + .35 * oct(q * uBlS / gSc * 2.3 + 5. - t * .03 * gTs, 0)) / 1.35;
  float eB = min(uBlEdge, uInR / K * .5);   // ⚠ THE FIRST EDGE STAYS BELOW THE SECOND, or smoothstep is undefined
  float v = n + (1. - smoothstep(min(2., eB * .5), eB, dep)) * .35 - .03 * sin(t * .4), th = uBlTh;
  float ink = smoothstep(th + .025 * gBlur, th - .025 * gBlur, v), edge = exp(-sq((v - th) / (.012 * gBlur))) / gBlur;
  float core = smoothstep(th - .05, th - .1, v);
  float spk = smoothstep(.78, .82, oct(q * uBlS * 6. + 3., 2)) * smoothstep(th + .15, th + .03, v);
  over(uBlC, max(ink, spk) * .8 * uBlA * m);
  over(uBlC2, core * smoothstep(.6, .8, oct(q * uBlS * 3. - t * .05, 1)) * .3 * uBlA * m);
  over(uBlE, edge * .55 * uBlA * m);
}
// ⚠ THE WARP, THE WHIRLPOOLS AND THE BLOT RUN WITH NO BRANCH ON THEIR OWN UNIFORM: on the GPU the board ran on, the blot
// behind one drew nothing and the warp behind one hid the eyes. Off, they leave the point alone and draw nothing.
void psyLayer(vec2 p0, float t, float m, float dep){
  gBlur = 1. + uPsBlur;
  gSc = mix(1., clamp(uInR / K / 110., .05, 1.), uMwFit); gTs = mix(1., min(1. / gSc, 3.3), uMwFast);
  vec2 p = whirls(mwWarp(p0, t), t);
  blot(p, t, m, dep);
  if (uFcA > 0.){ float f = faces(p, t); over(uFcC, f * .5 * uFcA * m); over(uFcC * .12, fcHole * .9 * uFcA * m); }
  if (uE3A > 0.) eyes3(p, t, m);
  if (uGrA > 0.) grins(p, t, m);
}

// Flat bubbles: a lighter disc swelling slowly and sagging, a dark outline, a crescent of light; it bursts into a ring.
float goIn = 0., goPop = 0., goEdge = 0., goHl = 0.;
void gooCells(vec2 p, float t, float S, float den, float rate, float wt){
  S *= fit(S * .25, .15);   // smaller bubbles along a thin band
  vec2 ci = floor(p / S);
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = ci + vec2(float(x), float(y)); float h = hs(c + 61. + S);
    if (h > den) continue;
    float ph = fract(t * rate * (.6 + .8 * hs(c + 3.)) + h * 7.);
    vec2 ce = onBand((c + .25 + .5 * h2(c + 9. + S)) * S, 3., S, S * 1.2 + 28.);
    float R0 = S * (.26 + .2 * hs(c + 4.)), pop = smoothstep(.74, .78, ph), sw = pow(smoothstep(0., .74, ph), .7);
    // Past its burst's ring at its full size, sag and all, and the room only shrinks it: the outline is not walked.
    if (length(p - ce) - R0 * uGoSag * sw * .25 > 1.7 * max(R0 * sw * 1.18, .5) + 5.5) continue;
    float room = roomAt(ce, max(3., S * .52)); if (room < min(3., uInR / K * .4)) continue;
    float R = min(R0, room * .9);
    vec2 v = p - ce - vec2(0., R * uGoSag * sw * .25);
    float wob = oct(v / max(R, 1.) * .9 + c * 3. + t * .08, 2) - .5;
    float r = max(R * sw * (1. + wob * .35), .5), L = length(v * vec2(1., 1. + .2 * uGoSag)), d = L / r;
    float live = (1. - pop) * wt * smoothstep(0., .1, ph); vec2 rr = v / r;
    goIn = max(goIn, smoothstep(1.15, .55, d) * live);
    goEdge = max(goEdge, exp(-sq((d - .95) / .1)) * live);
    goHl = max(goHl, (smoothstep(.34, .24, length(rr - vec2(-.3, -.32))) - smoothstep(.32, .22, length(rr - vec2(-.2, -.22)))) * live);
    float pp = (ph - .74) / .12;
    goPop = max(goPop, exp(-sq(L - r * (1. + pp * .7))) * step(.74, ph) * smoothstep(1., 0., pp) * wt);
  }
}
void goo(vec2 p, float t, float m, float dep){
  goIn = 0.; goPop = 0.; goEdge = 0.; goHl = 0.;
  gooCells(p, t, uGoS, uGoDen, uGoRate, 1.);
  if (uGoFoam > 0.) gooCells(p + 17., t, uGoS * .36, uGoFoam, uGoRate * 2.2, smoothstep(55., 12., dep));
  over(uGoC, goIn * .7 * uGoA * m);
  over(uGoC2 * .45, goEdge * .75 * uGoA * m);
  over(uGoHC, goHl * .9 * uGoA * m);
  over(uGoHC, goPop * .6 * uGoA * m);
}

// The low haze: a cloud's body (its colours, field 0, patches, haze rings in requests 10 and 11) on a clock of its own,
// its edge rolling, laid over everything the pool drew.
void haze(vec2 p, float d){
  float t = uTime * uHzT, sw = fit(uHzSw, .12);
  vec2 W = churn(p, t) - drift(t) * uHzDrift;
  float h = wf(W, t, 0), hx = wf(W + vec2(14., 0.), t, 0), hy = wf(W + vec2(0., 14.), t, 0), lit = ((h - hx) + (h - hy)) * uHzLit;
  float dd = d + (oct(p * uHzE.y + h * 1.5 - drift(t) * .22, 1) - .5) * uHzE.x * fit(uHzE.z, uHzE.w);
  float pr = fit(46., .08), m = smoothstep(uHzM.x * sw, uHzM.y * sw, dd), o = cellsT(W, t) * uPatch * smoothstep(-20. * pr, -46. * pr, dd);
  vec3 c = mix(uCc0, uCc1, smoothstep(uCe1.x, uCe1.y, lit * uCs1.x + (h - .5) * uCs1.y + h * uCs1.z));
  c = mix(c, uCc2, smoothstep(uCe2.x, uCe2.y, lit) * uCe2.z);
  c = mix(c, uCc3, smoothstep(0., -.5, lit) * uCe3);
  over(c, m * mix(uCA.x, uCA.y, smoothstep(-4. * sw, -34. * sw, dd)) * (1. - o * .82));
  over(uPhC, o * (1. - o) * 4. * uPhA * m);
  over(uHzC, smoothstep(.45, .8, nq2.z * .65 + nq2.w * .35) * uHzA * m);
}
`;
