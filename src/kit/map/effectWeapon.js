'use strict';
// effectWeapon.js — the effect template's weapon steps, for Bludgeoning and Piercing on the ground: what the weapon
// bases share (a light from the top left, shadows to the lower right, blood), then the stones base (a dust storm with
// tumbling stones, stones hopping along a thin band) and the spears base (holes in the ground, spears striking and
// splashing blood past the line); Slashing's blades base is effectBlades.js. Spliced into the template's source
// (effectTemplate.js) for the weapon bases, each part only into its own base. Lab px: 36 to a 5 ft square. Data only.

const _FXT_WEAPON_ALL = `
uniform float uWpShare, uWpSpeed, uWpSize;                  // how many figures strike, how fast, how big
uniform vec3 uWpLt, uWpDk, uWpGl, uWpAir, uWpSh, uWpGap;    // light, dark, glint, dust, shadow, gap
float gM = 0., wpPer = 0., gRockBl = 0.;
bool gThin = false;
const vec3 WP_BL = vec3(.36, .025, .03);
vec3 wpLv(){ return normalize(vec3(-.5, -.62, .6)); }
vec2 wpSD(){ return normalize(vec2(.5, .62)); }   // shadows fall away from the light
vec2 wpOff(int j){ return vec2(mod(float(j), 3.) - 1., floor(float(j) / 3.) - 1.); }
float wpSpec(vec3 n, float pw){ return pow(clamp(dot(n, normalize(wpLv() + vec3(0., 0., 1.))), 0., 1.), pw); }
`;

const _FXT_STONES = `
uniform float uWpShadow, uWpChaos, uWpDust;   // the stones' shadow, how far they stray, the dust
// A stone from above: lumpy outline, lit relief, tumbling texture, its shadow off it by its height.
void wpRock(vec2 p, vec2 c, float R, float sd, float z, float a, float roll, vec2 rd){
  if (a <= 0. || R < .3) return;
  vec2 sp = c + wpSD() * (R * .25 + z * 1.4);
  vec2 cv = c - wpSD() * z * .9;                       // a raised stone sits up toward the light, off its shadow
  float Rz = R * (1. + z * .035);
  vec2 v = p - cv, w = p - sp;
  float ang = atan(v.y, v.x), angw = atan(w.y, w.x);
  float rr = Rz * (1. + .34 * (noise(vec2(cos(ang), sin(ang)) * 1.1 + sd * 17.) - .5) + .16 * (noise(vec2(cos(ang), sin(ang)) * 2.6 + sd * 9.) - .5));
  float rw = R * (1.15 + .34 * (noise(vec2(cos(angw), sin(angw)) * 1.1 + sd * 17.) - .5));
  over(uWpSh, smoothstep(rw + 1.2 + z * .3, rw - 1.5, length(w)) * uWpShadow * a * gM / (1. + z * .06));
  float L = length(v), ins = smoothstep(rr + .6, rr - .6, L);
  if (ins <= 0.) return;
  vec2 q = v / max(rr, .1);
  float zz = sqrt(max(0., 1. - dot(q, q)));
  // Rolling: the surface lumps turn with the stone, so the stone reads as tumbling, never as a sliding disc.
  vec2 rdp = vec2(-rd.y, rd.x);
  float qa = dot(q, rd), qb = dot(q, rdp);
  float cr = cos(roll), sr = sin(roll);
  vec2 tex = vec2(qa * cr + zz * sr, qb) * (.9 + min(R, 6.) * .12) + sd * 21.;
  float bmp = noise(tex) * .7 + noise(tex * 2.2 + 3.) * .3;
  float bx = noise(tex + vec2(.1, 0.)) * .7 + noise((tex + vec2(.1, 0.)) * 2.2 + 3.) * .3;
  float by = noise(tex + vec2(0., .1)) * .7 + noise((tex + vec2(0., .1)) * 2.2 + 3.) * .3;
  // A broad flat top with lumps, its sides rounding off to the floor.
  float L1 = length(q), ed = clamp((1. - L1) / .8, 0., 1.), slope = 6. * ed * (1. - ed) * .75 + .2 * (1. - ed);
  vec3 n = normalize(vec3(q / max(L1, .01) * slope - vec2(bx - bmp, by - bmp) * 14., 1.));
  float lt = clamp(dot(n, wpLv()), 0., 1.);
  vec3 col0 = mix(uWpDk, uWpLt, pow(lt, 1.15)) * (.82 + .32 * sd) * (.86 + .28 * bmp);
  col0 *= mix(1., .5, smoothstep(.65, 1., L / rr) * smoothstep(-.2, .6, dot(normalize(v + .001), wpSD())));
  // A bloodied stone: a smear over part of it, wet and glossy.
  float smr = gRockBl * smoothstep(.55, .72, noise(tex * .9 + 5.)) * smoothstep(-.3, .5, dot(q, rd));
  col0 = mix(col0, WP_BL * (.4 + .5 * lt) * (.8 + .3 * bmp) + vec3(.3, .1, .1) * wpSpec(n, 24.) * .35, smr * .75);
  over(col0, ins * a * gM);
  over(uWpGl, wpSpec(n, 10.) * ins * .08 * a * gM);
}
// Dust carried round the outline: noise read round a circle as long as the outline, turned with time, so it closes on
// itself and never resets. ⚠ Never move noise along the line's tangent: a circle is a polygon, its tangent jumps at
// every corner, and the dust tears there.
float wpRing(float per, float d, float t, float v, float sa, float sd, out float lit){
  float Rl = uPerim / K / 6.28318;
  float ang = mod((per - t * v) / Rl, 6.28318);
  vec2 q = vec2(cos(ang), sin(ang)) * (Rl * sa + d * sd), o = vec2(-.12, .1);
  float a = nz(q) * .65 + nz(q * 2.1 + 5.) * .35, b = nz(q + o) * .65 + nz((q + o) * 2.1 + 5.) * .35;
  lit = clamp(.8 + (a - b) * 4., .5, 1.3);
  return a;
}
// A storm of debris: stones of every size tumble round the middle of a wide shape, faster nearer it, each high or low
// with its shadow off it; grit races between them and dust turns in arms.
void wpTornado(vec2 p, float t, int n){
  for (int kk = 0; kk < uL1; kk++){
    if (kk >= n) break;
    float S = uWpSize, ch = uWpChaos;
    vec2 O = uHub / K; float Rv = max(uInR / K, 14.);
    vec2 v = p - O; float r = length(v), an = atan(v.y, v.x);
    over(mix(uWpGap, uWpDk, .45 + .55 * nz(p * .06)) * (.85 + .3 * nz(p * .35)), .08 * gM);   // scoured earth, thin
    // Dust in arms: a fixed spiral turning whole. ⚠ Every term is periodic in the angle: atan's jump at the left of the
    // hub otherwise draws a straight seam.
    float sp = an - t * .9 * uWpSpeed + 2.2 * log(r / Rv + .06);
    float arms = .5 + .5 * sin(sp * 3. + nz(v * .05) * 2.5);
    float den = pow(arms, 1.4) * (.4 + .7 * nz(vec2(cos(sp) * 2. + r * .07, sin(sp) * 2. - r * .05))) * smoothstep(Rv * 1.15, Rv * .2, r);
    over(uWpAir * (.7 + .35 * arms), min(den * .2 * uWpDust, .15) * gM);
    // Wind: streaks drawn out along the turn, three rings turning whole at their own pace, faster inside; blended by
    // radius, so nothing winds up over time.
    for (int i = 0; i < uL3; i++){
      float fi = float(i), om = mix(3.2, 1.1, fi / 2.) * uWpSpeed, rc = Rv * mix(.2, .85, fi / 2.);
      float wt = exp(-pow((r - rc) / (Rv * .28), 2.)), a = an - om * t;
      vec2 rq = vec2(cos(a), sin(a)) * r;   // turned, so a streak is as long at every radius
      float st = nz(rq * .06 + vec2(r * .2, -r * .12) + fi * 7.);
      float st2 = nz(rq * .13 + vec2(r * .45, -r * .27) + fi * 3.);
      wt *= smoothstep(.3, .62, nz(rq * .025 + fi * 11.));   // gusts: the wind in patches, never whole rings
      over(uWpAir * 1.15, smoothstep(.64, .88, st) * wt * .32 * uWpDust * gM);
      over(uWpAir * 1.3, smoothstep(.68, .92, st2) * wt * .28 * uWpDust * gM);
    }
    float ab = an - .35 * uWpSpeed * t;   // blood smeared round with the wind
    float sm = nz(vec2(cos(ab), sin(ab)) * r * .07 + vec2(r * .14, -r * .09) + 31.);
    over(WP_BL * (.6 + .4 * nz(p * .3)), smoothstep(.74, .86, sm) * smoothstep(Rv * 1.05, Rv * .3, r) * .32 * gM);
    // Stones: rings round the hub, each turning at its own pace; a ring's cells hold a stone each. The rings close up on a
    // small shape (a 5 ft square), so it holds a storm of smaller stones rather than two big ones.
    float scR = clamp(Rv / 40., .55, 1.), dR = 13. * S * scR;
    float jr = floor(r / dR);
    for (int a = 0; a < uL3; a++){
      float j = jr + float(a) - 1.;
      if (j < 0.) continue;
      float rj = (j + .5) * dR, nC = max(3., floor(6.283 * rj / (dR * 1.05)));
      float om = (1.25 + .5 * hash(vec2(j, 2.))) * uWpSpeed / (.3 + rj / Rv) * (hash(vec2(j, 5.)) > .85 ? -.7 : 1.);
      float ap = an - om * t, cw = 6.283 / nC, k0 = floor(ap / cw);
      for (int b = 0; b < uL3; b++){
        float k = mod(k0 + float(b) - 1., nC);
        vec2 id = vec2(j, k);
        if (hash(id + 1.) > uWpShare) continue;
        float h1 = hash(id + 3.), h2 = hash(id + 4.), h3 = hash(id + 6.);
        float aa = (k + .5 + .5 * (h1 - .5)) * cw + om * t + ch * .25 * sin(t * (1.3 + h2) + h3 * 6.);
        float rr = rj + dR * (.4 * (h2 - .5) + ch * .3 * sin(t * (1.7 + h1) + h1 * 9.));
        vec2 c = O + vec2(cos(aa), sin(aa)) * rr, tg = vec2(-sin(aa), cos(aa)) * sign(om);
        float R = dR / mix(1.35, 1., (scR - .55) / .45) * (.13 + .4 * pow(h3, 2.)) * (.85 + .15 * sin(t * 3. + h1 * 7.));   // stones shrink less than their rings
        float z = 3. + 9. * h2 + 3. * sin(t * (2. + h1) + h3 * 9.);
        gRockBl = step(hash(id + 9.), .18);
        wpRock(p, c, R, h1, z, 1., t * (2. + 3. * h2) * sign(om) + h3 * 9., tg);
        gRockBl = 0.;
      }
    }
  }
}
// A thin shape: two lanes of stones along the outline's arc, both ways, each stone at its own depth, speed and bounce,
// a gust throwing some over the line and back, so a wall or a ring is as full as a circle.
void wpTornadoBand(vec2 p, float t, int n){
  for (int kk = 0; kk < uL1; kk++){
    if (kk >= n) break;
    float W = uInR / K, per = uPerim / K;
    float Rm = min(5.5 * uWpSize, W * .85);
    float cs = max(Rm * 1.6, per * 2. / 120.), nC = floor(per / cs); cs = per / nC;
    over(mix(uWpGap, uWpDk, .45 + .55 * nz(p * .06)) * (.85 + .3 * nz(p * .35)), .4 * gM);
    vec2 dq = p * .1 + vec2(t * 1.3, t * .7) * uWpSpeed;
    float fd = nz(dq) * .65 + nz(dq * 2.1 + 5.) * .35;
    over(uWpAir, smoothstep(.45, .8, fd) * .55 * uWpDust * gM);
    for (int i = 0; i < uL5 * 24; i++){
      float fi = float(i);
      if (fi >= nC * 2.) break;
      float lane = mod(fi, 2.), k = floor(fi / 2.);
      vec2 id = vec2(k, lane);
      if (hash(id + 1.) > uWpShare) continue;
      float h1 = hash(id + 3.), h2 = hash(id + 4.), h3 = hash(id + 6.);
      float vs = (18. + 10. * lane) * uWpSpeed * (lane > .5 ? -1. : 1.) * (.6 + .8 * hash(id + 7.));
      float s = (k + h1) * cs + vs * t + uWpChaos * 3. * sin(t * (1.5 + h2) + h3 * 6.);
      float R = Rm * (.45 + .55 * h3) * 1.25;
      float f = mix(R / W, 2. - R / W, fract(h2 + .5 * lane)) + uWpChaos * .15 * sin(t * (2.1 + h1) + h2 * 9.);
      float bo = abs(sin(t * (2.4 + 1.6 * h3) + h1 * 9.));
      float sp = (1.2 + 1.4 * h2) * sin(t * (.7 + .5 * h1) + h3 * 7.);
      vec2 c = inPt(s * K, clamp(f, R / W, 2. - R / W) + sp);
      if (length(p - c) > R * 2.2 + 6.) continue;
      vec2 tg = normalize(inPt((s + 2.) * K, 1.) - inPt((s - 2.) * K, 1.) + 1e-4) * sign(vs);
      gRockBl = step(hash(id + 9.), .18);
      wpRock(p, c, R, h1, 1.5 + 2.5 * h2 + bo * 7., 1., s / max(R, 1.), tg);
      gRockBl = 0.;
    }
  }
}
// The storm's edge, over the rim: a soft bank of dust rolling round the line, lit on top; on a thin shape (n 2) a ring
// of rocks skims round it in the dust.
void wpWindEdge(vec2 p, float t, int n){
  for (int k = 0; k < uL1; k++){
    if (n == 0) break;
    float d = -gDep, v = 30. * uWpSpeed;
    // The bank spills a little past the line; on a thin shape it stops short of the middle, where the nearest side flips.
    float Wd = gThin ? uInR / K : 99.;
    float w = smoothstep(-min(13., Wd * .85), -min(4., Wd * .3), d) * smoothstep(8., 0., d);
    if (w <= 0.) break;
    float lit, n1 = wpRing(wpPer, d, t, v, .055, .2, lit);
    over(uWpAir * lit, smoothstep(.35, .75, n1) * w * .75 * uWpDust);
  }
  float gM0 = gM; gM = 1.;
  for (int k = 0; k < uL1; k++){
    if (n < 2) break;
    float W = uInR / K, per = uPerim / K, v = 30. * uWpSpeed;
    float nR = min(48., floor(per / 13.));
    for (int i = 0; i < uL3 * 16; i++){
      float fi = float(i);
      if (fi >= nR) break;
      float h1 = hash(vec2(fi, 21.)), h2 = hash(vec2(fi, 22.)), h3 = hash(vec2(fi, 23.));
      float sN = (fi + h1) * per / nR + v * t * (.8 + .4 * h2);
      float R = (2.6 + 2.4 * h3) * uWpSize, dep = clamp(3. + 4. * h2 + 1.5 * sin(t * 2. + fi), R * .6, W * 1.6);
      vec2 c = inPt(sN * K, dep / W);
      if (length(p - c) > R * 2.5 + 8.) continue;
      vec2 tg = normalize(inPt((sN + 2.) * K, 1.) - inPt((sN - 2.) * K, 1.) + 1e-4);
      gRockBl = step(hash(vec2(fi, 24.)), .2);
      wpRock(p, c, R, h1, 4. + 3. * h3, 1., sN / max(R, 1.), tg);
      gRockBl = 0.;
    }
  }
  gM = gM0;
}
void wpLayer(vec2 p, float t, float m){
  gM = m; gThin = uInR / K < 15.;
  wpTornado(p, t, gThin ? 0 : 1);
  wpTornadoBand(p, t, gThin ? 1 : 0);
}
void wpTop(vec2 p, float t){ wpWindEdge(p, t, gThin ? 2 : 1); }
`;

const _FXT_SPEARS = `
uniform float uWpShadow, uWpGlint;   // the spears' shadows, the glint on their steel
// A hole's spear this moment: x seconds since it shot (99 = not now), y 1 when this shot draws blood. Each two-hole
// plate of the ground fires on its own clock.
vec2 wpShot(vec2 pl, vec2 ho, float t){
  // On a small shape (a 5 ft square holds four holes) each hole fires on its own clock and more of them fire, so a
  // spear is nearly always up; a band keeps its plates.
  float sm = (1. - smoothstep(30., 60., uInR / K)) * step(15., uInR / K);
  pl += ho * 17.31 * sm;
  float P = (2.4 + 1.8 * hash(pl + 1.)) / uWpSpeed, u = t / P + hash(pl + 2.);
  float on = step(hash(pl + floor(u) * 1.3), mix(uWpShare, .95, sm));
  return vec2(on > .5 ? fract(u) * P : 99., step(hash(pl * 7.1 + ho + floor(u) * 2.3 + 5.), .45));
}
float wpSpearH(float a){ return smoothstep(0., .06, a) * (1. - smoothstep(1.05, 1.45, a)); }
float wpSpMask(){ return smoothstep(uOut, uOut - 8., -gDep); }   // fades before the drawn area ends past the line
vec2 gLean = vec2(-.12, -.55);   // where a spear's point leans: up the map, as battle maps draw upright things
// One spear's shadow on the ground, base c, height H.
void wpSpearSh(vec2 p, vec2 c, float H){
  if (H < .4) return;
  float hl = min(12., H * .34);
  vec2 e = gLean * H + wpSD() * H;
  float L = length(e); vec2 ax = e / max(L, .01);
  float u = clamp(dot(p - c, ax), 0., L), s = length(p - c - ax * u);
  float uh = (u - (L - hl * 1.5)) / (hl * 1.5);
  float w = uh < 0. ? 1.5 : 2.9 * (uh < .3 ? mix(.6, 1., uh / .3) : (1. - uh) / .7);
  over(uWpSh, smoothstep(w + 1.2, w - .6, s) * uWpShadow * .7 * wpSpMask());
}
// One spear: an iron shaft, a socket with two bound rings, a long leaf head with a raised midrib and honed edges.
void wpSpear(vec2 p, vec2 c, float H, float bl){
  if (H < .4) return;
  vec2 l = gLean, ax = normalize(l), pr = vec2(-ax.y, ax.x);
  float L = length(l) * H, hl = min(12., H * .34), sk = hl * .32, rs = 1.25;
  float u = dot(p - c, ax), s = dot(p - c, pr);
  float uh = (u - (L - hl)) / hl, us = (u - (L - hl - sk)) / sk;
  bool head = uh >= 0., sock = !head && us >= 0.;
  float w = head ? 2.7 * (uh < .3 ? mix(.55, 1., pow(uh / .3, .7)) : pow((1. - uh) / .7, .85)) + .05
          : sock ? rs * mix(1., 1.55, us) : rs;
  float al = step(-.5, u) * step(u, L) * smoothstep(w + .45, w - .45, abs(s));
  if (al <= 0.) return;
  float x = clamp(s / max(w, .2), -1., 1.);
  vec3 nn; vec3 cc;
  if (head){
    // Two facets meeting at the midrib; the edge is honed bright.
    nn = normalize(vec3(pr * sign(x) * .75 * smoothstep(.05, .4, abs(x)) + ax * .12, 1.));
    float lt = clamp(dot(nn, wpLv()), 0., 1.);
    cc = mix(uWpDk * .75, uWpLt * .78, smoothstep(.15, .95, lt));
    cc += uWpLt * .35 * smoothstep(.12, 0., abs(x)) * step(.08, uh);                // the midrib
    cc += uWpGl * .45 * smoothstep(.72, .98, abs(x)) * step(.1, uh) * step(uh, .93); // the honed edge
    cc += uWpGl * wpSpec(nn, 34.) * .8 * uWpGlint;
  } else {
    nn = normalize(vec3(pr * x, sqrt(max(0., 1. - x * x)) * .9 + .1));
    float lt = clamp(dot(nn, wpLv()), 0., 1.);
    cc = mix(uWpDk * .4, uWpDk * 1.5, lt);
    if (sock){
      cc = mix(uWpDk * .5, uWpLt * .6, lt);
      cc *= 1. - .55 * (band(us - .25, .07) + band(us - .45, .07));                  // bound rings
    } else cc *= .9 + .2 * nz(vec2(s * 2., u * .35 + c.x));                          // the shaft's hammer marks
    cc += uWpGl * wpSpec(nn, 18.) * .3 * uWpGlint;
  }
  // Blood runs down from the point in streaks.
  float run = bl * smoothstep(L * .45, L * .8, u + nz(vec2(s * .9, u * .15)) * 5.) * smoothstep(.25, .55, nz(vec2(s * 1.3 + c.x, u * .08)) + .15 * float(head));
  float lt2 = clamp(dot(nn, wpLv()), 0., 1.);
  cc = mix(cc, WP_BL * (.45 + .7 * lt2) + vec3(.45, .2, .2) * wpSpec(nn, 30.) * .5, run * .85);
  cc *= mix(.55, 1., smoothstep(0., 3., u));      // the foot in the hole's shade
  over(cc, al * wpSpMask());
}
// Blood thrown one way off a hole: a smear stretched that way, drops flung farther, wet and bright at first, drying to
// a dark brown crust before it fades.
void wpSpatterD(vec2 v, float sd, float age, float R0, vec2 dir, float life){
  float k = clamp(age / life, 0., 1.), R = R0 * (.8 + .7 * hash(vec2(sd, 1.)));
  vec2 pr = vec2(-dir.y, dir.x);
  vec2 w = v - dir * R * .7;
  vec2 q = vec2(dot(w, dir) * .55, dot(w, pr));
  float L = length(q), ca = q.x / max(L, .01), sa = q.y / max(L, .01);
  float edge = R * (.5 + .6 * nz(vec2(ca, sa) * 1.6 + sd * 9.));
  float pool = smoothstep(edge + .4, edge - .4, L) * step(2.3, length(v));
  float dr = 0.;
  for (int i = 0; i < uL5; i++){
    float fi = float(i), a2 = (hash(vec2(sd, fi + 3.)) - .5) * 1.1;
    vec2 dd = dir * cos(a2) + pr * sin(a2);
    vec2 dc = dd * R * (1.4 + 1.3 * hash(vec2(sd, fi + 9.)));
    vec2 wq = v - dc;
    dr = max(dr, smoothstep(.85, .45, length(vec2(dot(wq, dd) * .6, dot(wq, vec2(-dd.y, dd.x)))) / (.5 + .5 * hash(vec2(sd, fi + 5.)))));
  }
  float a = max(pool, dr) * smoothstep(0., .05, age) * (1. - k * k * k) * .9;
  over(mix(WP_BL, vec3(.15, .055, .04), smoothstep(.1, .7, k)) * (.8 + .4 * nz(v * .6)), a * gM);
  over(vec3(.6, .25, .25), max(pool, dr) * smoothstep(.45, .9, nz(v * .9 + sd * 7.)) * (1. - smoothstep(.05, .35, k)) * .35 * gM);
}
void wpSpatter(vec2 v, float sd, float age, float R0){ float th = sd * 6.283; wpSpatterD(v, sd, age, R0, vec2(cos(th), sin(th)), 4.); }
// A hole: a dark pit with cracked, heaved earth round it and a lit lip on the far side.
void wpHole(vec2 hv, float rh){
  float hL = length(hv);
  float an = atan(hv.y, hv.x), cr = nz(vec2(cos(an), sin(an)) * 2.5 + hL * .6 + rh * 3.);
  float earth = smoothstep(rh * 2.3, rh * 1.1, hL);
  over(vec3(.015), earth * (.35 + .4 * smoothstep(.55, .75, cr)) * gM);
  over(vec3(.01), smoothstep(rh + .4, rh - .4, hL) * gM);
  over(uWpLt * .3, band(hL - rh - .3, .25) * clamp(dot(hv / max(hL, .01), wpSD()), 0., 1.) * gM);
}
// A wide shape: the ground shaded, holes in rows, two a side of each square, blood spattered round a bloody shot.
void wpTrapLayer(vec2 p, float t){
  float S = 36., N = 2.;
  vec2 pl = floor(p / S), f = p - pl * S;
  over(vec3(.02), .22 * gM);
  for (int q = 0; q < uL1; q++){
    if (gThin) break;
    vec2 hc = (floor(f / (S / N)) + .5) * (S / N);
    wpHole(f - hc, 2.1);
    for (int i = 0; i < uL2; i++) for (int j = 0; j < uL2; j++){
      vec2 ho = vec2(float(i), float(j)), cc = pl * S + (ho + .5) * (S / N);
      vec2 sh = wpShot(pl, ho, t);
      if (sh.x > 50. || sh.y < .5) continue;
      wpSpatter(p - cc, hash(pl * 3.1 + ho), sh.x - .05, 4.4);
    }
  }
}
// Blood thrown past the line by one thrust: drops of their own number, size and reach fly out and land one by one as
// streaks, now and then a pool by the spear; each dries to a brown crust and fades on its own clock.
void wpEdgeSplash(vec2 v, float sd, float age, vec2 dir, float P){
  age = max(age, 0.);
  vec2 pr = vec2(-dir.y, dir.x);
  float n = 4. + floor(9. * hash(vec2(sd, 1.)));
  for (int i = 0; i < uL3 * 5; i++){
    float fi = float(i);
    if (fi >= n) break;
    float h1 = hash(vec2(sd, fi + 2.)), h2 = hash(vec2(sd, fi + 3.)), h3 = hash(vec2(sd, fi + 4.)), h4 = hash(vec2(sd, fi + 5.));
    float a = (h1 - .5) * 1.6, D = 3. + 28. * pow(h2, 1.3);
    vec2 dd = dir * cos(a) + pr * sin(a), dp = vec2(-dd.y, dd.x);
    float r = mix(2.1, .45, D / 31.) * (.55 + .9 * h3);
    float tl = .03 + D / 160. + .06 * h4;              // when it lands: the far ones later
    float fly = clamp(age / tl, 0., 1.);
    vec2 w = v - dd * D * fly;
    float u = dot(w, dd), q = dot(w, dp);
    float k = clamp((age - tl) / (P * (.45 + .9 * h4)), 0., 1.);
    float m;
    if (fly < 1.) m = smoothstep(r * .7, r * .2, length(vec2(u * .35, q)));   // in flight: a short streak
    else {
      float L = r * (1.2 + D * .06 + .8 * h3);           // landed: stretched the way it flew, a ragged rim, a tail behind
      float rr = length(vec2((u + L * .3) / L, q / r));
      float an = atan(q, u);
      float edge = 1. + .35 * (nz(vec2(cos(an), sin(an)) * 1.4 + sd * 13. + fi * 3.) - .5);
      m = max(smoothstep(edge + .12, edge - .12, rr), smoothstep(r * .45, r * .1, length(vec2(u - L * .9 - r, q))) * step(.5, h1));
    }
    float alpha = m * (1. - k * k * k) * .92;
    over(mix(WP_BL * (1. + .3 * h3), vec3(.15, .055, .04), smoothstep(.05, .6, k)), alpha);
    over(vec3(.62, .26, .26), m * smoothstep(.55, .95, nz(v * 1.1 + fi)) * (1. - smoothstep(0., .3, k)) * .4);
  }
  // A pool by the spear, about one thrust in two: it spreads, then dries slower than the drops.
  float ph = hash(vec2(sd, 40.));
  if (ph < .55){
    vec2 wv = v - dir * 2.5;
    float an = atan(wv.y, wv.x), R = (2.2 + 3. * ph / .55) * smoothstep(0., .5, age);
    float edge = R * (1. + .45 * (nz(vec2(cos(an), sin(an)) * 1.2 + sd * 7.) - .5));
    float k = clamp(age / (P * 1.5), 0., 1.);
    float m = smoothstep(edge + .3, edge - .3, length(wv));
    over(mix(WP_BL * .9, vec3(.13, .05, .035), smoothstep(.1, .7, k)), m * (1. - k * k) * .9);
    over(vec3(.6, .25, .25), m * wpSpec(normalize(vec3((nz(wv * .8) - .5) * .7, (nz(wv * .8 + 3.) - .5) * .7, 1.)), 24.) * (1. - smoothstep(0., .4, k)) * .35);
  }
}
// The edge, over the rim: a row of big spears along the line striking at random, each on its own clock, some bloodied
// and throwing blood past the line. Pass 0 their shadows, 1 the spears.
void wpStakeEdge(vec2 p, float t, int pass){
  // Nothing of it reaches past 40 lab px from the line: a spear stands 2.2 in and reaches 28, its blood 34 round its foot.
  if (abs(gDep) > 40.) return;
  float W = uInR / K, per = uPerim / K, nS = min(56., floor(per / 14.));
  for (int i = 0; i < uL2 * 28; i++){
    float fi = float(i);
    if (fi >= nS) break;
    float h = hash(vec2(fi, 31.)), sN = (fi + .5 + (h - .5) * .3) * per / nS;
    float f0 = min(2.2 / W, .9);
    vec2 c = inPt(sN * K, f0), nrm = normalize(inPt(sN * K, 0.) - c + 1e-4);
    float H = 24. * uWpSize * (.85 + .3 * hash(vec2(fi, 32.)));
    float P = (2.4 + 2.6 * hash(vec2(fi, 34.))) / uWpSpeed, uu = t / P + hash(vec2(fi, 35.));
    float bld = step(hash(vec2(fi, 33.)), .45);
    // This beat's blood and the last one's, which may still be drying.
    for (int b = 0; b < uL2; b++){
      if (pass != 0 || bld < .5 || length(p - c) > 34.) break;
      float cyc = floor(uu) - float(b);
      if (hash(vec2(fi, cyc)) > .55 || hash(vec2(fi, cyc + 52.)) > .7) continue;
      float ga = (hash(vec2(fi, cyc + 50.)) - .5) * .9;
      vec2 od = vec2(nrm.x * cos(ga) - nrm.y * sin(ga), nrm.x * sin(ga) + nrm.y * cos(ga));
      wpEdgeSplash(p - c - nrm * 2., hash(vec2(fi, cyc + 51.)) * 97., (fract(uu) + float(b)) * P - .05, od, P);
    }
    H *= step(hash(vec2(fi, floor(uu))), .55) * wpSpearH(fract(uu) * P);
    if (H < .5) continue;
    if (length(p - c) > H * .75 + 5.) continue;
    if (pass == 0) wpSpearSh(p, c, H); else wpSpear(p, c, H, bld);
  }
}
// A thin shape: holes every 8 lab px along the band's middle, three to a plate.
float wpRowN(){ return floor(uPerim / K / 8.); }
vec2 wpRowC(float k){ return inPt((k + .5) * uPerim / wpRowN(), 1.); }
void wpRowHoles(vec2 p, float t, int n){
  float nR = n > 0 ? wpRowN() : 0., rh = min(2.1, uInR / K * .55);
  for (int i = 0; i < uL5 * 32; i++){
    float k = float(i);
    if (k >= nR) break;
    vec2 c = wpRowC(k);
    if (length(p - c) > 16.) continue;
    wpHole(p - c, rh);
    vec2 sh = wpShot(vec2(floor(k / 3.), 0.), vec2(mod(k, 3.), 0.), t);
    if (sh.x < 50. && sh.y > .5) wpSpatter(p - c, hash(vec2(k, 9.)), sh.x - .05, 2.2);
  }
}
// The thin row's spears: pass 0 the shadows (under the rim), 1 the spears (over it).
void wpSpearsRow(vec2 p, float t, int n, int pass){
  float Hm = uWpSize * 36., nR = n > 0 ? wpRowN() : 0.;
  for (int i = 0; i < uL5 * 32; i++){
    float k = float(i);
    if (k >= nR) break;
    vec2 c = wpRowC(k);
    if (length(p - c) > Hm * 1.3 + 4.) continue;
    vec2 sh = wpShot(vec2(floor(k / 3.), 0.), vec2(mod(k, 3.), 0.), t);
    if (sh.x > 50.) continue;
    float H = Hm * (.85 + .3 * hash(vec2(k, 5.))) * wpSpearH(sh.x);
    if (pass == 0) wpSpearSh(p, c, H); else wpSpear(p, c, H, sh.y * smoothstep(.06, .3, sh.x));
  }
}
// A wide shape's spears, from the holes of the nine squares round the pixel. A square wholly inside fires every hole;
// one across the outline only the holes inside it.
void wpSpears(vec2 p, float t, int n, int pass){
  float S = 36., N = 2., Hm = uWpSize * 36.;
  vec2 ip = floor(p / S);
  for (int j = 0; j < uL3 * uL3; j++){
    if (j >= n) break;
    vec2 pl = ip + wpOff(j);
    // A spear and its shadow reach 24 lab px from their hole, the holes 13 from their square's middle: the outline is
    // measured only for a square that can reach the pixel.
    if (length(p - (pl + .5) * S) > 40.) continue;
    float sP = sdLab((pl + .5) * S);
    if (sP > 26.) continue;
    for (int i = 0; i < uL2 * uL2; i++){
      vec2 ho = vec2(mod(float(i), 2.), floor(float(i) / 2.)), c = pl * S + (ho + .5) * (S / N);
      if (length(p - c) > 26.) continue;
      if (sP > -26. && sdLab(c) > -2.5) continue;
      vec2 sh = wpShot(pl, ho, t);
      if (sh.x > 50.) continue;
      float H = Hm * (.85 + .3 * hash(pl * 5.3 + ho)) * wpSpearH(sh.x);
      if (pass == 0) wpSpearSh(p, c, H); else wpSpear(p, c, H, sh.y * smoothstep(.06, .3, sh.x));
    }
  }
}
void wpLayer(vec2 p, float t, float m){
  gM = m; gThin = uInR / K < 15.;
  wpTrapLayer(p, t);
  wpRowHoles(p, t, gThin ? 1 : 0);
  wpSpears(p, t, gThin ? 0 : 9, 0);
  wpSpearsRow(p, t, gThin ? 1 : 0, 0);
}
void wpTop(vec2 p, float t){
  wpStakeEdge(p, t, 0);
  wpStakeEdge(p, t, 1);
  wpSpears(p, t, gThin ? 0 : 9, 1);
  wpSpearsRow(p, t, gThin ? 1 : 0, 1);
}
`;

const _FXT_WEAPON = _FXT_WEAPON_ALL + '#ifdef FXT_STONES\n' + _FXT_STONES + '#endif\n#ifdef FXT_SPEARS\n' + _FXT_SPEARS +
  '#endif\n#ifdef FXT_BLADES\n' + _FXT_BLADES + '#endif\n';
