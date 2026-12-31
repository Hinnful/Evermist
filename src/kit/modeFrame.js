'use strict';
// modeFrame.js — the frame round a row that says which mode the DM is in: a nebula with a few twinkling stars drifting behind it at half
// its speed, magenta for 'fx', blue for 'edit'. A decoration of the interface, so it has a small canvas and WebGL context of its own (not
// the map's), a child of the row painted under it: it rises and leaves with the row on the row's own motion. The row's border takes the
// frame's colour (mf-fx, mf-edit) and is the line on its edge.
// ⚠ IT RUNS ITS LOOP ONLY WHILE THE ROW WEARS A FRAME. Off, there is no frame request and no draw.

const MF_MARGIN = 48;      // canvas room round the row, px: the clouds fade out 46px from its edge
const MF_FRAME_MS = 33;    // a decoration needs no more than ~30 frames a second
const MF_COLOURS = {       // the two colours each frame's clouds mix
  fx:   [[0.86, 0.36, 1.0], [1.0, 0.34, 0.66]],
  edit: [[0.36, 0.69, 1.0], [0.30, 0.45, 1.0]],
};
const MF_VERT = 'attribute vec2 aVertexPosition; uniform vec2 uRes; varying vec2 vMap; void main(){ vMap=aVertexPosition; vec2 c=aVertexPosition/uRes*2.0-1.0; gl_Position=vec4(c.x,-c.y,0.,1.); }';
// Every moving term is a field over the screen (never the arc length), so nothing streaks at the corners. x is px
// out from the row's edge.
const _MF_FRAG = _FX_KIND_COMMON + `
uniform vec3 uC1, uC2;
void main(){
  float per, x = sdPolyP(vMap, per);
  if (x > 46. || x < -3.) discard;
  vec2 p = vMap;
  float t = uTime, xo = max(x, 0.);
  float n1 = fbm(p * .022 + vec2(t * .13, -t * .08));
  float n2 = fbm(p * .041 + vec2(-t * .1, t * .11) + 7.3);
  float dens = smoothstep(.32, .78, n1 * .75 + n2 * .45);
  float fall = exp(-xo / 10.) * smoothstep(-3., 0., x);
  vec3 c = mix(uC1, uC2, smoothstep(.3, .7, n2));
  over(c, exp(-xo * xo / 30.) * .28);
  over(c, dens * fall * .45);
  over(mix(c, vec3(1.), .35), dens * dens * exp(-xo / 6.) * .35);
  vec2 sd = vec2(-2.95, 1.8) * t;   // half the near clouds' drift, so the stars read as further off
  vec2 cell = floor((p - sd) / 17.); float h = hash(cell);
  if (h >= .8){   // one cell in five holds a star; the rest skip its second walk of the outline
    vec2 sp = (cell + .25 + .5 * h22(cell + 4.)) * 17. + sd;
    float sx = sdPolyP(sp, per);
    float on = smoothstep(1., 4., sx) * smoothstep(26., 12., sx);
    float tw = .35 + .65 * pow(.5 + .5 * sin(t * (1.1 + .9 * hash(cell + 9.)) + h * 50.), 3.);
    vec2 q = p - sp;
    float st = exp(-dot(q, q) / .9) + .45 * (exp(-q.x * q.x / .35) * exp(-q.y * q.y / 9.) + exp(-q.y * q.y / .35) * exp(-q.x * q.x / 9.));
    over(mix(uC1, vec3(1.), .7), st * on * tw);
  }
  over(mix(uC1, vec3(1.), .25), band(x, .6) * .85);
  if (col.a <= .001) discard;
  gl_FragColor = col;
}`;
// The same program written the newer way, which a WebGL2 context compiles.
const _mfNewer = (src, frag) => '#version 300 es\n' + (frag
  ? src.replace('precision highp float;', 'precision highp float;\nout vec4 mfColor;').replace(/\bvarying\b/g, 'in').replace(/\bgl_FragColor\b/g, 'mfColor')
  : src.replace(/\battribute\b/g, 'in').replace(/\bvarying\b/g, 'out')).trim();

// The corners of a rounded box, clockwise, `n` steps to each.
function _mfRoundRect(x, y, w, h, r, n) {
  const out = [], cs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  for (const [cx, cy, a0] of cs) {
    for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
  }
  return out;
}

// Built on the driver's threads where the context can (KHR_parallel_shader_compile), so building never stalls the
// window; null where there is no WebGL at all.
function _mfBuild(row, lost) {
  const cv = document.createElement('canvas');
  cv.className = 'mode-frame';
  const opts = { premultipliedAlpha: true, alpha: true }, newer = cv.getContext('webgl2', opts), gl = newer || cv.getContext('webgl', opts);
  if (!gl) return null;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.remove(); lost(); });
  row.insertBefore(cv, row.firstChild);
  const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, newer ? _mfNewer(src, type === gl.FRAGMENT_SHADER) : src); gl.compileShader(sh); return sh; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, MF_VERT));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, _MF_FRAG));
  gl.linkProgram(p);
  return { cv, gl, p, buf: gl.createBuffer(), at: null, a: -1, ext: gl.getExtension('KHR_parallel_shader_compile'), failed: false };
}

// Whether the program can draw; `wait` reads the link at once.
function _mfReady(m, wait) {
  if (m.failed || m.at) return !m.failed;
  const { gl, p } = m;
  if (!wait && m.ext && !gl.getProgramParameter(p, m.ext.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { m.failed = true; return false; }
  const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
    at[name] = gl.getUniformLocation(p, name);
  }
  m.a = gl.getAttribLocation(p, 'aVertexPosition');
  m.at = at;
  return true;
}

// One draw round the row's box as it stands now (its width, the UI zoom), in screen px.
function _mfDraw(m, row, kind, now) {
  const z = row.currentCSSZoom || 1, cs = getComputedStyle(row), w = row.offsetWidth * z, h = row.offsetHeight * z;
  if (!w) return;
  const cssW = w + MF_MARGIN * 2, cssH = h + MF_MARGIN * 2, dpr = window.devicePixelRatio || 1, { cv, gl, at } = m;
  _mapFit(cv, { w: Math.round(cssW * dpr), h: Math.round(cssH * dpr) });
  // In the row's own zoomed px, from its padding box: the canvas rides the row's motion with it.
  cv.style.left = (-MF_MARGIN / z - (parseFloat(cs.borderLeftWidth) || 0)) + 'px';
  cv.style.top = (-MF_MARGIN / z - (parseFloat(cs.borderTopWidth) || 0)) + 'px';
  cv.style.width = cssW / z + 'px';
  cv.style.height = cssH / z + 'px';
  cv.style.display = 'block';
  const ring = _mfRoundRect(MF_MARGIN, MF_MARGIN, w, h, (parseFloat(cs.borderTopLeftRadius) || 8) * z, 5);
  const vs = new Float32Array(MAX_FX_VERTS * 2), br = new Float32Array(MAX_FX_VERTS);
  br[0] = 1;
  ring.forEach((q, i) => { vs[i * 2] = q.x; vs[i * 2 + 1] = q.y; });
  const [c1, c2] = MF_COLOURS[kind];
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // the program paints premultiplied, over
  gl.useProgram(m.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, cssW, 0, cssW, cssH, 0, 0, cssW, cssH, 0, cssH]), gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(m.a);
  gl.vertexAttribPointer(m.a, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(at.uRes, cssW, cssH);
  gl.uniform2fv(at.uVerts, vs);
  gl.uniform1fv(at.uBreak, br);
  gl.uniform1i(at.uCount, ring.length);
  gl.uniform1f(at.uTime, now / 1000 + 100);
  gl.uniform3fv(at.uC1, c1);
  gl.uniform3fv(at.uC2, c2);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

// Answers { set(kind), warm() }: 'fx', 'edit', or null for none.
function _modeFrame(row) {
  let m = null, broken = false, kind = null, raf = 0, drawn = 0;
  const build = () => { if (!m && !broken) { m = _mfBuild(row, () => { m = null; }); broken = !m; } return m; };
  const tick = now => {
    raf = 0;
    if (!kind) return;
    if ((now - drawn >= MF_FRAME_MS || !m || m.cv.style.display !== 'block') && build() && _mfReady(m)) { _mfDraw(m, row, kind, now); drawn = now; }
    raf = requestAnimationFrame(tick);
  };
  return {
    set(next) {
      kind = next;
      for (const k of Object.keys(MF_COLOURS)) row.classList.toggle('mf-' + k, k === kind);
      if (!kind && m) m.cv.style.display = 'none';
      if (kind && !raf && !broken) raf = requestAnimationFrame(tick);
    },
    warm() { if (build()) _mfReady(m, true); },
  };
}
