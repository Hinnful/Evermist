'use strict';
// effectSmoke.js — the effect template's smoke base: billows lit as relief with fine wisps over them, three layers
// sliding along the wind (a dark slow one underneath, a haze veil, fast wisps on top), a halo of grey clumps round the
// line and short wisps past it. Its GLSL is spliced into the template's source (effectTemplate.js) for the smoke base,
// which draws it in place of the cloud's body; it sits in the cloud's splice, behind its own define. Data only.

const _FXT_SMOKE = `#ifdef FXT_SMOKE
uniform float uSmkBoil, uSmkSize, uSmkRelief, uSmkRise, uSmkStretch, uSmkRidge, uSmkWarp;   // the billows
uniform float uSmkFloor, uSmkLo, uSmkHi;   // their alpha: on thin smoke, and the thickness where it rises to uSmkHi
uniform vec2 uSmkDir;                      // the wind
uniform float uSmkUnder, uSmkUnderSpd, uSmkVeil, uSmkVeilSpd, uSmkTop, uSmkTopSpd;   // the layers along the wind
uniform float uSmkHalo, uSmkHaloOut, uSmkFray;   // the halo round the line, its reach out; wisps past the line
uniform vec3 uSmkLit, uSmkMid, uSmkShade, uSmkUnderC, uSmkVeilC, uSmkTopC, uSmkHaloC;
float smkH3(vec3 p){ p = fract(mod(p, 289.) * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float smkN3(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(smkH3(i), smkH3(i + vec3(1, 0, 0)), f.x), mix(smkH3(i + vec3(0, 1, 0)), smkH3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(smkH3(i + vec3(0, 0, 1)), smkH3(i + vec3(1, 0, 1)), f.x), mix(smkH3(i + vec3(0, 1, 1)), smkH3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// Fine turbulence: n |2n-1| octaves boiling in z.
float smkOct(vec2 q, float z, float n){
  vec3 x = vec3(q, z); float s = 0., a = .55;
  for (int i = 0; i < uL5; i++){
    if (float(i) >= n) break;
    s += a * abs(smkN3(x) * 2. - 1.);
    x = vec3(mat2(.8, -.6, .6, .8) * x.xy * 2.03 + 1.7, x.z * 1.45 + 2.3); a *= .5;
  }
  return s;
}
// Billows: soft round puffs at two sizes on jittered grids, two to a cell half a life apart; each is born, swells,
// rides the wind and thins on its own clock, so the mass churns without a loop showing.
float smkBill(vec2 q, float t, float sz){
  float s = 0.;
  for (int L = 0; L < uL2; L++){
    float size = sz * (L == 0 ? 1. : .58), fl = float(L);
    vec2 qq = q + fl * 37., ci = floor(qq / size);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 c = ci + vec2(float(x), float(y));
      float h = hs(c + fl * 13.);
      for (int k = 0; k < uL2; k++){
        float fk = float(k), ph = fract(t * uSmkBoil * .05 * (.7 + .6 * h) + h * 7. + fk * .5), life = sin(3.14159 * ph);
        // ⚠ Jitter, drift and radius stay under one cell together, or a billow is cut by its cell's edge into a straight seam.
        vec2 ce = (c + .5 + .5 * (h2(c + fl * 5. + fk * 3.) - .5)) * size + uSmkDir * (ph - .5) * size * .4;
        float r = size * (.3 + .16 * hs(c + 9. + fk)) * (.25 + .75 * sqrt(life)) * (L == 0 ? 1. : .9);
        vec2 v = qq - ce;
        v -= uSmkDir * dot(v, uSmkDir) * (1. - 1. / max(uSmkStretch, 1.));   // stretched along the wind
        // A sphere cap: the billows stack by a soft max, so each keeps its round outline and a crease where it meets the next.
        float x2 = dot(v, v) / (r * r), dome = r * pow(max(0., 1. - x2), .75) / (size * .4) - fl * .12;
        float kk = max(.3 - abs(s - dome), 0.) / .3;
        s = max(s, dome) + kk * kk * .075;
      }
    }
  }
  return s;
}
// The smoke's thickness: billows on a warped point riding the wind, their outlines frayed by a finer warp.
float smkD(vec2 p, float t, float n){
  float fs = fit(40., .22), sz = uSmkSize * fs;
  vec2 q = p - uSmkDir * uSmkRise * t;
  float z = t * .05 * uSmkBoil;
  vec2 w = vec2(noise(q / sz * .5 + vec2(z, 1.3)), noise(q / sz * .5 + vec2(4.1, -z))) - .5;
  q += w * sz * uSmkWarp;
  q += (vec2(noise(q / sz * 2.4 + vec2(z * 1.7, 7.)), noise(q / sz * 2.4 + vec2(3., -z * 1.7))) - .5) * sz * .18;
  return smkBill(q, t, sz) + (smkOct(q / sz * 2.2, z * 2., n) - .45) * uSmkRidge;
}
void smokeLayer(vec2 p, float t, float m, float dd, float d){
  float fs = fit(40., .22), e = 4.5 * fs;
  // The two neighbours that light it read the frayed detail at two octaves, which the light cannot tell from four.
  float hx = smkD(p + vec2(e, 0.), t, 2.), hy = smkD(p + vec2(0., e), t, 2.), h = smkD(p, t, 4.);
  vec3 nrm = normalize(vec3((h - hx) / e, (h - hy) / e, .26 / max(uSmkRelief, .01)));
  // Light that soaks into smoke: mostly the billow's slope, a fifth its thickness.
  float lit = mix(dot(nrm, normalize(vec3(-.55, -.7, .55))), .25 + .6 * smoothstep(.1, 1.3, h), .2);
  vec3 c = mix(uSmkShade, uSmkMid, smoothstep(.1, .6, lit));
  c = mix(c, uSmkLit, smoothstep(.5, .85, lit));
  c *= mix(.72, 1., smoothstep(.1, .8, h));   // thin smoke between billows is darker
  c *= .9 + .22 * smoothstep(.35, .75, smkOct(p / (16. * fs) + vec2(0., t * .3), t * .12 + 3., 4.));   // fine wisps over the billows
  // A billow nearer the light shades this one: the rise toward the light 9 px away, from the slope already read.
  c *= 1. - .22 * smoothstep(0., .4, 2. * (.62 * (h - hx) + .78 * (h - hy)));
  float edge = smoothstep(1.5, -4. * fs, dd + (1. - min(h, 1.)) * 4. * fs);
  // Layers along the wind, each at its own speed so they slide past one another. u runs with the wind, v across it.
  vec2 dr = uSmkDir, pr = vec2(-dr.y, dr.x);
  float u = dot(p, dr) / fs, v = dot(p, pr) / fs, spd = uSmkRise;
  float under = fbm(vec2((u - t * spd * uSmkUnderSpd) / 95., v / 42.) + vec2(t * .015, 3.));
  float veil = fbm(vec2((u - t * spd * uSmkVeilSpd) / 120., v / 26.) + vec2(fbm(vec2(u / 160., v / 60.) + t * .02) * 1.6, 11.));
  float wn = fbm(vec2((u - t * spd * uSmkTopSpd) / 85., v / 17.) + vec2(noise(vec2(u / 50., v / 30.) + t * .1) * 1.2, 23.));
  // ⚠ Soft bands, never ridged noise: |2n-1| draws a net of bright veins that reads as caustics or cracks.
  float wisp = smoothstep(.54, .8, wn) * smoothstep(.35, .65, fbm(vec2((u - t * spd * uSmkTopSpd) / 140., v / 60.) + 41.));
  over(uSmkUnderC, smoothstep(.38, .72, under) * uSmkUnder * m);
  over(uSmkVeilC, smoothstep(.3, .78, veil) * uSmkVeil * m);
  over(c, (uSmkFloor + (uSmkHi - uSmkFloor) * smoothstep(uSmkLo, uSmkLo + .6, h)) * edge * m);
  over(uSmkTopC, wisp * uSmkTop * m);
  // The halo: a soft band of smoke on both sides of the line, torn into drifting clumps, under the rim.
  float ro = uSmkHaloOut * max(fs, .45), ri = 10. * max(fs, .3);
  float hb = smoothstep(ro, 0., d) * smoothstep(-ri, 0., d) * step(-ri, d);
  float cl = fbm(vec2((u - t * spd * .6) / 34., v / 22.) + 71.) * .6 + fbm(p / (15. * fs) + t * .04 + 5.) * .4;
  over(uSmkHaloC, hb * smoothstep(.32, .62, cl) * uSmkHalo * (1. - smoothstep(0., ro, d) * .5));
  // Thin wisps curling past the line, soft and short, so the size still reads at the rim.
  float wr = 13. * max(fs, .5), wsp = smoothstep(.5, .8, smkOct((p + vec2(0., uSmkRise * t + 5. * t)) / (12. * fs), t * .09 + 9., 4.));
  over(mix(uSmkMid, uSmkLit, .4), wsp * smoothstep(wr, 0., d) * smoothstep(-2., 1., d) * uSmkFray);
}
#endif
`;
