'use strict';
// stage.js — the live example of a component's page: the app's own fields, menu, free windows, rail button and rename in
// place, run by its own code (field.js, menu.js, freeWindow.js, libraryList.js) on a small map, a library and a rail. It loads first, so
// it reads what stands on the stage before a press, a key or the wheel reaches the app's listeners, and again after;
// what then happened is posted to the catalog as the rule's id (behaviour.js).
//
// ⚠ A RULE IS TOLD ON ITS OUTCOME, NEVER ON THE INPUT, and nothing here closes a menu, drags or clamps a window or steps
// through its history: that is the app's code, or the example proves nothing.

const SG_PAGE = location.hash.slice(1);   // field, menu, window, rail, row or a page of stageControls.js; no query, the preview server drops one
const SG_CONTROLS = ['switch', 'tick', 'slider', 'swatch', 'picker', 'scroll'];

// ── What the app's scripts read from modules the stage leaves out ──
const container = document.getElementById('sg-map'), isPane = false, _wm = null;
const t = (s) => (typeof RU[s] === 'string' ? RU[s] : s);
function paneMenuSend() {}
let _sgHint = null;   // the toast page's first-time hint (stageWindows.js)
function _hintReplace() {}
function hintBox() { return _sgHint ? _sgHint.getBoundingClientRect() : null; }
// Standing before confirmDialog.js looks for it, as index.html's does; the toast's page fills it.
if (SG_PAGE === 'toast') document.body.insertAdjacentHTML('beforeend', '<div class="ui-dock" id="dock"></div><div class="ui-pic" id="minimap-panel" hidden></div>');
function dockMapInset() { const d = document.getElementById('dock'); return d ? innerWidth - d.getBoundingClientRect().left : 0; }
function dockFreeRight() { return document.querySelector('.ui-dock-rail').getBoundingClientRect().left; }
function _rpScreenToStyle(panel, x, y) {
  const r = panel.getBoundingClientRect(), cs = getComputedStyle(panel);
  return { left: x - r.left + (parseFloat(cs.left) || 0), top: y - r.top + (parseFloat(cs.top) || 0) };
}
// A window's place is kept for this visit only: the real storage is the catalog's.
const _sgKept = {};
Object.defineProperty(window, 'localStorage', { value: { getItem: (k) => (k in _sgKept ? _sgKept[k] : null), setItem: (k, v) => { _sgKept[k] = String(v); } } });

const _sgTell = (rule) => parent.postMessage({ stage: SG_PAGE, rule }, '*');

// ── The map and the library ──
const SG_ROOMS = [{ left: 12, top: 34, width: 46, height: 18 }, { left: 38, top: 54, width: 48, height: 16 }];
const SG_TRACKS = ['Дождь над болотом', 'Бой в подземелье', 'Катакомбы', 'Тихий зал', 'Ночной лес', 'Погоня', 'Рынок'];
let _sgRooms = [], _sgRows = [], _sgNext = 0;
const _sgRoomEls = () => [...document.querySelectorAll('.sg-room')];
const _sgPicked = () => _sgRoomEls().findIndex((r) => r.classList.contains('on'));
const _sgPick = (at) => _sgRoomEls().forEach((r, i) => r.classList.toggle('on', i === at));

function _sgMapDraw() {
  if (!_sgRooms.length) _sgRooms = SG_ROOMS.slice();
  // No <button>: menu.js takes one for a control standing on the map.
  container.innerHTML = '<div class="sg-ground">' + _sgRooms.map((r) => '<div class="sg-room" style="' +
    Object.entries(r).map(([k, v]) => k + ':' + v + '%').join(';') + '"></div>').join('') + '</div>';
}
function _sgRowsDraw() {
  if (!_sgRows.length) _sgRows = SG_TRACKS.map((name) => ({ key: 't' + _sgNext++, name }));
  // The ⋯ shows under the pointer, as in the app, and on one row always, so there is something to press.
  const at = Math.min(1, _sgRows.length - 1);
  document.querySelector('.mu-list').innerHTML = _sgRows.map((r, i) => uiRowHtml({ edge: true, cls: 'mu-row', attrs: { 'data-lib-key': r.key },
    html: '<span class="ic">' + uiIcon('music', 12) + '</span><span class="nm lib-name">' + _uiEsc(r.name) + '</span>' +
      (SG_PAGE === 'menu' ? uiButtonHtml({ kind: 'icon', dense: true, icon: 'more', title: t('More'), cls: 'lib-more' + (i === at ? '' : ' peek') }) : '') })).join('');
}
const _sgRowEl = (key) => document.querySelector('[data-lib-key="' + key + '"]');
function _sgRename(key) {
  const row = _sgRows.find((r) => r.key === key);
  libEditName(_sgRowEl(key).querySelector('.lib-name'), row.name, (name) => { if (name) { row.name = name; _sgRowsDraw(); } });
}
function _sgRowMenu(key) {
  const at = _sgRows.findIndex((r) => r.key === key);
  uiMenuOpen(() => _sgRowEl(key) && _sgRowEl(key).querySelector('.lib-more'), [
    { label: 'Rename', key: 'Ctrl+R', run: () => _sgRename(key) },
    { label: 'Duplicate', run: () => { _sgRows.splice(at + 1, 0, { key: 't' + _sgNext++, name: _sgRows[at].name + ' 2' }); _sgRowsDraw(); } },
    { sep: true }, { label: 'Delete', danger: true, run: () => { _sgRows.splice(at, 1); _sgRowsDraw(); } }], { gap: 2, align: 'end' });
}

function _sgLibraryBuild() {
  document.getElementById('sg').insertAdjacentHTML('beforeend', _xMusic(''));
  _sgMapDraw();
  _sgRowsDraw();
  _sgPick(0);
  // Scrolled a little, so the wheel moves it either way.
  container.scrollTop = container.scrollHeight / 8;
  const list = document.querySelector('.mu-list');
  // `filtering` keeps the rows where they are: a drag to reorder is no rule here.
  if (SG_PAGE === 'row') libraryList(list, { scroller: list.parentElement, filtering: () => true, rename: _sgRename });
  else list.addEventListener('click', (e) => { const b = e.target.closest('.lib-more'); if (b) _sgRowMenu(b.closest('[data-lib-key]').dataset.libKey); });
  // The map's side of it, as in the app: a press picks a room or drops the pick, Esc drops it, Delete removes it.
  container.addEventListener('click', (e) => _sgPick(_sgRoomEls().indexOf(e.target)));
  document.addEventListener('keydown', (e) => {
    if (uiTyping(e.target)) return;   // as input.js asks before every shortcut
    const at = _sgPicked();
    if (e.key === 'Escape') _sgPick(-1);
    else if ((e.key === 'Delete' || e.key === 'Backspace') && at >= 0) { _sgRooms.splice(at, 1); _sgMapDraw(); }
  });
}

// ── The fields: a name, a number, a long text and a search over the library ──
const SG_SAVED = { name: 'Склеп', size: 40 };
function _sgFieldsBuild() {
  const found = (q) => { document.getElementById('sg-found').innerHTML = SG_TRACKS.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase())).map((n) => uiRowHtml({ still: true, ink: true, label: n })).join(''); };
  const saved = () => { document.getElementById('sg-name-saved').textContent = 'Сохранено: ' + SG_SAVED.name; document.getElementById('sg-size-saved').textContent = 'Кисть: ' + SG_SAVED.size + ' пикс'; };
  _scColumn(_scBlk('Имя', uiFieldHtml({ id: 'sg-name', value: SG_SAVED.name }), 'sg-name-saved') +
    _scBlk('Размер кисти, от 5 до 300', uiFieldHtml({ id: 'sg-size', scrub: true, value: SG_SAVED.size, unit: 'пикс', number: true, cls: 'sg-size' }), 'sg-size-saved') +
    _scBlk('Заметка', uiTextHtml({ tag: 'textarea', id: 'sg-text', ph: 'Enter здесь начинает новую строку' })) + _scBlk('Музыка', uiSearchHtml({ id: 'sg-find', ph: 'Найти трек' })) + '<div id="sg-found"></div>');
  const name = document.getElementById('sg-name'), size = document.getElementById('sg-size');
  const setSize = (n) => { SG_SAVED.size = n; size.value = SG_SAVED.size; saved(); };
  uiFieldWire(name, { commit: () => { SG_SAVED.name = name.value.trim() || SG_SAVED.name; name.value = SG_SAVED.name; saved(); } });
  uiNumberWire(size, { min: 5, max: 300, get: () => SG_SAVED.size, set: setSize });
  uiScrubWire(document.querySelector('.sg-size .ui-scrub'), (d) => setSize(Math.max(5, Math.min(300, SG_SAVED.size + 5 * d))));
  uiSearchWire(document.getElementById('sg-find'), found);
  _sgMapDraw();
  saved();
  found('');
}
const _sgFieldsSee = () => ({ fields: true, at: document.activeElement ? document.activeElement.id : '', name: document.getElementById('sg-name').value, size: +document.getElementById('sg-size').value,
  find: document.getElementById('sg-find').value, rows: document.querySelectorAll('#sg-found .ui-row').length, saved: Object.assign({}, SG_SAVED) });
const _sgFieldKept = (b, a) => b.at === 'sg-name' && a.at !== 'sg-name' && !!b.name.trim() && b.name !== b.saved.name && a.saved.name === b.name.trim() && a.name === a.saved.name;
function _sgFieldKeyed(e, b, a) {
  if (e.key === 'Escape' && _sgFieldKept(b, a)) _sgTell('esc');
  if (e.key === 'Enter' && _sgFieldKept(b, a)) _sgTell('enter');
  if ((e.key === 'Enter' || e.key === 'Escape') && b.at === 'sg-size' && (b.size > 300 || b.size < 5) && a.at !== 'sg-size' && a.saved.size === (b.size > 300 ? 300 : 5)) _sgTell('range');
  if (e.key === 'Escape' && b.at === 'sg-find' && b.find && a.at !== 'sg-find' && a.find === b.find && a.rows === b.rows) _sgTell('search');
}

// ── Two free windows and their rail ──
const SG_WINDOWS = [
  { p: 'sn', icon: 'notes', title: 'Заметки', left: 24, top: 24, pages: [['Кампания', 'Карты, места и люди.'], ['Таверна', 'Хозяин знает, где погреб.'], ['Погреб', 'Дверь заперта, ключ у хозяина.']] },
  { p: 'sb', icon: 'beast', title: 'Бестиарий', left: 152, top: 112, pages: [['Гоблин', 'Маленький и злой.'], ['Огр', 'Большой и голодный.'], ['Вампир', 'Не отражается в зеркале.']] },
];
let _sgWins = [];

function _sgWindow(o) {
  const el = document.createElement('div'), rail = document.getElementById('sg-rail-' + o.p);
  el.id = o.p + '-panel';
  el.className = 'ui-win free bsw w-narrow';   // the Bestiary's own narrow form: the page alone, its list hidden
  el.tabIndex = -1;                // as the Bestiary's, so a press anywhere in it gives it the keys
  el.hidden = true;
  const win = new FreeWindow({ p: o.p, key: 'stage.' + o.p, rail: rail.id, min: { width: 240, height: 150 },
    first: { left: o.left, top: o.top, width: 280, height: 168 } });
  el.innerHTML = win.html('', '', {}, '<div class="ui-wbody blocks" id="' + o.p + '-page"></div>');
  el.querySelector('#' + o.p + '-list-btn').remove();
  for (const b of el.querySelectorAll('[title]')) { b.title = t(b.title); if (b.dataset.uiTitle) b.dataset.uiTitle = t(b.dataset.uiTitle); }
  document.body.appendChild(el);
  const go = (key) => {
    const [name, text] = o.pages[key], next = o.pages[+key + 1];
    win.$('page').innerHTML = '<span class="ui-stitle">' + name + '</span><span>' + text + '</span>' +
      (next ? '<div>' + uiButtonHtml({ kind: 'link', label: 'Открыть «' + next[0] + '»', attrs: { 'data-next': '' } }) + '</div>' : '');
    win.$('page').dataset.shown = key;
    win.record(key);
    win.crumbs([{ name: o.title, key: '0', go: key !== '0' }, { name, key }]);
    return true;
  };
  const show = (on) => { if (on) win.show(); else win.hide(); rail.classList.toggle('win', win.isOpen()); };
  win.init(go, () => false, () => {});
  rail.addEventListener('click', () => show(fwWanted(el)));
  // The keys go to the window whatever was pressed in it, its header included, as catalogue.js gives them to the Bestiary.
  el.addEventListener('mousedown', (e) => { if (!e.target.closest('button')) setTimeout(() => el.focus()); });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-a="close"]')) show(false);
    if (e.target.closest('[data-next]')) { go(String(+win.$('page').dataset.shown + 1)); win.focus(); }
  });
  show(true);
  // Two pages looked at already, so Back has somewhere to go.
  go('0');
  go('1');
  return { el, win, rail, stood: null };
}
function _sgWindowsBuild() {
  const sg = document.getElementById('sg');
  sg.classList.add('win');
  sg.insertAdjacentHTML('beforeend', '<div class="ui-dock-rail">' + SG_WINDOWS.map((o) => '<button type="button" class="ui-rail rail-btn" id="sg-rail-' + o.p + '"><span class="rail-ind">' +
    uiIcon(o.icon, 18) + '</span><span class="rail-lbl">' + o.title + '</span></button>').join('') + '</div>');
  _sgWins = SG_WINDOWS.map(_sgWindow);
}

// ── What stands on the stage ──
function _sgSee() {
  if (SC[SG_PAGE]) return SC[SG_PAGE].see();
  if (SG_PAGE === 'field') return _sgFieldsSee();
  if (_sgWins.length) {
    const wins = _sgWins.map(({ el, win }) => ({ open: motionOpen(el), z: +el.style.zIndex, left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight,
      page: win.$('page').dataset.shown, seen: win.s.hist.slice(), at: win.s.hi }));
    for (const w of wins) {
      const over = wins.filter((o) => o !== w && o.open && o.z > w.z);
      w.front = w.open && !over.length;
      w.covered = w.open && over.some((o) => o.left < w.right && o.right > w.left && o.top < w.bottom && o.bottom > w.top);
    }
    return { wins };
  }
  const field = document.querySelector('.mu-row .ui-field.name'), rows = [...document.querySelectorAll('[data-lib-key]')];
  return { menu: [...document.querySelectorAll('.ui-menu-pop')].some(motionOpen), owner: document.querySelector('.lib-more.lit'), rooms: _sgRoomEls().length, picked: _sgPicked(),
    names: rows.map((r) => (r.querySelector('.lib-name') || { textContent: null }).textContent),
    edit: field && { row: rows.indexOf(field.closest('[data-lib-key]')), typed: field.value, was: _sgRows.find((r) => r.key === field.closest('[data-lib-key]').dataset.libKey).name } };
}

// Which rules an input proved: `b` is what stood before it, `a` after, `from` and `to` the press and its release.
function _sgPressed(target, from, to, b, a) {
  if (b.fields) {
    if (!target.closest('#sg-name') && _sgFieldKept(b, a)) _sgTell('elsewhere');
    if (target.closest('.ui-scrub') && to.x > from.x && a.saved.size > b.saved.size) _sgTell('drag');
    return;
  }
  if (b.wins) {
    b.wins.forEach((w, i) => {
      const now = a.wins[i], own = _sgWins[i];
      if (own.rail.contains(target)) {
        if (w.covered && now.front) _sgTell('raise');
        if (w.open && !w.covered && !now.open) { own.stood = w; _sgTell('shut'); }
        if (!w.open && now.front && own.stood && now.left === own.stood.left && now.top === own.stood.top) _sgTell('open');
      }
      // The steps are drawn again as the page opens, so the one pressed is no longer in the window.
      if (target.closest('[data-go]') && w.page !== '0' && now.page === '0') _sgTell('crumb');
      if (!own.el.contains(target)) return;
      if (w.open && !now.open) own.stood = w;
      if (!w.front && now.front) _sgTell('front');
      if (_sgAtEdge(w, now, to.x - from.x, to.y - from.y)) _sgTell('edge');
    });
    return;
  }
  const kept = b.picked >= 0 && a.picked === b.picked && a.rooms === b.rooms;
  if (b.menu && !a.menu) {
    if (container.contains(target) && kept) _sgTell('out');
    if (b.owner && b.owner.contains(target)) _sgTell('again');
    if (target.closest('.ui-menu-row') && (a.edit || a.names.join() !== b.names.join())) _sgTell('pick');
  }
  if (b.edit && !target.closest('.ui-field.name') && _sgKeptName(b, a)) _sgTell('elsewhere');
}
const _sgKeptName = (b, a) => !a.edit && !!b.edit.typed.trim() && b.edit.typed !== b.edit.was && a.names[b.edit.row] === b.edit.typed.trim();

// Dragged past an edge, it stands 8 from every edge the pointer took it over.
function _sgAtEdge(was, now, dx, dy) {
  const max = [dockFreeRight(), innerHeight], over = [];
  for (const [i, lo, hi, d] of [[0, 'left', 'right', dx], [1, 'top', 'bottom', dy]]) {
    if (was[lo] + d < 7) over.push(now[lo]);
    if (was[hi] + d > max[i] - 7) over.push(max[i] - now[hi]);
  }
  return over.length > 0 && over.every((gap) => Math.abs(gap - 8) <= 1);
}

function _sgKeyed(e, b, a) {
  if (b.fields) { _sgFieldKeyed(e, b, a); return; }
  if (b.wins) {
    const d = !e.altKey ? 0 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    b.wins.forEach((w, i) => { if (d && w.seen[w.at + d] !== undefined && a.wins[i].page === w.seen[w.at + d] && a.wins[i].page !== w.page) _sgTell(d < 0 ? 'back' : 'forward'); });
    return;
  }
  const same = a.rooms === b.rooms && a.picked === b.picked && a.names.length === b.names.length;
  if (b.menu) {
    if (e.key === 'Escape' && !a.menu && same) _sgTell('esc');
    if (/^(Delete|Backspace|.)$/u.test(e.key) && a.menu && same) _sgTell('keys');
  }
  if (!b.edit) return;
  if (e.key === 'Enter' && _sgKeptName(b, a)) _sgTell('enter');
  if (e.key === 'Escape' && same && _sgKeptName(b, a)) _sgTell('esc');
  if ((e.key === 'Enter' || e.key === 'Escape') && same && !a.edit && !b.edit.typed.trim() && a.names[b.edit.row] === b.edit.was) _sgTell('empty');
  if (/^(Delete|Backspace)$/.test(e.key) && same && a.edit && a.edit.typed.length < b.edit.typed.length) _sgTell('delete');
}

// ── Every input, read ahead of the app's own listeners ──
let _sgPress = null;
// Once the app's listeners, the click of a release and the field's own editing are through: all of it is one task.
const _sgAfter = (fn) => setTimeout(() => fn(_sgSee()), 0);
// A common control is read by the pointer's events: a greyed one lets no mouse event through.
const _sgBy = SG_CONTROLS.includes(SG_PAGE) ? ['pointerdown', 'pointerup'] : ['mousedown', 'mouseup'];
window.addEventListener(_sgBy[0], (e) => { _sgPress = e.button === 0 ? { target: e.target, from: { x: e.clientX, y: e.clientY }, b: _sgSee() } : null; }, true);
window.addEventListener(_sgBy[1], (e) => {
  const p = _sgPress;
  _sgPress = null;
  if (p && SC[SG_PAGE]) { _sgAfter((a) => SC[SG_PAGE].told(p.target, p.b, a, '', p.from, { x: e.clientX, y: e.clientY })); return; }
  if (p) _sgAfter((a) => _sgPressed(p.target, p.from, { x: e.clientX, y: e.clientY }, p.b, a));
}, true);
let _sgKey = null;
window.addEventListener('keydown', (e) => {
  const b = _sgSee();
  if (!SC[SG_PAGE]) _sgAfter((a) => _sgKeyed(e, b, a)); else if (!e.repeat) _sgKey = { on: e.target, b };
}, true);
// A button answers Space at its release, so a common control is read again then.
window.addEventListener('keyup', (e) => { const k = _sgKey; _sgKey = null; if (k) _sgAfter((a) => SC[SG_PAGE].told(k.on, k.b, a, e.key)); }, true);
// The scroll comes a frame or more after the turn that closed the menu, so it is waited for.
let _sgTurned = -Infinity;
window.addEventListener('wheel', () => { if (_sgSee().menu) _sgTurned = performance.now(); }, { capture: true, passive: true });
window.addEventListener('scroll', () => { if (performance.now() - _sgTurned < 1000 && !_sgSee().menu) { _sgTurned = -Infinity; _sgTell('wheel'); } }, true);
// A right-click's menu on a row is the library's whole one, with groups the stage has not.
window.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); }, true);

document.addEventListener('DOMContentLoaded', () => (SC[SG_PAGE] ? SC[SG_PAGE].build : SG_PAGE === 'field' ? _sgFieldsBuild : SG_PAGE === 'window' || SG_PAGE === 'rail' ? _sgWindowsBuild : _sgLibraryBuild)());
