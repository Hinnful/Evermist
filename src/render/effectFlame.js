'use strict';
// effectFlame.js — the effect template's flame step: Fire and Acid, the two passes they used to draw with in one. Its
// GLSL is spliced into the template's source (effectTemplate.js), which compiles it as the 'template-flame' program.
// Data only.

// The light it paints (the burning border, a pool, bubbles, sparks, a glow past the edge) is laid first and the smoke,
// steam and char over it, as the two passes were blended; every colour and amount comes from the material's look.
const _FXT_FLAME = `
uniform float uHeight, uSpeed, uAlong, uDiss, uWarm;
uniform vec3 uRamp[6];
uniform float uFill, uSpark, uSmoke, uHaze, uSteam, uLiquid, uBub, uBubSize, uToon, uCore, uSpill, uFlicker, uScorch, uDrift;
uniform vec2 uCentroid;
uniform vec3 uSparkCol, uSmokeCol, uSteamCol;
uniform float uEdgeReach, uEdgeFreq, uEdgeSpeed, uEdgeBreath, uEdgeBorder;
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
// THRESHOLD, NEVER GATE IT (docs/decisions/map-effects.md, "Acid joined Fire").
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
// How far past the outline the living edge's tongue reaches here, in map units.
float edgeReachF(vec2 seed){
  float a = nq3.x*0.7 + nq3.y*0.3, b = nq3.z;
  float br = 1.0 - uEdgeBreath*0.35*(0.5 + 0.5*sin(uTime*1.3 + dot(seed, vec2(0.05, 0.037))));
  return uG*uEdgeReach*br*smoothstep(0.42, 0.8, a*0.8 + b*0.35);
}
float bandF(float x, float w){ return 1.0 - smoothstep(w*0.5, w*0.5 + 1.0, abs(x)); }
void overR(inout vec4 dst, vec3 c, float a){ a = clamp(a, 0.0, 1.0); dst.rgb = c*a + dst.rgb*(1.0 - a); dst.a = a + dst.a*(1.0 - a); }
// The living edge's two flow layers, shared by the pool and its tongues.
float caustF(vec2 p){
  float f1 = nq1.y;
  return smoothstep(0.5, 0.85, fF(p*(2.6/uG) - vec2(uTime*0.07, -uTime*0.04) + f1*2.0));
}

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
  float eR = uEdgeReach > 0.0 ? d - edgeReachF(seed) : 0.;
  vec4 Lt = vec4(0.);
  if (d <= (uEdgeReach > 0.0 ? uG*0.2 : uSpill > 0.001 ? uG*0.8 : 1.5)){
    float inside = smoothstep(1.5, -2.0, d);
    float fl = mix(1.0, 0.78 + 0.4*nq1.z, uFlicker);
    vec3 acc = vec3(0.0);
    if (uSpill > 0.001 && d > 0.0){ float sp = smoothstep(uG*0.8, 0.0, d); acc += uSpill * sp*sp * fl * fireRamp(0.55) * 0.55; }
    acc += inside * uFill * (0.45 + 0.55*clamp(1.0 - inward/(uHeight*3.0), 0.0, 1.0)) * fireRamp(0.5);
    float caust = 0.;
    if (uLiquid > 0.001){ caust = caustF(p); acc += inside * uLiquid * (0.22 + 0.78*caust) * fireRamp(0.5 + 0.35*caust) * 0.8; }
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
    acc += fireRamp(inten) * inten * fl * (uEdgeReach > 0.0 ? uEdgeBorder : 1.0);
    if (uCore > 0.001){
      float cf = 0.25 + 0.9*nq1.x;
      float ci = clamp(1.0 - inward / max(2.0, uHeight*0.45*cf), 0.0, 1.0) * smoothstep(-1.0, 1.0, inward);
      ci *= ci*ci;
      acc += uCore * fireRamp(0.75 + 0.25*ci) * ci * fl;
    }
    // Bubbles: two sizes on loose grids, each swelling, catching a dim highlight and popping.
    if (uBub > 0.001 && inside > 0.01){
      for (int L = 0; L < uL2; L++){
        float CS = uG * (L==0 ? 0.55 : 0.32);
        vec2 q = p + float(L)*vec2(17.0, 31.0);
        vec2 cell = floor(q/CS);
        float c1 = hs(cell + float(L)*3.7), c2 = hs(cell + 7.3), c3 = hs(cell + 3.1);
        float on = step(1.0 - uBub*(0.45 + 0.4*smoothstep(uHeight*4.0, 0.0, inward)), c2);
        float age = fract(uTime*(0.22 + 0.3*c3) + c1);
        vec2 c = (cell + 0.5)*CS + (vec2(c1, c3) - 0.5)*CS*0.45;
        float R = CS*0.5*uBubSize*(0.4 + 0.6*c1) * smoothstep(0.0, 0.85, age);
        float dist = length(q - c), alive = step(age, 0.9);
        float rim = smoothstep(uG*0.022, 0.0, abs(dist - R)) * alive;
        float body = smoothstep(R, R*0.5, dist) * 0.22 * alive;
        float hl = smoothstep(R*0.3, 0.0, length(q - c + vec2(R*0.38))) * alive;
        float pop = smoothstep(0.9, 0.925, age) * smoothstep(1.0, 0.94, age) * smoothstep(uG*0.03, 0.0, abs(dist - R*1.35));
        acc += on * inside * ((rim*0.7 + body)*fireRamp(0.62) + (hl*0.25 + pop*0.6)*fireRamp(0.7));
      }
    }
    // Sparks: embers scattered over the zone, rising and wandering on their own life cycle.
    if (uSpark > 0.001 && inside > 0.01){
      float CS = uG * 0.95;
      vec2 cell = floor(p / CS);
      float c1 = hs(cell), c2 = hs(cell + 7.3), c3 = hs(cell + 3.1);
      float age = fract(uTime * (0.18 + 0.22*c3) + c1);
      vec2 base = (cell + 0.5) * CS + (vec2(c1,c2) - 0.5) * CS * 0.7;
      float wander = fF(base*(2.0/uG) + uTime*0.2 + c1*10.0) - 0.5;
      vec2 pos = base + vec2(wander * uG*0.7, -age * uG*1.2) + vec2(sin(uTime*1.6 + c1*20.0), cos(uTime*1.3 + c2*17.0)) * uG*0.08;
      acc += uSpark * smoothstep(uG*0.045, 0.0, length(p - pos)) * sin(age * 3.14159) * step(0.60, c2) * inside * uSparkCol * 2.2;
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
    // The living edge: liquid creeping past the outline in tongues, foam on their front, light running along it.
    if (uEdgeReach > 0.0){
      float f = eR;
      float out1 = smoothstep(-1.0, 1.0, d) * smoothstep(1.0, -1.0, f);
      acc += out1 * (uFill*0.9*fireRamp(0.5) + uLiquid*(0.22 + 0.78*caust)*fireRamp(0.5 + 0.35*caust)*0.8);
      float foamN = smoothstep(0.3, 0.8, nq1.w);
      foamN *= 1.0 - uEdgeBreath*0.5*(0.5 + 0.5*sin(dot(seed, vec2(0.09, 0.06)) - uTime*2.4));
      acc += bandF(f + 1.2, 2.2) * (0.4 + 0.6*foamN) * fireRamp(0.86) * 0.85;
      acc += smoothstep(uG*0.08, 0.0, -f) * smoothstep(1.0, -1.0, f) * fireRamp(0.62) * 0.18;
    }
    float a = clamp(max(acc.r, max(acc.g, acc.b)), 0.0, 1.0);
    if (a > 0.001) Lt = clamp(vec4(acc, a), 0., 1.);
  }
  // What darkens the map: haze, smoke, char, steam, the etched floor.
  vec4 R = vec4(0.0);
  float hazeReach = uG * 2.5;
  if (d <= hazeReach){
    // ⚠ NEVER GATE THE HAZE ON BEING NEAR THE EDGE, or it reads as a second smoke band on the outline.
    if (uHaze > 0.001){
      float within = smoothstep(1.0, -2.0, d);
      float rise = smoothstep(hazeReach, 0.0, d) * smoothstep(0.0, -uG*2.2, p.y - uCentroid.y);
      float hz = smoothstep(0.35, 0.9, nq3.w);
      overR(R, vec3(0.10,0.10,0.12), uHaze * max(within, rise) * hz * 0.7);
    }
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
    if (uEdgeReach > 0.0){
      overR(R, vec3(0.05, 0.06, 0.015), step(0.0, eR) * smoothstep(uG*uEdgeReach*0.45, 0.0, eR) * (0.55 + 0.45*nq4.w) * 0.6);
    }
    if (R.a <= 0.001) R = vec4(0.);
  }
  vec4 o = R + Lt * (1.0 - R.a);
  if (uFillA + uRimA > 0.) o += fireGround(p / K, d / K) * (1.0 - o.a);
  if (o.a <= 0.001) discard;
  gl_FragColor = o;
}`;

