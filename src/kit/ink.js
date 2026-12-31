'use strict';
// ink.js — a canvas to draw on, and what it is drawn with: a value of values.css as a colour.

const _mapCanvas = (w, h) => { const el = document.createElement('canvas'); if (w) { el.width = w; el.height = h; } return el; };
const _mapFit = (el, { w, h }) => { if (el.width !== w || el.height !== h) { el.width = w; el.height = h; } };
const _mapDrawOn = el => ({ el, c: el.getContext('2d') });

// A tone is a value's name (values.css, --mark-…) or a thing's own '#rrggbb'. As a colour of `alpha`, on its way to `far` by `k`.
const _mapTones = {};
function _mapRgb(tone) {
  if (!_mapTones[tone]) {
    const h = tone[0] === '#' ? tone : _mapValue('--mark-' + tone);
    _mapTones[tone] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  return _mapTones[tone];
}
const _mapValue = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const _mapHex = n => (n + 256).toString(16).slice(1);
function _mapInk(tone, alpha = 1, far, k) {
  const to = far && _mapRgb(far), [r, g, b] = _mapRgb(tone).map((v, i) => (to ? Math.round(v + (to[i] - v) * k) : v));
  return '#' + _mapHex(r) + _mapHex(g) + _mapHex(b) + (alpha === 1 ? '' : _mapHex(Math.round(Math.max(0, Math.min(1, alpha)) * 255)));
}
// A colour already reckoned, [r, g, b] up to 255 each, as one of `alpha`.
const _inkOf = (rgb, alpha = 1) => '#' + rgb.map(v => _mapHex(Math.round(Math.max(0, Math.min(255, v))))).join('') + (alpha === 1 ? '' : _mapHex(Math.round(Math.max(0, Math.min(1, alpha)) * 255)));
