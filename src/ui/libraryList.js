'use strict';
// libraryList.js — the parts Music, Sounds and Pictures share: the ⋯ menu on the item or heading under the pointer,
// drag to reorder with a thin blue line, a hold over another item to make a group, a drop on a heading to join it,
// the list scrolling near its edges, the name edited in place by a double-click or Ctrl+R. Each pane draws its own
// rows; this module only reads the markup below and calls the pane back. The order rules are sceneGroups.js's.
//
// Markup: an item carries `data-lib-key` and holds `.lib-name` and a `.lib-more`; its section carries
// `data-lib-group` ('' for Ungrouped) and holds a `.lib-gh` heading. Every name goes in as text, never markup.

const LIB_HOLD_MS = 300;
const LIB_EDGE_PX = 28;
const _llLists = [];
let _llHover = null;     // { list, el } under the pointer, for Ctrl+R
let _llMenu = null;
let _llDrag = null;
let _llSwallow = -1e9;   // when the drop's mouseup came: its own click is never a play or a show
let _llActive = null;    // the library pane in use: the last press landed inside it

// `o`: grid (tiles side by side), filtering(), scroller, redraw(), groups() [{ key, name }], and the pane's calls back:
// rename(key), del(keys), moveTo(keys, group), move(keys, group, before), hold(keys, target), newGroup(keys), groupRename(gk),
// ungroup(gk), fold(gk), and pane, its libraryPane, which turns on picking and Ctrl+Z; a player adds playing(key) and
// stop(key), which put Stop first in a playing item's menu; duplicate(key) puts Duplicate under Rename. A tree of rows
// (the Notes window) passes its own rules instead of sections: menu(key) the ⋯ rows, canDrag(key), aim(drag, over,
// zone) answering 'line', 'in', 'hold' or null for the zone 'before', 'middle' or 'after' of a row, and
// drop(drag, { key, zone }) with zone 'before', 'after', 'in' or 'hold'.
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
    const name = !o.menu && e.detail >= 2 && !e.target.closest('input') && e.target.closest('.lib-name');
    // A double-click on a name renames, as Ctrl+R. Its second click plays, shows or folds nothing, and a heading's
    // first click is folded back.
    if (name && root.contains(name)) {
      e.stopPropagation();
      if (e.detail > 2) return;
      const el = name.closest('[data-lib-key], .lib-gh');
      if (head) o.fold(_llGroupOf(head));
      if (el) _llRename(list, el);
      return;
    }
    if (head && !e.target.closest('input')) o.fold(_llGroupOf(head));
  }, true);
  root.addEventListener('mousedown', e => _llDown(list, e));
  if (o.pane) {
    // A pick, as the Bestiary's: Ctrl toggles, Shift adds the run from the last pick, neither plays, adds or shows. A
    // plain click drops the picks and does what it always did.
    root.addEventListener('click', e => {
      const item = e.target.closest('[data-lib-key]');
      if (!item || !root.contains(item) || e.target.closest('input, .lib-more')) return;
      const key = item.dataset.libKey;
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
    libMenuAtPoint(e.clientX, e.clientY, gk ? _llGroupRows(list, gk) : _llItemRows(list, item));
  });
  return list;
}

// ⚠ A LIST IS NEVER REDRAWN UNDER A DRAG OR AN OPEN NAME FIELD: a redraw (a track's length read, a sound ending)
// would take the dragged row or the field away. The pane asks here first; the redraw it skipped runs when they end.
function libHold(root) {
  const d = _llDrag, busy = !!(d && d.on && d.list.root === root) || motionGliding(root) || !!root.querySelector('.lib-edit, .ga-name-edit');
  root._libStale = busy;
  return busy;
}

function _llFresh(root) {
  const l = root && _llLists.find(x => x.root === root);
  if (l && root._libStale) { root._libStale = false; l.o.redraw(); }
}

// ─── Picking several ─────────────────────────────────────────────────────────

const _llRows = list => [...list.root.querySelectorAll('[data-lib-key]')];
const _llShownKeys = list => _llRows(list).filter(el => el.checkVisibility()).map(el => el.dataset.libKey);

function _llPaint(list) {
  for (const el of _llRows(list)) el.classList.toggle('lib-pick', list.picked.has(el.dataset.libKey));
}

function libPickClear(list) {
  list.picked.clear();
  _llPaint(list);
}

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

// Ctrl+Z, Ctrl+A and Esc while a library pane is in use, ahead of the map's keys (input.js). A text field keeps its own.
function _llPaneKey(e) {
  const l = _llInUse(), tg = e.target;
  if (!l || (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) || (_llDrag && _llDrag.on)) return false;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.code === 'KeyZ' && !e.shiftKey) l.o.pane.undo();
  else if (mod && e.code === 'KeyA') { _llShownKeys(l).forEach(k => l.picked.add(k)); _llPaint(l); }
  else if (e.key === 'Escape' && l.picked.size) libPickClear(l);
  else return false;
  e.preventDefault();
  e.stopImmediatePropagation();
  return true;
}

const _llGroupOf = el => { const s = el.closest('[data-lib-group]'); return s && s.dataset.libGroup ? s.dataset.libGroup : null; };

// ─── Renaming in place ───────────────────────────────────────────────────────

// The name turns into a field: Enter or a click elsewhere keeps the text, Esc puts the old one back. `done(text)`
// hears the kept text, trimmed, only when it changed.
function libEditName(el, value, done) {
  const input = document.createElement('input');
  input.className = 'lib-edit';
  input.spellcheck = false;
  input.value = value;
  el.replaceWith(input);
  input.focus();
  input.select();
  let over = false;
  const finish = keep => {
    if (over) return;
    over = true;
    const text = input.value.replace(/\s+/g, ' ').trim();
    const list = _llLists.find(x => x.root.contains(input));
    if (input.isConnected) input.replaceWith(el);
    done(keep && text && text !== value ? text : null);
    if (list) _llFresh(list.root);
  };
  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('mousedown', e => e.stopPropagation());
  input.addEventListener('click', e => e.stopPropagation());
  return input;
}

function _llRename(list, el) {
  if (el.classList.contains('lib-gh')) { const g = _llGroupOf(el); if (g) list.o.groupRename(g); }
  else list.o.rename(el.dataset.libKey);
}

// ─── The ⋯ menu ──────────────────────────────────────────────────────────────

function libCloseMenu() {
  if (_llMenu) { const m = _llMenu; motionHide(m, 'menu', { done: () => m.remove() }); _llMenu = null; }
  document.querySelectorAll('.lib-more.lit, .dk-addb.lit').forEach(b => b.classList.remove('lit'));
}

function _llMenuEl(rows, extra) {
  const menu = document.createElement('div');
  menu.className = 'ui-menu sm-menu lib-menu' + (extra || '');
  menu.dataset.noI18n = '';
  for (const r of rows) {
    // A row left out can leave two lines together, or one at an end: a menu draws one line between groups only.
    if (r.sep) { if (menu.lastElementChild && !menu.lastElementChild.matches('.sm-msep')) menu.insertAdjacentHTML('beforeend', '<div class="ui-sep sm-msep"></div>'); continue; }
    // A submenu's arrow has no capitals to centre on, so it is drawn as an icon, which centres by its box. A greyed row
    // says why in the row itself: a disabled button shows no tooltip.
    const b = uiMenuRow({ label: r.raw ? r.label : t(r.label), kind: r.danger ? 'danger' : '', on: r.on, icon: r.icon,
      key: r.key, keyHtml: r.sub ? uiIcon('next', 12) : undefined, cls: 'sm-mi' + (r.off && r.hint ? ' why' : ''),
      hint: r.off ? r.hint : undefined, disabled: !!r.off });
    if (r.sub) b.addEventListener('mouseenter', () => _llSub(b, r.sub()));
    else b.addEventListener('mouseenter', () => { const s = menu.querySelector('.lib-sub'); if (s) s.remove(); });
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (r.sub) { _llSub(b, r.sub()); return; }
      libCloseMenu();
      r.run();
    });
    menu.appendChild(b);
  }
  if (menu.lastElementChild && menu.lastElementChild.matches('.sm-msep')) menu.lastElementChild.remove();
  menu.addEventListener('mousedown', e => e.stopPropagation());
  menu.addEventListener('contextmenu', e => e.preventDefault());
  return menu;
}

// Move to group's list opens to the left, toward the map, as every pop-out of the dock does.
function _llSub(row, rows) {
  const old = _llMenu && _llMenu.querySelector('.lib-sub');
  if (old) old.remove();
  const sub = _llMenuEl(rows, ' lib-sub');
  _llMenu.appendChild(sub);
  // Anchored on the whole menu's width, so a list with no room on its left (the fight column at the window's left
  // edge) opens on the menu's right instead of over its own rows.
  const r = row.getBoundingClientRect(), m = _llMenu.getBoundingClientRect();
  placeSurface(sub, { left: m.left - 2, right: m.right + 2, top: r.top - 5, bottom: r.top - 5 }, { side: 'left' });
  motionShow(sub, 'menu', { from: row });
}

// A menu under `btn`, its right edge on the button's. Rows: { label, raw, key, icon, danger, off, sub(), run() } or { sep }.
function libMenuAt(btn, rows) {
  libCloseMenu();
  const menu = _llMenuEl(rows);
  document.body.appendChild(menu);
  _llMenu = menu;
  btn.classList.add('lit');
  placeSurface(menu, btn, { side: 'below', gap: 2, align: 'end' });
  motionShow(menu, 'menu', { from: btn });
}

// The same menu at a point: a right-click.
function libMenuAtPoint(x, y, rows) {
  libCloseMenu();
  if (!rows.length) return;
  const menu = _llMenuEl(rows);
  document.body.appendChild(menu);
  _llMenu = menu;
  placeSurface(menu, { x, y }, { side: 'below' });
  motionShow(menu, 'menu', { from: { x, y } });
}

function _llOpenMenu(list, btn) {
  const head = btn.closest('.lib-gh');
  const item = btn.closest('[data-lib-key]');
  libMenuAt(btn, head ? _llGroupRows(list, _llGroupOf(head)) : list.o.menu ? list.o.menu(item.dataset.libKey) : _llItemRows(list, item));
}

function _llItemRows(list, item) {
  const key = item.dataset.libKey, here = _llGroupOf(item), o = list.o, keys = _llTargets(list, key);
  const moveTo = g => () => { _llMark(list); o.moveTo(keys, g); };
  const move = () => {
    const rows = o.groups().filter(g => g.key !== here).map(g => ({ label: g.name, raw: true, run: moveTo(g.key) }));
    if (here != null) rows.push({ sep: true }, { label: 'No group', run: moveTo(null) });
    return rows.concat({ sep: true }, { label: 'New group…', run: () => o.newGroup(keys) });
  };
  const stop = o.playing && o.playing(key) ? [{ label: 'Stop', run: () => o.stop(key) }, { sep: true }] : [];
  const dup = o.duplicate ? [{ label: 'Duplicate', run: () => { _llMark(list); o.duplicate(key); } }] : [];
  return stop.concat({ label: 'Rename', key: 'Ctrl+R', run: () => o.rename(key) }, dup, { label: 'Move to group', sub: move },
    { sep: true }, { label: 'Delete', icon: 'trash', danger: true, run: () => { libPickClear(list); o.del(keys); } });
}

function _llGroupRows(list, gk) {
  return [{ label: 'Rename', key: 'Ctrl+R', run: () => list.o.groupRename(gk) },
    { label: 'Ungroup', run: () => { _llMark(list); list.o.ungroup(gk); } }];
}

// The pane's undo step, taken before a change; a tree keeps its own.
function _llMark(list) { if (list.o.pane) list.o.pane.mark(); }

// ─── Drag ────────────────────────────────────────────────────────────────────

function _llDown(list, e) {
  const item = e.target.closest('[data-lib-key]');
  if (e.button !== 0 || !item || e.target.closest('input, .lib-more, button.lib-more') || list.o.filtering()) return;
  if (list.o.canDrag && !list.o.canDrag(item.dataset.libKey)) return;
  const key = item.dataset.libKey;
  _llDrag = { list, item, key, keys: list.o.pane ? _llTargets(list, key) : [key], x: e.clientX, y: e.clientY, on: false, ghost: null, line: null, at: null, hold: null, timer: 0, raf: 0 };
}

function _llStart(d) {
  d.on = true;
  libCloseMenu();
  window.getSelection().removeAllRanges();
  const r = d.item.getBoundingClientRect();
  d.ghost = d.item.cloneNode(true);
  d.ghost.classList.add('lib-ghost');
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
  d.line = document.createElement('div');
  d.line.className = 'lib-line' + (d.list.o.grid ? ' up' : '');
  d.line.hidden = true;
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

function _llMove(e) {
  const d = _llDrag;
  if (!d) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    _llStart(d);
  }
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
  const r = item.getBoundingClientRect(), grid = d.list.o.grid;
  const f = grid ? (d.cx - r.left) / r.width : (d.cy - r.top) / r.height;
  // A hold already aimed survives a hand's drift past the middle third; a reset there kept a group from forming.
  const held = d.hold === item && f > 0.15 && f < 0.85;
  const zone = held || (f > 0.3 && f < 0.7) ? 'middle' : f >= 0.7 ? 'after' : 'before';
  const how = d.list.o.aim ? d.list.o.aim(d.key, item.dataset.libKey, zone) : zone === 'middle' ? 'hold' : 'line';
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

function _llUp(e) {
  const d = _llDrag;
  _llDrag = null;
  if (!d || !d.on) return;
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
    o.drop(d.key, { key: el.dataset.libKey, zone: at.into ? 'in' : at.hold ? 'hold' : at.after ? 'after' : 'before' });
    return;
  }
  if (at.hold) { o.hold(d.keys, at.hold.dataset.libKey); return; }
  _llMark(d.list);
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
  if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
  e.preventDefault();
  e.stopPropagation();
  _llRename(_llHover.list, _llHover.el);
}

window.addEventListener('mousemove', _llMove);
window.addEventListener('mouseup', _llUp);
// Only the real click that same mouseup makes, a moment later; a click the page itself sends is never one.
window.addEventListener('click', e => { if (e.isTrusted && e.timeStamp - _llSwallow < 50) { _llSwallow = -1e9; e.stopPropagation(); e.preventDefault(); } }, true);
// A new press is a new click, so a drop whose own click never came cannot eat it.
window.addEventListener('mousedown', e => {
  _llSwallow = -1e9;
  if (_llMenu && !_llMenu.contains(e.target)) libCloseMenu();
  // A press in a menu, a dialog or a toast answers the pane, so it stays in use.
  if (!(_llMenu && _llMenu.contains(e.target)) && !e.target.closest('#cd-anchor, #sm-toasts')) _llActive = _llLists.find(l => l.o.pane && (l.root.closest('[id^="dock-pane-"]') || l.root).contains(e.target)) || null;
}, true);
window.addEventListener('wheel', () => libCloseMenu(), { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && _llMenu) { e.stopImmediatePropagation(); libCloseMenu(); } else if (!_llPaneKey(e)) _llKey(e); }, true);

// ─── The parts each pane draws ───────────────────────────────────────────────

function libMoreBtn() {
  return uiButton({ kind: 'icon', dense: true, icon: 'more', title: t('More'), cls: 'lib-more peek' });
}

// The one empty state of every library: a title, one line, the Add plate (music.css .ui-empty).
function libEmptyState(title, line, onAdd) {
  const el = document.createElement('div');
  el.className = 'ui-empty';
  el.innerHTML = '<b></b><span class="ui-note"></span>' + uiButtonHtml({ icon: uiIcon('plus', 14), html: '', cls: 'dk-addb' });
  el.querySelector('b').textContent = title;
  el.querySelector('span').textContent = line;
  el.querySelector('button > span').textContent = t('Add');
  el.querySelector('button').addEventListener('click', onAdd);
  return el;
}

// The dim line under a blank group's heading, a place to drop an item.
function libBlankRow() {
  return uiRow({ edge: true, still: true, none: true, label: t('Drag items here'), cls: 'lib-blank' });
}

// The header's New group button, before its Add: an empty group at the top, its name field open.
function libNewGroupBtn(add, onClick) {
  add.before(uiButton({ kind: 'icon', icon: 'folderPlus', title: t('New group'), cls: 'lib-newgroup', onClick }));
}

// A section: the heading (fold arrow, name, ⋯ unless it is Ungrouped; no count) and a body the pane fills.
function libSection(gk, name, shut) {
  const sec = document.createElement('div');
  sec.className = 'lib-sec' + (shut ? ' shut' : '');
  sec.dataset.libGroup = gk || '';
  const h = document.createElement('div');
  h.className = 'ui-row edge head lib-gh';
  h.innerHTML = '<span class="car sm-chev"></span><span class="nm lib-name"></span><span class="sp"></span>';
  h.querySelector('.lib-name').textContent = name;
  if (gk) h.appendChild(libMoreBtn());
  const body = document.createElement('div');
  body.className = 'lib-body';
  sec.append(h, body);
  return sec;
}

// The heading of `gk` in `root`, its name turned into a field.
function libEditGroup(root, gk, value, done) {
  const sec = [...root.querySelectorAll('[data-lib-group]')].find(s => s.dataset.libGroup === gk);
  const el = sec && sec.querySelector('.lib-gh .lib-name');
  if (el) libEditName(el, value, done);
}

// Files dropped on a pane add to it, handed over as paths on disk. `o.cls` marks the pane while files are over it;
// `o.files` hands the File objects instead, for a pane that reads them in the page (a picture dragged out of a browser
// has no path). ⚠ STOPPED HERE, so a file dropped on the pane is never imported as a map.
function libDropFiles(pane, onDrop, o = {}) {
  const cls = o.cls || 'lib-filedrop';
  const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.items || []).some(i => i.kind === 'file');
  let depth = 0;
  pane.addEventListener('dragenter', e => { if (hasFiles(e)) { depth++; pane.classList.add(cls); } });
  pane.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; pane.classList.remove(cls); } });
  pane.addEventListener('dragover', e => { if (hasFiles(e)) { e.preventDefault(); e.stopPropagation(); } });
  pane.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    depth = 0;
    pane.classList.remove(cls);
    const files = Array.from(e.dataTransfer.files || []);
    const got = o.files ? files : files.map(f => window.electronAPI.getPathForFile(f)).filter(Boolean);
    if (got.length) onDrop(got);
  });
}
