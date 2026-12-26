'use strict';
// dock.js — the dock on the right edge: the icon rail, the one pane open beside it, and its width.
// It sits over the map and never narrows it. DM window only; CSS hides it in Player and column
// windows.

// ⚠ NEW KEYS, never evermist.cpPane: the previous release reads that one and would open its
// panel on a tab it does not have.
const DOCK_PANE_KEY = 'evermist.dockPane';
const DOCK_WIDTH_KEY = 'evermist.dockWidth';
const DOCK_PANES = ['scene', 'music', 'sounds', 'gallery', 'settings'];
const DOCK_MIN_W = 238, DOCK_MAX_W = 420;   // the pane, in the dock's pre-zoom px
const DOCK_TOOLBAR_GAP = 16;                // screen px kept clear either side of the toolbar

let _dockPane = null;        // the open pane, or null with the rail alone
let _dockWantW = DOCK_MIN_W;
let _dockCalibrating = false;

const _dockEl = () => document.getElementById('dock');

function initDock() {
  const dock = _dockEl();
  if (!dock) return;
  dock.addEventListener('mousedown', e => e.stopPropagation());
  dock.querySelectorAll('[data-dock-pane]').forEach(b => b.addEventListener('click', () => {
    dockOpen(_dockPane === b.dataset.dockPane ? null : b.dataset.dockPane);
  }));
  dock.querySelectorAll('[data-dock-win]').forEach(b => b.addEventListener('click', () => {
    _dockToggleWindow(b.dataset.dockWin);
    dockRefreshRail();
  }));
  try { _dockWantW = parseFloat(localStorage.getItem(DOCK_WIDTH_KEY)) || DOCK_MIN_W; } catch (_) {}
  _dockInitEdge(document.getElementById('dock-edge'));
  _dockInitPops(dock);
  initSpellBook();
  const bars = new ResizeObserver(dockLayout);
  ['toolbar-bottom', 'context-row'].forEach(id => { const el = document.getElementById(id); if (el) bars.observe(el); });
  bars.observe(document.documentElement);

  let saved = 'scene';
  try { const v = localStorage.getItem(DOCK_PANE_KEY); if (v !== null) saved = v; } catch (_) {}
  dockOpen(DOCK_PANES.includes(saved) ? saved : null);
}

function dockActivePane() { return _dockPane; }

// How far the map area stops short of the window's right edge: the dock's width, 0 where it is hidden.
function dockMapInset() {
  const dock = _dockEl();
  const r = dock ? dock.getBoundingClientRect() : { width: 0, left: 0 };
  return r.width ? Math.max(0, window.innerWidth - r.left) : 0;
}

// The one way to open, switch or shut the pane; `name` is a pane, or null for the rail alone. A hold
// (calibration, the Campaign) is `forced` and leaves the pane the next launch opens on.
function dockOpen(name, forced) {
  const dock = _dockEl();
  if (!dock) return;
  const was = _dockPane, pane = document.getElementById('dock-pane'), rail = document.getElementById('dock-rail');
  _dockPane = name;
  dockClosePop();
  const show = () => dock.querySelectorAll('.dk-sec').forEach(s => { s.hidden = s.dataset.pane !== name; });
  if (name) {
    const leaving = !motionOpen(pane) && dock.classList.contains('open');
    dock.classList.add('open');
    show();
    if (!was || leaving) motionShow(pane, 'pane', { from: rail });
    if (was && was !== name) motionFade(document.getElementById('dock-pane-' + name));
  } else if (was) {
    motionHide(pane, 'pane', { from: rail, done: () => { dock.classList.remove('open'); show(); dockLayout(); } });
  } else {
    dock.classList.remove('open');
    show();
  }
  if (!forced) { try { localStorage.setItem(DOCK_PANE_KEY, name || ''); } catch (_) {} }
  dockRefreshRail();
  dockLayout();
  document.dispatchEvent(new CustomEvent('dockpane', { detail: name }));
}

function _dockWindowOpen(name) {
  if (name === 'world') return worldMapOpen;
  if (name === 'bestiary') return bsIsOpen();
  if (name === 'spells') return spellBookIsOpen();
  if (name === 'combat') return cbIsOpen();
  if (name === 'notes') return nwIsOpen();
  return false;
}

// Bestiary, the Spell Book, the fight table and Help wire their own rail buttons; the world map and Notes are the dock's.
function _dockToggleWindow(name) {
  if (name === 'world') worldMapToggle();
  else if (name === 'notes') nwToggle();
}

// Where a free window's right edge stops, in window px: the rail's left edge, so no window hides a rail button.
function dockFreeRight() {
  const rail = document.getElementById('dock-rail'), b = rail && rail.getBoundingClientRect();
  return b && b.width ? b.left : innerWidth;
}

function dockRefreshRail() {
  const dock = _dockEl();
  if (!dock) return;
  const notes = document.getElementById('dock-tab-notes');
  if (notes) {
    uiDisable(notes, _dockCalibrating && 'Finish fitting the grid first');
    notes.classList.toggle('win', nwIsOpen());
  }
  dock.querySelectorAll('[data-dock-pane]').forEach(b => b.classList.toggle('active', b.dataset.dockPane === _dockPane));
  const world = document.getElementById('btn-world');
  if (world) world.classList.toggle('active', worldMapOpen);
  const fight = document.getElementById('btn-combat');
  if (fight) fight.classList.toggle('win', _dockWindowOpen('combat'));
  const bestiary = document.getElementById('btn-bestiary');
  if (bestiary) { uiDisable(bestiary, _dockCalibrating && 'Finish fitting the grid first'); bestiary.classList.toggle('win', _dockWindowOpen('bestiary')); }
  const spells = document.getElementById('btn-spells');
  if (spells) { uiDisable(spells, _dockCalibrating && 'Finish fitting the grid first'); spells.classList.toggle('win', _dockWindowOpen('spells')); }
}

// ─── Pop-outs ─────────────────────────────────────────────────────────────────
// A colour picker or a menu opened from a pane row, placed to the dock's left level with that
// row. One at a time; a click anywhere else, Escape or a pane change puts it away.
let _dockPopEl = null, _dockPopFrom = null;

function _dockInitPops(dock) {
  dock.addEventListener('click', e => {
    const from = e.target.closest('[data-dock-pop]');
    if (!from) return;
    const id = from.dataset.dockPop;
    if (_dockPopEl && _dockPopEl.id === id) { dockClosePop(); return; }
    dockClosePop();
    _dockPopEl = document.getElementById(id);
    _dockPopFrom = from;
    const pop = _dockPopEl;
    motionShow(pop, 'pane', { from, reveal: () => { pop.hidden = false; dockPlacePop(pop, from.closest('.dk-r, .dk-blk') || from); } });
    from.classList.add('open');
    document.dispatchEvent(new CustomEvent('dockpop', { detail: id }));
  });
  document.querySelectorAll('.dk-pop').forEach(p => {
    p.addEventListener('mousedown', e => e.stopPropagation());
    p.querySelectorAll('[data-pop-close]').forEach(b => b.addEventListener('click', dockClosePop));
  });
  window.addEventListener('mousedown', e => {
    if (_dockPopEl && !_dockPopEl.contains(e.target) && !_dockPopFrom.contains(e.target)) dockClosePop();
  }, true);
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && _dockPopEl && !motionOpen(document.getElementById('cd-modal'))) { dockClosePop(); e.stopImmediatePropagation(); }
  }, true);
}

function dockClosePop() {
  if (!_dockPopEl) return;
  const el = _dockPopEl;
  motionHide(el, 'pane', { from: _dockPopFrom, done: () => { el.hidden = true; } });
  _dockPopFrom.classList.remove('open');
  _dockPopEl = _dockPopFrom = null;
}

// Its right edge 8px off the dock, its top level with `row`, kept inside the window and scrolling when taller than it.
function dockPlacePop(el, row) {
  const dock = _dockEl();
  if (!dock || !row) return;
  placeSurface(el, () => ({ x: dock.getBoundingClientRect().left - 8, y: row.getBoundingClientRect().top }), { side: 'left' });
}

// ─── Calibration ──────────────────────────────────────────────────────────────
// Arming puts the pane, the Notes window, the Bestiary, the Spell Book and the minimap card away and leaving gives them back; a tab picked meanwhile wins (dm-ui skill).
let _dockBeforeCal = null;

function dockHoldForCalibration(on) {
  _dockCalibrating = on;
  document.body.classList.toggle('gridcal', on);
  nwHoldForCalibration(on);
  bswHoldForCalibration(on);
  spellBookHoldForCalibration(on);
  if (on) {
    _dockBeforeCal = _dockPane;
    dockOpen(null, true);
    document.addEventListener('dockpane', _dockForgetCal, { once: true });
  } else {
    document.removeEventListener('dockpane', _dockForgetCal);
    const back = _dockBeforeCal;
    _dockBeforeCal = null;
    if (back && !_dockPane) dockOpen(back, true);
  }
  dockRefreshRail();
}
function _dockForgetCal() { _dockBeforeCal = null; }

// ─── The world map ────────────────────────────────────────────────────────────
// The TV never changes while it is open, so Scene control goes dark; the pane comes back on closing unless a tab was picked meanwhile. Notes stays: place and road notes live there.
let _dockBeforeWorld = null;

function dockHoldForWorld(on) {
  const tab = document.getElementById('dock-tab-scene');
  uiDisable(tab, on && 'Close the Campaign to change the map\'s settings');
  if (on) {
    _dockBeforeWorld = _dockPane === 'scene' ? 'scene' : null;
    if (_dockBeforeWorld) dockOpen(null, true);
    document.addEventListener('dockpane', _dockForgetWorld, { once: true });
  } else {
    document.removeEventListener('dockpane', _dockForgetWorld);
    if (_dockBeforeWorld && !_dockPane) dockOpen(_dockBeforeWorld, true);
    _dockBeforeWorld = null;
  }
  dockRefreshRail();
}
function _dockForgetWorld() { _dockBeforeWorld = null; }

// The dock's zoom as the browser applied it. ⚠ OFF A BORDERLESS BUTTON, never the dock: a 1px border is snapped, not zoomed, and skews the
// ratio by a different amount with the pane open, which nudged the toolbar a pixel.
function _dockZoom(dock) {
  const b = dock.querySelector('.rail-btn');
  return b && b.offsetWidth > 0 ? b.getBoundingClientRect().width / b.offsetWidth : 1;
}

function _dockBarW() {
  return Math.max(...['toolbar-bottom', 'context-row'].map(id => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().width : 0;
  }));
}
// ⚠ THE TOOLBAR IS CENTRED ON THE WINDOW, ALWAYS. No pane, panel or minimap moves it; the pane
// stops short of it instead, and only the narrowest width a pane can take ever covers it.
function _dockMaxW(dock) {
  const rail = dock.querySelector('.dk-rail').getBoundingClientRect().width;
  const room = (window.innerWidth / 2 - _dockBarW() / 2 - DOCK_TOOLBAR_GAP - rail) / _dockZoom(dock);
  return Math.max(DOCK_MIN_W, Math.min(DOCK_MAX_W, room));
}

// Applies the width the DM asked for, as far as the window allows. The asked-for width is what
// persists, so a bigger window gets it back.
function dockLayout() {
  const dock = _dockEl();
  if (!dock) return;
  const w = Math.max(DOCK_MIN_W, Math.min(_dockMaxW(dock), _dockWantW));
  dock.style.setProperty('--dock-pane-w', w + 'px');
}

function _dockInitEdge(edge) {
  if (!edge) return;
  edge.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    e.preventDefault();
    const dock = _dockEl(), z = _dockZoom(dock), x0 = e.clientX;
    const w0 = dock.querySelector('.dk-pw').offsetWidth;
    dock.classList.add('resizing');
    const move = m => {
      _dockWantW = Math.max(DOCK_MIN_W, Math.min(_dockMaxW(dock), w0 + (x0 - m.clientX) / z));
      dockLayout();
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      dock.classList.remove('resizing');
      try { localStorage.setItem(DOCK_WIDTH_KEY, String(Math.round(_dockWantW))); } catch (_) {}
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  });
}
