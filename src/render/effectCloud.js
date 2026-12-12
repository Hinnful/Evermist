'use strict';
// effectCloud.js — the effect template's cloud steps: the body's bumps and churn, the faint patches, gas rings,
// flakes, booms and steam. Its GLSL is spliced into the template's source (effectTemplate.js) for the cloud base, the
// gas rings for the surface too. Data only.

const _FXT_BLOOM = `
// Rings of gas swelling out from points: a lit lip on the light side, shade on the far side.
void bloomRings(vec2 q, float t, out float ring, out float shade){
  ring = 0.; shade = 0.;
  for (int L = 0; L < uL2; L++){
    float size = (L == 0 ? 74. : 52.) * fit(L == 0 ? 37. : 26., .12), fl = float(L), ks = size / (L == 0 ? 74. : 52.);   // ks: every width shrinks with the ring
    vec2 qq = q + fl * 37.;
    vec2 i = floor(qq / size);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 c = i + vec2(float(x), float(y));
      float h = hs(c + fl * 13.), ph = fract(t * (.09 + .04 * h) + h * 7.);
      vec2 ce = (c + .25 + .5 * h2(c + fl * 5.)) * size, v = qq - ce;
      float r = ph * size * .8;
      float dist = length(v) + (oct(v * .05 / ks + c * 3., 1) - .5) * 22. * ks * ph;
      float fade = smoothstep(0., .15, ph) * (1. - ph) * (1. - ph);
      float disk = smoothstep(r + 4. * ks, r - (8. + 18. * ph) * ks, dist);
      float lip = smoothstep(r - (24. * ph + 4.) * ks, r - 2. * ks, dist) * disk;
      float side = dot(v / max(length(v), 1.), normalize(vec2(-.6, -.7)));
      ring = max(ring, (disk * .4 + lip * max(side, 0.) * 1.2) * fade);
      shade = max(shade, lip * max(-side, 0.) * 1.3 * fade);
    }
  }
}
`;

// The body's drift: the churn every point rides and the faint patches over it; spliced for the cloud base and, under
// its haze, the pool base (effectPool.js).
const _FXT_CLOUD_BODY = `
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
  float sz = uPatchR > 0. ? uPatchR : 1., gs = 115. * (.5 + .5 * sz);   // smaller patches sit a little closer
  vec2 i = floor(pp / gs); float o = 0.;
  for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
    vec2 c = i + vec2(float(x), float(y));
    float h = hs(c + 7.);
    if (h < .1) continue;
    vec2 ce = (c + .25 + .5 * h2(c + 3.)) * gs;
    float r = 60. * sz * smoothstep(0., .6, sin(t * .12 + h * 40.));
    if (r < 1.) continue;
    vec2 v = pp - ce;
    float dist = length(v) + (oct(v * .03 / sz + c * 5. + t * .1, 1) - .5) * 27. * sz;
    o = max(o, smoothstep(r, r - 48. * sz, dist));
  }
  return o;
}
`;

const _FXT_CLOUD = `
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
` + _FXT_BLOOM + `
// Booms: uWaveN points inside the shape, each on its own clock, sending one ring over uWaveRun of uWavePer that starts
// fast and slows. Sums the haze's push (wvSum ahead of each crest, wvDk behind it) and returns the rim's kick, wider than
// the ring by uWaveEdgeW and, with uWaveHold, eased back behind it rather than snapping.
float wvSum = 0., wvDk = 0.;
float booms(vec2 p, float t){
  float reach = max(max(uInR / K, 1.) * .8, uWaveReach), wl = uWaveW * 4., es = 0.;
  for (int j = 0; j < uL5; j++){
    if (float(j) >= uWaveN) break;
    float fj = float(j), tt = t / uWavePer * (.75 + .5 * hs(vec2(fj, 5.))) + hs(vec2(fj, 9.)) * 7., ph = fract(tt);
    if (ph > uWaveRun * (uWaveHold > 0. ? 1.8 : 1.)) continue;
    float q = ph / uWaveRun, q1 = min(q, 1.);
    vec2 sd = vec2(floor(tt) * 1.37 + fj, fj * 3.1), c = inPt(hs(sd + 3.) * uPerim, .25 + .6 * hs(sd + 4.));
    float x = length(p - c) - (1. - (1. - q1) * (1. - q1) + max(q - 1., 0.) * .3) * reach, amp = .6 + .4 * hs(sd + 8.);
    float prof = uWaveHold > 0. && x < 0. ? exp(x / (reach * uWaveHold)) : exp(-x * x / (wl * wl * .35 * uWaveEdgeW * uWaveEdgeW));
    es += prof * smoothstep(0., .04, q) * (1. - .25 * q1) * (1. - smoothstep(1., 1.8, q)) * amp;
    if (q < 1.){
      float fa = pow(1. - q, .6) * smoothstep(0., .04, q) * amp;
      wvSum += exp(-x * x / (wl * wl * .35)) * fa;
      wvDk += smoothstep(0., -wl * 1.2, x) * smoothstep(-wl * 7., -wl * 2.5, x) * fa;
    }
  }
  return clamp(es, 0., 1.5);
}
// Steam off the top; uOut must leave room above the edge.
void steam(vec2 p, float d, float t){
  // It rises over whichever part of the shape lies below, lower over a thin one, and fades out before the reach (uOut),
  // so no line shows where it is cut.
  float reach = min(90. * fit(40., .35), uOut * .85);
  float above = d > 0. && d < reach ? smoothstep(2., -2., sdLab(p + vec2(0., d + 3.))) : 0.;
  float within = smoothstep(4., -12., d), rise = smoothstep(reach, 0., d) * above;
  float s1 = oct(p * .03 + vec2(sin(t * .2) * .4, t * .45), 0), s2 = oct(p * .065 + vec2(t * .1, t * .85) + s1 * 1.5, 0);
  over(uSteamC, uSteamA * max(within * .6, rise) * smoothstep(.42, .85, s1 * .55 + s2 * .55) * .55);
}
// Flakes driven through the cloud in two layers, each a streak along its fall, as an alpha. ⚠ A streak stays shorter
// than its cell.
float flakes(vec2 p, float t){
  float fk = 0.; vec2 dv = normalize(uFlakeV);
  for (int L = 0; L < uL2; L++){
    float fl = float(L), cell = uFlakeS * (L == 0 ? 1. : .62);
    vec2 q = p - uFlakeV * t * (1. - .35 * fl) + fl * 17., ci = floor(q / cell);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 c = ci + vec2(float(x), float(y));
      float hh = hs(c + fl * 23.);
      if (hh > uFlakeDen) continue;
      vec2 v = q - (c + .2 + .6 * h2(c + 3. + fl)) * cell - vec2(sin(t * 1.3 + hh * 30.), 0.) * 1.5;
      float r = (.6 + .5 * hs(c + 9.)) * (L == 0 ? 1. : .7) * max(uFlakeS / 12., 1.);
      vec2 vs = vec2(dot(v, dv) / (1. + uFlakeStreak), dot(v, vec2(-dv.y, dv.x)));
      fk = max(fk, exp(-dot(vs, vs) / (r * r)) * (L == 0 ? 1. : .6));
    }
  }
  // Gusts: denser curtains sweeping through with the wind.
  if (uFlakeGust > 0.) fk *= mix(1., .25 + 1.1 * smoothstep(.4, .72, oct(p * .012 - dv * t * .5, 1)), uFlakeGust);
  return fk;
}
`;
