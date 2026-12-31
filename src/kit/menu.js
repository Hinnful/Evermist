'use strict';
// menu.js — how every menu, list, pop-out and window over a veil closes, and the one builder of action menus. Loaded right
// after place.js: its window listeners register at load, so they hear a press, a key and the wheel ahead of every other
// module's.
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
// ⚠ A FUNCTION, never a node, since a tick redraws the filter buttons and the condition chips. `home`, the window it
// stands over, takes the keys when it closes. `enter`: Enter closes it. `typing`: a list the caret's field drives keeps its keys and the wheel.
// `onClose` hides it, and a menu is taken out of the page without one.
function uiSurfaceOpen(el, o) {
  const s = Object.assign({ el, since: performance.now(), owner: () => null,
    onClose: () => motionHide(el, 'menu', { done: () => el.remove() }) }, o);
  if (_uiIsMenu(s)) uiMenuClose();
  _uiSurfaces.push(s);
  // The same functions each time, so a surface opened again is not wired twice.
  el.addEventListener('mousedown', _uiStop);
  el.addEventListener('keydown', _uiStopKey);
  if (!s.typing) el.addEventListener('mousemove', _uiUnlight);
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
  el.querySelectorAll('.hot').forEach(r => r.classList.remove('hot'));   // the effect picker keeps its rows for the next opening
  // It stays on screen until its exit ends, and a key pressed meanwhile is no longer its own: `home` takes the keys, or
  // the next Esc would be the map's.
  if (el.contains(document.activeElement)) document.activeElement.blur();
  if (s.home && document.activeElement === document.body) s.home.focus({ preventScroll: true });
  s.onClose();
  _uiTell();
}

function uiMenuClose() { _uiSurfaces.filter(_uiIsMenu).forEach(s => uiSurfaceClose(s.el)); }
function uiSurfacesClose() { _uiSurfaces.slice().forEach(s => uiSurfaceClose(s.el)); }

const _uiStop = e => e.stopPropagation();
// The pointer moved onto a row takes the light from the keys.
function _uiUnlight(e) {
  const row = e.target.closest('.ui-menu-row');
  if (row && !row.classList.contains('hot') && (e.movementX || e.movementY)) e.currentTarget.querySelectorAll('.hot').forEach(r => r.classList.remove('hot'));
}
// A slider or the picker's square in a pop-out has no use for letters, so the map's shortcuts work after one was dragged.
const _uiStopKey = e => { if (!e.target.matches('.ui-slider > input, .ui-picker-area')) e.stopPropagation(); };

// ─── Windows over a veil ─────────────────────────────────────────────────────

const _uiVeils = [];   // the open ones, the last opened last: { el, esc, whole, again, kind, from, since }

// Opens a window of an `.ui-over` (uiOverHtml): it holds the whole app until it is answered. While it is up no key reaches
// anything under it, and Esc runs esc(): one step back, or its close. A press on the veil runs `out`, esc's own without one.
// kind, from: how it moves and out of what (motion.js). `whole`: Esc closes it with the field in it. `again(e)`: a key that
// opened it closes it too. It takes the keys, so a field in it is focused after. Opened while it leaves, it turns back.
function uiVeilOpen(el, esc, o = {}) {
  const over = el.closest('.ui-over'), veil = over.querySelector('.ui-veil');
  _uiVeilDrop(el);
  if (o.from && o.from.find) o = { ...o, from: o.from.find() };   // a sealed place (view.js)
  _uiVeils.push(Object.assign({ el, esc, kind: 'window', from: null, since: performance.now() }, o));
  // The same function each time, so a window opened again is not wired twice; a press in it is never the map's.
  el.addEventListener('keydown', _uiStop);
  el.addEventListener('mousedown', _uiStop);
  veil.onclick = o.out || esc;
  motionShow(el, o.kind || 'window', { from: o.from, veil, reveal: () => { over.hidden = false; } });
  el.focus({ preventScroll: true });
  toastWatch(el);
}
function _uiVeilDrop(el) {
  const i = _uiVeils.findIndex(v => v.el === el);
  return i < 0 ? null : _uiVeils.splice(i, 1)[0];
}
// Closes it; one that is not open is left as it is. `into`: what it leaves to when that is not what it came from. `done`
// runs once it is gone.
function uiVeilShut(el, o = {}) {
  const was = _uiVeilDrop(el), over = el.closest('.ui-over');
  if (!was) return;
  // It stays on screen until its exit ends, and a key pressed meanwhile is no longer its own.
  if (el.contains(document.activeElement)) document.activeElement.blur();
  motionHide(el, was.kind, { from: o.into || was.from, glow: was.kind === 'window' && !o.into, veil: over.querySelector('.ui-veil'),
    done: () => { over.hidden = true; if (o.done) o.done(); } });
}
// The window on top of the veils, or null while none is up.
function uiVeilWin() { return _uiVeils.length ? _uiVeils[_uiVeils.length - 1].el : null; }

// The button holds its hover look while its menu is open, and takes it again when a tick redrew it.
function _uiLit(s, on) {
  const b = s.owner();
  if (b) b.classList.toggle(b.matches('.lib-more, .dk-addb') ? 'lit' : 'open', on);
}
function _uiLight() { _uiSurfaces.forEach(s => _uiLit(s, true)); }

// The map or the Campaign itself, its prints and fanned maps included; a control standing on it is not. And a veil, whose
// press closes the window over it.
function _uiGround(tg) {
  return tg.matches('.ui-veil') || !!tg.closest('[data-ground]') && !tg.closest('button, input, [data-no-ground]');
}

function _uiPress(e) {
  _uiEatClick = false;
  const out = _uiSurfaces.filter(s => !_uiHolds(s, e)), far = _uiFarSince > 0;
  const menu = out.some(_uiShuts) || (far && !!_kitAsk.farClose);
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

// The arrows walk a menu's rows, Enter presses the one they are on, Right opens what a row opens and Left shuts it. In a
// field of the menu only Up, Down and an Enter after them are the menu's. True for a key it took.
function _uiMenuKey(e, el, tg) {
  if (tg.closest('select, input[type=range]')) return false;   // its own arrows
  const typing = uiTyping(tg) && el.contains(tg), sub = el.querySelector('.lib-sub'), box = sub || el;
  const rows = [...box.querySelectorAll('.ui-menu-row')].filter(r => (sub || !r.closest('.lib-sub')) && !r.disabled && !uiIsDisabled(r) && !r.matches('.off') && r.checkVisibility());
  const at = rows.findIndex(r => r.classList.contains('hot')), last = rows.length - 1;
  const light = i => { box.querySelectorAll('.hot').forEach(r => r.classList.remove('hot')); if (rows[i]) { rows[i].classList.add('hot'); rows[i].scrollIntoView({ block: 'nearest' }); } };
  const opens = at >= 0 && !!rows[at].querySelector('.ky .i-next');
  if (e.key === 'ArrowDown') light(at >= last ? 0 : at + 1);
  else if (e.key === 'ArrowUp') light(at <= 0 ? last : at - 1);
  else if (e.key === 'Enter' && at >= 0) rows[at].click();
  else if (!typing && e.key === 'ArrowRight' && opens && !sub) rows[at].click();
  else if (!typing && e.key === 'ArrowLeft' && sub) _uiSubDrop(el);
  else return false;
  if ((e.key === 'ArrowRight' || e.key === 'Enter') && opens && !sub) { const first = el.querySelector('.lib-sub .ui-menu-row'); if (first) first.classList.add('hot'); }
  e.preventDefault();
  e.stopImmediatePropagation();
  return true;
}

// Tab stays in the menu or the window over a veil: from its last control to its first, and back with Shift.
function _uiTab(e, el) {
  const all = [...el.querySelectorAll('button, input, select, textarea, a[href], [contenteditable], [tabindex]')]
    .filter(x => x.tabIndex >= 0 && !x.disabled && !uiIsDisabled(x) && x.checkVisibility({ visibilityProperty: true }));
  const at = all.indexOf(document.activeElement), last = all.length - 1;
  if (at >= 0 && at !== (e.shiftKey ? 0 : last)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (all.length) all[e.shiftKey ? last : 0].focus();
}

// One Esc closes one thing: what was opened last. A field typed in inside it is left first (field.js), unless it opened
// with the caret already there, a menu's or the search's.
function _uiKey(e) {
  const veil = _uiVeils[_uiVeils.length - 1], s = _uiSurfaces.filter(x => !x.typing && !(veil && x.since < veil.since)).pop();
  const top = s || veil, esc = e.key === 'Escape';
  if (!top) return;
  const tg = e.target.closest ? e.target : document.body, inside = top.el.contains(tg);
  if (s && _uiIsMenu(s) && _uiMenuKey(e, s.el, tg)) return;
  if (e.key === 'Tab' && (!s || _uiIsMenu(s))) { _uiTab(e, top.el); return; }
  if (esc && inside && uiTyping(tg) && !(s ? _uiIsMenu(s) : veil.whole)) return;
  if (esc || (s ? s.enter && e.key === 'Enter' : veil.again && veil.again(e))) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!s) { veil.esc(); return; }
    uiSurfaceClose(s.el);
    return;
  }
  // A key in the menu stops at it (uiSurfaceOpen) and a field keeps its own; any other is nobody's while it is open.
  if (!s ? !inside : _uiIsMenu(s) && !inside && !uiTyping(tg)) e.stopImmediatePropagation();
}

// The rest of a turn that began before the menu opened (a touchpad's glide) does not close it.
function _uiWheel(e) {
  if (e.timeStamp - _uiTurn.last >= WHEEL_GAP_MS) _uiTurn.from = e.timeStamp;
  _uiTurn.last = e.timeStamp;
  for (const s of _uiSurfaces.filter(_uiShuts)) if (!s.el.contains(e.target) && s.since <= _uiTurn.from) uiSurfaceClose(s.el);
  if (_uiFarSince > 0 && _uiFarSince <= _uiTurn.from) _uiFarShut(true);
}

// A right click on a control with a chevron opens its list, as a press on the chevron does: a button or a tool that ends in
// one, a field with one, a select. ⚠ On the way down, ahead of a window's own right-click menu.
function _uiRight(e) {
  const box = e.target.closest && e.target.closest('button, .ui-field');
  const chev = box && ((box.closest('.ui-field') || box).querySelector(':scope > .ui-tool.chev') || box.querySelector(':scope > .ui-chev:not(.fold, .side)'));
  if (!chev && !(box && box.matches('select'))) return;
  e.preventDefault();
  e.stopPropagation();
  if (chev) chev.click(); else if (!uiIsDisabled(box)) box.showPicker();
}

if (typeof window !== 'undefined') {
  window.addEventListener('contextmenu', _uiRight, true);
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
  if (on !== _uiTold) _kitAsk.farMenu({ type: 'pane-menu', on });
  _uiTold = on;
}
function _uiFarShut(wheel) {
  _uiFarSince = 0;
  _kitAsk.farMenu({ type: 'pane-menu-shut', wheel });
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
  // The Bestiary and the Reference keep the keys; Notes and the fight table leave them with the map.
  uiSurfaceOpen(el, { owner, k: o.k, home: btn && btn.closest('.bsw'), enter: o.enter, typing: o.typing });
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
  const el = uiMenu({ cls, attrs: { 'data-no-i18n': true } });
  el.addEventListener('contextmenu', e => e.preventDefault());
  return el;
}

function _uiMenuFill(el, rows, at) {
  const word = r => (r.raw ? r.label : _kt(r.label)), check = rows.some(r => r.on !== undefined);
  let box = el;
  el.textContent = '';
  for (const r of uiMenuRows(rows)) {
    if (r.sep) { el.insertAdjacentHTML('beforeend', uiSepHtml()); box = el; continue; }
    if (r.head) {
      el.insertAdjacentHTML('beforeend', uiLabelledHtml({ label: r.raw ? r.head : _kt(r.head), html: '<div></div>' }));
      box = el.lastChild.lastChild;
      continue;
    }
    // A submenu's arrow has no capitals to centre on, so it is drawn as an icon, which centres by its box.
    const b = uiMenuRow({ label: word(r), kind: r.danger ? 'danger' : '', on: r.on, check, key: r.key, hint: r.hint && _kt(r.hint), disabled: !!r.off,
      icon: r.checked ? uiTickHtml({ on: r.checked(), mark: true }) : r.icon, keyHtml: r.sub ? uiIcon('next', 12) : undefined,
      attrs: { 'data-id': r.id } });
    const sub = typeof r.sub === 'function';
    b.addEventListener('mouseenter', () => { if (sub) _uiSub(el, b, r.sub()); else _uiSubDrop(el); });
    b.addEventListener('click', () => {
      if (sub) { _uiSub(el, b, r.sub()); return; }
      if (r.checked) { r.run(); uiTickSet(b.querySelector('.ui-tick'), r.checked()); return; }
      uiMenuClose();
      r.run(at);
    });
    box.appendChild(b);
  }
}

// A list driven by typing: the pointer moved onto a row takes the pick from the keys, pick(i) hears which. ⚠ A list that opens under a
// pointer at rest is sent a move of no distance, and the pick stays the keys'.
function uiMenuPoint(el, pick) {
  el.addEventListener('mousemove', e => {
    const row = e.target.closest('.ui-menu-row');
    if (row && (e.movementX || e.movementY)) pick([...el.querySelectorAll('.ui-menu-row')].indexOf(row));
  });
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
