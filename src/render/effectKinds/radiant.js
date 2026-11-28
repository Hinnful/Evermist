'use strict';
// radiant.js — Radiant ground, the 'radiance' kind: a warm pool of light with slanted shafts drifting across it, dust
// catching the beam and a glowing edge. Ported from item 294's board 2 (`radA`), in lab pixels on a 36px cell
// (effectShaderKinds.js).

_FX_KIND_FRAG.radiance = _FX_KIND_COMMON + `
// A soft bloom spilling past the edge, a bright band just inside it, then the crisp line.
void radEdge(float d, float dep, float se, vec3 c, float flick){
  float o = max(d, 0.);
  over(c, exp(-o * o / 50.) * .4 * step(0., d) * flick);
  over(c, smoothstep(18., 0., dep) * step(0., dep) * .45 * flick);
  over(vec3(.08, .06, .02), band(d + 1.6 * se, 2.6 * se) * .45);
  over(vec3(1., .99, .94), band(d + 1.6 * se, 1.1 * se));
}

void main(){
  K = uG / 36.;
  vec2 p = vMap / K;
  float t = uTime;
  float per; float d = sdLab(p, per);
  if (d > 16.) discard;
  float m = smoothstep(.7, -.7, d), se = fit(8., .4), dep = -d;
  vec3 W = vec3(1., .95, .78);
  over(vec3(1., .88, .52), .4 * m);
  // Light shafts slanting in from one side, drifting across the pool.
  vec2 sd = normalize(vec2(-.55, .83));
  float sh = fbm(vec2(dot(p, vec2(sd.y, -sd.x)) * .035 + t * .05, dot(p, sd) * .006));
  over(W, smoothstep(.4, .7, sh) * .5 * m);
  over(vec3(1., .98, .9), smoothstep(.62, .8, sh) * .25 * m);
  // Dust in the beam, drifting slowly and catching the light.
  over(vec3(1.), sparkle(p + vec2(t * 3., t * 5.), t, 9., .3) * .9 * m);
  over(vec3(1., .97, .85), sparkle(p + vec2(-t * 2., t * 3.) + 4., t * .8, 14., .4) * .7 * m);
  radEdge(d, dep, se, W, 1.);
  if (col.a <= .001) discard;
  gl_FragColor = col;
}`;
