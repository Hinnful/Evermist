'use strict';
// effectBlades.js — the effect template's blades base, for Slashing on the ground: unseen blades swipe across the area,
// thin straight cuts pointed at both ends, flurries of strikes, now and then a giant cut across the whole area; where a
// cut runs out past the line it slices the edge, rim and ground pushed apart round a black slit, both rim ends bending
// outward. Spliced into the template's source for the blades base only, after what the weapon bases share
// (effectWeapon.js). Data only.

const _FXT_BLADES = `
uniform float uWpCell, uWpGlint;   // a swipe cell's size, the sparks' strength
float wpFace = 0., wpFaceL = 0.;   // a cut face's strength, and which way it faces the light
vec2 wpSp(vec2 A, vec2 B, vec2 nB, float s){ return mix(A, B, s) + nB * 4. * s * (1. - s); }
// One swipe tau seconds into its life. big scales the cut, the spray and how long it all lasts.
void wpSlash(vec2 p, float tau, vec2 A, vec2 B, vec2 nB, vec2 e, vec2 nr, float w, float dur, float sz, vec2 cs, float big){
  float best = 1e9, bs = 0., side = 1.;
  vec2 prev = A;
  for (int i = 1; i <= uL2 * 4; i++){
    vec2 cur = wpSp(A, B, nB, float(i) / 8.), ab = cur - prev;
    float h = clamp(dot(p - prev, ab) / dot(ab, ab), 0., 1.), d = length(p - prev - ab * h);
    if (d < best){ best = d; bs = (float(i) - 1. + h) / 8.; side = sign(ab.x * (p - prev).y - ab.y * (p - prev).x); }
    prev = cur;
  }
  float life = mix(1., 1.8, big);   // a huge cut fades out before its next swing
  float x = clamp(tau / dur, 0., 1.), head = 1. - (1. - x) * (1. - x);
  float y = clamp((tau - dur * .25) / (dur * 1.1 + .12), 0., 1.), tail = 1. - (1. - y) * (1. - y);
  // The cut: along what the head has crossed; a huge one opens a gash with a lit lip and a dark depth.
  float cutA = step(bs, head) * (1. - smoothstep(.4 * life, 2.6 * life / uWpSpeed, tau - dur));
  float bleed = max(step(hash(cs + 12.), .8), big);
  float seep = smoothstep(.1, 1.3, tau - dur) * cutA * bleed;
  // Even along its length and tapering straight to a point at both ends: a blade's cut, never a drop.
  float prof = clamp(min(bs, 1. - bs) / .2, 0., 1.);
  float wc = w * mix(.22, .34, big) * prof + .04;
  // ⚠ Never two equal smoothstep edges: at a point (prof 0) they are undefined, and a GPU that reads them as 1 shades every
  // pixel past the cut's end, in squares as far as its slot reaches.
  over(uWpSh, smoothstep(wc + (1.2 + 1.8 * big) * prof + .01, wc, best) * cutA * (.25 + .2 * big) * gM);
  over(uWpGap, smoothstep(wc + .3, wc - .2, best) * cutA * .8 * gM);
  over(vec3(.004), smoothstep(wc * .55 + .15, 0., best) * cutA * big * .9 * gM);
  over(uWpLt * .7, smoothstep(.4 + .3 * big, 0., abs(best - wc - .4)) * prof * step(0., side * dot(nr, -wpSD()) + .2) * cutA * .45 * gM);
  float drip = big * smoothstep(wc + 4. * nz(vec2(dot(p, e) * .5, cs.x)), wc, best) * step(0., side) * smoothstep(.3, 1.8, tau - dur);
  over(WP_BL * (.7 + .5 * nz(p * .5)), max(smoothstep(wc + 1.1 + .6 * nz(p * .3 + cs), wc, best), drip) * step(.12, bs) * step(bs, .88) * smoothstep(.35, .6, nz(p * .25 + cs)) * seep * .65 * gM);
  // Cast-off of a huge cut: drops thrown on past the end of the swing in a line, smaller and smaller.
  for (int i = 0; i < uL3 * 2; i++){
    float fi = float(i);
    if (big < .5) break;
    float ti = dur + fi * .025, ag = tau - ti;
    if (ag < 0.) continue;
    vec2 dc = B + e * (3. + fi * (3.5 + 2. * big)) * sz + nr * (hash(cs + fi + 70.) - .5) * 2.;
    vec2 dw = p - dc;
    float rr = (1.3 - fi * .15) * (1. + .5 * big);
    float dk = clamp(ag / (3. * life), 0., 1.);
    over(mix(WP_BL * 1.2, WP_BL * .5, dk), smoothstep(rr + .3, rr - .3, length(vec2(dot(dw, e) / 1.8, dot(dw, nr)))) * (1. - dk * dk) * gM);
  }
  // The blade's blur: faint steel, no glow, pointed at both ends like the cut it leaves.
  if (bs <= head && bs >= tail && head > tail + .001){
    float q = (bs - tail) / (head - tail);
    float wr = w * .5 * sin(3.14159 * q);
    over(uWpLt * .9, smoothstep(wr * .55 + .25, wr * .1, best) * (.25 + .4 * q) * gM);
  }
  // Drops flung along the swing from where it struck, landing as streaks; a splash where it struck.
  float tm = dur * (1. - sqrt(.5)), ag0 = tau - tm;
  vec2 M = wpSp(A, B, nB, .5);
  if (bleed > .5 && ag0 > 0.){
    vec2 sv = p - M - e * 2. * sz;
    float sa = clamp(ag0 / (3.5 * life), 0., 1.);
    vec2 sq = vec2(dot(sv, e) * .6, dot(sv, nr));
    float sL = length(sq), sAn = atan(sq.y, sq.x);
    float sEdge = 3.2 * sz * min(1., uInR / K / 7.) * (.6 + .6 * nz(vec2(cos(sAn), sin(sAn)) * 1.8 + cs)) * smoothstep(0., .12, ag0);
    over(mix(WP_BL, WP_BL * .5, sa) * (.8 + .4 * nz(sv * .7)), smoothstep(sEdge + .4, sEdge - .4, sL) * (1. - sa * sa) * .9 * gM);
    for (int i = 0; i < uL3 * 4; i++){
      float fi = float(i);
      if (fi > 8.5 + big * 4.) break;
      float h1 = hash(cs + fi * 1.7 + 20.), h2 = hash(cs + fi * 2.3 + 30.);
      float da = (h1 - .5) * 1.3 + (mod(fi, 4.) > 2.5 ? 3.14159 * .5 * sign(h2 - .5) : 0.);
      vec2 dv = vec2(e.x * cos(da) - e.y * sin(da), e.x * sin(da) + e.y * cos(da));
      vec2 M2 = big > .5 ? wpSp(A, B, nB, .15 + .7 * hash(cs + fi + 50.)) : M;
      float dist = (7. + 18. * h2) * sz, fl = .22 + .12 * h1;
      float tt = clamp((tau - dur * (big > .5 ? .7 * hash(cs + fi + 50.) : 1. - sqrt(.5))) / fl, 0., 1.);
      vec2 dp = M2 + dv * dist * (1. - (1. - tt) * (1. - tt));
      vec2 dw = p - dp;
      float rr = (.55 + .7 * h1) * mix(1., .75, tt) * (1. + .4 * big);
      if (tt <= 0.) continue;
      if (tt < 1.){
        float al2 = dot(dw, dv), pr2 = dot(dw, vec2(-dv.y, dv.x));
        float dd2 = length(vec2(clamp(al2, -2.5 * (1. - tt) * sz, 0.) - al2, pr2));
        over(WP_BL * 1.3 + vec3(.25, .05, .05) * smoothstep(rr, 0., length(dw + wpSD() * .3)), smoothstep(rr + .3, rr - .3, dd2) * gM);
      } else {
        float dk = clamp((tau - fl) / (3. * life), 0., 1.);
        vec2 sq2 = vec2(dot(dw, dv) / 2.2, dot(dw, vec2(-dv.y, dv.x)));
        over(mix(WP_BL, WP_BL * .5, dk), smoothstep(rr + .3, rr - .3, length(sq2)) * (1. - dk * dk) * .9 * gM);
      }
    }
  }
  // A few sparks where steel met stone, and chips of the floor kicked aside.
  for (int i = 0; i < uL3; i++){
    float fi = float(i), si = (fi + hash(cs + fi + 9.)) / 3.;
    float ti = dur * (1. - sqrt(1. - si)), ag = tau - ti;
    if (ag < 0. || ag > .8) continue;
    vec2 dv = normalize(nr * (hash(cs + fi + 11.) > .5 ? 1. : -1.) + e * (hash(cs + fi + 13.) - .2));
    vec2 spk = wpSp(A, B, nB, si) + dv * (1. - exp(-ag * 5.)) * (4. + 7. * hash(cs + fi + 15.)) * (1. + big);
    over(uWpGl, smoothstep(.8, .1, length(p - spk)) * max(0., 1. - ag / .3) * .8 * uWpGlint * gM);
    vec2 cp2 = wpSp(A, B, nB, si) - dv * (1. - exp(-ag * 4.)) * (3. + 5. * hash(cs + fi + 17.)) * (1. + big);
    over(mix(uWpDk, uWpLt, .45), smoothstep(1. + .5 * big, .4, length(p - cp2)) * (1. - ag / .8) * gM);
  }
}
// A swipe's line on a thin shape: snapped onto the band's middle and turned along it.
void wpAlongBand(inout vec2 c, inout vec2 e, float tw){
  float pc; sdLab(c, pc);
  vec2 t0 = normalize(inPt((pc + 2.) * K, 1.) - inPt((pc - 2.) * K, 1.) + 1e-4);
  c = inPt(pc * K, 1.);
  e = vec2(t0.x * cos(tw) - t0.y * sin(tw), t0.x * sin(tw) + t0.y * cos(tw));
}
// A swipe cell shrinks on a small shape (a 5 ft square, a 5 ft circle), so its cuts are short enough to fit and as many
// strike it as a big shape's square of the same size. A band keeps the full cell: its cuts run along it.
float wpCellS(){ return gThin ? uWpCell : uWpCell * clamp(uInR / K / 60., .3, 1.); }
// One swipe slot of a cell: where it is, which way, its clock. False when the slot is empty this cycle.
bool wpSwipeAt(vec2 ci, float fk, float t, out vec2 c, out vec2 e, out vec2 cs, out float tau, out float dur, out float sz, out float w, out float Ls, out float bend){
  float S = wpCellS();
  float P = (2.9 + 1.8 * hash(ci + fk * 5. + 1.)) / uWpSpeed;   // longer than a cut's fade, so none is cut off mid-fade
  float u = t / P + hash(ci + fk * 3. + 2.) + fk * .45, cyc = floor(u);
  cs = ci * 1.7 + cyc * 1.31 + fk * 7.;
  tau = fract(u) * P;
  sz = mix(.55, 1.2, pow(hash(cs + 2.), 1.3)) * uWpSize;
  Ls = S * sz * 1.1; dur = mix(.06, .16, hash(cs + 3.)) / uWpSpeed;
  w = mix(1.7, 3.1, hash(cs + 4.)) * mix(.8, 1.15, sz / 1.2) * mix(1.35, 1., S / uWpCell);   // a little bolder when small
  c = (ci + .5 + (h22(cs) - .5) * .7) * S;
  float ang = hash(cs + 5.) * 6.283;
  e = vec2(cos(ang), sin(ang));
  bend = .05; float keep = step(hash(cs + 1.), uWpShare);
  // On a wall or a ring: half the strikes run along the band; the rest start on it and burst out across one side at a
  // slant, short, tearing the edge as on a wide shape (bend 0 marks them for the slit).
  for (int q = 0; q < uL1; q++){
    if (!gThin) break;
    bool burst = hash(cs + 41.) < .5;
    float tw = burst ? (hash(cs + 8.) > .5 ? 1. : -1.) * (.55 + .6 * hash(cs + 42.)) : (hash(cs + 8.) - .5) * .3;
    wpAlongBand(c, e, tw + (hash(cs + 5.) > .5 ? 3.14159 : 0.));
    bend = burst ? 0. : .03; keep *= step(hash(cs + 40.), burst ? .8 : .5);
    if (burst){ Ls = mix(14., 24., hash(cs + 43.)); c += e * Ls * .5; }
  }
  return keep > .5;
}
// A cut starts inside and may only run out past the line: turned round if it would start outside, dropped if both
// ends are out. Its middle stays well inside too, so the cuts spread over the whole effect instead of crowding its edge.
// ⚠ Three outline distances a cut: call it only for a cut near the pixel, never before the distance cull. A pixel dp
// inside settles it unmeasured: the outline is at least dp - |x - p| from any point x.
bool wpSwipeIn(vec2 c, inout vec2 e, float Ls, vec2 p, float dp){
  bool ok = true;
  for (int q = 0; q < uL1; q++){
    if (gThin || length(p - c) + Ls * .5 - dp < min(-Ls * .2, -3.) - .01) break;
    if (sdLab(c) > -Ls * .2){ ok = false; break; }
    float dA = sdLab(c - e * Ls * .5);
    if (dA > -3.){ if (sdLab(c + e * Ls * .5) < -3.) e = -e; else ok = false; }
  }
  return ok;
}
// A flurry: one swipe in six is a burst of three or five strikes in quick turn on the same spot, each swung at its own
// angle across the last.
int wpComboN(vec2 cs){ float h = hash(cs + 71.); return gThin ? 1 : h < .06 ? 5 : h < .17 ? 3 : 1; }
bool wpComboSub(int q, inout vec2 c, inout vec2 e, inout float tau, inout vec2 cs, float Ls, vec2 p, float dp){
  float fq = float(q), h = hash(cs + fq * 5. + 81.);
  float a = fq < .5 ? 0. : (mod(fq, 2.) > .5 ? 1. : -1.) * (.45 + .75 * h) + (hash(cs + fq + 83.) - .5) * .4;
  e = vec2(e.x * cos(a) - e.y * sin(a), e.x * sin(a) + e.y * cos(a));
  c += (h22(cs + fq * 7. + 85.) - .5) * Ls * .35 * step(.5, fq);
  tau -= fq * .11 / uWpSpeed;
  cs += fq * 13.1;
  // A strike of the flurry also starts inside, or is left out.
  bool ok = true;
  for (int z = 0; z < uL1; z++){
    if (q == 0 || length(p - c) + Ls * .5 - dp < -3.01) break;   // as in wpSwipeIn
    if (sdLab(c) > -2.){ ok = false; break; }
    if (sdLab(c - e * Ls * .5) > -3.) e = -e;
    ok = sdLab(c - e * Ls * .5) < -3.;
  }
  return ok;
}
// The giant swipe's clock and place: long enough to cross the whole effect, so both its ends cut the edge.
void wpGiantAt(float t, out vec2 c, out vec2 e, out vec2 cs, out float tau, out float Ls, out float bend){
  float P = 5.5 / uWpSpeed, u = t / P + .35, cyc = floor(u);
  tau = fract(u) * P;
  cs = vec2(cyc * 3.7, 91.);
  float ang = hash(cs + 5.) * 6.283;
  e = vec2(cos(ang), sin(ang));
  vec2 nr = vec2(-e.y, e.x);
  vec2 A = uHub / K + nr * (hash(cs + 7.) - .5) * uInR / K * .7 - e * uInR / K * .8;   // from just inside, across, out
  Ls = max(uInR / K * 2.4, 50.); bend = .03;
  c = A + e * Ls * .5;
  for (int q = 0; q < uL1; q++){
    if (!gThin) break;
    c = inPt(hash(cs + 9.) * uPerim, 1.);
    wpAlongBand(c, e, 0.);
    Ls = min(uPerim / K * .35, 170.); bend = .02;
  }
}
// The nearest point of a swipe's curve: how far (signed by side), how far along, and the curve's way there.
float wpCutNear(vec2 p, vec2 A, vec2 B, vec2 nB, out float bs, out vec2 tg){
  float best = 1e9, sd = 0.;
  vec2 prev = A; bs = 0.;
  for (int i = 1; i <= uL2 * 4; i++){
    vec2 cur = wpSp(A, B, nB, float(i) / 8.), ab = cur - prev;
    float h = clamp(dot(p - prev, ab) / dot(ab, ab), 0., 1.), d = length(p - prev - ab * h);
    if (d < best){ best = d; bs = (float(i) - 1. + h) / 8.; sd = sign(ab.x * (p - prev).y - ab.y * (p - prev).x); }
    prev = cur;
  }
  tg = normalize(B - A + nB * 4. * (1. - 2. * bs) + 1e-5);   // the curve's own way at that point: no kinks at the segments
  return best * (sd == 0. ? 1. : sd);
}
// The edge cut through: before anything is drawn, the effect is pushed apart on both sides of a fresh slit where a cut
// crosses the line, rim and ground alike, and the giant cut opens along its whole length; gap is the black slit.
vec2 wpCutWarp(vec2 p, float t, out float gap){
  gap = 0.; wpFace = 0.;
  vec2 off = vec2(0.);
  for (int z = 0; z < uL1; z++){
    gThin = uInR / K < 15.;
    float pr0, d0 = sdLab(p, pr0);
    if (d0 >= 12.) break;   // nothing opens 12 lab px past the line (g below)
    vec2 ip = floor(p / wpCellS());
    // ⚠ Never the outline's gradient for outward: a circle is a polygon, the gradient turns at each corner and the rim
    // steps there. The rim samples' own inward direction turns smoothly.
    vec2 nOut = -normalize(inPt(pr0 * K, 1.) - inPt(pr0 * K, 0.) + 1e-5);
    float edgeW = smoothstep(-16., -2., d0) * smoothstep(12., 6., d0);
    // Every strike of the nine cells round the pixel (three slots, five strikes a flurry), then the giant cut. Each slot
    // is placed once for its strikes. Deeper than 10 lab px only the giant opens (taper below), so its slots are skipped.
    for (int j = d0 <= -10. ? 27 : 0; j < uL3 * 9 + uL1; j++){
      vec2 c0, e0, cs0; float tau0, dur, sz, w, Ls, bend, big = 0.; int m = 1;
      if (j < 27){
        if (!wpSwipeAt(ip + wpOff(j / 3), float(j - j / 3 * 3), t, c0, e0, cs0, tau0, dur, sz, w, Ls, bend)) continue;
        m = wpComboN(cs0);
        if (length(p - c0) > Ls * 1.25 + 20.) continue;
        if (!wpSwipeIn(c0, e0, Ls, p, -d0)) continue;
      } else {
        wpGiantAt(t, c0, e0, cs0, tau0, Ls, bend); dur = .11 / uWpSpeed; w = 4.5; big = 1.;
      }
      for (int q = 0; q < uL5; q++){
        if (q >= m) break;
        vec2 c = c0, e = e0, cs = cs0, tg; float tau = tau0, bs;
        if (j < 27 && !wpComboSub(q, c, e, tau, cs, Ls, p, -d0)) continue;
        if (length(p - c) > Ls * .75 + 20.) continue;
        if (gThin && bend > .01) continue;   // a cut along a band never splits it lengthwise
        vec2 nr = vec2(-e.y, e.x);
        vec2 A = c - e * Ls * .5, B = c + e * Ls * .5;
        float s = wpCutNear(p, A, B, nr * (hash(cs + 6.) - .5) * bend * Ls, bs, tg);
        float ag = tau - dur * bs;
        // The slit opens as the blade passes and keeps its width; it fades out with the cut, never closing up.
        float life = mix(1., 1.8, big), open = smoothstep(0., .05, ag);
        float fade = 1. - smoothstep(.4 * life, 2.6 * life / uWpSpeed, tau - dur);
        float ends = smoothstep(0., .05, bs) * smoothstep(1., .95, bs);
        // The slit is as narrow as the cut itself and runs on through the rim, ending in a point past the line.
        float taper = big > .5 ? 1. : smoothstep(-10., -1., d0);
        // Nothing opens far past the line, or a grazing cut drags a strip of rim out over the map.
        float g = (big > .5 ? 3.4 : .6 + w * .32) * open * ends * taper * smoothstep(12., 3., d0);
        if (g < .2) continue;
        // Only a cut that runs out past the line tears the edge; one that stops inside leaves the rim alone.
        float dB = sdLab(B), outC = smoothstep(-2., 4., dB);
        g *= mix(step(d0, -12.), 1., outC) * (gThin ? .45 : 1.);   // a band a foot wide tears in small notches
        if (g < .2) continue;
        float as = abs(s), hw = g * .5, inf = as - hw;
        float fall = exp(-max(inf, 0.) / 9.);
        vec2 nn = vec2(-tg.y, tg.x);
        // The two sides part and add up, so two crossing slits never tear where one hands over to the other. At the edge
        // both rim ends bend outward by less than the cut runs past the line, so the slit stays open through them; it
        // eases back with the fade.
        off += (nn * hw + tg * hw * .35 * (1. - edgeW)) * sign(s) * fall * fade;
        float bulge = min(gThin ? 1.2 : 3., max(dB, 0.) * .45);
        off += nOut * bulge * edgeW * exp(-max(inf, 0.) / 5.) * fade;
        float gp = smoothstep(hw + .4, hw - .4, as) * fade;
        gap = max(gap, gp);
        // The cut faces: the side facing the light catches it, the other falls into shadow.
        float fc = smoothstep(hw + 1.2, hw + .2, as) * (1. - gp) * smoothstep(.15, .5, g) * fade;
        if (fc > wpFace){ wpFace = fc; wpFaceL = dot(nn * sign(s), wpSD()); }
      }
    }
  }
  return p - off;
}
// The swipes of the nine cells round the pixel, three slots a cell, so the cuts cover the whole effect.
void wpSwipes(vec2 p, float t){
  vec2 ip = floor(p / wpCellS());
  for (int j = 0; j < uL3 * uL3; j++){
    vec2 ci = ip + wpOff(j);
    for (int k = 0; k < uL3; k++){
      vec2 c0, e0, cs0; float tau0, dur, sz, w, Ls, bend;
      if (!wpSwipeAt(ci, float(k), t, c0, e0, cs0, tau0, dur, sz, w, Ls, bend)) continue;
      // A strike draws within R of its middle: its cut and sparks .56 Ls + 13, its drops and splash 28 sz + 3 past a middle
      // the bend moves by .05 Ls; a flurry's strikes stand within .25 Ls of the first. The outline is measured only for a
      // strike that can reach the pixel.
      float R = max(Ls * .56 + 13., sz * 28. + Ls * .05 + 3.);
      if (length(p - c0) > R + Ls * .25) continue;
      if (!wpSwipeIn(c0, e0, Ls, p, gDep)) continue;
      int m = wpComboN(cs0);
      for (int q = 0; q < uL5; q++){
        if (q >= m) break;
        float fq = float(q);
        if (length(p - c0 - (h22(cs0 + fq * 7. + 85.) - .5) * Ls * .35 * step(.5, fq)) > R) continue;   // wpComboSub's middle
        vec2 c = c0, e = e0, cs = cs0; float tau = tau0;
        if (!wpComboSub(q, c, e, tau, cs, Ls, p, gDep)) continue;
        vec2 nr = vec2(-e.y, e.x);
        float gM0 = gM; gM = max(gM, smoothstep(12., 8., -gDep));   // a cut runs out over the map, a third of a square at most
        wpSlash(p, tau, c - e * Ls * .5, c + e * Ls * .5, nr * (hash(cs + 6.) - .5) * bend * Ls, e, nr, w, dur, sz, cs, 0.);
        gM = gM0;
      }
    }
  }
}
// The giant swipe: every few seconds one blade splits the whole area, slower, a gash wide and deep, blood all along it.
void wpGiant(vec2 p, float t){
  vec2 c, e, cs; float tau, Ls, bend;
  wpGiantAt(t, c, e, cs, tau, Ls, bend);
  vec2 nr = vec2(-e.y, e.x);
  float gM0 = gM; gM = max(gM, smoothstep(12., 8., -gDep));
  wpSlash(p, tau, c - e * Ls * .5, c + e * Ls * .5, nr * (hash(cs + 6.) - .5) * bend * Ls, e, nr, 4.5, .11 / uWpSpeed, 1.7, cs, 1.);
  gM = gM0;
}
void wpLayer(vec2 p, float t, float m){
  gM = m; gThin = uInR / K < 15.;
  wpSwipes(p, t);
  wpGiant(p, t);
}
// Last of all: the cut faces, lit or dark, and the slit a black cleft, never the map, past the line too.
void wpFaces(float gap){
  over(vec3(.82, .85, .9), wpFace * max(wpFaceL, 0.) * .55);
  over(vec3(.01), wpFace * max(-wpFaceL, 0.) * .7 + wpFace * .15);
  over(vec3(.012, .009, .009), gap * .94);
}
`;
