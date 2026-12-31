'use strict';
// stageWindows.js — the live examples of a window over a veil, a pop-out, a toast and a resize handle (stage.js, whose rule
// binds here too: a rule is told on its outcome), made, opened, placed and dragged by the app's own code (components.js,
// menu.js, confirmDialog.js, freeWindow.js).

const _swUp = (id) => { const e = document.getElementById(id); return motionOpen(e); };
const _swBox = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
const _swSame = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 1);
const _swButton = (id, label) => uiButtonHtml({ label, cls: 'sw-open', attrs: { id } });
const _swAdd = (html) => { const el = _uiNode(html); document.body.appendChild(el); return el; };

// The map under them answers as the app's does: a press picks a room, Delete removes the picked one.
function _swMap() {
  _sgMapDraw();
  _sgPick(0);
  container.scrollTop = container.scrollHeight / 8;
  container.addEventListener('click', (e) => _sgPick(_sgRoomEls().indexOf(e.target)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Delete' && _sgPicked() >= 0) { _sgRooms.splice(_sgPicked(), 1); _sgMapDraw(); } });
}

let _swTurned = -Infinity;          // when the wheel turned under the open pop-out
const _swEdge = { first: null, left: null };   // where the window stood at first, and as it was last shut

// A first-time hint over a tool, as callout.js places one; the app's own toastPlace keeps the message off it.
function _swHint(tool) {
  _sgHint = _uiNode(uiToastHtml({ kind: 'above', title: 'Выбор', label: 'Нажмите на комнату, чтобы открыть её.', action: { label: 'Понятно', attrs: { id: 'sw-hint-ok' } } }));
  document.body.append(_sgHint);
  _callout = { el: _sgHint, o: { at: () => null }, stood: true, ring: null };
  const r = tool.getBoundingClientRect(), h = _sgHint.offsetHeight;
  Object.assign(_sgHint.style, { position: 'fixed', left: Math.max(8, r.left + r.width / 2 - 140) + 'px', top: r.top - 14 - h + 'px' });
  document.getElementById('sw-hint-ok').addEventListener('click', () => { _sgHint.remove(); _sgHint = _callout = null; });
  toolsMoved();
}

Object.assign(SC, {
  veil: {
    build() {
      _swMap();
      document.getElementById('sg').insertAdjacentHTML('beforeend', _swButton('sw-help', 'Справка'));
      _swAdd(uiOverHtml({ win: { id: 'sw-one', kind: 'w-s', title: 'Справка', close: { title: 'Закрыть', attrs: { id: 'sw-one-x' } }, body: uiNoteHtml({ label: 'Клавиши и версия.' }),
        foot: { buttons: [{ label: 'Сбросить', attrs: { id: 'sw-ask' } }] } } }));
      _swAdd(uiOverHtml({ win: { id: 'sw-two', kind: 'w-s', body: uiTitleHtml({ kind: 'two', label: 'Сбросить всё?' }),
        foot: { cls: 'dialog', buttons: [{ label: 'Отмена', attrs: { id: 'sw-two-no' } }, { kind: 'primary', label: 'Сбросить', attrs: { id: 'sw-two-yes' } }] } } }));
      const by = (id) => document.getElementById(id), one = by('sw-one'), two = by('sw-two');
      const help = () => { if (motionOpen(one)) uiVeilShut(one); else uiVeilOpen(one, help, { from: by('sw-help'), again: (e) => e.key === '?' }); };
      by('sw-help').addEventListener('click', help);
      by('sw-one-x').addEventListener('click', help);
      by('sw-ask').addEventListener('click', () => uiVeilOpen(two, () => uiVeilShut(two), { kind: 'dialog' }));
      for (const id of ['sw-two-no', 'sw-two-yes']) by(id).addEventListener('click', () => uiVeilShut(two));
      document.addEventListener('keydown', (e) => { if (e.key === '?') help(); });
    },
    see: () => ({ one: _swUp('sw-one'), two: _swUp('sw-two'), rooms: _sgRoomEls().length, picked: _sgPicked() }),
    told(on, b, a, key) {
      const kept = a.rooms === b.rooms && a.picked === b.picked, topShut = b.two ? !a.two && a.one : b.one && !a.one;
      if (key === 'Escape' && topShut && kept) _sgTell('esc');
      if (key === 'Delete' && b.one && a.one && a.two === b.two && kept) _sgTell('keys');
      if (key === '?' && b.one && !b.two && !a.one) _sgTell('again');
      if (!key && on.closest('.ui-veil') && topShut && kept) _sgTell('out');
      if (!key && on.closest('#sw-one-x') && topShut) _sgTell('close');
    },
  },
  pop: {
    build() {
      _swMap();
      document.getElementById('sg').insertAdjacentHTML('beforeend', _swButton('sw-colour', 'Цвет'));
      const btn = document.getElementById('sw-colour');
      const pop = _swAdd(uiPopHtml({ id: 'sw-pop', cls: 'dk-pop', title: 'Цвет сетки', close: { title: 'Закрыть', attrs: { id: 'sw-pop-x' } }, body: uiBodyHtml({ html: _kh(kit.swatches({ colours: ['#ffffff', '#8a8f98', '#d9574a'].map((c) => [c]) })) }) }));
      btn.addEventListener('click', () => {
        if (motionOpen(pop)) { uiSurfaceClose(pop); return; }
        pop.hidden = false;
        placeSurface(pop, btn, { side: 'below', gap: 8 });
        motionShow(pop, 'popup', { from: btn });
        uiSurfaceOpen(pop, { owner: () => btn, wheel: false, onClose: () => motionHide(pop, 'popup', { from: btn, done: () => { pop.hidden = true; } }) });
      });
      document.getElementById('sw-pop-x').addEventListener('click', () => uiSurfaceClose(pop));
      container.addEventListener('scroll', () => { if (performance.now() - _swTurned < 1000 && motionOpen(pop)) { _swTurned = -Infinity; setTimeout(() => { if (motionOpen(pop)) _sgTell('wheel'); }, 200); } });
      window.addEventListener('wheel', () => { if (motionOpen(pop)) _swTurned = performance.now(); }, { capture: true, passive: true });
    },
    see: () => ({ up: _swUp('sw-pop'), picked: _sgPicked() }),
    told(on, b, a, key) {
      if (!b.up || a.up) return;
      if (key === 'Escape' && a.picked === b.picked) _sgTell('esc');
      if (!key && on.closest('.sg-room') && a.picked === _sgRoomEls().indexOf(on) && a.picked !== b.picked) _sgTell('out');
      if (!key && on.closest('#sw-pop-x')) _sgTell('close');
    },
  },
  toast: {
    build() {
      _sgMapDraw();
      const row = document.getElementById('context-row'), bar = document.getElementById('toolbar-bottom'), tool = (name, icon) => _kh(kit.tool({ name, icon: kit.icon(icon, 18) }));
      document.getElementById('tools-wrapper').hidden = false;
      row.innerHTML = uiSubHtml({ label: 'Размер' }) + '<div class="sw-size">' + uiSliderHtml({ id: 'sw-size', value: 40 }) + '</div>';
      bar.innerHTML = tool('sw-hand', 'select') + tool('sw-brush', 'brush') + tool('sw-card', 'tv') + tool('sw-gear', 'gear');
      [row, bar].forEach(toastWatch);
      uiSliderWire(document.getElementById('sw-size'), () => {});
      const pick = (brush) => { row.hidden = !brush; for (const [id, on] of [['sw-hand', !brush], ['sw-brush', brush]]) document.getElementById(id).classList.toggle('active', on); };
      document.getElementById('sw-hand').addEventListener('click', (e) => { pick(false); if (!_sgHint) _swHint(e.currentTarget); });
      document.getElementById('sw-brush').addEventListener('click', () => pick(true));
      pick(false);
      // The minimap's card with its button, and a window whose foot lies where the toast stands.
      const card = document.getElementById('minimap-panel');
      card.innerHTML = uiButtonHtml({ kind: 'icon', icon: 'x', title: 'Убрать карточку', attrs: { id: 'sw-show' } });
      document.getElementById('sw-card').addEventListener('click', () => { card.hidden = false; });
      document.getElementById('sw-show').addEventListener('click', () => { card.hidden = true; });
      _swAdd(uiOverHtml({ win: { id: 'sw-setup', kind: 'w-s', title: 'Экран', body: uiBodyHtml({ html: uiNoteHtml({ label: 'Размер экрана.' }) }), foot: { buttons: [{ kind: 'primary', label: 'Готово', attrs: { id: 'sw-done' } }] } } }));
      const setup = document.getElementById('sw-setup'), shut = () => uiVeilShut(setup);
      document.getElementById('sw-gear').addEventListener('click', () => uiVeilOpen(setup, shut));
      document.getElementById('sw-done').addEventListener('click', shut);
      let open = null;
      const dock = kit.dock('dock', { panes: ['music'], rail: () => [{ name: 'sw-music', icon: 'music', label: 'Музыка', act: 'turn', on: open }], acts: { turn() { open = open ? null : 'music'; dock.go(open); } },
        shut() {}, width: { min: 260, max: 260, want: 260, gap: 0, clear: [], save() {} } });
      kit.draw('dock-pane-music', kit.pane({ title: 'Музыка' }, kit.note('Здесь стоят треки.')));
      const toast = _toastAdd(_uiNode(uiToastHtml({ id: 'sw-toast', cls: 'sm-toast', icon: 'plan', label: 'У карты есть план этажа', close: { title: 'Убрать', attrs: { id: 'sw-toast-x' } } })));
      document.getElementById('sw-toast-x').addEventListener('click', () => _toastHide(toast));
      // As the floor plan's: a key pressed while the focus is in it never reaches the map.
      toast.addEventListener('keydown', (e) => e.stopPropagation());
      document.addEventListener('keydown', (e) => { if (e.code === 'KeyB') pick(true); });
      _toastShow(toast);
    },
    see: () => ({ up: _swUp('sw-toast'), dock: document.getElementById('dock').classList.contains('open'), edge: _swBox(document.getElementById('dock'))[0], row: !document.getElementById('context-row').hidden, hint: !!_sgHint, card: _swUp('minimap-panel'), win: _swUp('sw-setup'), box: _swBox(document.getElementById('sw-toast')), top: _swBox(document.getElementById('context-row'))[1] }),
    told(on, b, a, key) {
      if (key) { if (key === 'b' && !b.up && !b.row && a.row) _sgTell('keys'); return; }
      // The place follows the row's new size a frame later.
      if (on.closest('#sw-brush') && b.up && !b.row && a.row) setTimeout(() => { const s = SC.toast.see(); if (s.up && s.row && s.box[3] <= s.top && s.box[1] < b.box[1]) _sgTell('stand'); }, 200);
      if (on.closest('#sw-music') && b.up && !b.dock && a.dock) setTimeout(() => { const s = SC.toast.see(); if (s.up && s.dock && s.box[2] <= s.edge && s.box[2] < b.box[2]) _sgTell('dock'); }, 200);
      if (on.closest('#sw-toast-x') && b.up && !a.up) _sgTell('close');
      if (on.closest('#sw-hint-ok') && b.up && b.hint && !a.hint) _sgTell('hint');
      if (on.closest('#sw-show') && b.up && b.card && !a.card) _sgTell('card');
      if (on.closest('#sw-done') && b.up && b.win && !a.win) _sgTell('window');
    },
  },
  edge: {
    build() {
      _sgMapDraw();
      document.getElementById('sg').classList.add('win');
      document.getElementById('sg').insertAdjacentHTML('beforeend', '<div class="ui-dock-rail" data-nobar>' + uiRailHtml({ id: 'sw-rail', icon: 'notes', label: 'Заметки' }) + '</div>');
      const win = new FreeWindow({ p: 'sw', key: 'stage.sw', rail: 'sw-rail', min: { width: 260, height: 150 }, first: { left: 24, top: 24, width: 320, height: 190 }, listMin: 90, pageMin: 120, listW: { wide: 120 } });
      const el = _swAdd(uiWinHtml({ id: 'sw-panel', kind: 'free', attrs: { hidden: true }, html: win.html('', '', { rows: SG_TRACKS.slice(0, 4).map((label) => uiRowHtml({ still: true, label })).join('') },
        uiBodyHtml({ html: uiNoteHtml({ label: 'Потяните край списка или угол окна.' }) })) }));
      el.querySelector('#sw-list-btn').remove();
      const fit = () => { win.$('list').style.width = win.listWidth('wide') + 'px'; return false; };
      win.init(() => false, fit, () => {});
      win.crumbs([{ name: 'Заметки', key: '' }]);
      const show = (on) => { if (on) { win.show(); fit(); } else { _swEdge.left = _swBox(el); win.hide(); } };
      document.getElementById('sw-rail').addEventListener('click', () => show(fwWanted(el)));
      el.addEventListener('click', (e) => { if (e.target.closest('[data-a="close"]')) show(false); });
      show(true);
      _swEdge.first = _swBox(el);
    },
    see() { const el = document.getElementById('sw-panel'); return { up: motionOpen(el), box: _swBox(el), list: Math.round(document.getElementById('sw-list').getBoundingClientRect().width) }; },
    told(on, b, a, key, from, to) {
      if (key) return;
      if (on.closest('#sw-edge') && a.list !== b.list) { const z = document.getElementById('sw-panel').currentCSSZoom, want = Math.max(90 * z, b.list + to.x - from.x); if (Math.abs(a.list - want) <= 2 || a.list < want) _sgTell('list'); }
      if (on.closest('.ui-edge.corner')) setTimeout(() => { const s = SC.edge.see().box; if (!_swSame(s, b.box) && Math.abs(dockFreeRight() - s[2] - 8) <= 1 && Math.abs(innerHeight - s[3] - 8) <= 1 && s[0] === b.box[0]) _sgTell('window'); }, 100);
      if (on.closest('#sw-rail') && !b.up && a.up && _swEdge.left) setTimeout(() => { const s = SC.edge.see().box; if (_swSame(s, _swEdge.left) && !_swSame(s, _swEdge.first)) _sgTell('kept'); }, 250);
    },
  },
});
