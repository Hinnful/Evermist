'use strict';
// thorns.js — Thorns, the 'thorns' kind: dense thorny bushes rooted inside the shape on dry ground, and a winding
// thorny hedge laid along its outer ring. Ported from item 294's board 10 (`thornA`) with dry ground and the
// stronger motion fixed on, in lab pixels on a 36px cell (effectShaderKinds.js).

_FX_KIND_FRAG.thorns = _FX_KIND_COMMON + `
float wrapA(float x){ return mod(x + 3.14159, 6.28318) - 3.14159; }
const float uDry = 1., uMove = 3.;
void soil(vec2 p, float m, vec3 base, float a){
  over(base, a * m);
  float h0 = fbm(p * .09), hx = fbm((p + vec2(1., 0.)) * .09), hy = fbm((p + vec2(0., 1.)) * .09);
  float lit = dot(normalize(vec3((h0 - hx) * 12., (h0 - hy) * 12., 1.)), normalize(vec3(-.6, -.7, .8)));
  over(vec3(0.), smoothstep(.8, .5, lit) * .35 * m);
  over(base * 2.4 + .05, smoothstep(.88, 1., lit) * .35 * m);
}
// Dry ground: dark soil, dry patches and leaf litter.
void undergrowth(vec2 p, float m){
  soil(p, m, vec3(.1, .09, .05), .8);
  float g = fbm(p * .04 + 3.);
  over(mix(vec3(.13, .16, .07), vec3(.16, .11, .06), uDry), smoothstep(.45, .62, g) * .7 * m);
  over(mix(vec3(.21, .24, .1), vec3(.26, .18, .09), uDry), smoothstep(.6, .72, g) * .45 * m);
  vec2 lc = floor(p / 5.); float lh = hash(lc + 12.);
  vec2 lq = p - (lc + .5 + .4 * (h22(lc) - .5)) * 5.; float la = lh * 6.28;
  vec2 lr = vec2(dot(lq, vec2(cos(la), sin(la))), dot(lq, vec2(-sin(la), cos(la))));
  float leaf = smoothstep(1., .4, length(lr * vec2(.55, 1.2))) * step(.6, lh);
  over(mix(vec3(.3, .21, .1), mix(vec3(.3, .31, .13), vec3(.38, .26, .12), uDry), hash(lc + 5.)), leaf * .8 * m);
}

// A stem is a walk: n straight steps, each turning a little from the last.
// kink = a sharp random turn at each node (wood), wave = a smooth slow turn (vine), steer pulls toward the goal.
// Its tip sways by a pixel or two, slowly. b1 returns the node two thirds along to branch from.
struct Hit { float d; float al; float u; float len; float tot; vec2 s0; vec2 s1; float ta; float tf; float tc; };
// The next walk's width and thorns, set by spec() before it.
float gW0 = 2., gTaper = .85, gSp = 4.5, gTl = 4.4;
void spec(float w0, float taper, float sp, float tl){ gW0 = w0; gTaper = taper; gSp = sp; gTl = tl; }
float stemW(float al, float tot, float seed){
  return gW0 * (1. - gTaper * clamp(al / tot, 0., 1.)) * (.8 + .4 * noise(vec2(al * .05, seed * 2.))) * (.45 + .55 * smoothstep(0., 10., al));
}
// Every thorn whose root lies on this piece A-B-C, drawn whole in its own frame, so no thorn is cut where
// the next piece of the cane takes over.
void thornsOn(vec2 p, vec2 A, vec2 B, vec2 C, float acc, float L, float tot, float seed, inout Hit h){
  float k0 = floor(acc / gSp) - 1.;
  for (int j = 0; j < 5; j++){
    float k = k0 + float(j);
    float ca = (k + .5) * gSp + (hash(vec2(k, seed + 3.)) - .5) * gSp * .4;
    if (ca < acc || ca >= acc + L || ca < 1.5 || ca > tot * .92 || hash(vec2(k, seed)) < .3) continue;
    float s = (ca - acc) / L;
    vec2 pt = mix(mix(A, B, s), mix(B, C, s), s), tg = normalize(2. * (1. - s) * (B - A) + 2. * s * (C - B) + 1e-5), nr = vec2(-tg.y, tg.x);
    float side = hash(vec2(k, seed + 7.)) > .5 ? 1. : -1.;
    float Lt = gTl * (1. - .4 * clamp(ca / tot, 0., 1.)) * (.6 + .6 * hash(vec2(k, seed + 1.)));
    vec2 q = p - pt; float fu = dot(q, tg), bv = dot(q, nr) * side - stemW(ca, tot, seed) + .3;
    if (abs(fu) > Lt + 4. || bv < -2. || bv > Lt + 2.) continue;
    float tri = abs(fu + bv * .55 + bv * bv * .07) - (1. - bv / Lt) * 1.3;
    h.ta = max(h.ta, step(-.6, bv) * step(bv, Lt + .7) * smoothstep(.45, -.45, tri - .6));
    float fa = step(0., bv) * step(bv, Lt) * smoothstep(.45, -.45, tri);
    if (fa > h.tf){ h.tf = fa; h.tc = smoothstep(0., Lt, bv); }
  }
}
void sub(vec2 p, vec2 a, vec2 b, float acc, float tot, inout Hit h){
  float hh; float dd = segD(p, a, b, hh);
  if (dd < h.d){ float L = max(length(b - a), 1e-3); h.d = dd; h.s0 = a; h.s1 = b;
    h.al = acc + dot(p - a, b - a) / L; h.u = clamp(h.al / tot, 0., 1.); }
}
float dot2(vec2 v){ return dot(v, v); }
// Exact distance to a quadratic curve A-B-C, and where on it (tt): the curve has no straight pieces to show.
float sdBez(vec2 pos, vec2 A, vec2 B, vec2 C, out float tt){
  vec2 a = B - A, b = A - 2. * B + C, c = a * 2., d = A - pos;
  float kk = 1. / dot(b, b), kx = kk * dot(a, b), ky = kk * (2. * dot(a, a) + dot(d, b)) / 3., kz = kk * dot(d, a);
  float pp = ky - kx * kx, p3 = pp * pp * pp, q = kx * (2. * kx * kx - 3. * ky) + kz, h = q * q + 4. * p3, res;
  if (h >= 0.){ h = sqrt(h); vec2 x = (vec2(h, -h) - q) / 2.; vec2 uv = sign(x) * pow(abs(x), vec2(1. / 3.));
    tt = clamp(uv.x + uv.y - kx, 0., 1.); res = dot2(d + (c + b * tt) * tt); }
  else { float z = sqrt(-pp), vv = acos(q / (pp * z * 2.)) / 3., mm = cos(vv), nn = sin(vv) * 1.732050808;
    vec3 ts = clamp(vec3(mm + mm, -nn - mm, nn - mm) * z - kx, 0., 1.);
    float r1 = dot2(d + (c + b * ts.x) * ts.x), r2 = dot2(d + (c + b * ts.y) * ts.y);
    if (r1 < r2){ res = r1; tt = ts.x; } else { res = r2; tt = ts.y; } }
  return sqrt(res);
}
void bez(vec2 p, vec2 A, vec2 B, vec2 C, float acc, float tot, float L, inout Hit h){
  vec2 bb = A - 2. * B + C;
  if (dot(bb, bb) < .01){ sub(p, A, C, acc, tot, h); return; }
  float tt; float dd = sdBez(p, A, B, C, tt);
  if (dd < h.d){
    vec2 pt = mix(mix(A, B, tt), mix(B, C, tt), tt), tg = normalize(2. * (1. - tt) * (B - A) + 2. * tt * (C - B) + 1e-5);
    h.d = dd; h.s0 = pt - tg * 4.; h.s1 = pt + tg * 4.; h.al = acc + tt * L; h.u = clamp(h.al / tot, 0., 1.);
  }
}
// The walk's nodes are joined by smooth curves (each corner rounded by a quadratic through the two midpoints),
// so a cane never shows a straight run or a hard corner.
Hit walk(vec2 p, vec2 q, vec2 goal, int n, float sl, float kink, float wave, float steer, float seed, float t,
         out vec2 b1, out float ba1){
  Hit h; h.d = 1e9; h.al = 0.; h.u = 0.; h.len = float(n) * sl; h.tot = h.len; h.s0 = q; h.s1 = q + vec2(1., 0.); h.ta = 0.; h.tf = 0.; h.tc = 0.;
  b1 = q; ba1 = 0.;
  float tot = float(n) * sl;
  float a = atan(goal.y - q.y, goal.x - q.x) + (hash(vec2(seed, 9.)) - .5) * .9;
  float acc = 0.; vec2 m0 = q;
  // ⚠ ONE CALL OF bez AND thornsOn, the ends included: the compiler inlines every call site, and three of them cost
  // Thorns seconds of compile on the first launch after an update. An end is a straight piece, its middle node half way.
  for (int i = 0; i < 25; i++){
    if (i > n) break;
    vec2 A, B, C; float L;
    if (i == n){ A = m0; B = (m0 + q) * .5; C = q; L = length(q - m0); }
    else {
      float fi = float(i);
      float tg = atan(goal.y - q.y, goal.x - q.x);
      a += kink * (hash(vec2(seed, fi)) - .5) + wave * (noise(vec2(seed * 3.1, fi * .5)) - .5) * 2.
         + steer * wrapA(tg - a) + .012 * uMove * sin(t * .45 + seed + fi * .9);
      vec2 nq = q + sl * vec2(cos(a), sin(a)), m1 = (q + nq) * .5;
      if (i == 0){ A = q; B = (q + m1) * .5; C = m1; L = length(m1 - q); }
      else { A = m0; B = q; C = m1; L = (2. * length(m1 - m0) + length(q - m0) + length(m1 - q)) / 3.; }
      if (i == (2 * n) / 3){ b1 = (m0 + 2. * q + m1) * .25; ba1 = a; }
      m0 = m1; q = nq;
    }
    bez(p, A, B, C, acc, tot, L, h); thornsOn(p, A, B, C, acc, L, tot, seed, h); acc += L;
  }
  h.len = acc;
  return h;
}
// Draws a walked stem: a soft shadow, thorns every sp px on alternating sides, a woody body with grain along it.
void stem(vec2 p, Hit h, float w0, float taper, float sp, float tl, vec3 lo, vec3 hi, float seed, float m){
  if (h.d > w0 * 2. + 10.) return;
  float w = stemW(h.al, h.tot, seed);
  vec2 tg = normalize(h.s1 - h.s0), nr = vec2(-tg.y, tg.x);
  float v = dot(p - h.s0, nr);
  float hs; float sd = segD(p - vec2(1.3, 1.8), h.s0, h.s1, hs);
  over(vec3(0.), smoothstep(w + 2.2, w, sd) * .45 * m);
  over(vec3(.04, .03, .015), h.ta * m);
  over(mix(vec3(.36, .2, .12), vec3(.86, .78, .6), h.tc), h.tf * m);
  float rnd = clamp(v / max(w, .3), -1., 1.);
  float lit = clamp(rnd * dot(nr, vec2(-.65, -.76)) * 1.6, -1., 1.);
  vec3 c0 = mix(hi, lo, smoothstep(-.9, .9, lit));
  c0 *= .75 + .45 * noise(vec2(h.al * .06 + seed * 5., rnd * 2.5 + seed));
  c0 = mix(c0, hi * 1.25, smoothstep(-.45, -.8, lit) * .4);
  over(vec3(.03, .02, .01), smoothstep(w + 1., w + .1, h.d) * m);
  over(c0, smoothstep(w + .5, w - .5, h.d) * m);
}

// Two points on the outline at arc lengths sA and sB (lab px), their tangents, and which side is inside, in one walk.
void perimPt2(float sA, float sB, out vec2 rA, out vec2 tA, out vec2 rB, out vec2 tB, out float orient){
  vec2 first = uVerts[0] / K, a = first; float acc = 0., area = 0.; rA = first; rB = first; tA = vec2(1., 0.); tB = tA;
  bool fA = false, fB = false;
  for (int i = 1; i < 65; i++){
    vec2 b = first;
    if (i < 64){ if (i < uCount) b = uVerts[i] / K; }
    float L = length(b - a), il = 1. / max(L, 1e-3);
    if (!fA && acc + L >= sA){ rA = mix(a, b, clamp((sA - acc) * il, 0., 1.)); tA = (b - a) * il; fA = true; }
    if (!fB && acc + L >= sB){ rB = mix(a, b, clamp((sB - acc) * il, 0., 1.)); tB = (b - a) * il; fB = true; }
    area += a.x * b.y - b.x * a.y; acc += L; a = b;
    if (i >= uCount) break;
  }
  orient = sign(area);
}
// One hedge cane between two points on the outline, laid just inside it, winding along it with whole thorns.
void hedgeCane(vec2 p, float P, float s0, float s1, float inset, float w, float seed, float t){
  vec2 a, g, t0, t1; float or0;
  perimPt2(mod(s0, P), mod(s1, P), a, t0, g, t1, or0);
  vec2 in0 = vec2(-t0.y, t0.x) * or0, in1 = vec2(-t1.y, t1.x) * or0;
  a += in0 * inset; g += in1 * (inset + 2. * hash(vec2(seed, 4.)));
  float len = length(g - a);
  if (length(p - a) > len + 24.) return;
  vec2 d1; float x1;
  spec(w, .5, 4.2, 4.8);
  Hit h = walk(p, a, g, 6, len / 6. * 1.1, .4, .28, .38, seed, t, d1, x1);
  stem(p, h, w, .5, 0., 0., vec3(.09, .05, .03), vec3(.56, .4, .25), seed, 1.);
}
// Hedge canes overlap by half their length around the whole outline, two layers.
void hedge(vec2 p, float per, float d, float t){
  if (d < -26.) return;
  float P = uPerim / K, sp = P / max(floor(P / 30.), 3.), i0 = floor(per / sp);
  for (int k = 0; k < 8; k++){
    bool top = k >= 4;
    float i = i0 + float(k - (top ? 4 : 0) - 2), o = top ? .5 : 0.;
    hedgeCane(p, P, (i + o) * sp, (i + o) * sp + (top ? 1.5 : 1.6) * sp, top ? 1. : 3.5, top ? 1.9 : 2.4, mod(i, P / sp) + (top ? 60. : 1.), t);
  }
}

void main(){
  K = uG / 36.;
  vec2 p = vMap / K;
  float t = uTime;
  float per; float d = sdLab(p, per);
  if (d > 26.) discard;
  float m = smoothstep(.7, -.7, d);
  vec2 b1; float ba1;

  undergrowth(p, m);
  { vec2 cc = floor(p / 34.);
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++){
      vec2 ci = cc + vec2(float(x), float(y));
      vec2 o = (ci + .5 + .6 * (h22(ci + 4.) - .5)) * 34.;
      if (length(p - o) > 54.) continue;
      float po, bpd = sdLab(o, po);
      if (bpd > -2.) continue;
      vec2 bn = vec2(0.);
      if (bpd > -60.){ float q1, q2; bn = normalize(vec2(sdLab(o + vec2(1., 0.), q1) - bpd, sdLab(o + vec2(0., 1.), q2) - bpd) + 1e-5); }
    { vec2 bo = o; float bs = hash(ci) * 100.;
      float lean = hash(vec2(bs, 9.)) * 6.28 + .08 * uMove * sin(t * .4 + bs);
      over(vec3(0.), smoothstep(10., 2., length(p - bo)) * .5 * m);
      for (int j = 0; j < 6; j++){
        float fj = float(j), s = bs * 7.3 + fj * 13.;
        float an = lean + (fj - 2.5) * 0.70 + (hash(vec2(s, 1.)) - .5) * .7;
        vec2 dir = vec2(cos(an), sin(an));
        float L = 18. + 16. * hash(vec2(s, 2.));
        float out1 = max(dot(dir, bn), 0.);
        if (bpd + out1 * L * 1.2 > 3.) L = max(5., (3. - bpd) / max(out1, .05) / 1.2);
        vec2 st = bo + dir * 2.;
        vec2 ws = st, wg = st + dir * L; float wsl = L / 6. * 1.1, ww = 2.4, wseed = s;
        for (int q = 0; q < 2; q++){
          bool fork = q == 1;
          if (fork){
            float fa = ba1 + (hash(vec2(s, 3.)) > .5 ? .7 : -.7);
            vec2 fd = vec2(cos(fa), sin(fa));
            float Lf = L * .45, fo = bpd + dot(b1 - bo, bn);
            if (fo + max(dot(fd, bn), 0.) * Lf * 1.2 > 3.) Lf = max(3., (3. - fo) / max(dot(fd, bn), .05) / 1.2);
            ws = b1; wg = b1 + fd * Lf; wsl = Lf / 4. * 1.1; ww = 1.32; wseed = s + 5.;
          }
          spec(ww, .85, fork ? 4. : 4.5, fork ? 3.6 : 4.4);
          vec2 o1; float oa1;
          Hit h = walk(p, ws, wg, fork ? 4 : 6, wsl, .7, .25, .04, wseed, t, o1, oa1);
          if (!fork){ b1 = o1; ba1 = oa1; }
          stem(p, h, ww, .85, 0., 0., vec3(.09, .05, .03), vec3(.56, .4, .25), wseed, 1.);
        }
      }
    }
    } }
  over(vec3(0.), band(d + .5, 1.4) * .5);
  hedge(p, per, d, t);

  if (col.a <= .001) discard;
  gl_FragColor = col;
}`;
