'use strict';
// effectFlame.js — the effect template's flame step: Fire's flames, the two passes it used to draw with in one. Its
// GLSL is spliced into the template's source (effectTemplate.js), which compiles it as the 'template-flame' program.
// Data only.

// The light it paints (the burning border, toon flames, drifting sparks, a glow past the edge) is laid first and the
// smoke, steam and char over it, as the two passes were blended; every colour and amount comes from the material's look.
const _FXT_FLAME = `
uniform float uHeight, uSpeed, uAlong, uDiss, uWarm;
uniform vec3 uRamp[6];
uniform float uFill, uSmoke, uSteam, uToon, uCore, uSpill, uFlicker, uScorch, uDrift;
uniform vec2 uCentroid;
uniform vec3 uSparkCol, uSmokeCol, uSteamCol;
uniform float uToonSoft, uToonOut, uBgTong;   // soft toon tones, their reach past the outline in cells, tongues behind them
float fF(vec2 q){ return oct(q, 4); }
vec3 fireRamp(float t){
  t = clamp(t, 0., 1.);
  vec3 c = mix(uRamp[0], uRamp[1], smoothstep(0.0, 0.22, t));
  c = mix(c, uRamp[2], smoothstep(0.18, 0.5, t));
  c = mix(c, uRamp[3], smoothstep(0.5, 0.78, t));
  return mix(c, mix(uRamp[4], uRamp[5], uWarm), smoothstep(0.78, 1.0, t));
}
// The toon flames' field. ⚠ THE SWAY IS A NOISE FIELD, NEVER A SINE OF HEIGHT OR TIME ALONE, and THE CLUMPS LOWER THE
// THRESHOLD, NEVER GATE IT: gated, a small zone stood empty for seconds whenever the clumps' gap drifted over it.
float toonField(vec2 p){
  float t = uTime*uSpeed;
  vec2 q = vec2(p.x/(uG*0.6), p.y/(uG*1.15));
  q.y += t*1.2;
  q.x += (nz(vec2(q.x*0.7, q.y*0.35 - t*0.5)) - 0.5)*0.9;
  float f = fF(q + vec2(0.0, fF(q*0.5 + 3.0 + t*0.6)*1.4));
  float cn = max(nq0.x, nq0.y);
  float th = 0.60 - 0.16*smoothstep(0.4, 0.75, cn);
  return smoothstep(th, th + 0.38, f);
}
void overR(inout vec4 dst, vec3 c, float a){ a = clamp(a, 0.0, 1.0); dst.rgb = c*a + dst.rgb*(1.0 - a); dst.a = a + dst.a*(1.0 - a); }
// The ground under the flames, in lab pixels, premultiplied: a mottled scorched body, then the rising sparks and the
// still rim on its dark band, every amount the record's template steps (fill, light, soot, rim, live).
vec4 fireGround(vec2 p, float d){
  float t = uTime * uTmul, dd = d, se = fit(8., .4), rs = mix(1., se, uRimSe);
  if (uEdgeAmp > 0.) dd += (oct(p * uEdgeF + uEdgeO, uEdgeSet) - .5) * uEdgeAmp * fit(uEdgeFit.x, uEdgeFit.y);
  float m = smoothstep(uM.x, uM.y, dd);
  if (uFillA > 0.){
    float h = oct(p * uRelF, 0), hx = oct((p + vec2(1., 0.)) * uRelF, 0), hy = oct((p + vec2(0., 1.)) * uRelF, 0);
    float lit = dot(normalize(vec3((h - hx) * uNrmS, (h - hy) * uNrmS, 1.)), uLDir);
    over(mix(uFillC, uFillC2, smoothstep(uFillE.x, uFillE.y, h)), m * uFillA);
    over(uShC, smoothstep(uShE.x, uShE.y, lit) * uShA1 * m);
    over(uHiC, smoothstep(uHiE.x, uHiE.y, lit) * uHiA * m);
    over(uPgC1, smoothstep(uPgE1.x, uPgE1.y, oct(mat2(uPgM.xy, uPgM.zw) * p + uPgO, 0)) * uPgA1 * m);
  }
  if (uMoteA > 0.) over(uMoteC, motes(p, d, t) * uMoteA);
  over(uRimDC, band(dd + uRimDO * rs, uRimDW * rs) * uRimDA);
  over(uRimC, band(dd + uRimO * rs, uRimW * rs) * uRimA);
  return col;
}

void flame(vec2 p, float d, vec2 seed){
  vec2 n = normalize((p - seed) + 1e-5) * (d < 0. ? -1. : 1.);
  float inward = -d;
  requests(p, p / uG, seed * uAlong, seed / uG, seed, uTime);
  vec4 Lt = vec4(0.);
  if (d <= (uSpill > 0.001 ? uG*0.8 : 1.5)){
    float inside = smoothstep(1.5, -2.0, d);
    float fl = mix(1.0, 0.78 + 0.4*nq1.z, uFlicker);
    vec3 acc = vec3(0.0);
    if (uSpill > 0.001 && d > 0.0){ float sp = smoothstep(uG*0.8, 0.0, d); acc += uSpill * sp*sp * fl * fireRamp(0.55) * 0.55; }
    acc += inside * uFill * (0.45 + 0.55*clamp(1.0 - inward/(uHeight*3.0), 0.0, 1.0)) * fireRamp(0.5);
    if (uBgTong > 0.001 && inside > 0.01){
      // The same flames as in front, larger, slower to read and a step cooler: behind them, not beside them.
      float tb = toonField(p * 0.62 + vec2(37.0, 11.0)), ab = mix(0.025, 0.14, uToonSoft);
      vec3 cb = mix(vec3(0.0), fireRamp(0.3) * 0.5, smoothstep(0.12 - ab, 0.12 + ab, tb));
      cb = mix(cb, fireRamp(0.48) * 0.6, smoothstep(0.40 - ab, 0.40 + ab, tb));
      cb = mix(cb, fireRamp(0.66) * 0.7, smoothstep(0.68 - ab, 0.68 + ab, tb));
      acc += uBgTong * inside * cb * fl;
    }
    // The toon flames may lick a little past the outline; the outline and the rim stay put.
    float tIn = uToonOut > 0.0 ? smoothstep(uG * uToonOut, -2.0, d) : inside;
    if (uToon > 0.001 && tIn > 0.01){
      float tf = toonField(p), aa = mix(0.025, 0.14, uToonSoft);
      vec3 c = mix(vec3(0.0), fireRamp(0.42)*0.55, smoothstep(0.12 - aa, 0.12 + aa, tf));
      c = mix(c, fireRamp(0.695)*0.775, smoothstep(0.40 - aa, 0.40 + aa, tf));
      c = mix(c, fireRamp(0.97), smoothstep(0.68 - aa, 0.68 + aa, tf));
      acc += uToon * tIn * c * fl * 1.2;
    }
    // The flaming border: tongues licking inward, tips dissolving into embers.
    float hf = (0.30 + 0.95*nq0.z) * (0.70 + 0.55*nq0.w);
    float k = inward / max(3.0, uHeight*hf);
    float inten = (1.0 - k) * smoothstep(-1.0, 1.5, inward);
    inten -= smoothstep(0.25, 1.0, k) * fF(p*0.02 - n*uTime*uSpeed*1.6) * uDiss;
    inten = clamp(inten, 0.0, 1.0);
    inten *= smoothstep(0.03, 0.16, inten);
    inten *= inten;
    acc += fireRamp(inten) * inten * fl;
    if (uCore > 0.001){
      float cf = 0.25 + 0.9*nq1.x;
      float ci = clamp(1.0 - inward / max(2.0, uHeight*0.45*cf), 0.0, 1.0) * smoothstep(-1.0, 1.0, inward);
      ci *= ci*ci;
      acc += uCore * fireRamp(0.75 + 0.25*ci) * ci * fl;
    }
    // Drift sparks. ⚠ EACH PIXEL WALKS THE CELLS BELOW IT TOO, or a spark climbing out of its cell is cut off at its top.
    if (uDrift > 0.001){
      float soft = smoothstep(uG*0.6, -2.0, d);
      for (int L = 0; L < uL2; L++){
        float CS = uG*(L==0 ? 0.45 : 0.32);
        vec2 base0 = floor(p/CS + float(L)*0.5);
        for (int j = 0; j < 4; j++){
          if (j > uL3) break;
          vec2 cell = base0 + vec2(0.0, float(j));
          float c1 = hs(cell + float(L)*4.1), c2 = hs(cell + 7.7), c3 = hs(cell + 2.9);
          float age = fract(uTime*(0.55 + 0.6*c3) + c1);
          vec2 born = (cell - float(L)*0.5 + 0.5 + (vec2(c1, c3) - 0.5)*0.8)*CS;
          vec2 pos = born + vec2(sin(age*5.0 + c1*20.0)*uG*0.1, -age*uG*1.1);
          float tw = 0.55 + 0.45*step(0.4, fract(uTime*9.0 + c2*13.0));
          acc += uDrift * step(0.72, c2) * smoothstep(uG*0.02, 0.0, length(p - pos)) * (1.0 - age) * tw * soft * uSparkCol * 3.0;
        }
      }
    }
    float a = clamp(max(acc.r, max(acc.g, acc.b)), 0.0, 1.0);
    if (a > 0.001) Lt = clamp(vec4(acc, a), 0., 1.);
  }
  // What darkens the map: smoke, char, steam.
  vec4 R = vec4(0.0);
  float hazeReach = uG * 2.5;
  if (d <= hazeReach){
    if (uSmoke > 0.001){
      float shf = (0.30 + 0.95*nq4.x) * (0.70 + 0.55*nq4.y);
      float smk = clamp(1.0 - inward / max(6.0, uHeight*1.5*shf), 0.0, 1.0) * smoothstep(-1.5, 2.0, inward);
      smk *= smoothstep(0.06, 0.35, smk);
      overR(R, uSmokeCol, uSmoke * smk * 0.8);
    }
    if (uScorch > 0.001){
      float within = smoothstep(1.0, -3.0, d) * smoothstep(uHeight*0.4, uHeight*1.4, inward);
      overR(R, vec3(0.03,0.022,0.018), uScorch * within * (0.55 + 0.45*nq4.z) * 0.6);
    }
    if (uSteam > 0.001){
      float within = smoothstep(uG*0.2, -uG*0.6, d);
      float rise = smoothstep(hazeReach, 0.0, d) * smoothstep(0.0, -uG*2.2, p.y - uCentroid.y);
      float s1 = fF(p*(1.2/uG) + vec2(sin(uTime*0.2)*0.4, uTime*0.45));
      float s2 = fF(p*(2.5/uG) + vec2(uTime*0.1, uTime*0.85) + s1*1.5);
      overR(R, uSteamCol, uSteam * max(within*0.75, rise) * smoothstep(0.42, 0.85, s1*0.55 + s2*0.55) * 0.55);
    }
    if (R.a <= 0.001) R = vec4(0.);
  }
  vec4 o = R + Lt * (1.0 - R.a);
  if (uFillA + uRimA > 0.) o += fireGround(p / K, d / K) * (1.0 - o.a);
  if (o.a <= 0.001) discard;
  gl_FragColor = o;
}`;

