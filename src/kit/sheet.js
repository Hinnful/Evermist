'use strict';
// sheet.js — `kit.sheets`: a picture drawn away from the page, with outlines, names and a ruled grid over it. A sheet is handed out
// whole and never drawn on by a screen, which asks it for its bytes. ⚠ NOTHING HERE TOUCHES THE MAP ON THE PAGE, so neither screen flickers.

function _sheetNew(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}


// A thin light line over a dark one, so it shows on a pale picture and a dark one.
function _sheetLine(c, lw, path) {
  c.lineJoin = 'round';
  for (const [tone, w] of [['--survey-under', lw + 2], ['--survey-line', lw]]) { c.strokeStyle = _sheetTone(tone); c.lineWidth = w; c.beginPath(); path(); c.stroke(); }
}
const _sheetTone = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const _sheetFont = size => '600 ' + size + 'px sans-serif';
function _sheetPlate(c, text, x, y, size, centred) {
  c.font = _sheetFont(size);
  const w = c.measureText(text).width + size * 0.7, h = size * 1.4;
  const left = Math.max(0, Math.min(c.canvas.width - w, centred ? x - w / 2 : x)), top = Math.max(0, Math.min(c.canvas.height - h, y));
  c.fillStyle = _sheetTone('--survey-plate');
  c.fillRect(left, top, w, h);
  c.fillStyle = _sheetTone('--survey-words');
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText(text, left + size * 0.35, top + h / 2);
}

// The first frame of a film, in an element no page holds. Refuses with 'unread' or 'slow'.
async function _sheetFilm(path) {
  const film = document.createElement('video');
  film.muted = true;
  film.preload = 'auto';
  await new Promise((res, rej) => {
    film.onloadeddata = res;
    film.onerror = () => rej(new Error('unread'));
    setTimeout(() => rej(new Error('slow')), 10000);
    film.src = 'file:///' + path.replace(/\\/g, '/');
  }).catch(err => { _sheetFilmGo(film); throw err; });
  await new Promise(res => {
    film.onseeked = res;
    film.currentTime = 0.001;
    setTimeout(res, 2000);
  });
  return film;
}
function _sheetFilmGo(film) { film.onloadeddata = film.onerror = film.onseeked = null; film.src = ''; }

// `from`: { still: a Blob or a sheet } or { film: a file's path, width: the picture's own }. A still is decoded straight to the size asked
// for, off the main thread.
async function _sheetCrop(c, from, crop, out) {
  c.imageSmoothingQuality = 'high';
  if (from.film) {
    const film = await _sheetFilm(from.film), k = film.videoWidth / from.width;
    c.drawImage(film, crop.x * k, crop.y * k, crop.w * k, crop.h * k, 0, 0, out.w, out.h);
    _sheetFilmGo(film);
    return;
  }
  const still = await createImageBitmap(from.still, crop.x, crop.y, crop.w, crop.h, { resizeWidth: out.w, resizeHeight: out.h, resizeQuality: 'high' });
  c.drawImage(still, 0, 0);
  still.close();
}

kit.sheets = Object.freeze({
  // A sheet's bytes.
  jpeg: (sheet, quality) => new Promise((res, rej) => sheet.toBlob(b => (b ? res(b) : rej(new Error('unwritten'))), 'image/jpeg', quality)),
  // A survey of a part of a picture, as a sheet: `from` as above, `crop` { x, y, w, h } in its own px, `out` { w, h }; `outlines` closed rings of points
  // in its px, `names` { text, x, y } there too; `rules` { across, down }, each a line { at: 0 to 1 along the side, label }, keep(places, width, gap) saying
  // which labels stand clear of each other.
  async survey({ from, crop, out, outlines, names, rules, keep }) {
    const sheet = _sheetNew(out.w, out.h), c = sheet.getContext('2d'), size = Math.max(11, Math.min(18, Math.round(out.w / 70)));
    await _sheetCrop(c, from, crop, out);
    const X = x => (x - crop.x) / crop.w * out.w, Y = y => (y - crop.y) / crop.h * out.h;
    for (const rings of outlines) {
      _sheetLine(c, Math.max(1, out.w / 900), () => { for (const ring of rings) { ring.forEach((v, i) => (i ? c.lineTo(X(v.x), Y(v.y)) : c.moveTo(X(v.x), Y(v.y)))); c.closePath(); } });
    }
    for (const { text, x, y } of names) if (X(x) >= 0 && Y(y) >= 0 && X(x) <= out.w && Y(y) <= out.h) _sheetPlate(c, text, X(x), Y(y) - size * 0.7, size, true);
    const lw = Math.max(1, out.w / 1400), xs = rules.across.map(r => r.at * out.w), ys = rules.down.map(r => r.at * out.h);
    for (const x of xs) _sheetLine(c, lw, () => { c.moveTo(x, 0); c.lineTo(x, out.h); });
    for (const y of ys) _sheetLine(c, lw, () => { c.moveTo(0, y); c.lineTo(out.w, y); });
    c.font = _sheetFont(size);
    const keepX = keep(xs, c.measureText('100.0%').width + size, 4), keepY = keep(ys, size * 1.6, 2);
    xs.forEach((x, i) => { if (keepX[i]) _sheetPlate(c, rules.across[i].label, x + 2, 2, size); });
    ys.forEach((y, i) => { if (keepY[i]) _sheetPlate(c, rules.down[i].label, 2, y + 2, size); });
    return sheet;
  },
});
