'use strict';
// stageControls.js — the live examples of the common controls (stage.js, whose rule binds here too: a rule is told on its
// outcome): a switch, a checkbox, a slider, a swatch, the colour picker and a scrollbar, made and wired by the app's own
// functions (components.js, colorPicker.js). Each page keeps what its screen would save in SC_SAVED and says it in words.

const SC_SAVED = { rooms: true, light: false, picked: new Set(), open: '', tracks: new Set(['0']), size: 40, sets: 0, opacity: 60, colour: '#d9574a', hand: 'рука' };
const _scEl = (id) => document.getElementById(id);
const _scSay = (id, words) => { _scEl(id).textContent = words; };
const _scBlk = (label, html, note) => uiLabelledHtml({ label, html: html + (note ? uiNoteHtml({ id: note }) : '') });
const _scColumn = (html) => document.getElementById('sg').insertAdjacentHTML('beforeend', '<div class="sg-fields">' + html + '</div>');
const SC_OFF = 'Сначала откройте карту';
const SC_BEASTS = ['Гоблин', 'Огр', 'Вампир', 'Гуль'];

// The map's shortcut: B takes the brush, asked of the app's own test as input.js asks it.
function _scHand() {
  _scSay('sc-hand', 'В руке: ' + SC_SAVED.hand);
  document.addEventListener('keydown', (e) => { if (!uiTyping(e.target) && e.code === 'KeyB') { SC_SAVED.hand = 'кисть'; _scSay('sc-hand', 'В руке: кисть'); } });
}
const _scKnob = (input) => { const box = input.parentElement, r = box.getBoundingClientRect(); return r.left + parseFloat(getComputedStyle(box, '::after').left); };

function _scBeasts() {
  const s = SC_SAVED, n = s.picked.size, ids = SC_BEASTS.map((_, i) => String(i));
  uiTickKeep(_scEl('sc-beasts'), () => {
    _scEl('sc-beasts').innerHTML = '<table class="bs-t"><tbody>' + ids.map((id) => '<tr class="' + (s.picked.has(id) ? 'sel' : '') + '" data-id="' + id + '">' +
      uiCellHtml({ tag: 'td', kind: 'tick', html: uiTickHtml({ on: s.picked.has(id), attrs: { 'data-tick': id } }) }) + uiCellHtml({ tag: 'td', kind: 'nm', html: SC_BEASTS[id] }) + '</tr>').join('') + '</tbody></table>';
  });
  uiTickSet(_scEl('sc-all'), n === ids.length ? true : n ? 'part' : false);
  _scSay('sc-count', n ? 'Отмечено: ' + n : 'Ничего не отмечено');
  _scSay('sc-open', 'Страница: ' + (s.open || 'закрыта'));
}
function _scTracks() {
  uiTickKeep(_scEl('sc-tracks'), () => { _scEl('sc-tracks').innerHTML = SG_TRACKS.slice(0, 3).map((name, i) => uiRowHtml({ ink: true, sel: SC_SAVED.tracks.has(String(i)), attrs: { 'data-id': i },
    html: uiTickHtml({ on: SC_SAVED.tracks.has(String(i)), attrs: { 'data-tick': i } }) + '<span class="nm">' + name + '</span>' })).join(''); });
}
const _scFlip = (set, id) => { if (set.has(id)) set.delete(id); else set.add(id); };
const _scColour = (c) => { SC_SAVED.colour = c; _scSay('sc-colour', 'Сохранено: ' + c); };
const _scPickerHtml = (id) => uiPickerHtml({ id, label: 'Цвет', hue: { title: 'Оттенок' }, alpha: { value: 100, title: 'Прозрачность' }, code: { id: id + '-code' } });
function _scPicker(id) {
  uiSliderWire(document.querySelector('#' + id + ' .alpha > input'), () => {});
  const p = uiPickerWire(_scEl(id), { get: () => SC_SAVED.colour, set: (c) => { _scColour(c); if (_scEl('sc-row')) uiSwatchesSet(_scEl('sc-row'), c); } });
  p.refresh();
  return p;
}

// Each page: what it builds, what stands on it (`see`), and which rules a press or a key proved, from what stood before and after.
const SC = {
  switch: {
    build() {
      _scColumn('<div>' + uiSwitchRowHtml({ id: 'sc-rooms', label: 'Названия комнат' }) + uiSwitchRowHtml({ id: 'sc-light', label: 'Свет' }) +
        uiSwitchRowHtml({ id: 'sc-off', label: 'План этажа', disabled: SC_OFF }) + '</div><span class="ui-note" id="sc-said"></span>');
      const say = () => _scSay('sc-said', 'Сохранено: названия ' + (SC_SAVED.rooms ? 'видны' : 'спрятаны') + ', свет ' + (SC_SAVED.light ? 'горит' : 'погашен'));
      for (const [id, k] of [['sc-rooms', 'rooms'], ['sc-light', 'light'], ['sc-off', 'off']]) uiSwitchWire(_scEl(id).parentElement, { get: () => !!SC_SAVED[k], set: (on) => { SC_SAVED[k] = on; say(); } });
      say();
    },
    see: () => ({ on: ['sc-rooms', 'sc-light', 'sc-off'].map((id) => _scEl(id).getAttribute('aria-checked') === 'true'), saved: [SC_SAVED.rooms, SC_SAVED.light, !!SC_SAVED.off], at: (document.activeElement || {}).id }),
    told(on, b, a, key) {
      const i = ['sc-rooms', 'sc-light', 'sc-off'].findIndex((id) => _scEl(id).parentElement.contains(on));
      if (i < 0) return;
      const turned = a.on[i] !== b.on[i] && a.saved[i] === a.on[i] && a.on.every((v, k) => k === i || v === b.on[k]);
      if (i === 2) { if (!turned && (!key || key === 'Enter')) _sgTell('off'); } else if (turned) _sgTell(key ? 'keys' : on.closest('.ui-switch') ? 'press' : 'label');
    },
  },
  tick: {
    build() {
      _scColumn('<div class="sc-list"><div class="ui-bar head">' + uiTickHtml({ id: 'sc-all' }) + '<span class="ui-note" id="sc-count"></span></div><div id="sc-beasts"></div></div><span class="ui-note" id="sc-open"></span>' + _scBlk('Скачать треки', '<div id="sc-tracks"></div>'));
      _scEl('sc-all').addEventListener('click', () => { const s = SC_SAVED.picked; if (s.size) s.clear(); else SC_BEASTS.forEach((_, i) => s.add(String(i))); _scBeasts(); });
      _scEl('sc-beasts').addEventListener('click', (e) => {
        const id = (e.target.closest('tr') || { dataset: {} }).dataset.id;
        if (e.target.closest('[data-tick]')) _scFlip(SC_SAVED.picked, id); else if (id) SC_SAVED.open = SC_BEASTS[id];
        _scBeasts();
      });
      _scEl('sc-tracks').addEventListener('click', (e) => { const r = e.target.closest('[data-id]'); if (r) { _scFlip(SC_SAVED.tracks, r.dataset.id); _scTracks(); } });
      _scBeasts();
      _scTracks();
    },
    see: () => ({ boxes: [...document.querySelectorAll('#sc-beasts [role=checkbox]')].map((b) => b.getAttribute('aria-checked') === 'true'), tracks: [...document.querySelectorAll('#sc-tracks [role=checkbox]')].map((b) => b.getAttribute('aria-checked') === 'true'),
      all: _scEl('sc-all').getAttribute('aria-checked'), open: SC_SAVED.open, held: ((document.activeElement || {}).dataset || {}).tick }),
    told(on, b, a, key) {
      const changed = (k) => a[k].filter((v, i) => v !== b[k][i]).length;
      if (on.id === 'sc-all') { if (b.all === 'mixed' ? a.all === 'false' : a.boxes.every((v) => v === (b.all === 'false'))) _sgTell('all'); return; }
      if (key) { if (key === ' ' && changed('boxes') + changed('tracks') === 1 && a.held !== undefined && a.held === b.held) _sgTell('keys'); return; }
      if (on.dataset.tick !== undefined && changed('boxes') === 1 && a.open === b.open) _sgTell('press');
      if (on.dataset.tick === undefined && changed('tracks') === 1) _sgTell('label');
    },
  },
  slider: {
    build() {
      _scColumn(_scBlk('Громкость', uiSliderHtml({ id: 'sc-size', value: SC_SAVED.size, title: 'Громкость' }), 'sc-said') + _scBlk('Прозрачность', uiSliderHtml({ id: 'sc-dead', value: 60, disabled: SC_OFF })) + '<span class="ui-note" id="sc-hand"></span>');
      const say = () => _scSay('sc-said', 'Сохранено: ' + SC_SAVED.size);
      uiSliderWire(_scEl('sc-size'), (v) => { SC_SAVED.size = v; SC_SAVED.sets++; say(); });
      uiSliderWire(_scEl('sc-dead'), (v) => { SC_SAVED.opacity = v; });
      _scHand();
      say();
    },
    see: () => ({ v: +_scEl('sc-size').value, saved: SC_SAVED.size, sets: SC_SAVED.sets, knob: _scKnob(_scEl('sc-size')), dead: +_scEl('sc-dead').value, hand: SC_SAVED.hand, at: (document.activeElement || {}).id }),
    told(on, b, a, key, from, to) {
      if (on.id === 'sc-dead' && a.dead === b.dead && (!key || /^(Arrow|Home|End)/.test(key))) _sgTell('off');
      if (key && b.at === 'sc-size') {
        if ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[key] === a.v - b.v || key === 'Home' && a.v === 0 || key === 'End' && a.v === 100) { if (a.saved === a.v) _sgTell('keys'); }
        if (a.hand !== b.hand && a.v === b.v) _sgTell('free');
      }
      if (key || on.id !== 'sc-size') return;
      const box = on.parentElement.getBoundingClientRect(), x = Math.max(box.left, Math.min(box.right, to.x));
      if (Math.abs(a.knob - x) > 2 || a.saved !== a.v || a.v === b.v) return;
      if (Math.abs(to.x - from.x) < 3) _sgTell('track'); else if (a.sets - b.sets > 1) _sgTell('drag');
    },
  },
  swatch: {
    build() {
      _scColumn(_scBlk('Цвет сетки', _kh(kit.swatches({ name: 'sc-row', colours: ['#ffffff', '#8a8f98', '#e8b23a', '#d9574a'].map((c) => [c]), any: { name: 'sc-any' } })), 'sc-colour') + '<span class="ui-note" id="sc-hand"></span>' +
        '<div class="ui-pop" id="sc-pop" hidden><div class="ui-wbody">' + _scPickerHtml('sc-picker') + '</div></div>');
      const pop = _scEl('sc-pop'), picker = _scPicker('sc-picker');
      uiSwatchesWire(_scEl('sc-row'), (c) => { _scColour(c); picker.refresh(); });
      uiSwatchesSet(_scEl('sc-row'), SC_SAVED.colour);
      _scEl('sc-any').addEventListener('click', () => {
        const again = !pop.hidden;
        uiSurfaceClose(pop);
        if (again) return;
        pop.hidden = false;
        uiSurfaceOpen(pop, { owner: () => _scEl('sc-any'), wheel: false, onClose: () => { pop.hidden = true; } });
      });
      _scHand();
      _scColour(SC_SAVED.colour);
    },
    see: () => ({ ring: [...document.querySelectorAll('#sc-row .ui-swatch')].findIndex((b) => getComputedStyle(b).outlineStyle === 'solid' && b.matches('.on')), colour: SC_SAVED.colour, open: !_scEl('sc-pop').hidden, at: document.activeElement }),
    told(on, b, a, key) {
      const all = [...document.querySelectorAll('#sc-row .ui-swatch')], i = all.indexOf(on);
      if (i >= 0 && i < 4 && a.ring === i && a.colour === on.dataset.color && b.ring !== i) _sgTell(key ? 'keys' : 'press');
      if (!key && on.closest('#sc-picker') && a.open && a.ring === 4 && a.colour !== b.colour) _sgTell('any');
    },
  },
  picker: {
    build() { _scColumn(_scPickerHtml('sc-picker') + '<span class="ui-note" id="sc-colour"></span>'); _scPicker('sc-picker'); _scColour(SC_SAVED.colour); },
    see() {
      const cs = getComputedStyle(_scEl('sc-picker')), n = (k) => +cs.getPropertyValue(k);
      return { x: n('--x'), y: n('--y'), hue: +document.querySelector('#sc-picker .hue > input').value, colour: SC_SAVED.colour, code: _scEl('sc-picker-code').value, at: document.activeElement };
    },
    told(on, b, a, key, from, to) {
      const area = document.querySelector('.ui-picker-area'), r = area.getBoundingClientRect(), near = (v, want) => Math.abs(v - Math.max(0, Math.min(100, want))) < 1;
      if (!key && on === area && near(a.x, 100 * (to.x - r.left) / r.width) && near(a.y, 100 * (to.y - r.top) / r.height) && a.colour !== b.colour) _sgTell('drag');
      if (key && on === area && /^Arrow/.test(key) && Math.abs(Math.abs(a.x - b.x) + Math.abs(a.y - b.y) - 1) < 0.01 && a.colour !== b.colour) _sgTell('keys');
      if (on.closest('.ui-slider.hue') && a.hue !== b.hue && a.x === b.x && a.y === b.y && a.colour !== b.colour) _sgTell('hue');
      if (key === 'Enter' && on.id === 'sc-picker-code' && a.at !== on && a.code !== b.colour.slice(1).toUpperCase() && a.colour === '#' + a.code.toLowerCase() && (a.x !== b.x || a.hue !== b.hue)) _sgTell('code');
    },
  },
  scroll: {
    build() {
      _scColumn(_scBlk('Музыка', '<div class="sc-scroll" id="sc-box">' + SG_TRACKS.concat(SG_TRACKS, SG_TRACKS).map((label) => uiRowHtml({ still: true, ink: true, label })).join('') + '</div>'));
      // ⚠ No release is sent for a press on a scrollbar, so the rule is told on the scroll that follows the press.
      const box = _scEl('sc-box');
      let was = null;
      window.addEventListener('mousedown', (e) => {
        const r = box.getBoundingClientRect(), tall = r.height, thumb = tall * tall / box.scrollHeight, top = r.top + box.scrollTop * tall / box.scrollHeight;
        was = e.target === box && e.clientX > r.left + box.clientWidth ? { top: box.scrollTop, onThumb: e.clientY >= top && e.clientY <= top + thumb } : null;
      }, true);
      box.addEventListener('scroll', () => {
        if (!was) return;
        const went = Math.abs(box.scrollTop - was.top);
        if (was.onThumb && went > 8) _sgTell('drag');
        if (!was.onThumb && went > box.clientHeight / 2) _sgTell('track');
      });
    },
    see: () => ({}), told() {},
  },
};
