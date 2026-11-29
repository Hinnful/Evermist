'use strict';
// effectShaderKinds.js — the one-pass fragment shaders of the effects that are not flames: 'ward'
// (Area: a bezel of edge lines, crawling ticks and glyphs) and 'rough' (Difficult terrain: mud with heaving
// relief, crawling shadow pools, cracks that heave with it and a black rim). Ported from `.claude/private/design/item-187/materials-lab-5.html`,
// modes 0 and 3, which the DM picked. The shared prefix here also serves the kinds in render/effectKinds/,
// one file each, which add themselves to _FX_KIND_FRAG.
//
// ⚠ THE LAB DREW IN PIXELS WITH A 36PX CELL. Every length is divided by k = uG/36 on the way in, so
// the look keeps its size against the map grid and the prototype's numbers stay as picked.

const _FX_KIND_COMMON = `
precision highp float;
varying vec2 vMap;
uniform vec2 uVerts[${MAX_FX_VERTS}];
uniform float uBreak[${MAX_FX_VERTS}];
uniform int uCount;
uniform float uTime, uG, uPerim;
uniform vec3 uTint;
uniform vec2 uHub;
uniform float uInR;

// ⚠ The hash wraps its input and keeps small constants, or the noise splits into seams on some GPUs (playerFogShader.js).
float hash(vec2 p){ vec3 p3 = fract(vec3(mod(p, 289.).xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*noise(p); p = mat2(.8,-.6,.6,.8)*p*2.03; a *= .5; } return s; }

// One edge of the shape: nearest distance, the crossing-parity flip, and the arc length along the outer ring.
void segStep(vec2 p, vec2 a, vec2 b, bool outer, inout float best, inout float s, inout float bestO, inout float per, inout float acc){
  vec2 e = b - a, w = p - a; float len = length(e);
  float t = clamp(dot(w, e) / max(len * len, 1e-6), 0., 1.);
  float dd = length(w - e * t);
  best = min(best, dd);
  if (outer){
    if (dd < bestO){ bestO = dd; per = acc + t * len; }
    acc += len;
  }
  bool c1 = p.y >= a.y, c2 = p.y < b.y, c3 = e.x*w.y > e.y*w.x;
  if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
}
// Signed distance to the shape (negative inside) over every ring, and 'per', the arc length along the
// OUTER ring at the nearest outer edge. ⚠ EACH RING CLOSES AT ITS OWN FIRST POINT (uBreak), as in effectShader.js.
float sdPolyP(vec2 p, out float per){
  float best = 1e12, s = 1., bestO = 1e12, acc = 0.; per = 0.;
  bool outer = true;
  vec2 ringStart = uVerts[0], vprev = uVerts[0];
  for (int i = 1; i < ${MAX_FX_VERTS}; i++){
    if (i >= uCount) break;
    vec2 va = uVerts[i];
    if (uBreak[i] > .5){ segStep(p, vprev, ringStart, outer, best, s, bestO, per, acc); outer = false; ringStart = va; }
    else segStep(p, vprev, va, outer, best, s, bestO, per, acc);
    vprev = va;
  }
  segStep(p, vprev, ringStart, outer, best, s, bestO, per, acc);
  return s * best;
}

vec4 col = vec4(0.);
void over(vec3 c, float a){ a = clamp(a, 0., 1.); col = col*(1.-a) + vec4(c*a, a); }
float band(float x, float w){ return 1. - smoothstep(w - .7, w + .7, abs(x)); }
float segD(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa = p - a, ba = b - a; h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.); return length(pa - ba*h); }

// The lab's own units: K map units to one lab pixel, set by main. sdLab and per are in lab pixels.
float K = 1.;
float sdLab(vec2 p, out float per){ float d = sdPolyP(p * K, per) / K; per /= K; return d; }
float sdLab(vec2 p){ float q; return sdLab(p, q); }
// The shape's depth at its deepest (uInR, effects.js) over ref lab pixels, never below lo: a look scales its edge
// work by it, or a 1 ft wall or ring shows nothing but its rim.
float fit(float ref, float lo){ return clamp(uInR / K / ref, lo, 1.); }
vec2 h22(vec2 p){ return vec2(hash(p), hash(p + 17.3)); }

// The cloud kinds' shared parts, from item-294's board.
float sN(vec2 q){ return noise(q) * .6 + noise(q * 2.03 + 3.) * .28 + noise(q * 4.1 + 7.) * .12; }
// How far a drift whose direction turns slowly has carried by t: the integral of (cos .05t, sin .05t).
// ⚠ Never a turning direction times t: that speeds up with the clock, which on the TV reaches hours.
vec2 drift(float t){ float a = t * .05; return vec2(sin(a), 1. - cos(a)) / .05; }
// Faint patches riding pp: each cell may hold one, opening and closing on its own timer. 0 none, 1 open.
float cellsF(vec2 pp, float t, float size, float keep, float rmax, float soft){
  vec2 i = floor(pp / size); float o = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 c = i + vec2(float(x), float(y));
    float h = hash(c + 7.);
    if (h < keep) continue;
    vec2 ce = (c + .25 + .5 * h22(c + 3.)) * size;
    float life = sin(t * .12 + h * 40.);
    float r = rmax * smoothstep(0., .6, life);
    if (r < 1.) continue;
    vec2 v = pp - ce;
    float dist = length(v) + (sN(v * .03 + c * 5. + t * .1) - .5) * rmax * .45;
    o = max(o, smoothstep(r, r - soft, dist));
  }
  return o;
}
float star(vec2 r, float s){ float a = exp(-abs(r.x)*1.1/s) * exp(-r.y*r.y/(.6*s)); float b = exp(-abs(r.y)*1.1/s) * exp(-r.x*r.x/(.6*s));
  return max(a, b) + exp(-dot(r, r)/(2.*s)); }
float sparkle(vec2 p, float t, float cell, float rate){
  vec2 c = floor(p / cell); float h = hash(c);
  vec2 sp = (c + .2 + .6*vec2(hash(c + 1.), hash(c + 2.))) * cell;
  float tw = pow(max(0., sin(t*1.6 + h*40.)), 14.) * step(1. - rate, h);
  return star(p - sp, 1.) * tw;
}

// A glowing line with a dark line under it, so it reads on snow and on stone alike.
void edgeLine(float x, float w, float a, vec3 c){
  over(vec3(.02, .03, .07), band(x, w + 1.) * .45 * a);
  over(c, band(x, w) * a);
  over(c, exp(-x * x / 18.) * .22 * a);
}
`;

const _FX_FRAG_WARD = _FX_KIND_COMMON + `
// One small glyph in an 11x7 cell, picked by the cell index.
float glyphD(vec2 q, float ci){
  float h1 = hash(vec2(ci, 1.)), h2 = hash(vec2(ci, 2.)), h3 = hash(vec2(ci, 3.)), h4 = hash(vec2(ci, 4.));
  float hh, gd = 9.;
  if (h1 > .3) gd = min(gd, segD(q, vec2(2. + h2 * 6., .5), vec2(2. + h2 * 6., 6.5), hh));
  else gd = min(gd, abs(length(q - vec2(5.5, 3.5)) - 2.5));
  if (h3 > .5) gd = min(gd, segD(q, vec2(1.5, h3 > .75 ? .5 : 6.5), vec2(9., h3 > .75 ? 6.5 : .5), hh));
  if (h4 > .55) gd = min(gd, segD(q, vec2(2.5, h2 > .5 ? .5 : 6.5), vec2(8.5, h2 > .5 ? .5 : 6.5), hh));
  return gd;
}

void main(){
  float k = uG / 36.;
  vec2 p = vMap / k;
  float t = uTime;
  float per;
  float d = sdPolyP(vMap, per) / k;
  per /= k;
  if (d > 6.) discard;
  float perim = uPerim / k;
  float inside = smoothstep(.6, -.6, d);
  float depth = -d;
  vec3 tint = uTint;

  over(tint, .05 * inside);
  edgeLine(d + 1.5, .9, 1., tint);
  edgeLine(d + 11., .5, .55, tint);
  float P = perim / max(floor(perim / 9.), 1.), u = per - t * 4.;
  float idx = floor(u / P), f = fract(u / P), slot = mod(idx, 6.);
  if (slot < .5){
    vec2 q = vec2((f * P - P * .5) * 1.25 + 5.5, depth - 3.2);
    float sh = .35 + .65 * pow(.5 + .5 * sin(u * .035 - t * 1.2), 3.);
    over(tint, band(glyphD(q, idx), .55) * step(-1., q.y) * step(q.y, 8.) * sh);
  } else if (slot > 1.5 && slot < 4.5){
    float lo = slot > 2.5 && slot < 3.5 ? 8.5 : 7.;
    float zone = smoothstep(2.4, 3.2, depth) * (1. - smoothstep(lo - .4, lo + .4, depth));
    over(tint, band((f - .5) * P, .45) * zone * .65);
  }
  if (col.a <= .001) discard;
  gl_FragColor = col;
}`;

const _FX_FRAG_ROUGH = _FX_KIND_COMMON + `
float ragged(vec2 p, float d, float amp){ return d + (fbm(p * .05 + 7.) - .5) * amp; }
float crackD(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(float(x), float(y));
    float d = length(g + .5 + .76 * (h22(i + g) - .5) - f); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return d2 - d1; }
void relief(vec2 p, float t, vec2 off, float la, float m, float kk){
  vec2 lp = p + off;
  float h0 = fbm(lp * .035), hx = fbm((lp + vec2(1., 0.)) * .035), hy = fbm((lp + vec2(0., 1.)) * .035);
  vec3 nrm = normalize(vec3((h0 - hx) * 30., (h0 - hy) * 30., 1.));
  float lit = dot(nrm, normalize(vec3(cos(la), sin(la), .9)));
  over(vec3(.04, .03, .03), (.06 + smoothstep(.93, .7, lit) * .38) * 1.5 * m * kk);
  over(vec3(.95, .82, .6), smoothstep(.95, 1., lit) * .6 * m * kk);
}

void main(){
  float k = uG / 36.;
  vec2 p = vMap / k;
  float t = uTime;
  float per;
  float d = sdPolyP(vMap, per) / k;
  if (d > 12.) discard;
  K = k;
  float se = fit(8., .4);
  float dd = ragged(p, d, 12. * fit(30., .15)); float m = smoothstep(.6, -.6, dd);
  vec3 shade = vec3(.03, .02, .03), sand = vec3(.95, .82, .6);
  // ⚠ LOUD ON PURPOSE: a TV crushes contrast and colour, and the faint first look vanished there.
  over(vec3(.42, .3, .17), .42 * m);
  vec2 off = vec2(fbm(p * .01 + t * .12), fbm(p * .01 + 5. - t * .1)) * 16.;
  relief(p, t, off, 2.3, m, .9);
  vec2 wq = p * .014 + vec2(fbm(p * .008 + t * .07), fbm(p * .008 + 3. - t * .06)) * 1.8;
  float n = fbm(wq + vec2(t * .03, 0.));
  over(shade, smoothstep(.5, .42, n) * .6 * m);
  over(shade, smoothstep(.42, .34, n) * .3 * m);
  // The cracks ride the relief's own offset, so they heave with the lumps under them.
  vec2 cp = p + off;
  float cr = crackD(cp / 28. + (vec2(fbm(cp * .03), fbm(cp * .03 + 4.)) - .5) * .5) * 28.;
  float cz = smoothstep(.37, .57, fbm(cp * .02 + 9.)) * m * smoothstep(-2., -8., dd);
  over(vec3(.02, .015, .01), band(cr, 1.3) * .85 * cz);
  over(sand, band(cr - 2.2, .5) * .35 * cz);
  over(vec3(0.), band(dd + 1.6 * se, 1.9 * se) * .95);
  if (col.a <= .001) discard;
  gl_FragColor = col;
}`;

// The fragment source each non-flame kind draws with; a flame draws the two passes in effectShader.js.
const _FX_KIND_FRAG = { ward: _FX_FRAG_WARD, rough: _FX_FRAG_ROUGH };
// A kind's pre-pass source, for a kind whose draw reads a table the pre-pass writes each frame (effects.js).
const _FX_PRE_FRAG = {};
