'use strict';
// colorPicker.js — what the colour picker (uiPickerHtml, controls.js) answers: a drag and the arrows in its square, the hue
// strip and the typed code; and the HSV maths behind them.

// set(hex) hears every change as it goes; get() is read by the returned refresh(), which a colour changed elsewhere calls. The
// opacity strip and its number are the screen's own (uiSliderWire, uiNumberWire).
function uiPickerWire(root, o) {
  const area = root.querySelector('.ui-picker-area'), hue = root.querySelector('.ui-slider.hue > input'), code = root.querySelector('.ui-picker-code > input');
  const p = { h: 0, s: 0, v: 0 };

  function paint() {
    const hex = _cpHsvToHex(p.h, p.s, p.v);
    for (const [k, v] of [['--hue', 'hsl(' + p.h + ' 100% 50%)'], ['--x', p.s * 100], ['--y', (1 - p.v) * 100], ['--c', hex]]) root.style.setProperty(k, v);
    if (document.activeElement !== hue) uiSliderSet(hue, Math.round(p.h));
    if (document.activeElement !== code) code.value = hex.slice(1).toUpperCase();
  }
  function change(part) {
    Object.assign(p, part);
    o.set(_cpHsvToHex(p.h, p.s, p.v));
    paint();
  }
  const hold = n => Math.max(0, Math.min(1, n));

  area.addEventListener('mousedown', e => {
    e.preventDefault();   // no selection starts under the drag; the focus is given by hand for it
    area.focus({ preventScroll: true });
    // Read once: a read every move forces a layout. The box shares the pointer's space whatever `zoom` it stands under.
    const box = area.getBoundingClientRect();
    const pick = ev => change({ s: hold((ev.clientX - box.left) / box.width), v: hold(1 - (ev.clientY - box.top) / box.height) });
    uiPull(e, (dx, dy, ev) => pick(ev));
    pick(e);
  });
  area.addEventListener('keydown', e => {
    const [ds, dv] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key] || [];
    if (ds === undefined) return;
    e.preventDefault();
    change({ s: hold(p.s + ds / 100), v: hold(p.v + dv / 100) });
  });
  uiSliderWire(hue, h => change({ h }));
  code.addEventListener('change', () => {
    let v = code.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
    if (v.length === 3) v = v.split('').map(c => c + c).join('');
    if (v.length === 6) read(v);
    code.value = _cpHsvToHex(p.h, p.s, p.v).slice(1).toUpperCase();
    if (v.length === 6) o.set('#' + v.toLowerCase());
  });
  function read(hex) {
    [p.h, p.s, p.v] = _cpRgbToHsv(..._cpHexToRgb(hex));
    paint();
  }
  return { refresh: () => read(o.get()) };
}

function _cpHexToRgb(hex) {
  hex = String(hex || '').replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  if (hex.length !== 6) hex = '000000';
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function _cpRgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx];
}
function _cpHsvToRgb(h, s, v) {
  const i = Math.floor(h / 60) % 6, f = h / 60 - Math.floor(h / 60);
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i]
    .map(x => Math.round(x * 255));
}
function _cpHsvToHex(h, s, v) {
  return '#' + _cpHsvToRgb(h, s, v).map(x => x.toString(16).padStart(2, '0')).join('');
}
