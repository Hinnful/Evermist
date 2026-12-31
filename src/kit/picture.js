'use strict';
// picture.js — `kit.pictures`: a file made into a picture to keep, and a kept one's address to draw it by.

const _piHeld = new Map();   // address → the picture loaded from it

async function _piHasAlpha(canvas) {
  const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
  return false;
}

// Frames would be lost to the canvas, so an animated file is kept whole.
async function _piAnimated(file) {
  if (!/^image\/(gif|webp|png)$/.test(file.type) || typeof ImageDecoder === 'undefined') return false;
  try {
    const dec = new ImageDecoder({ data: file.stream(), type: file.type });
    await dec.tracks.ready;
    const anim = !!(dec.tracks.selectedTrack && dec.tracks.selectedTrack.animated);
    dec.close();
    return anim;
  } catch (_) { return false; }
}

// createImageBitmap refuses SVG, which an <img> draws.
function _piViaImg(file) {
  return new Promise(res => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img.naturalWidth ? img : null); };
    img.onerror = () => { URL.revokeObjectURL(url); res(null); };
    img.src = url;
  });
}

kit.pictures = Object.freeze({
  // A small copy of a map's picture, a JPEG 400 px wide.
  thumb(picture, w, h) {
    const cv = document.createElement('canvas');
    cv.width = 400;
    cv.height = Math.round(400 * h / w);
    cv.getContext('2d').drawImage(picture, 0, 0, cv.width, cv.height);
    return new Promise(r => cv.toBlob(r, 'image/jpeg', 0.8));
  },
  // A map's size and its small copy, `film`: of its first frame; read off a file or an address, off the page. It rejects when it cannot.
  async measure(from, film) {
    const url = typeof from === 'string' ? from : URL.createObjectURL(from), el = document.createElement(film ? 'video' : 'img');
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timed out')), 30000);
        const ok = () => { clearTimeout(timer); resolve(); }, bad = () => { clearTimeout(timer); reject(new Error('unreadable')); };
        if (film) { _filmOpen(el, url).then(ok, bad); return; }
        el.onload = ok;
        el.onerror = bad;
        el.src = url;
      });
      const w = film ? el.videoWidth : el.naturalWidth, h = film ? el.videoHeight : el.naturalHeight;
      if (!w || !h) throw new Error('no size');
      return { w, h, thumb: await kit.pictures.thumb(el, w, h) };
    } finally {
      if (url !== from) URL.revokeObjectURL(url);
      if (film) _filmDrop(el);
    }
  },
  // A Blob, or null for a file that will not decode. size(w, h) answers { w, h }, what it is drawn at; a photograph that keeps its size
  // stays the file it was.
  async decode(file, size) {
    if (file.type === 'image/svg+xml') return (await _piViaImg(file)) ? file : null;
    if (await _piAnimated(file)) return file;
    let src;
    try { src = await createImageBitmap(file); } catch (_) { src = await _piViaImg(file); }
    if (!src) return null;
    const w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, fit = size(w, h);
    const done = () => { if (src.close) src.close(); };
    if (file.type === 'image/jpeg' && fit.w === w && fit.h === h) { done(); return file; }
    const cv = document.createElement('canvas');
    cv.width = fit.w;
    cv.height = fit.h;
    const g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, fit.w, fit.h);
    done();
    const png = file.type !== 'image/jpeg' && await _piHasAlpha(cv);
    return new Promise(r => cv.toBlob(b => r(b), png ? 'image/png' : 'image/jpeg', 0.9));
  },
  // Its address until drop(). ⚠ The picture stays loaded: a tile a search hid and brings back would paint blank for a frame.
  address(blob) {
    const url = URL.createObjectURL(blob), img = new Image();
    img.src = url;
    _piHeld.set(url, img);
    return url;
  },
  // How large the picture at an address is: { w, h }, or null for one that cannot be read.
  size: url => new Promise(res => {
    const img = new Image();
    img.onload = () => res({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => res(null);
    img.src = url;
  }),
  drop(url) {
    _piHeld.delete(url);
    URL.revokeObjectURL(url);
  },
});
