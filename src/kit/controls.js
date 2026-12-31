'use strict';
// controls.js — the builders of what is typed into, switched, ticked or dragged, and what each answers. Its helpers and
// escaping are components.js's, which loads before it.

// ─── Fields ───────────────────────────────────────────────────────────────────
// Everything typed into. The look is components.css's, the keys, Esc and the saving field.js's.
// `number` asks for digits, `attrs` go on the input, `cls` on the field.
function _uiInputHtml(o, cls) {
  return '<input' + _uiAttrs(Object.assign({ class: cls || null, id: o.id, type: 'text', inputmode: o.number ? 'numeric' : null, value: o.value,
    placeholder: o.ph, maxlength: o.max, title: o.title, spellcheck: 'false', autocomplete: 'off' }, o.attrs)) + '>';
}
// What is typed cannot be trimmed to its capitals: an <input> clips at its line, the tails of у and р with it. So its line is lifted by
// how far the font's capitals stand under the middle of its own line, measured for each type size and handed to components.css as
// --low-12 and the like. ⚠ Measured at the size it is drawn at: the browser rounds a font's ascent there to a whole pixel.
function uiTypedLine() {
  const root = getComputedStyle(document.documentElement), k = (parseFloat(root.getPropertyValue('--ui-zoom')) || 1) * devicePixelRatio;
  const ruler = document.createElement('canvas'), c = ruler.getContext('2d'), face = root.getPropertyValue('--t-face');
  c.font = `500 ${root.getPropertyValue('--ruler')} ${face}`;
  const cap = c.measureText('H').actualBoundingBoxAscent / 1000;
  for (const size of [11, 12, 14]) {
    c.font = `500 ${size * k}px ${face}`;
    const m = c.measureText('H');
    document.documentElement.style.setProperty('--low-' + size, (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent - cap * size * k) / 2 / k + 'px');
  }
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', uiTypedLine, { once: true });
}
if (typeof document !== 'undefined' && document.documentElement) uiTypedLine();
const _uiUnitHtml = s => s === undefined ? '' : '<span class="ui-unit">' + _uiEsc(s) + '</span>';

// One line of text or a number. kind: 'large' | 'title' | 'name' (typed where a name stands); need: it waits for an answer.
// An icon, an arrow to drag (`scrub`), a prefix, a unit or a screen's own markup (`before`, `after`) puts a box round it.
function uiFieldHtml(o) {
  const c = ['ui-field'].concat(o.kind || [], o.need ? 'need' : [], o.cls || []).join(' ');
  if (![o.icon, o.scrub, o.pre, o.unit, o.before, o.after].some(x => x !== undefined)) return _uiInputHtml(o, c);
  const tag = o.icon ? 'label' : 'span';
  return '<' + tag + ' class="' + c + '">' + _uiIconHtml(o.icon) + (o.scrub ? '<span class="ui-scrub">' + uiIcon('scrub', 14) + '</span>' : '') +
    _uiUnitHtml(o.pre) + (o.before || '') + _uiInputHtml(o) + _uiUnitHtml(o.unit) + (o.after || '') + '</' + tag + '>';
}
const uiField = o => _uiNode(uiFieldHtml(o));
const uiSearchHtml = o => uiFieldHtml(Object.assign({ icon: 'search' }, o));

// The two buttons of a field picked from (`.ui-field.pick`): its value, and the arrow that opens the same list.
function uiPickInner(o) {
  return '<button type="button" class="ui-field-value' + (o.cls ? ' ' + o.cls : '') + '"' + _uiAttrs({ title: o.title }) + '>' + (o.html || '') + '</button>' +
    uiToolHtml({ kind: 'chev', title: o.chevTitle });
}
const uiPickHtml = o => '<span class="ui-field pick"' + _uiAttrs({ id: o.id }) + '>' + uiPickInner(o) + '</span>';

// A value from a list the system draws: options are [value, words].
function uiSelectHtml(o) {
  return '<select class="ui-field"' + _uiAttrs(o.attrs) + '>' + o.options.map(([v, words]) =>
    '<option' + _uiAttrs({ value: v, selected: String(v) === String(o.value) }) + '>' + _uiEsc(words) + '</option>').join('') + '</select>';
}

// Words that run on. bare: no plate until the pointer is on it. tag 'textarea' for plain lines, 'div' for a note (note.js).
function uiTextHtml(o) {
  const tag = o.tag || 'div';
  return '<' + tag + _uiAttrs(Object.assign({ class: 'ui-text' + (o.bare ? ' bare' : '') + (o.cls ? ' ' + o.cls : ''), id: o.id, placeholder: o.ph,
    spellcheck: 'false' }, o.attrs)) + '></' + tag + '>';
}

// A value typed on the page it is read on, in the type of the words round it. long: it runs on, and its whole paragraph
// lights; one: Enter still ends it. plaintext-only keeps a paste from bringing its markup in.
function uiEditHtml(o) {
  return '<span' + _uiAttrs(Object.assign({ class: 'ui-edit' + (o.long ? ' long' : '') + (o.cls ? ' ' + o.cls : ''), contenteditable: 'plaintext-only',
    spellcheck: 'false', 'data-ph': o.ph || '', 'data-one': !!o.one }, o.attrs)) + '>' + (o.html !== undefined ? o.html : _uiEsc(o.value == null ? '' : o.value)) + '</span>';
}

// A table's cell. kind: its variants ('field num'); `input` makes it typed into, an uiFieldHtml option, `state` that input's
// own word (strong, sample); `before` and `html` stand on its two sides, `words`: the `html` is one line of bare words, a
// `status` word after it, which it gives way to. tag: 'td' or 'th' in a table of rows.
function uiCellHtml(o) {
  const tag = o.tag || 'div', words = o.html && (o.words || /\bhead\b/.test(o.kind));
  return '<' + tag + _uiAttrs(Object.assign({ class: ['ui-cell'].concat(o.kind || [], o.cls || []).join(' ') }, o.attrs)) + '>' +
    (o.before || '') + (o.input ? _uiInputHtml(o.input, o.input.state) : '') + (o.status ? '<div class="l1"><span class="nm">' + o.html + '</span>' + uiStatusHtml(o.status) + '</div>' : words ? '<span class="tx">' + o.html + '</span>' : o.html || '') + '</' + tag + '>';
}

// ─── Common controls ──────────────────────────────────────────────────────────
// A switch, a checkbox, a slider, a swatch and a progress line: the markup, what a press and a key do (design-method.md,
// "Behaviour"), and a …Set for a value that came from elsewhere. The picker's own
// behaviour is colorPicker.js. `set` applies and saves at once, `get` reads what holds now.

function uiSwitchHtml(o) {
  return '<button' + _uiAttrs({ type: 'button', id: o.id, class: 'ui-switch', role: 'switch', 'aria-checked': String(!!o.on), 'aria-label': o.label }) + _uiOffAttrs(o) + '></button>';
}
// The words and their switch; the whole row presses.
function uiSwitchRowHtml(o) {
  return '<div class="ui-swrow"' + _uiAttrs(o.attrs) + _uiOffAttrs(o) + '><span>' + _uiEsc(o.label) + '</span>' + uiSwitchHtml({ id: o.id, on: o.on, label: o.label }) + '</div>';
}
const uiSwitchSet = (sw, on) => sw.setAttribute('aria-checked', String(!!on));
function uiSwitchWire(box, o) {
  const sw = box.matches('.ui-switch') ? box : box.querySelector('.ui-switch');
  box.addEventListener('click', () => { o.set(!o.get()); uiSwitchSet(sw, o.get()); });
  uiSwitchSet(sw, o.get());
}

// on: true, false, 'part' (some of what it stands for) or 'done' (cannot be picked again). mark: the picture of one, in a row
// that is a button itself. The screen hears its click, or its row's.
const _uiTickWord = on => (on === true ? 'on' : on || '');
function uiTickHtml(o) {
  const cls = ['ui-tick', _uiTickWord(o.on)].filter(Boolean).join(' ');
  if (o.mark || o.on === 'done') return '<span class="' + cls + '"></span>';
  return '<button' + _uiAttrs(Object.assign({ type: 'button', id: o.id, class: cls, role: 'checkbox', 'aria-checked': o.on === 'part' ? 'mixed' : String(!!o.on) }, o.attrs)) + _uiOffAttrs(o) + '></button>';
}
function uiTickSet(el, on) {
  for (const k of ['on', 'part', 'done']) el.classList.toggle(k, _uiTickWord(on) === k);
  if (el.tagName === 'BUTTON') el.setAttribute('aria-checked', on === 'part' ? 'mixed' : String(!!on));
}

// A list of boxes drawn again by `draw`: the one that had the focus (by its data-tick) has it after. Answers false when it
// is gone from the list, so the window can take the keys instead of the map.
function uiTickKeep(box, draw) {
  const at = document.activeElement, key = box.contains(at) ? at.dataset.tick : undefined;
  draw();
  const again = key !== undefined && [...box.querySelectorAll('[data-tick]')].find(b => b.dataset.tick === key);
  if (again) again.focus({ preventScroll: true });
  return key === undefined || !!again;
}

// Esc while something is dragged takes the drag back and does nothing else, ahead of every other Esc: this file loads before
// menu.js. A drag that is not uiPull's says whether it runs and how it goes back. The release after it is no click.
let _uiPulling = null;
const _uiDrags = [{ on: () => !!_uiPulling && _uiPulling.on(), cancel: () => _uiPulling.cancel() }];
function uiDragWire(on, cancel) { _uiDrags.push({ on, cancel }); }
function _uiDragEsc(e) {
  const d = e.key === 'Escape' && _uiDrags.find(x => x.on());
  if (!d) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  d.cancel();
  // ⚠ pointerup, never mouseup: a drag that prevents its pointerdown gets no mouseup, and the wait then ate the next click
  // the DM made. A release that never came is over with the next press.
  const ends = ['pointerup', 'pointercancel', 'pointerdown'];
  const over = p => {
    ends.forEach(k => window.removeEventListener(k, over, true));
    if (p.type !== 'pointerup') return;
    const eat = c => { c.preventDefault(); c.stopPropagation(); };
    window.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', eat, true));
  };
  ends.forEach(k => window.addEventListener(k, over, true));
}
if (typeof window !== 'undefined') window.addEventListener('keydown', _uiDragEsc, true);

// One press that travels, wherever the pointer goes, out of the window too: move(dx, dy, e) in screen px as it goes, done(e,
// moved, cancelled) at the release, or at the first move with no button down when the release never came. Esc takes it back: move(0, 0) and
// done with `cancelled`. With `start` a hand's tremor
// is no drag: start(e) runs once the press has travelled DRAG_START_PX, and nothing moves before it.
function uiPull(press, move, done, start) {
  let on = !start;
  const go = e => {
    if (!e.buttons) { end(e); return; }
    const dx = e.clientX - press.clientX, dy = e.clientY - press.clientY;
    if (!on) {
      if (Math.hypot(dx, dy) < DRAG_START_PX) return;
      on = true;
      start(e);
    }
    move(dx, dy, e);
  };
  const end = e => {
    window.removeEventListener('mousemove', go, true);
    window.removeEventListener('mouseup', end, true);
    _uiPulling = null;
    if (done) done(e, on, false);
  };
  _uiPulling = { on: () => on, cancel: () => {
    window.removeEventListener('mousemove', go, true);
    window.removeEventListener('mouseup', end, true);
    _uiPulling = null;
    move(0, 0, press);
    if (done) done(press, true, true);
  } };
  window.addEventListener('mousemove', go, true);
  window.addEventListener('mouseup', end, true);
}

// kind: 'hue' | 'alpha', the picker's strips. --at is how far along the knob stands, in percent.
const _uiAt = (v, min, max) => +(Math.max(0, Math.min(1, (v - min) / (max - min))) * 100).toFixed(2);
function uiSliderHtml(o) {
  const min = o.min || 0, max = o.max === undefined ? 100 : o.max;
  return '<span class="ui-slider' + (o.kind ? ' ' + o.kind : '') + '" style="--at:' + _uiAt(o.value, min, max) + '"><input' +
    _uiAttrs({ type: 'range', id: o.id, min, max, value: o.value }) + _uiOffAttrs(o) + '></span>';
}
function uiSliderSet(input, v) {
  input.value = v;
  input.parentElement.style.setProperty('--at', _uiAt(+input.value, +input.min, +input.max));
}
function uiSliderWire(input, set) {
  input.addEventListener('input', () => { uiSliderSet(input, input.value); set(+input.value); });
  uiSliderSet(input, input.value);
}

// c: the colour; any: the last of a row, which opens the picker; sample: a colour only shown, worn from --c round it.
function uiSwatchHtml(o) {
  if (o.sample) return '<span class="ui-swatch sample"' + _uiAttrs({ style: o.c && '--c:' + o.c }) + '></span>';
  return '<button' + _uiAttrs(Object.assign({ type: 'button', id: o.id, class: 'ui-swatch' + (o.any ? ' any' : '') + (o.on ? ' on' : ''), 'data-color': o.c, style: o.c && '--c:' + o.c }, o.attrs)) + _uiOffAttrs(o) + '></button>';
}
// The ring on the ready colour `c`, on the last one when it is none of them.
function uiSwatchesSet(box, c) {
  const all = [...box.querySelectorAll('.ui-swatch')], hit = all.find(b => b.dataset.color === String(c).toLowerCase());
  for (const b of all) b.classList.toggle('on', hit ? b === hit : b.matches('.any'));
}
function uiSwatchesWire(box, set) {
  box.addEventListener('click', e => { const b = e.target.closest('[data-color]'); if (b) { set(b.dataset.color); uiSwatchesSet(box, b.dataset.color); } });
}

// The colour picker: the square, the hue, the opacity and the code. label names the square, `hue`, `alpha`, `code` and
// `num` (the opacity typed) are what each part takes: an id, a title, a value.
function uiPickerHtml(o) {
  return '<div class="ui-picker"' + _uiAttrs({ id: o.id }) + '><div' + _uiAttrs({ class: 'ui-picker-area', role: 'slider', tabindex: '0', 'aria-label': o.label }) + '></div>' +
    uiSliderHtml(Object.assign({ kind: 'hue', max: 360, value: 0 }, o.hue)) + uiSliderHtml(Object.assign({ kind: 'alpha' }, o.alpha)) +
    '<span class="ui-field">' + uiSwatchHtml({ sample: true }) + '<span class="ui-picker-code"><span class="ui-unit">#</span>' + _uiInputHtml(Object.assign({ max: 7 }, o.code)) + '</span>' +
    '<i class="ui-sep v"></i>' + _uiInputHtml(Object.assign({ number: true, value: o.alpha.value }, o.num), 'ui-picker-num') + _uiUnitHtml('%') + '</span></div>';
}

// kind: 'line', 2 along an edge. at: percent, or 'wait' while no end is known; anything else is a line at rest.
function uiProgressHtml(o) {
  return '<div' + _uiAttrs({ class: 'ui-progress' + (o.kind ? ' ' + o.kind : '') + (o.at === 'wait' ? ' wait' : ''), id: o.id, role: 'progressbar', style: '--at:' + (+o.at || 0) }) + '></div>';
}
function uiProgressSet(el, at) {
  el.classList.toggle('wait', at === 'wait');
  el.style.setProperty('--at', Math.max(0, Math.min(100, +at || 0)));
}
