'use strict';
// dock.js — the dock on the right edge: which places its rail holds, how each stands, which pane is open and how wide the DM keeps it.
// It sits over the map and never narrows it; how it looks and moves is kit/dock.js. DM window only: a column and the Player have none.

// ⚠ NEW KEYS, never evermist.cpPane: the previous release reads that one and would open its
// panel on a tab it does not have.
const DOCK_PANE_KEY = 'evermist.dockPane';
const DOCK_WIDTH_KEY = 'evermist.dockWidth';
const DOCK_PANES = ['scene', 'music', 'sounds', 'gallery', 'settings'];
const DOCK_MIN_W = 238, DOCK_MAX_W = 420;   // the pane, in the dock's pre-zoom px
const DOCK_TOOLBAR_GAP = 16;                // screen px kept clear either side of the toolbar
const DOCK_BARS = ['toolbar-bottom', 'context-row'];

let _dock = null;
let _dockPane = null;        // the open pane, or null with the rail alone
let _dockCalibrating = false, _dockWorld = false;
const _dockHears = new Set();

// Told the open pane, or null, at each change.
function dockOnPane(fn) { _dockHears.add(fn); }

const _dockTab = (pane, icon, title, more) => ({ name: 'dock-tab-' + pane, icon, label: title, title, act: 'pane', at: pane, on: _dockPane === pane, ...more });
// A window the grid's fitting puts away: its button is held till the grid is done.
const _dockWin = (name, win, icon, title, open, held) => ({ name, icon, label: title, title, act: 'window', at: win, open, disabled: held && _dockCalibrating && 'Finish fitting the grid first' });

const _dockRail = () => [
  { name: 'btn-world', icon: 'campaign', label: 'Campaign', title: 'Campaign (M)', act: 'window', at: 'world', on: worldMapOpen },
  _dockTab('scene', 'sliders', 'Map settings', { two: true, disabled: _dockWorld && 'Close the Campaign to change the map\'s settings' }),
  { sep: true },
  _dockWin('dock-tab-notes', 'notes', 'notes', 'Notes', nwIsOpen(), true),
  _dockWin('btn-bestiary', 'bestiary', 'beast', 'Bestiary', bsIsOpen(), true),
  _dockWin('btn-spells', 'spells', 'book', 'Reference', spellBookIsOpen(), true),
  { sep: true },
  _dockWin('btn-combat', 'combat', 'fight', 'Fights', cbIsOpen()),
  _dockTab('music', 'music', 'Music'),
  _dockTab('sounds', 'sound', 'Sounds'),
  _dockTab('gallery', 'picture', 'Pictures'),
  _dockTab('settings', 'gear', 'Settings', { end: true }),
  { name: 'btn-help', icon: 'help', label: 'Help', title: 'Keyboard shortcuts (?)', says: 'Keyboard shortcuts', act: 'window', at: 'help' },
];

const _DOCK_WINDOWS = {
  world: () => worldMapToggle(),
  notes: () => nwToggle(),
  bestiary: () => bestiarySetOpen(kit.wanted('bs-panel')),
  spells: () => spellBookSetOpen(kit.wanted('sb-panel')),
  combat: () => cbSetOpen(kit.wanted('cb-fight')),
  help: () => toggleLegend(),
};

// The dock put on the page, before any screen that stands in it or points at it.
function dockMake() {
  let want = DOCK_MIN_W;
  try { want = parseFloat(localStorage.getItem(DOCK_WIDTH_KEY)) || DOCK_MIN_W; } catch (_) {}
  _dock = kit.dock('dock', {
    panes: DOCK_PANES, rail: _dockRail, shut: () => dockOpen(null),
    acts: { pane: name => { dockOpen(_dockPane === name ? null : name); }, window: name => { _DOCK_WINDOWS[name](); dockRefreshRail(); } },
    width: { min: DOCK_MIN_W, max: DOCK_MAX_W, want, gap: DOCK_TOOLBAR_GAP, clear: DOCK_BARS, save: w => { try { localStorage.setItem(DOCK_WIDTH_KEY, String(w)); } catch (_) {} } },
  });
}

function initDock() {
  initSpellBook();
  let saved = 'scene';
  try { const v = localStorage.getItem(DOCK_PANE_KEY); if (v !== null) saved = v; } catch (_) {}
  dockOpen(DOCK_PANES.includes(saved) ? saved : null);
}

function dockActivePane() { return _dockPane; }

// The one way to open, switch or shut the pane; `name` is a pane, or null for the rail alone. A hold
// (calibration, the Campaign) is `forced` and leaves the pane the next launch opens on.
function dockOpen(name, forced) {
  if (!_dock) return;
  _dockPane = name;
  _dock.go(name, forced);
  if (!forced) { try { localStorage.setItem(DOCK_PANE_KEY, name || ''); } catch (_) {} }
  for (const fn of _dockHears) fn(name);
}

function dockRefreshRail() { if (_dock) _dock.draw(); }

// ─── Calibration ──────────────────────────────────────────────────────────────
// Arming puts the pane, the Notes window, the Bestiary, the Reference and the minimap card away and leaving gives them back; a tab picked meanwhile wins (dm-ui skill).
let _dockBeforeCal = null;

function dockHoldForCalibration(on) {
  _dockCalibrating = on;
  kit.mode('gridcal', on);
  nwHoldForCalibration(on);
  bswHoldForCalibration(on);
  spellBookHoldForCalibration(on);
  if (on) {
    _dockBeforeCal = _dockPane;
    dockOpen(null, true);
    _dockHears.add(_dockForgetCal);
  } else {
    _dockHears.delete(_dockForgetCal);
    const back = _dockBeforeCal;
    _dockBeforeCal = null;
    if (back && !_dockPane) dockOpen(back, true);
  }
  dockRefreshRail();
}
function _dockForgetCal() { _dockBeforeCal = null; _dockHears.delete(_dockForgetCal); }

// ─── The world map ────────────────────────────────────────────────────────────
// The TV never changes while it is open, so Scene control goes dark; the pane comes back on closing unless a tab was picked meanwhile. Notes stays: place and road notes live there.
let _dockBeforeWorld = null;

function dockHoldForWorld(on) {
  _dockWorld = on;
  if (on) {
    _dockBeforeWorld = _dockPane === 'scene' ? 'scene' : null;
    if (_dockBeforeWorld) dockOpen(null, true);
    _dockHears.add(_dockForgetWorld);
  } else {
    _dockHears.delete(_dockForgetWorld);
    if (_dockBeforeWorld && !_dockPane) dockOpen(_dockBeforeWorld, true);
    _dockBeforeWorld = null;
  }
  dockRefreshRail();
}
function _dockForgetWorld() { _dockBeforeWorld = null; _dockHears.delete(_dockForgetWorld); }

// How wide the bars in the middle of the window are, in screen px: the pane and the minimap stop short of them.
function _dockBarW() { return Math.max(0, ...DOCK_BARS.map(n => (kit.box(n) || { width: 0 }).width)); }
