'use strict';
// companionSwitch.js — the crystal companion as the app sees it: Settings' "Crystal companion" switch and where it is kept, the
// windows it is on, and what counts as empty ground under a press. How it looks and moves is the library's (kit/companion.js).
// ⚠ Stored only when off, so a missing key means on and the previous release ignores it.

const COMPANION_OFF_KEY = 'evermist.companionOff';
let _companionOn = true;

function companionStoredOn() {
  try { return localStorage.getItem(COMPANION_OFF_KEY) !== '1'; } catch (_) { return true; }
}

function companionSwitch(on) {
  try { if (on) localStorage.removeItem(COMPANION_OFF_KEY); else localStorage.setItem(COMPANION_OFF_KEY, '1'); } catch (_) {}
  companionSetOn(on);
}

function initCompanion() {
  _companionOn = companionStoredOn();
  kit.companion.make('companion', _companionEmpty);
  kit.companion.shown(_companionOn);
}

// The map or the Campaign itself, with no room, effect or light there.
function _companionEmpty(p) {
  if (worldMapOpen && p.inside('wm')) return true;
  if (!p.inside('canvas-container') || !mapWidth) return false;
  const at = screenToMap(p.x, p.y), here = s => pointInShape(at.x, at.y, s);
  return !polygons.some(here) && !effects.some(here) && !lightShapes.some(here);
}

function companionBusy(job, on) { kit.companion.busy(job, on); }

// The switch, applied here and passed on to every window this one drives.
function companionSetOn(on) {
  _companionOn = !!on;
  kit.companion.shown(_companionOn);
  if (isPlayer) return;
  companionSendToTv();
  if (!isPane && panesActive) broadcastToPanes({ type: 'pane-companion', on: _companionOn });
}

// A TV window reads the switch once, at its boot: a window warmed before a change hears it when it reports ready.
function companionSendToTv() {
  if (playerWindow && !playerWindow.closed) playerWindow.tell({ type: 'companion', on: _companionOn });
}
