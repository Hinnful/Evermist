'use strict';
// menu.js — how every menu, list and pop-out closes, and the one builder of action menus. Loaded right after place.js:
// its window listeners register at load, so they hear a press, a key and the wheel ahead of every other module's.
//
// A surface is any open menu or pop-out (`uiSurfaceOpen`). A press outside it or Esc closes it, and so does the wheel
// unless it holds content the DM scrolls (`wheel: false`, a pop-out). A menu also swallows the press on the map or
// the Campaign that closes it, and keeps the keys from them.

const _uiSurfaces = [];   // the open ones, the last opened last: { el, owner, home, wheel, enter, typing, onClose, since }
let _uiEatClick = false;  // the click paired with a swallowed press is swallowed too
let _uiTurn = { from: 0, last: -Infinity };   // the wheel gesture running: when it began, its last event
let _uiTold = false;      // whether the other pages of two maps know a menu is open here
let _uiFarSince = 0;      // since when a menu stands open in another page of two maps, 0 for none

const _uiIsMenu = s => s.wheel !== false, _uiShuts = s => _uiIsMenu(s) && !s.typing;
const _uiHolds = (s, e) => s.el.contains(e.target) || (e.button === 0 && !!s.owner() && s.owner().contains(e.target));

// Registers `el`, already on screen. `owner()` answers the live button that opened it, whose own click then toggles it:
// ⚠ A FUNCTION, never a node, since a tick redraws the filter buttons and the condition chips. `home` takes the focus
// back on Esc. `enter`: Enter closes it. `typing`: a list the caret's field drives keeps its keys and the wheel.
// `onClose` hides it, and a menu is taken out of the page without one.
function uiSurfaceOpen(el, o) {
  const s = Object.assign({ el, since: performance.now(), owner: () => null,
    onClose: () => motionHide(el, 'menu', { done: () => el.remove() }) }, o);
  if (_uiIsMenu(s)) uiMenuClose();
  _uiSurfaces.push(s);
  // The same functions each time, so a surface opened again is not wired twice.
  el.addEventListener('mousedown', _uiStop);
  el.addEventListener('keydown', _uiStop);
  el.addEventListener('click', _uiLight);
  el.addEventListener('change', _uiLight);
  _uiLight();
  _uiTell();
}

// Does nothing to a surface that is not open, so a close made by code needs no check.
function uiSurfaceClose(el) {
  const i = _uiSurfaces.findIndex(s => s.el === el);
  if (i < 0) return;
  const s = _uiSurfaces.splice(i, 1)[0];
  _uiLit(s, false);
  // It stays on screen until its exit ends, and a key pressed meanwhile is no longer its own.
  if (el.contains(document.activeElement)) document.activeElement.blur();
  s.onClose();
  _uiTell();
}

function uiMenuClose() { _uiSurfaces.filter(_uiIsMenu).forEach(s => uiSurfaceClose(s.el)); }
function uiSurfacesClose() { _uiSurfaces.slice().forEach(s => uiSurfaceClose(s.el)); }

const _uiStop = e => e.stopPropagation();

// The button holds its hover look while its menu is open, and takes it again when a tick redrew it.
function _uiLit(s, on) {
  const b = s.owner();
  if (b) b.classList.toggle(b.matches('.lib-more, .dk-addb') ? 'lit' : 'open', on);
}
function _uiLight() { _uiSurfaces.forEach(s => _uiLit(s, true)); }

// The map or the Campaign itself, its prints and fanned maps included; a control standing on it is not. And the veil
// round TV setup, whose press shuts it.
function _uiGround(tg) {
  return tg.matches('.tvs, .tvs-shade') || (container.contains(tg) || (!!_wm && _wm.contains(tg))) && !tg.closest('button, input, #wm-bar, #wm-empty');
}

function _uiPress(e) {
  _uiEatClick = false;
  const out = _uiSurfaces.filter(s => !_uiHolds(s, e)), far = _uiFarSince > 0;
  const menu = out.some(_uiShuts) || (far && isPane);
  out.forEach(s => uiSurfaceClose(s.el));
  if (far) _uiFarShut(false);
  if (!menu || e.button !== 0 || !_uiGround(e.target)) return;
  // The blur a press outside a field makes (input.js) never comes, so it is made here.
  if (document.activeElement) document.activeElement.blur();
  _uiEatClick = true;
  e.preventDefault();
  e.stopPropagation();
}

function _uiClick(e) {
  if (!_uiEatClick || !e.isTrusted || !e.detail) return;   // a key's click and a script's are never the press's
  _uiEatClick = false;
  e.preventDefault();
  e.stopPropagation();
}

function _uiKey(e) {
  const s = _uiSurfaces.filter(x => !x.typing).pop();
  if (!s) return;
  if (e.key === 'Escape' ? !motionOpen(document.getElementById('cd-modal')) : s.enter && e.key === 'Enter') {
    e.preventDefault();
    e.stopImmediatePropagation();
    uiSurfaceClose(s.el);
    if (s.home && e.key === 'Escape') s.home.focus();
    return;
  }
  // A key in the menu stops at it (uiSurfaceOpen) and a field keeps its own; any other is nobody's while it is open.
  const tg = e.target.closest ? e.target : document.body;
  if (_uiIsMenu(s) && e.key !== 'Escape' && !s.el.contains(tg) &&
      !tg.closest('input, textarea, [contenteditable]:not([contenteditable="false"])')) e.stopImmediatePropagation();
}

// The rest of a turn that began before the menu opened (a touchpad's glide) does not close it.
function _uiWheel(e) {
  if (e.timeStamp - _uiTurn.last >= WHEEL_GAP_MS) _uiTurn.from = e.timeStamp;
  _uiTurn.last = e.timeStamp;
  for (const s of _uiSurfaces.filter(_uiShuts)) if (!s.el.contains(e.target) && s.since <= _uiTurn.from) uiSurfaceClose(s.el);
  if (_uiFarSince > 0 && _uiFarSince <= _uiTurn.from) _uiFarShut(true);
}

if (typeof window !== 'undefined') {
  window.addEventListener('mousedown', _uiPress, true);
  window.addEventListener('click', _uiClick, true);
  window.addEventListener('keydown', _uiKey, true);
  window.addEventListener('wheel', _uiWheel, { capture: true, passive: true });
}

// ─── Two maps ────────────────────────────────────────────────────────────────
// Each column is a page of its own and hears none of the others' presses, so a page with a menu open tells the rest
// (panes.js carries it), and the next press or wheel in any of them closes it.

function _uiTell() {
  const on = _uiSurfaces.some(_uiShuts);
  if (on !== _uiTold) paneMenuSend({ type: 'pane-menu', on });
  _uiTold = on;
}
function _uiFarShut(wheel) {
  _uiFarSince = 0;
  paneMenuSend({ type: 'pane-menu-shut', wheel });
}
// What another page said: a menu opened or closed there, or a press or the wheel there closes this page's.
function uiMenuHeard(msg) {
  if (msg.type === 'pane-menu') _uiFarSince = msg.on ? performance.now() : 0;
  else if (msg.wheel) uiMenuClose();
  else uiSurfacesClose();
}

// ─── The menu ────────────────────────────────────────────────────────────────

// Rows ready to draw: a line only between two rows, and a greyed row that gives no reason (`hint`) is the heading of
// the rows after it.
function uiMenuRows(rows) {
  const out = [];
  for (const r of rows) {
    if (r.sep && (!out.length || out[out.length - 1].sep)) continue;
    out.push(r.off && !r.hint ? { head: r.label, raw: r.raw } : r);
  }
  while (out.length && out[out.length - 1].sep) out.pop();
  return out;
}

// Shows `el` as the one open menu, at `at`: a box, a point, or a function answering the button it hangs from, which is
// then its owner. A menu asked for by the button (or the `k`) of the one open closes that one and answers false.
function uiMenuShow(el, at, o = {}) {
  const owner = o.owner || (typeof at === 'function' ? at : () => null), btn = owner(), was = _uiSurfaces.find(_uiIsMenu);
  const again = was && (o.k ? was.k === o.k : !!btn && was.owner() === btn);
  uiMenuClose();
  if (again) return false;
  el.classList.add('ui-menu-pop');
  document.body.appendChild(el);
  placeSurface(el, at, { side: o.side || 'below', gap: o.gap, align: o.align });
  uiSurfaceOpen(el, { owner, k: o.k, home: o.home, enter: o.enter, typing: o.typing });
  motionShow(el, 'menu', { from: btn || at });
  return true;
}

// The one action menu. Rows: { label, raw (never translated), id, key, icon, hint, danger, on (ticked), off, run(at) },
// { head } over the rows after it, { sep }; `sub()` answers a submenu's rows, `sub: true` only draws its arrow;
// `checked()` makes a tick box whose row stays open. Answers { el, set(rows) }, or null when it only closed one.
function uiMenuOpen(at, rows, o = {}) {
  if (!rows.length) { uiMenuClose(); return null; }
  const el = _uiMenuEl(o.cls);
  _uiMenuFill(el, rows, at);
  // Its click leaves the caret in the field (input.js).
  if (o.keepsFocus || o.typing) el.dataset.keepsFocus = '';
  if (o.typing) el.addEventListener('mousedown', e => e.preventDefault());
  return uiMenuShow(el, at, o) ? { el, set: next => _uiMenuFill(el, next, at) } : null;
}

function _uiMenuEl(cls) {
  const el = document.createElement('div');
  el.className = 'ui-menu' + (cls ? ' ' + cls : '');
  el.dataset.noI18n = '';
  el.addEventListener('contextmenu', e => e.preventDefault());
  return el;
}

function _uiMenuFill(el, rows, at) {
  const word = r => (r.raw ? r.label : t(r.label)), check = rows.some(r => r.on !== undefined);
  let box = el;
  el.textContent = '';
  for (const r of uiMenuRows(rows)) {
    if (r.sep) { el.insertAdjacentHTML('beforeend', '<div class="ui-sep"></div>'); box = el; continue; }
    if (r.head) {
      el.insertAdjacentHTML('beforeend', '<div class="ui-labelled"><div class="ui-sub"></div><div></div></div>');
      el.lastChild.firstChild.textContent = r.raw ? r.head : t(r.head);
      box = el.lastChild.lastChild;
      continue;
    }
    // A submenu's arrow has no capitals to centre on, so it is drawn as an icon, which centres by its box.
    const b = uiMenuRow({ label: word(r), kind: r.danger ? 'danger' : '', on: r.on, check, key: r.key, hint: r.hint && t(r.hint), disabled: !!r.off,
      icon: r.checked ? `<span class="ui-tick${r.checked() ? ' on' : ''}"></span>` : r.icon, keyHtml: r.sub ? uiIcon('next', 12) : undefined,
      attrs: { 'data-id': r.id } });
    const sub = typeof r.sub === 'function';
    b.addEventListener('mouseenter', () => { if (sub) _uiSub(el, b, r.sub()); else _uiSubDrop(el); });
    b.addEventListener('click', () => {
      if (sub) { _uiSub(el, b, r.sub()); return; }
      if (r.checked) { r.run(); b.querySelector('.ui-tick').classList.toggle('on', r.checked()); return; }
      uiMenuClose();
      r.run(at);
    });
    box.appendChild(b);
  }
}

function _uiSubDrop(el) { const s = el.querySelector('.lib-sub'); if (s) s.remove(); }

// A submenu opens to the left, toward the map, as every pop-out of the dock does. Anchored on the whole menu's width,
// so with no room on its left it opens on the menu's right and never over its rows.
function _uiSub(el, row, rows) {
  _uiSubDrop(el);
  const sub = _uiMenuEl('ui-menu-pop lib-sub');
  _uiMenuFill(sub, rows);
  el.appendChild(sub);
  const r = row.getBoundingClientRect(), m = el.getBoundingClientRect();
  placeSurface(sub, { left: m.left - 2, right: m.right + 2, top: r.top - 5, bottom: r.top - 5 }, { side: 'left' });
  motionShow(sub, 'menu', { from: row });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { uiMenuRows };
