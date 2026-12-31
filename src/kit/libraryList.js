'use strict';
// libraryList.js — the hands of a list (list.js draws one): the ⋯ menu on the item or heading under the pointer, picks,
// drag to reorder with a thin blue line, a hold over another item to make a group, a drop on a heading to join it, the list
// scrolling near its edges, the keys. The order rules are the screen's.
//
// Markup: an item carries `data-lib-key` and holds `.lib-name` and a `.lib-more`; its section carries
// `data-lib-group` ('' for Ungrouped) and holds a `.lib-gh` heading.

const LIB_HOLD_MS = 300;
const LIB_EDGE_PX = 28;
const _llLists = [];
let _llHover = null;     // { list, el } under the pointer, for Ctrl+R
let _llDrag = null;
let _llSwallow = -1e9;   // when the drop's mouseup came: its own click is never a play or a show
let _llActive = null;    // the library pane in use: the last press landed inside it

// `o`: tiles() whether its items stand side by side, filtering(), scroller, redraw(), groups() [{ key, name }], and what is asked for: rename(key),
// del(keys), moveTo(keys, group), move(keys, group, before), hold(keys, target), newGroup(keys), groupRename(gk), ungroup(gk), fold(gk);
// playing(key) and stop(key) put Stop first in a playing item's menu, duplicate(key) puts Duplicate under Rename. canPick(key)
// lets several be picked; undo() is Ctrl+Z's while canUndo(). A tree of rows has rules of its own instead of sections:
// menu(key) the ⋯ rows, again(key) a row's name pressed twice, ahead of its renaming, canDrag(key), aim(drag, over, zone, keys) answering 'line', 'in', 'hold' or null for the zone 'before',
// 'middle' or 'after' of a row, and drop(drags, { key, zone }) with zone 'before', 'after', 'in' or 'hold'.
function libraryList(root, o) {
  const list = { root, o, picked: new Set(), anchor: null };
  _llLists.push(list);
  root.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-lib-key], .lib-gh');
    _llHover = el && root.contains(el) ? { list, el } : null;
  });
  root.addEventListener('mouseleave', () => { if (_llHover && _llHover.list === list) _llHover = null; });
  root.addEventListener('click', e => {
    const more = e.target.closest('.lib-more');
    if (more) { e.stopPropagation(); _llOpenMenu(list, more); return; }
    const head = e.target.closest('.lib-gh');
    const name = (!o.menu || o.again) && e.detail >= 2 && !e.target.closest('input') && e.target.closest('.lib-name');
    // A double-click on a name renames, as Ctrl+R. Its second click plays, shows or folds nothing, and a heading's
    // first click is folded back.
    if (name && root.contains(name)) {
      e.stopPropagation();
      if (e.detail > 2) return;
      const el = name.closest('[data-lib-key], .lib-gh');
      if (head) o.fold(_llGroupOf(head)); else if (el && o.again) o.again(el.dataset.libKey);
      if (el) _llRename(list, el);
      return;
    }
    if (head && !e.target.closest('input')) o.fold(_llGroupOf(head));
  }, true);
  root.addEventListener('mousedown', e => _llDown(list, e));
  if (o.canPick) {
    // A pick, as the Bestiary's: Ctrl toggles, Shift adds the run from the last pick, neither plays, adds or shows. A
    // plain click drops the picks and does what it always did.
    root.addEventListener('click', e => {
      const item = e.target.closest('[data-lib-key]');
      if (!item || !root.contains(item) || e.target.closest('input, .lib-more')) return;
      const key = item.dataset.libKey;
      if (!o.canPick(key)) return;
      if (!(e.ctrlKey || e.metaKey || e.shiftKey)) { if (list.picked.size) libPickClear(list); list.anchor = key; return; }
      e.stopPropagation();
      e.preventDefault();
      const shown = _llShownKeys(list);
      if (e.shiftKey && list.anchor != null && shown.includes(list.anchor)) {
        const [a, b] = [shown.indexOf(list.anchor), shown.indexOf(key)].sort((x, y) => x - y);
        shown.slice(a, b + 1).forEach(k => list.picked.add(k));
      } else {
        if (list.picked.has(key)) list.picked.delete(key); else list.picked.add(key);
        list.anchor = key;
      }
      _llPaint(list);
    }, true);
    // Every redraw builds new rows, which wear the pick again.
    new MutationObserver(() => _llPaint(list)).observe(root, { childList: true, subtree: true });
  }
  // A right-click opens the ⋯ menu at the pointer. The tree opens its own.
  if (!o.menu) root.addEventListener('contextmenu', e => {
    const head = e.target.closest('.lib-gh'), item = !head && e.target.closest('[data-lib-key]');
    const gk = head && _llGroupOf(head);
    if (_llDrag || e.target.closest('input') || !(gk || item)) return;
    e.preventDefault();
    e.stopPropagation();
    uiMenuOpen({ x: e.clientX, y: e.clientY }, gk ? _llGroupRows(list, gk) : _llItemRows(list, item), { cls: 'lib-menu' });
  });
  return list;
}

// ⚠ A LIST IS NEVER REDRAWN UNDER A DRAG OR AN OPEN NAME FIELD: a redraw (a track's length read, a sound ending)
// would take the dragged row or the field away. The pane asks here first; the redraw it skipped runs when they end.
function libHold(root) {
  const d = _llDrag, busy = !!(d && d.on && d.list.root === root) || motionGliding(root) || !!root.querySelector('.ui-field.name');
  root._libStale = busy;
  return busy;
}

function _llFresh(root) {
  const l = root && _llLists.find(x => x.root === root);
  if (l && root._libStale) { root._libStale = false; l.o.redraw(); }
}

// ─── Picking several ─────────────────────────────────────────────────────────

const _llRows = list => [...list.root.querySelectorAll('[data-lib-key]')];
const _llTiles = list => !!list.o.tiles && list.o.tiles();
const _llShownKeys = list => _llRows(list).filter(el => el.checkVisibility()).map(el => el.dataset.libKey).filter(k => !list.o.canPick || list.o.canPick(k));

// While something is picked, the open row steps back to grey, so what Delete takes is plain.
function _llPaint(list) {
  list.root.classList.toggle('lib-picking', list.picked.size > 0);
  for (const el of _llRows(list)) el.classList.toggle('lib-pick', list.picked.has(el.dataset.libKey));
}

function libPickClear(list) {
  list.picked.clear();
  _llPaint(list);
}

// A window or a pane that shuts drops the picks of the lists in it, as the Bestiary does.
function libPicksDrop(box) { for (const l of _llLists) if (box.contains(l.root)) libPickClear(l); }

// What an action on `key` acts on: every pick in the order shown when it is one of them, else that item alone.
function _llTargets(list, key) {
  if (!list.picked.has(key) || list.picked.size < 2) return [key];
  return _llRows(list).map(el => el.dataset.libKey).filter(k => list.picked.has(k));
}

// The pane in use, while it is on screen.
function _llInUse() {
  const l = _llActive;
  return l && l.root.isConnected && l.root.checkVisibility() ? l : null;
}

// The pane a key is for.
const _llHasKeys = e => (uiTyping(e.target) || (_llDrag && _llDrag.on) ? null : _llInUse());

// Delete of the picks, Ctrl+Z and Ctrl+A while a list is in use, ahead of the map's keys (input.js). A text field keeps its own.
function _llPaneKey(e) {
  const l = _llHasKeys(e);
  if (!l) return false;
  const mod = e.ctrlKey || e.metaKey;
  if ((e.code === 'Delete' || e.code === 'Backspace') && l.picked.size) _llDelete(l, _llRows(l).map(el => el.dataset.libKey).filter(k => l.picked.has(k)));
  else if (mod && e.code === 'KeyZ' && !e.shiftKey && l.o.canUndo()) l.o.undo();
  else if (mod && e.code === 'KeyA') { _llShownKeys(l).forEach(k => l.picked.add(k)); _llPaint(l); }
  else return false;
  e.preventDefault();
  e.stopImmediatePropagation();
  return true;
}

function _llDelete(list, keys) {
  libPickClear(list);
  list.o.del(keys);
}

const _llGroupOf = el => { const s = el.closest('[data-lib-group]'); return s && s.dataset.libGroup ? s.dataset.libGroup : null; };

// ─── Renaming in place ───────────────────────────────────────────────────────

function _llRename(list, el) {
  if (el.classList.contains('lib-gh')) { const g = _llGroupOf(el); if (g) list.o.groupRename(g); }
  else list.o.rename(el.dataset.libKey);
}

// ─── The ⋯ menu ──────────────────────────────────────────────────────────────

// Under the ⋯, its right edge on the button's. The button is asked for again each time, since a redraw makes a new one.
function _llOpenMenu(list, btn) {
  const gk = btn.closest('.lib-gh') && _llGroupOf(btn), item = btn.closest('[data-lib-key]');
  const at = gk ? `[data-lib-group="${CSS.escape(gk)}"] .lib-gh` : `[data-lib-key="${CSS.escape(item.dataset.libKey)}"]`;
  uiMenuOpen(() => list.root.querySelector(at + ' .lib-more'), gk ? _llGroupRows(list, gk) : list.o.menu ? list.o.menu(item.dataset.libKey) : _llItemRows(list, item),
    { gap: 2, align: 'end', cls: 'lib-menu' });
}

function _llItemRows(list, item) {
  const key = item.dataset.libKey, here = _llGroupOf(item), o = list.o, keys = _llTargets(list, key);
  const moveTo = g => () => o.moveTo(keys, g);
  const move = () => {
    const rows = o.groups().filter(g => g.key !== here).map(g => ({ label: g.name, raw: true, run: moveTo(g.key) }));
    if (here != null) rows.push({ sep: true }, { label: 'No group', run: moveTo(null) });
    return rows.concat({ sep: true }, { label: 'New group…', run: () => o.newGroup(keys) });
  };
  const stop = o.playing && o.playing(key) ? [{ label: 'Stop', run: () => o.stop(key) }, { sep: true }] : [];
  const dup = o.duplicate ? [{ label: 'Duplicate', run: () => o.duplicate(key) }] : [];
  return stop.concat({ label: 'Rename', key: 'Ctrl+R', run: () => o.rename(key) }, dup, { label: 'Move to group', sub: move },
    { sep: true }, { label: 'Delete', key: 'Del', danger: true, run: () => _llDelete(list, keys) });
}

function _llGroupRows(list, gk) {
  return [{ label: 'Rename', key: 'Ctrl+R', run: () => list.o.groupRename(gk) },
    { label: 'Ungroup', run: () => list.o.ungroup(gk) }];
}

// ─── Drag ────────────────────────────────────────────────────────────────────

function _llDown(list, e) {
  const item = e.target.closest('[data-lib-key]');
  if (e.button !== 0 || !item || e.target.closest('input, .lib-more, button.lib-more') || list.o.filtering()) return;
  if (list.o.canDrag && !list.o.canDrag(item.dataset.libKey)) return;
  const key = item.dataset.libKey;
  _llDrag = { list, item, key, keys: _llTargets(list, key), x: e.clientX, y: e.clientY, on: false, ghost: null, line: null, at: null, hold: null, timer: 0, raf: 0 };
  uiPull(e, _llMove, _llUp, () => _llStart(_llDrag));
}

function _llStart(d) {
  d.on = true;
  uiMenuClose();
  window.getSelection().removeAllRanges();
  const r = d.item.getBoundingClientRect();
  d.ghost = uiGhost(d.item.cloneNode(true));
  d.ghost.setAttribute('data-no-i18n', '');
  // The dock is zoomed and the body is not, so the ghost wears the same zoom and its numbers are divided by it.
  d.z = r.width / (d.item.offsetWidth || r.width) || 1;
  d.ghost.style.zoom = d.z;
  d.ghost.style.width = d.item.offsetWidth + 'px';
  d.ghost.style.height = d.item.offsetHeight + 'px';
  d.dx = d.x - r.left;
  d.dy = d.y - r.top;
  document.body.appendChild(d.ghost);
  d.items = _llRows(d.list).filter(el => d.keys.includes(el.dataset.libKey));
  d.items.forEach(el => el.classList.add('lib-faded'));
  // ⚠ THE EMPTY SECTION A DRAG SHOWS (Ungrouped, as a place to drop) GOES LAST, so no row moves under the pointer:
  // at the top it pushed every row down and the hold the DM aimed landed on a heading.
  d.list.root.querySelectorAll(':scope > .lib-sec.lib-empty').forEach(s => d.list.root.appendChild(s));
  d.list.root.classList.add('lib-dragging');
  d.line = _uiNode(uiInsertHtml({ up: _llTiles(d.list) }));
  d.list.root.appendChild(d.line);
  d.raf = requestAnimationFrame(() => _llScroll(d));
}

// Near the top or bottom edge the list scrolls, faster the closer the pointer.
function _llScroll(d) {
  if (_llDrag !== d) return;
  const box = d.list.o.scroller.getBoundingClientRect();
  const top = d.cy - box.top, bottom = box.bottom - d.cy;
  const step = top < LIB_EDGE_PX ? -(LIB_EDGE_PX - top) / 2 : bottom < LIB_EDGE_PX ? (LIB_EDGE_PX - bottom) / 2 : 0;
  if (step) { d.list.o.scroller.scrollTop += step; _llAim(d); }
  d.raf = requestAnimationFrame(() => _llScroll(d));
}

function _llMove(dx, dy, e) {
  const d = _llDrag;
  d.cx = e.clientX;
  d.cy = e.clientY;
  d.ghost.style.left = (e.clientX - d.dx) / d.z + 'px';
  d.ghost.style.top = (e.clientY - d.dy) / d.z + 'px';
  _llAim(d);
}

function _llClearHold(d) {
  clearTimeout(d.timer);
  d.timer = 0;
  if (d.hold) d.hold.classList.remove('lib-merge');
  d.hold = null;
  d.list.root.querySelectorAll('.lib-join').forEach(x => x.classList.remove('lib-join'));
}

// What the pointer is over: the edge between two items (the line), the middle of one (a hold), or a heading (join).
function _llAim(d) {
  const root = d.list.root, under = document.elementFromPoint(d.cx, d.cy);
  const head = under && under.closest('.lib-gh, .lib-blank'), item = under && under.closest('[data-lib-key]');
  if (head && root.contains(head)) {
    _llClearHold(d);
    head.classList.add('lib-join');
    d.line.hidden = true;
    d.at = { join: head };
    return;
  }
  // A row the drag carries is no target, and passing over it keeps the aim.
  const carried = item && d.keys.includes(item.dataset.libKey);
  if (!item || !root.contains(item) || carried) {
    if (!carried) { _llClearHold(d); d.line.hidden = true; d.at = null; }
    return;
  }
  const r = item.getBoundingClientRect(), grid = _llTiles(d.list);
  const f = grid ? (d.cx - r.left) / r.width : (d.cy - r.top) / r.height;
  // A hold already aimed survives a hand's drift past the middle third; a reset there kept a group from forming.
  const held = d.hold === item && f > 0.15 && f < 0.85;
  const zone = held || (f > 0.3 && f < 0.7) ? 'middle' : f >= 0.7 ? 'after' : 'before';
  const how = d.list.o.aim ? d.list.o.aim(d.key, item.dataset.libKey, zone, d.keys) : zone === 'middle' ? 'hold' : 'line';
  if (!how) { _llClearHold(d); d.line.hidden = true; d.at = null; return; }
  if (how === 'in') {
    _llClearHold(d);
    item.classList.add('lib-join');
    d.line.hidden = true;
    d.at = { into: item };
    return;
  }
  if (how === 'hold') {
    d.line.hidden = true;
    if (d.hold === item) return;
    _llClearHold(d);
    d.hold = item;
    d.at = null;
    d.timer = setTimeout(() => { if (d.hold === item) { item.classList.add('lib-merge'); d.at = { hold: item }; } }, LIB_HOLD_MS);
    return;
  }
  _llClearHold(d);
  const after = zone === 'after';
  d.at = { item, after };
  const box = root.getBoundingClientRect(), zoom = box.width / root.offsetWidth || 1;
  d.line.hidden = false;
  if (grid) {
    d.line.style.left = ((after ? r.right + 3 : r.left - 5) - box.left) / zoom + root.scrollLeft + 'px';
    d.line.style.top = (r.top - box.top) / zoom + root.scrollTop + 'px';
    d.line.style.height = r.height / zoom + 'px';
  } else {
    // A list that scrolls itself carries the line in its content, so its scroll is added back.
    d.line.style.top = ((after ? r.bottom : r.top) - box.top) / zoom - 1 + root.scrollTop + 'px';
  }
}

function _llUp(e, moved, cancelled) {
  const d = _llDrag;
  _llDrag = null;
  if (!moved) return;
  if (cancelled) d.at = null;
  cancelAnimationFrame(d.raf);
  _llClearHold(d);
  d.ghost.remove();
  d.line.remove();
  d.items.forEach(el => el.classList.remove('lib-faded'));
  _llSwallow = e.timeStamp;
  const at = d.at, root = d.list.root;
  // The rows glide from where they stood, the dropped one from where the ghost let go; a redraw held meanwhile
  // glides in turn when they land. The empty groups a drag shows go inside the change, or every row below them
  // jumps up before the glide is measured.
  // The dropped row starts where the pointer held it.
  const from = { left: e.clientX - d.dx, top: e.clientY - d.dy };
  _llGlide(root, () => { root.classList.remove('lib-dragging'); if (at) _llDrop(d, at); _llFresh(root); }, { [d.key]: from });
}

const _llRowKey = el => el.dataset.libKey !== undefined ? el.dataset.libKey : 'gh:' + _llGroupOf(el);
function _llGlide(root, change, from) {
  motionRows(root, '[data-lib-key], .lib-gh', _llRowKey, change, { from, done: () => { if (root._libStale) _llGlide(root, () => _llFresh(root)); } });
}

function _llDrop(d, at) {
  const o = d.list.o;
  if (o.drop) {
    const el = at.into || at.hold || at.item;
    o.drop(d.keys, { key: el.dataset.libKey, zone: at.into ? 'in' : at.hold ? 'hold' : at.after ? 'after' : 'before' });
    return;
  }
  if (at.hold) { o.hold(d.keys, at.hold.dataset.libKey); return; }
  if (at.join) { o.moveTo(d.keys, _llGroupOf(at.join)); return; }
  const group = _llGroupOf(at.item);
  // The first item from the aimed edge on that the drag does not carry.
  const items = [...(at.item.closest('[data-lib-group]') || d.list.root).querySelectorAll('[data-lib-key]')];
  const before = items.slice(items.indexOf(at.item) + (at.after ? 1 : 0)).find(el => !d.keys.includes(el.dataset.libKey));
  o.move(d.keys, group, before ? before.dataset.libKey : null);
}

function _llKey(e) {
  if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyR' || !_llHover || !_llHover.el.isConnected) return;
  const tg = e.target;
  if (uiTyping(tg)) return;
  e.preventDefault();
  e.stopPropagation();
  _llRename(_llHover.list, _llHover.el);
}

// Only the real click that same mouseup makes, a moment later; a click the page itself sends is never one.
window.addEventListener('click', e => { if (e.isTrusted && e.timeStamp - _llSwallow < 50) { _llSwallow = -1e9; e.stopPropagation(); e.preventDefault(); } }, true);
// A new press is a new click, so a drop whose own click never came cannot eat it.
window.addEventListener('mousedown', e => {
  _llSwallow = -1e9;
  // A press in a menu, a dialog or a toast answers the pane, so it stays in use.
  if (!e.target.closest('.ui-menu-pop, #cd-anchor, #sm-toasts')) _llActive = _llLists.find(l => l.o.canPick && (l.root.closest('[id^="dock-pane-"]') || l.root).contains(e.target)) || null;
}, true);
document.addEventListener('keydown', e => { if (!_llPaneKey(e)) _llKey(e); }, true);
uiEscSteps({ picks: () => { const l = _llInUse(); if (!l.picked.size) return false; libPickClear(l); return true; } }, { early: true, when: e => !!_llHasKeys(e) });
