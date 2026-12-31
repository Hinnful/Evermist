'use strict';
// picture.js — a picture shown to both sides of the table: two copies side by side over the dimmed map, the left facing the bottom edge
// and the right turned for the far side, over the whole screen, two maps included.
// It comes and goes in patches of cloud noise, on a canvas over each hidden <img>, which takes back over once whole. ⚠ Never a CSS mask
// swapped every frame: the bare picture flashes while each one decodes.

const TV_PIC_IN_S = 1.9, TV_PIC_OUT_S = 1.0, TV_PIC_EDGE = 0.28, TV_PIC_GRID = 96;
// Two pictures, one coming in while the other goes. A side: { img, cv }; a picture: { sides: [left, turned], run: how it comes or goes now,
// hidden: it has not come in yet }.
const _tvPic = { el: null, pair: [], shown: null, last: 0 };

function _tvPicHash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function _tvPicNoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let xf = x - xi, yf = y - yi;
  xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf);
  const a = _tvPicHash(xi, yi, s), b = _tvPicHash(xi + 1, yi, s);
  const c = _tvPicHash(xi, yi + 1, s), d = _tvPicHash(xi + 1, yi + 1, s);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

// Per picture: the noise field once, in 0..1 with its contrast stretched.
function _tvPicField(img) {
  const seed = (Math.random() * 1e6) | 0, gw = TV_PIC_GRID;
  const gh = Math.max(8, Math.min(200, Math.round(gw * (img.naturalHeight || 10) / (img.naturalWidth || 16))));
  const f = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let v = 0, a = .5, k = 1, n = 0;
    for (let o = 0; o < 4; o++) { v += a * _tvPicNoise(x / gw * 4 * k, y / gw * 4 * k, seed + o * 17); n += a; a *= .5; k *= 2; }
    f[y * gw + x] = Math.min(1, Math.max(0, (v / n - .5) * 1.8 + .5));
  }
  return { f, ..._mapDrawOn(_mapCanvas(gw, gh)), data: new ImageData(gw, gh) };
}

function _tvPicDraw(p, t) {
  const { field } = p.run, e = t * (1 + TV_PIC_EDGE), d = field.data.data, f = field.f;
  for (let i = 0; i < f.length; i++) {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255;
    d[i * 4 + 3] = Math.min(1, Math.max(0, (e - f[i]) / TV_PIC_EDGE)) * 255;
  }
  field.c.putImageData(field.data, 0, 0);
  // The twin is laid out the same size, and it may not have decoded yet, so both canvases draw the left copy.
  const { img } = p.sides[0], r = img.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  for (const { cv } of p.sides) {
    if (cv.width !== w || cv.height !== h) {
      _mapFit(cv, { w, h });
      cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    }
    const g = cv.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    g.imageSmoothingEnabled = true;
    g.drawImage(field.el, 0, 0, w, h);
  }
}

const _tvPicSee = (p, img, cv) => { p.hidden = !img; for (const s of p.sides) { s.img.style.visibility = img ? '' : 'hidden'; s.cv.style.display = cv ? '' : 'none'; } };
const _tvPicDrop = p => { URL.revokeObjectURL(p.sides[0].img.src); p.sides.forEach(s => s.img.removeAttribute('src')); };
const _tvPicEnd = p => { p.run = null; _tvPicSee(p, true, false); };

function _tvPicFrame(now) {
  const dt = Math.min(0.05, (now - (_tvPic.last || now)) / 1000);
  _tvPic.last = now;
  let busy = false;
  for (const p of _tvPic.pair) {
    const s = p.run;
    if (!s) continue;
    s.t = s.in ? Math.min(1, s.t + dt / TV_PIC_IN_S) : Math.max(0, s.t - dt / TV_PIC_OUT_S);
    if (s.in && s.t === 1) _tvPicEnd(p);
    else if (!s.in && s.t === 0) { _tvPicEnd(p); _tvPicDrop(p); } else {
      _tvPicDraw(p, s.t < .5 ? 2 * s.t * s.t : 1 - Math.pow(2 - 2 * s.t, 2) / 2);
      busy = true;
    }
  }
  if (busy) requestAnimationFrame(_tvPicFrame); else _tvPic.last = 0;
}

function _tvPicRun(p, run) {
  p.run = run;
  _tvPicSee(p, false, true);
  _tvPicDraw(p, 0);
  if (!_tvPic.last) { _tvPic.last = performance.now(); requestAnimationFrame(_tvPicFrame); }
}

function _tvPicMake(name) {
  _tvPic.el = _kitHost(`<div${_uiAttrs({ id: name, class: 'both-sides' })}></div>`);
  _tvPic.pair = [0, 1].map(() => ({ run: null, hidden: false, sides: ['near', 'far'].map(side => {
    const img = new Image(), cv = _mapCanvas();
    img.className = cv.className = side;
    cv.style.display = 'none';
    _tvPic.el.append(img, cv);
    return { img, cv };
  }) }));
}

// A whole picture has no run left, so its way out starts from a full mask. One that never came in (skipped past while it decoded) is
// still hidden, and fading it out would flash it.
function _tvPicRetire(p) {
  const { img } = p.sides[0];
  if (!img.src) return;
  if (!img.naturalWidth || (!p.run && p.hidden)) { _tvPicDrop(p); return; }
  _tvPicRun(p, Object.assign(p.run || { t: 1, field: _tvPicField(img) }, { in: false }));
}

// The picture in a Blob over the screen, its place called `name`; null takes it down. A new one comes in while the old one goes.
kit.tv.picture = (name, blob) => {
  if (!_tvPic.el) _tvPicMake(name);
  const old = _tvPic.shown;
  if (!blob) {
    _tvPic.el.classList.remove('up');
    if (old) _tvPicRetire(old);
    _tvPic.shown = null;
    return;
  }
  const next = old === _tvPic.pair[0] ? _tvPic.pair[1] : _tvPic.pair[0], [{ img }, twin] = next.sides;
  if (img.src) URL.revokeObjectURL(img.src);
  next.run = null;
  _tvPicSee(next, false, false);
  _tvPic.shown = next;
  const url = URL.createObjectURL(blob);
  img.onload = () => {
    if (_tvPic.shown !== next) return;
    _tvPic.el.classList.add('up');
    _tvPicRun(next, { t: 0, in: true, field: _tvPicField(img) });
    if (old) _tvPicRetire(old);
  };
  img.src = url;
  twin.img.src = url;
};
