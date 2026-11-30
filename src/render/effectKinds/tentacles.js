'use strict';
// tentacles.js — Tentacles' layer: about a dozen tentacles writhing over a back layer of small ones, drawn over the
// black glossy pool, its rings, bubbles and pink rim that the template lays (effectMaterials.js). Ported from item 294's
// board 4 (`tentB`), in lab pixels on a 36px cell (effectShaderKinds.js). Small tips lap over the line from the
// fx-edges board (`ten-ac`, BACKLOG 319).

_FX_KIND_FRAG.tentacles = _FX_KIND_COMMON + _FX_NRM_LAB + `
// 1 and 2, set by effects.js: the tips' loops run to them so the compiler cannot unroll them (effectTemplate.js).
uniform int uL1, uL2;
float wrapA(float x){ return mod(x + 3.14159, 6.28318) - 3.14159; }
float ragged(vec2 p, float d, float amp){ return d + (fbm(p * .05 + 7.) - .5) * amp; }
void tentacle(vec2 p, vec2 c, float base, float len, float curl, float t, float ph, float m, float w0){
  vec2 q = p - c; float r = length(q);
  if (r > len + 8. || len < 1.) return;
  float a = atan(q.y, q.x);
  float u = clamp(r / len, 0., 1.);
  float phi = base + curl * u * u * 1.3 + .4 * sin(t * 1.1 + ph + u * 3.5) * u;
  float da = wrapA(a - phi);
  float w = mix(w0, 1., u * u) * smoothstep(0., 3., len);
  float dist = abs(da) * r;
  float inLen = smoothstep(len + .5, len - .5, r);
  over(vec3(0.), smoothstep(w + 4., w, abs(wrapA(a - phi - .1)) * r) * inLen * .4 * m);
  float body = smoothstep(w + .7, w - .7, dist) * inLen;
  float side = da * r / max(w, .5);
  over(mix(vec3(.05, .025, .06), vec3(.42, .2, .38), smoothstep(1., -1., side)), body * m);
  over(vec3(.02, 0., .02), smoothstep(.7, 1., abs(side)) * body * .9 * m);
  over(vec3(.92, .66, .88), smoothstep(.22, 0., abs(side + .45)) * body * .75 * m);
  float rk = (floor(r / 6.) + .5) * 6.;
  vec2 sq = vec2(r - rk, (side - .5) * w);
  over(vec3(.78, .5, .66), smoothstep(w * .24 + .45, w * .24 - .45, length(sq)) * body * step(.2, side) * .9 * m);
}
// The front tentacles: one or two per 39px cell, curling up and letting go over time.
void tf(vec2 p, float t, float m){
  vec2 c = floor(p / 39.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 ci = c + vec2(float(x), float(y));
    float h = hash(ci);
    if (h < .22) continue;
    vec2 o = (ci + .3 + .4 * h22(ci + 3.)) * 39.;
    float L = 30. + 13. * hash(ci + 2.);
    float cu = (hash(ci + 5.) - .5) * 1.6 + .4 * sin(t * .45 + h * 9.);
    tentacle(p, o, h * 6.28 + .15 * sin(t * .3 + h * 5.), L, cu, t, h * 20., m, 6.7);
    if (hash(ci + 8.) > .55) tentacle(p, o, h * 6.28 + 2.6, L * .7, -cu * .8, t * 1.2, h * 7., m, 4.824);
  }
}
// The back layer: smaller and sparser, on a 50px cell.
void tf2(vec2 p, float t, float m){
  vec2 c = floor(p / 50.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 ci = c + vec2(float(x), float(y));
    float h = hash(ci);
    if (h < .55) continue;
    vec2 o = (ci + .3 + .4 * h22(ci + 3.)) * 50.;
    float L = 18. + 8. * hash(ci + 2.);
    float cu = (hash(ci + 5.) - .5) * 1.6 + .35 * sin(t * .45 + h * 9.);
    tentacle(p, o, h * 6.28 + .15 * sin(t * .3 + h * 5.), L, cu, t, h * 20., m, 4.5);
    if (hash(ci + 8.) > .55) tentacle(p, o, h * 6.28 + 2.6, L * .7, -cu * .8, t * 1.2, h * 7., m, 3.24);
  }
}

void main(){
  K = uG / 36.;
  vec2 p = vMap / K;
  float t = uTime;
  float d = sdLab(p);
  if (d > 16.) discard;
  float dd = ragged(p, d, 10. * fit(30., .15)), mm = smoothstep(.6, -.6, dd), se = fit(8., .4);
  tf2(p + 23., t * .9, mm);
  tf(p, t, mm);
  // Bubbles swelling and bursting on the surface, over the tentacles.
  vec2 bc = floor(p / 9.); float bh = hash(bc + 31.);
  float bl = fract(t * .4 + bh);
  vec2 bo = (bc + .5 + .3 * (h22(bc + 2.) - .5)) * 9.;
  float br = 2.2 * smoothstep(0., .5, bl) * (1. - bl);
  over(vec3(.7, .5, .72), band(length(p - bo) - br, .5) * step(.86, bh) * .7 * mm);
  // Under the template's rim, which the tentacles used to pass beneath: faded by what the rim covers.
  col *= (1. - band(dd + 1.6 * se, 2.6 * se) * .8) * (1. - band(dd + 1.6 * se, 1. * se) * .9);
  // Tips rising just inside the line, lapping over it and sinking back, faded out before a third of a square. Only a
  // pixel a tip can reach walks the cells, each measuring the outline again.
  if (d > -34. && d < 12.){
    vec2 cE = floor(p / 30.);
    float mt = smoothstep(12., 8., d);
    for (int y = -uL1; y <= uL1; y++) for (int x = -uL1; x <= uL1; x++){
      vec2 ci = cE + vec2(float(x), float(y));
      float hh = hash(ci + 71.);
      if (hh < .25) continue;
      vec2 c0 = (ci + .5) * 30.;
      float s0 = sdLab(c0);
      if (abs(s0) > 9.) continue;
      vec2 nrm = nrmLab(c0), tg = vec2(nrm.y, -nrm.x);
      for (int k = 0; k < uL2; k++){
        float fk = float(k);
        vec2 root = c0 - nrm * (s0 + 5. + 2. * hash(ci + 3. + fk)) + tg * ((hash(ci + 5. + fk) - .5) * 6. + (fk - .5) * 14.);
        float L = 10. + 8. * (.5 + .5 * sin(t * .45 + hh * 17. + fk * 2.4));
        float cu = (hash(ci + 9. + fk) - .5) * 2.2 + .6 * sin(t * .55 + hh * 9. + fk);
        tentacle(p, root, atan(nrm.y, nrm.x) + (hash(ci + 4. + fk) - .5) * .7, L, cu, t, hh * 20. + fk * 5., mt, 4.2);
      }
    }
  }
  if (col.a <= .001) discard;
  gl_FragColor = col;
}`;
