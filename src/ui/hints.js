'use strict';
// hints.js — first-time hints: one callout toast at a time, each hint shown once ever. DM window only.
// A hint that falls due while another is up replaces it.
// ⚠ A hint is recorded as seen the moment it shows. The previous release ignores both keys.

const HINTS_SEEN_KEY = 'evermist.hintsSeen';
const HINTS_OFF_KEY = 'evermist.hintsOff';

let _hintCur = null;    // { id, up } while one is up, `up` the callout (kit/callout.js)
let _hintClosedAt = 0;  // when the DM last pressed Got it
let _hintQuietMs = 60 * 1000;   // a hint read off the screen waits this long after Got it

function _hintsSeen() {
  try { const a = JSON.parse(localStorage.getItem(HINTS_SEEN_KEY)); return Array.isArray(a) ? a : []; } catch (_) { return []; }
}

function _hintsOff() {
  try { return localStorage.getItem(HINTS_OFF_KEY) === '1'; } catch (_) { return false; }
}

// A hint waits while the graphics-card note (gpuNotice.js) is up: both stand over the toolbar.
function _hintsMayShow(id) { return !_hintsOff() && !_hintsSeen().includes(id) && !gpuNoticeUp(); }

// The graphics-card note arriving: the hint on screen goes unspent, to come back on its own cue.
function hintStepAside() {
  if (!_hintCur) return;
  const id = _hintCur.id;
  hintClose();
  try { localStorage.setItem(HINTS_SEEN_KEY, JSON.stringify(_hintsSeen().filter(s => s !== id))); } catch (_) {}
}

// True once the quiet gap since the last Got it has passed; hints that answer the DM's own action skip it.
function _hintQuiet() { return hintQuietOver({ now: Date.now(), lastClosedAt: _hintClosedAt, gapMs: _hintQuietMs }); }

function hintClose(id) {
  if (!_hintCur || (id && _hintCur.id !== id)) return;
  _hintCur.up.shut();
  _hintCur = null;
}

// `at()` answers what the hint points at (kit/callout.js), and nothing there leaves it unspent. `ring` is the name of a button that
// pulses while it is up, or null. The two of the fight point into its window.
function _hintShow(id, title, body, ring, at) {
  if (!_hintsMayShow(id)) return;
  const up = kit.callout({ name: 'hint-' + id, title: t(title), say: t(body), label: t('Got it'), ring, at, high: id === 'fight' || id === 'stat-block',
    // Only Got it starts the quiet gap. Screen-read hints are checked on a repaint, so one is forced when the gap ends.
    done: () => { _hintClosedAt = Date.now(); hintClose(id); setTimeout(() => refreshRoomPanel(), _hintQuietMs + 50); } });
  if (!up) return;
  _hintCur = { id, up };
  try { localStorage.setItem(HINTS_SEEN_KEY, JSON.stringify(_hintsSeen().concat(id))); } catch (_) {}
}

// ─── Rooms: the first brush stroke, or the answer to Reveal all ──────────────

// A fog brush stroke ended (settleFogAfterStroke), or Reveal all was answered either way (revealAllMap).
function hintsRoomsAsk() {
  if (isPane || worldMapOpen || panesActive) return;
  if (polygons.some(p => !p.material && !p.light)) return;   // a map that has rooms already needs no telling
  _hintShow('rooms', 'Show one room at a time',
    'Draw a room with the Room button, then use its clouds to reveal just that room.', 'btn-shape', () => ({ over: 'btn-shape' }));
}

// A drawn shape became a room (commitDrawnShape), or the screen changed under the toast (world map, scene switch).
function hintsRoomsDone() { hintClose('rooms'); }

// ─── Your seat at the TV: Settings opened ────────────────────────────────────

function _hintSeat() {
  _hintShow('seat', 'Sitting at the side of the TV?',
    'Your seat at the TV turns your map to face your chair. The TV never turns.', null, () => ({ beside: 'cp-sec-seat-align' }));
}

// ─── Settings' switch ────────────────────────────────────────────────────────

function hintsAreOn() { return !_hintsOff(); }

function hintsSwitch(on) {
  try { if (on) localStorage.removeItem(HINTS_OFF_KEY); else localStorage.setItem(HINTS_OFF_KEY, '1'); } catch (_) {}
  if (!on) hintClose();
}

function initHints() {
  dockOnPane(pane => { if (pane === 'settings') _hintSeat(); else hintClose('seat'); });
  hintsNextMapInit();
  hintsCuesInit();
}
