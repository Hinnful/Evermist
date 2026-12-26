'use strict';
// notesWindow.js — the Notes window's shell: opening, shutting, its place, size and tree width, the header's
// back and forward, and the breadcrumbs. The tree is notesTree.js; the note's own fields are notesPanel.js.
//
// A viewing setting, so it is saved under its own key and never touches a scene or a backup.

const NW_KEY = 'evermist.notesWin';
// One width for every list column (the fight column's, the Bestiary list's): at less, the head's buttons squeeze.
const NW_TREE_MIN = 240;

let _nwOpen = false;
let _nwHeldForCal = false;   // open before grid calibration put it away
// followShut: the DM shut the window with its × and a room pick leaves it shut until Notes on the rail opens it.
let _nwGeo = { treeW: NW_TREE_MIN, treeHidden: false, appearsShut: false, followShut: false };
let _nwPlaced = false;       // a place was ever saved; until then a room pick opens it small in the top-left corner
let _nwHist = [], _nwHi = -1;
let _nwNav = false;          // a back or forward is moving the window, so it records nothing
let _nwCrumbsKey = '';

const _nwEl = () => document.getElementById('notes-window');
function _nwZoom() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1.2; }

function nwIsOpen() { return _nwOpen; }

function _nwSave() {
  const w = _nwEl();
  try {
    localStorage.setItem(NW_KEY, JSON.stringify({ left: parseFloat(w.style.left), top: parseFloat(w.style.top),
      width: parseFloat(w.style.width), height: parseFloat(w.style.height), treeW: _nwGeo.treeW, treeHidden: _nwGeo.treeHidden,
      appearsShut: _nwGeo.appearsShut, followShut: _nwGeo.followShut }));
    _nwPlaced = true;
  } catch (_) {}
}

function _nwLoad() {
  let g = null;
  try { g = JSON.parse(localStorage.getItem(NW_KEY) || 'null'); } catch (_) {}
  if (!g || typeof g !== 'object') return;
  const w = _nwEl(), n = v => (Number.isFinite(v) ? v + 'px' : '');
  w.style.left = n(g.left); w.style.top = n(g.top); w.style.width = n(g.width); w.style.height = n(g.height);
  if (Number.isFinite(g.treeW)) _nwGeo.treeW = Math.max(NW_TREE_MIN, g.treeW);
  _nwGeo.treeHidden = g.treeHidden === true;
  _nwGeo.appearsShut = g.appearsShut === true;
  _nwGeo.followShut = g.followShut === true;
  _nwPlaced = Number.isFinite(g.left) && Number.isFinite(g.top);
}

function nwAppearsShut() { return _nwGeo.appearsShut; }
function nwSetAppearsShut(shut) { _nwGeo.appearsShut = !!shut; _nwSave(); }

// 8px inside the app window, moved and resized alike, as the Bestiary: its size first, then its place, so the header
// and the resize corner stay on screen; the max size keeps the native corner drag inside too.
function _nwPlace() {
  const w = _nwEl(), z = _nwZoom();
  const left = parseFloat(w.style.left), top = parseFloat(w.style.top);
  const f = placeWindowFit({ left: Number.isFinite(left) ? left : 90, top: Number.isFinite(top) ? top : 40, width: w.offsetWidth, height: w.offsetHeight },
    { left: 0, top: 0, right: dockFreeRight() / z, bottom: innerHeight / z }, { minWidth: 300, minHeight: 220 });
  Object.assign(w.style, { left: f.left + 'px', top: f.top + 'px', width: f.width + 'px', height: f.height + 'px',
    maxWidth: f.maxWidth + 'px', maxHeight: f.maxHeight + 'px' });
}

function _nwApplyTree() {
  const tree = document.getElementById('nw-tree'), btn = document.getElementById('nw-tree-btn');
  tree.style.width = _nwGeo.treeW + 'px';
  tree.classList.toggle('hide', _nwGeo.treeHidden);
  btn.classList.toggle('on', !_nwGeo.treeHidden);
  btn.title = t(_nwGeo.treeHidden ? 'Show the tree' : 'Hide the tree');
}

function nwShow() {
  if (_nwOpen || _nwHeldForCal) return;
  const w = _nwEl();
  _nwOpen = true;
  const back = !w.hidden;
  w.hidden = false;
  _nwApplyTree();
  if (!back) _nwPlace();
  motionShow(w, 'window', { from: document.getElementById('dock-tab-notes') });
  dockRefreshRail();
  refreshRoomPanel();
  _rpFitNotes();
}

function nwHide() {
  if (!_nwOpen) return;
  notesPanelSettle();
  ntCloseMenu();
  ntBlankDrop();
  _neHideTip();
  _nwOpen = false;
  const w = _nwEl(), btn = document.getElementById('dock-tab-notes');
  // Focus left inside the shut window keeps the map's keys: the window's own keydown swallows them.
  if (w.contains(document.activeElement)) document.activeElement.blur();
  motionHide(w, 'window', { from: btn, glow: true, done: () => { w.hidden = true; } });
  dockRefreshRail();
}

// Notes on the rail. Opening it there makes a room pick open the window again.
function nwToggle() {
  if (_nwOpen) { nwHide(); return; }
  if (_nwGeo.followShut) { _nwGeo.followShut = false; _nwSave(); }
  nwShow();
}

// A new room pick with the window shut (notesPanelSync): it opens on the room unless the DM shut it with ×. The first
// time ever it opens small in the map's top-left corner without the tree, as tall as the note needs above the bottom
// bars; after that where the DM left it. Answers whether it opened.
function nwFollowPick() {
  if (_nwOpen || _nwHeldForCal || _nwGeo.followShut || worldMapOpen) return false;
  const w = _nwEl(), z = _nwZoom(), first = !_nwPlaced;
  if (first) {
    const c = document.getElementById('canvas-container').getBoundingClientRect();
    Object.assign(w.style, { left: (c.left + 8) / z + 'px', top: (c.top + 8) / z + 'px', width: '300px' });
    _nwGeo.treeHidden = true;
  }
  nwShow();
  if (first) {
    // Measured from the smallest the window may be, so a short note leaves it small.
    const body = document.getElementById('np-body');
    const room = Math.max(220, (placeFloor() - 8) / z - parseFloat(w.style.top));
    w.style.height = '220px';
    w.style.height = Math.min(room, 220 + Math.max(0, body.scrollHeight - body.clientHeight)) + 'px';
    _nwPlace();
    _nwSave();
  }
  return true;
}

// Grid calibration needs the map to itself; the window comes back after unless the DM shut it meanwhile.
function nwHoldForCalibration(on) {
  if (on) { _nwHeldForCal = _nwOpen; nwHide(); return; }
  const back = _nwHeldForCal;
  _nwHeldForCal = false;
  if (back) nwShow();
}

// ─── History ─────────────────────────────────────────────────────────────────

function _nwRecord(key) {
  if (_nwNav || _nwHist[_nwHi] === key) return;
  _nwHist = _nwHist.slice(0, _nwHi + 1).concat(key).slice(-60);
  _nwHi = _nwHist.length - 1;
}

function _nwStep(d) {
  const i = _nwHi + d;
  if (i < 0 || i >= _nwHist.length) return;
  _nwHi = i;
  _nwNav = true;
  try { ntGoKey(_nwHist[i]); } finally { _nwNav = false; }
}

function _nwButtons() {
  uiDisable(document.getElementById('nw-back'), _nwHi <= 0 && 'Nothing to go back to');
  uiDisable(document.getElementById('nw-fwd'), _nwHi >= _nwHist.length - 1 && 'Nothing to go forward to');
}

// ─── Breadcrumbs ─────────────────────────────────────────────────────────────

function _nwCrumbEl(c, last) {
  const s = document.createElement('span');
  s.className = 'nw-crumb' + (last ? ' last' : '');
  s.textContent = c.name;
  s.title = c.name;
  s.dataset.noI18n = '';
  if (c.go && !last) { s.dataset.go = c.key; s.addEventListener('click', () => ntGoKey(c.key)); }
  return s;
}

function _nwSep() {
  const s = document.createElement('span');
  s.className = 'nw-sep';
  s.innerHTML = uiIcon('chev', 12);
  return s;
}

function _nwDrawFolded(path, hidden, box) {
  box.textContent = '';
  path.forEach((c, i) => {
    if (i >= 1 && i <= hidden) {
      if (i === 1) {
        if (box.childNodes.length) box.appendChild(_nwSep());
        const more = document.createElement('span');
        more.className = 'nw-crumb more';
        more.textContent = '…';
        more.title = t('More');
        more.addEventListener('click', () => ntMenuAt(more.getBoundingClientRect(), path.slice(1, hidden + 1).filter(x => x.go)
          .map(x => ({ label: x.name, raw: true, run: () => ntGoKey(x.key) }))));
        box.appendChild(more);
      }
      return;
    }
    if (box.childNodes.length) box.appendChild(_nwSep());
    box.appendChild(_nwCrumbEl(c, i === path.length - 1));
  });
}

// `path` is [{ key, name, go }] from the campaign to the shown node. The middle folds into "…" when the box is
// too narrow, by the widths the crumbs have drawn whole.
function nwDrawCrumbs(path) {
  const box = document.getElementById('nw-crumbs');
  const sig = path.map(c => c.key + '\u0001' + c.name).join('\u0002') + '|' + box.clientWidth;
  if (sig === _nwCrumbsKey && box.childNodes.length) return;
  _nwDrawFolded(path, 0, box);
  const widths = [...box.querySelectorAll('.nw-crumb')].map(c => c.scrollWidth);
  const probe = _nwSep(), ell = document.createElement('span');
  ell.className = 'nw-crumb more';
  ell.textContent = '…';
  box.append(probe, ell);
  const sepW = probe.offsetWidth, ellW = ell.offsetWidth;
  const k = path.length > 2 ? notesCrumbFold(widths, box.clientWidth, sepW, ellW) : 0;
  _nwDrawFolded(path, k, box);
  _nwCrumbsKey = path.map(c => c.key + '\u0001' + c.name).join('\u0002') + '|' + box.clientWidth;
}

// From notesPanelSync with the shown node's key and path.
function nwShown(key, path) {
  _nwRecord(key);
  _nwButtons();
  nwDrawCrumbs(path);
}

// ─── Wiring ──────────────────────────────────────────────────────────────────

function _nwDrag(e) {
  const w = _nwEl(), z = _nwZoom();
  const sx = e.clientX / z - parseFloat(w.style.left || 0), sy = e.clientY / z - parseFloat(w.style.top || 0);
  const move = m => {
    w.style.left = (m.clientX / z - sx) + 'px';
    w.style.top = Math.max(0, m.clientY / z - sy) + 'px';
  };
  const up = () => { window.removeEventListener('mousemove', move); _nwPlace(); _nwSave(); };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up, { once: true });
}

function _nwEdge(e) {
  e.preventDefault();
  e.stopPropagation();
  const edge = e.currentTarget, w = _nwEl(), z = _nwZoom(), x0 = e.clientX / z, w0 = _nwGeo.treeW;
  edge.classList.add('drag');
  const move = m => {
    _nwGeo.treeW = Math.max(NW_TREE_MIN, Math.min(w.offsetWidth - 200, w0 + m.clientX / z - x0));
    _nwApplyTree();
  };
  const up = () => { window.removeEventListener('mousemove', move); edge.classList.remove('drag'); _nwSave(); };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up, { once: true });
}

// The note keeps its width: hiding the tree takes the tree's width off the window, showing it gives it back.
function _nwToggleTree() {
  const w = _nwEl();
  _nwGeo.treeHidden = !_nwGeo.treeHidden;
  w.style.width = Math.max(300, w.offsetWidth + (_nwGeo.treeHidden ? -1 : 1) * (_nwGeo.treeW + 1)) + 'px';
  _nwApplyTree();
  _nwPlace();
  _nwSave();
  _nwCrumbsKey = '';
  refreshRoomPanel();
}

// Esc shuts the window from inside it, or from the map when the map has nothing of its own to put down.
function _nwEscape(e) {
  if (!_nwOpen || e.key !== 'Escape' || e.defaultPrevented) return;
  const a = document.activeElement, inside = _nwEl().contains(a);
  if (nePickerOpen()) return;
  if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && inside) return;
  if ([...document.querySelectorAll('.sm-menu')].some(motionOpen) || ['cd-modal', 'cl-modal', 'mt-modal', 'mu-modal'].some(id => motionOpen(document.getElementById(id)))) return;
  if (legendVisible || searchIsOpen() || bsHasFocus() || sbkHasFocus() || (worldMapOpen && !inside)) return;
  if (!inside && (activePolygon || shape !== 'select' || shapeOp !== 'new' || selectedPolygonId != null)) return;
  e.stopPropagation();
  nwHide();
}

function nwInit() {
  const w = _nwEl();
  if (!w) return;
  _nwLoad();
  _nwApplyTree();
  w.addEventListener('mousedown', e => {
    e.stopPropagation();
    if (e.target.closest('#nw-head') && !e.target.closest('button, [data-go], .more')) { e.preventDefault(); _nwDrag(e); }
  });
  w.addEventListener('keydown', e => {
    if (e.key !== 'Escape') e.stopPropagation();
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); _nwStep(-1); }
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); _nwStep(1); }
  });
  // The window keeps the map's keys, but Ctrl+F opens the search from here too. Caught on the way down,
  // since the note and title fields stop every key they get.
  w.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.code !== 'KeyF') return;
    e.preventDefault(); e.stopPropagation(); searchOpen();
  }, true);
  document.getElementById('nw-tedge').addEventListener('mousedown', _nwEdge);
  document.getElementById('nw-tree-btn').addEventListener('click', _nwToggleTree);
  document.getElementById('nw-back').addEventListener('click', () => _nwStep(-1));
  document.getElementById('nw-fwd').addEventListener('click', () => _nwStep(1));
  document.getElementById('nw-x').addEventListener('click', () => { _nwGeo.followShut = true; _nwSave(); nwHide(); });
  window.addEventListener('keydown', _nwEscape, true);
  window.addEventListener('resize', () => { if (_nwOpen) _nwPlace(); });
  new ResizeObserver(() => {
    if (!_nwOpen) return;
    w.style.width = w.offsetWidth + 'px';
    w.style.height = w.offsetHeight + 'px';
    _nwSave();
    refreshRoomPanel();
  }).observe(w);
}
