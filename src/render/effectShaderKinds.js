'use strict';
// effectShaderKinds.js — what every effect program shares: the vertex cap, the vertex shader and the prefix every
// fragment program starts with (the distance to the shape, lab-pixel units on a 36px cell, sparkles), and the one-pass
// shader of Area ('ward': a bezel of edge lines, crawling ticks and glyphs), ported from
// `.claude/private/design/item-187/materials-lab-5.html`, mode 0, which the DM picked. The special layers in
// render/effectKinds/ add themselves to _FX_KIND_FRAG; every other look is the template's (effectTemplate.js).
//
// ⚠ THE LAB DREW IN PIXELS WITH A 36PX CELL. Every length is divided by k = uG/36 on the way in, so
// the look keeps its size against the map grid and the prototype's numbers stay as picked.

// The shader's vertex cap: the uniform array every ring is walked through, so it is the shader's
// number and the mesh builder reads it from here.
const MAX_FX_VERTS = 64;

const _FX_VERT = `
attribute vec2 aVertexPosition;
uniform mat3 projectionMatrix;
uniform mat3 translationMatrix;
varying vec2 vMap;
void main(){
  vMap = aVertexPosition;
  gl_Position = vec4((projectionMatrix * translationMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
}`;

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
// OUTER ring at the nearest outer edge. ⚠ EACH RING CLOSES AT ITS OWN FIRST POINT (uBreak), or the walk bridges the
// outline to a hole and back, which fills the hole in.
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

// The shape's outward normal at a point, for the layers that hang things off the line: from the nearest point of the
// outline, in one walk of it (every ring), so only for a cell a loop has already found near it. ⚠ ONE WALK: four, one per
// side of a finite difference, put ninety copies of the outline's loop into Web and the build stalled the window.
const _FX_NRM_LAB = `
vec2 nrmLab(vec2 c){
  vec2 q = c * K, near = q, ringStart = uVerts[0], vprev = uVerts[0];
  float best = 1e12, s = 1.;
  for (int i = 1; i <= ${MAX_FX_VERTS}; i++){
    bool last = i >= uCount || i == ${MAX_FX_VERTS};
    vec2 va = last ? ringStart : uVerts[i];
    bool brk = !last && uBreak[i] > .5;
    vec2 b = brk ? ringStart : va, e = b - vprev, w = q - vprev;
    float tt = clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.), dd = length(w - e * tt);
    if (dd < best){ best = dd; near = vprev + e * tt; }
    bool c1 = q.y >= vprev.y, c2 = q.y < b.y, c3 = e.x * w.y > e.y * w.x;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    if (last) break;
    if (brk) ringStart = va;
    vprev = va;
  }
  vec2 v = q - near;
  return dot(v, v) > 1e-8 ? normalize(v) * s : vec2(0., -1.);
}
`;

// The fragment source of each kind that is not the template's: Area, Web and the special layers.
const _FX_KIND_FRAG = { ward: _FX_FRAG_WARD };
// A kind's pre-pass source, for a kind whose draw reads a table the pre-pass writes each frame (effects.js).
const _FX_PRE_FRAG = {};
