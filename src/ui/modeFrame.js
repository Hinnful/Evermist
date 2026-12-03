'use strict';
// modeFrame.js — the frame round the row over the toolbar (#context-row) that says which mode the DM is in: a nebula
// with a few twinkling stars drifting behind it at half its speed, magenta while the row shows the Effects controls, blue while an edit is open
// (a room's or an effect's, a column's included). Nothing else frames the row, and the toolbar itself never is.
// A UI decoration, so it has a small canvas and WebGL context of its own (not the map's PixiJS one), a child of the
// row painted under the row and the bar: it rises and leaves with the row on the row's own motion. The row's own border
// takes the frame's colour (mf-fx, mf-edit) and is the line on its edge. The DM window only.
// ⚠ IT RUNS ITS LOOP ONLY WHILE THE ROW SHOWS A FRAME. Off, there is no frame request and no draw.

const MF_MARGIN = 48;      // canvas room round the row, px: the clouds fade out 46px from its edge
const MF_FRAME_MS = 33;    // a decoration needs no more than ~30 frames a second
const MF_COLOURS = {       // the two colours each frame's clouds mix (the toolbar board v3)
  fx:   [[0.86, 0.36, 1.0], [1.0, 0.34, 0.66]],
  edit: [[0.36, 0.69, 1.0], [0.30, 0.45, 1.0]],
};
const MF_VERT = 'attribute vec2 aVertexPosition; uniform vec2 uRes; varying vec2 vMap; void main(){ vMap=aVertexPosition; vec2 c=aVertexPosition/uRes*2.0-1.0; gl_Position=vec4(c.x,-c.y,0.,1.); }';
// Every moving term is a field over the screen (never the arc length), so nothing streaks at the corners. x is px
// out from the row's edge.
const MF_FRAG = _FX_KIND_COMMON + `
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

let _mf = null;            // { cv, gl, prog, buf } once built
let _mfBroken = false;
let _mfKind = null;        // 'fx' | 'edit' | null: what the row asks for now
let _mfShown = null;       // what the canvas draws; kept while the row leaves, so the frame goes with it
let _mfRaf = 0, _mfDrawn = 0;

function _mfRow() { return document.getElementById('context-row'); }

// Built on the driver's threads where the context can (KHR_parallel_shader_compile), so building never stalls the
// window; `wait` reads the link at once.
function _mfReady(wait) {
  const pr = _mf.prog;
  if (pr.failed) return false;
  if (pr.u) return true;
  const gl = _mf.gl, p = pr.p;
  if (!wait && pr.ext && !gl.getProgramParameter(p, pr.ext.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { pr.failed = true; return false; }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, name);
  }
  pr.a = gl.getAttribLocation(p, 'aVertexPosition');
  pr.u = u;
  return true;
}

function _mfBuild() {
  const row = _mfRow();
  if (!row) return null;
  const cv = document.createElement('canvas');
  cv.id = 'mode-frame';
  // WebGL2 so the program is ES 3.00, compiled as the map's are (effects.js, _fxEs3).
  const opts = { premultipliedAlpha: true, alpha: true };
  const gl = cv.getContext('webgl2', opts) || cv.getContext('webgl', opts);
  if (!gl) { _mfBroken = true; return null; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.remove(); _mf = null; });
  row.insertBefore(cv, row.firstChild);
  const es3 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  const mk = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, es3 ? _fxEs3(MF_VERT, false) : MF_VERT));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, es3 ? _fxEs3(MF_FRAG, true) : MF_FRAG));
  gl.linkProgram(p);
  return { cv, gl, buf: gl.createBuffer(), prog: { p, u: null, a: -1, ext: gl.getExtension('KHR_parallel_shader_compile'), failed: false } };
}

// The program under the splash (playerWindow.js), so the first press of Effects after an update shows the frame at once.
function modeFrameBuild() {
  if (isPlayer || isPane || _mfBroken) return;
  if (!_mf) _mf = _mfBuild();
  if (_mf) _mfReady(true);
}

// Called by updateContextPanels with what the row now shows: 'fx' (the Effects controls), 'edit' (an open edit) or
// null. A row that is leaving keeps its frame until it has gone (_mfFrame stops on its hidden visibility).
function refreshModeFrame(kind) {
  if (isPlayer || isPane || _mfBroken) return;
  const row = _mfRow();
  _mfKind = kind;
  if (kind) _mfShown = kind;
  else if (!row || row._ctxShown) _mfShown = null;   // the row stays up with other controls: the frame goes now
  if (_mfShown && !_mfRaf) _mfRaf = requestAnimationFrame(_mfFrame);
  if (!_mfShown && _mf) _mf.cv.style.display = 'none';
  _mfBorder(row);
}

function _mfBorder(row) {
  if (!row) return;
  row.classList.toggle('mf-fx', _mfShown === 'fx');
  row.classList.toggle('mf-edit', _mfShown === 'edit');
}

function _mfRoundRect(x, y, w, h, r, n) {
  const out = [], cs = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  for (const [cx, cy, a0] of cs) {
    for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
  }
  return out;
}

// One draw round the row's box as it stands now (its width, the UI zoom), in screen px.
function _mfDraw(now, row) {
  if (!_mf) _mf = _mfBuild();
  if (!_mf || !_mfReady(false)) return;
  const z = row.currentCSSZoom || 1, cs = getComputedStyle(row);
  const w = row.offsetWidth * z, h = row.offsetHeight * z;
  if (!w) return;
  const cssW = w + MF_MARGIN * 2, cssH = h + MF_MARGIN * 2, dpr = window.devicePixelRatio || 1;
  const { cv, gl, prog } = _mf;
  const px = Math.round(cssW * dpr), py = Math.round(cssH * dpr);
  if (cv.width !== px || cv.height !== py) { cv.width = px; cv.height = py; }
  // In the row's own zoomed px, from its padding box: the canvas rides the row's motion with it.
  cv.style.left = (-MF_MARGIN / z - (parseFloat(cs.borderLeftWidth) || 0)) + 'px';
  cv.style.top = (-MF_MARGIN / z - (parseFloat(cs.borderTopWidth) || 0)) + 'px';
  cv.style.width = cssW / z + 'px';
  cv.style.height = cssH / z + 'px';
  cv.style.display = 'block';
  const rad = (parseFloat(cs.borderTopLeftRadius) || 8) * z;
  const ring = _mfRoundRect(MF_MARGIN, MF_MARGIN, w, h, rad, 5);
  const vs = new Float32Array(MAX_FX_VERTS * 2), br = new Float32Array(MAX_FX_VERTS);
  br[0] = 1;
  ring.forEach((q, i) => { vs[i * 2] = q.x; vs[i * 2 + 1] = q.y; });
  const u = prog.u, [c1, c2] = MF_COLOURS[_mfShown];
  gl.viewport(0, 0, px, py);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // the program paints premultiplied, over
  gl.useProgram(prog.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, _mf.buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, cssW, 0, cssW, cssH, 0, 0, cssW, cssH, 0, cssH]), gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(prog.a);
  gl.vertexAttribPointer(prog.a, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(u.uRes, cssW, cssH);
  gl.uniform2fv(u.uVerts, vs);
  gl.uniform1fv(u.uBreak, br);
  gl.uniform1i(u.uCount, ring.length);
  gl.uniform1f(u.uTime, now / 1000 + 100);
  gl.uniform3fv(u.uC1, c1);
  gl.uniform3fv(u.uC2, c2);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  _mfDrawn = now;
}

function _mfFrame(now) {
  _mfRaf = 0;
  const row = _mfRow();
  // A leaving row keeps the frame it had until updateContextPanels' motion hides it.
  if (_mfShown && !_mfKind && row && row.style.visibility === 'hidden') { _mfShown = null; _mfBorder(row); }
  if (!_mfShown || !row) { if (_mf) _mf.cv.style.display = 'none'; return; }
  if (now - _mfDrawn >= MF_FRAME_MS || !_mf || _mf.cv.style.display !== 'block') _mfDraw(now, row);
  _mfRaf = requestAnimationFrame(_mfFrame);
}
