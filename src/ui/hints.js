'use strict';
// hints.js — first-time hints: one callout toast at a time, each hint shown once ever. DM window only.
// A hint that falls due while another is up replaces it.
// ⚠ A hint is recorded as seen the moment it shows. The previous release ignores both keys.

const HINTS_SEEN_KEY = 'evermist.hintsSeen';
const HINTS_OFF_KEY = 'evermist.hintsOff';

let _hintCur = null;    // { id, el, place, blink } while one is up
let _hintClosedAt = 0;  // when the DM last pressed Got it
let _hintQuietMs = 60 * 1000;   // a hint read off the screen waits this long after Got it

function _hintsSeen() {
  try { const a = JSON.parse(localStorage.getItem(HINTS_SEEN_KEY)); return Array.isArray(a) ? a : []; } catch (_) { return []; }
}

function _hintsOff() {
  try { return localStorage.getItem(HINTS_OFF_KEY) === '1'; } catch (_) { return false; }
}

// A hint waits while the graphics-card note (gpuNotice.js) is up: both stand over the toolbar.
function _hintsMayShow(id) { return !_hintsOff() && !_hintsSeen().includes(id) && !document.getElementById('gpu-notice'); }

// The graphics-card note arriving: the hint on screen goes unspent, to come back on its own cue.
function hintStepAside() {
  if (!_hintCur) return;
  const id = _hintCur.id;
  hintClose();
  try { localStorage.setItem(HINTS_SEEN_KEY, JSON.stringify(_hintsSeen().filter(s => s !== id))); } catch (_) {}
}

// True once the quiet gap since the last Got it has passed; hints that answer the DM's own action skip it.
function _hintQuiet() { return hintQuietOver({ now: Date.now(), lastClosedAt: _hintClosedAt, gapMs: _hintQuietMs }); }

// Where the toast's arrow touches what it points at, in client px: it grows from there and goes back into it.
function _hintTip(el) {
  const r = el.getBoundingClientRect(), a = parseFloat(el.style.getPropertyValue('--a')) * (el.currentCSSZoom || 1);
  const along = (lo, size) => lo + (Number.isFinite(a) ? a : size / 2);
  const at = c => el.classList.contains(c);
  if (at('below')) return { x: along(r.left, r.width), y: r.top };
  if (at('right')) return { x: r.left, y: along(r.top, r.height) };
  if (at('left')) return { x: r.right, y: along(r.top, r.height) };
  if (at('above')) return { x: along(r.left, r.width), y: r.bottom };
  return { x: r.left + r.width / 2, y: r.bottom };
}

function _hintDrop(cur) {
  const el = cur.el;
  el.querySelector('.hintcall-ok').style.pointerEvents = 'none';
  motionHide(el, 'popup', { from: _hintTip(el), done: () => el.remove() });
  if (cur.blink) cur.blink.classList.remove('hintcall-blink');
}

function hintClose(id) {
  if (!_hintCur || (id && _hintCur.id !== id)) return;
  _hintDrop(_hintCur);
  _hintCur = null;
}

// `place(el)` positions the toast and returns false when its anchor is missing, which leaves the hint unspent.
// `blink` is the id of a button that pulses while the toast is up, or null.
function _hintShow(id, title, body, blink, place) {
  if (!_hintsMayShow(id)) return;
  const el = _uiNode(uiToastHtml({ title: t(title), label: t(body), cls: 'hintcall hintcall-' + id, action: { label: t('Got it'), cls: 'hintcall-ok', attrs: { tabindex: '-1' } } }));
  const ok = el.querySelector('.hintcall-ok');
  // Only Got it starts the quiet gap. Screen-read hints are checked on a repaint, so one is forced when the gap ends.
  ok.onclick = () => { _hintClosedAt = Date.now(); hintClose(id); setTimeout(refreshRoomPanel, _hintQuietMs + 50); };
  el.addEventListener('mousedown', e => e.preventDefault());   // a hint never takes focus
  const prev = _hintCur;
  _hintCur = { id, el, place, blink: null };
  document.body.appendChild(el);
  if (place(el) === false) { el.remove(); _hintCur = prev; return; }
  if (prev) _hintDrop(prev);
  try { localStorage.setItem(HINTS_SEEN_KEY, JSON.stringify(_hintsSeen().concat(id))); } catch (_) {}
  const b = blink && document.getElementById(blink);
  if (b) {
    _hintCur.blink = b;
    b.classList.add('hintcall-blink');
    b.addEventListener('animationend', () => b.classList.remove('hintcall-blink'), { once: true });
  }
  toastPlace();
  motionShow(el, 'popup', { from: _hintTip(el) });
}

// Where the hint on screen stands, for the toasts to keep off (toastPlace). ⚠ Closing one does not bring them down at once:
// the second press of a double click on Got it would land on a toast's own button.
function hintBox() {
  if (!_hintCur) return null;
  if (motionOpen(_hintCur.el)) motionSettle(_hintCur.el);   // measured at rest, as _hfPlace
  return _hintCur.el.getBoundingClientRect();
}

// The window resized, or a row over the toolbar opened or shut.
function _hintReplace() { if (_hintCur) _hintCur.place(_hintCur.el); }

// ─── Beside a button, on any side ────────────────────────────────────────────

// The button's box in client px, or null while it is missing or not laid out. A tool's reaches up to the top of the bars, so
// a hint over it stands clear of the row that is open there.
const _hintRectOf = id => () => {
  const el = document.getElementById(id), r = el && el.getBoundingClientRect();
  if (!r || !r.width) return null;
  const top = el.closest('#tools-wrapper') ? Math.min(r.top, ...toolBars().map(b => b.top)) : r.top;
  return { left: r.left, right: r.right, top, bottom: r.bottom, width: r.width, height: r.bottom - top };
};

// The toast on `side` of the box `rectOf` returns, kept inside the window, its arrow sliding to the box's centre.
function _hintNear(rectOf, side) {
  return el => {
    if (motionOpen(el)) motionSettle(el);   // measured at rest, as _hfPlace
    const a = rectOf(), box = el.getBoundingClientRect(), W = box.width, H = box.height;
    if (!a || !W) return false;
    const z = parseFloat(getComputedStyle(el).zoom) || 1;
    const cx = (a.left + a.right) / 2, cy = (a.top + a.bottom) / 2, vert = side === 'above' || side === 'below';
    // On its side of the box, on the other when there is no room, its arrow on the side it took.
    const p = placePlan(a, { width: W, height: H }, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, { side, gap: 12, align: 'center' });
    // A box too wide for either side (a Campaign card the camera flies into) gets a capped width the toast cannot
    // take, so it stays inside the window instead, over the box.
    const x = Math.max(8, Math.min(innerWidth - 8 - W, p.left)), y = Math.max(8, Math.min(innerHeight - 8 - H, p.top));
    el.style.left = x / z + 'px';
    el.style.top = y / z + 'px';
    uiToastSide(el, p.side, Math.max(12, Math.min((vert ? W : H) - 12, vert ? cx - x : cy - y)) / z);
  };
}

// ─── Rooms: the first brush stroke, or the answer to Reveal all ──────────────

// left/top live in the toast's own zoomed space, so the zoom is divided out.
// btn-rect only feeds the Shape list and is never shown.
function _hintPlaceOver(buttonId) {
  return el => {
    const a = _hintRectOf(buttonId)();
    if (!a) return false;
    const z = parseFloat(getComputedStyle(el).zoom) || 1;
    el.style.left = (a.left + a.width / 2) / z + 'px';
    el.style.top = (a.top - 14) / z + 'px';
    el.classList.add('hc-over');
    uiToastSide(el, 'above');
  };
}
const _hintPlaceRooms = _hintPlaceOver('btn-shape');

// A fog brush stroke ended (settleFogAfterStroke), or Reveal all was answered either way (revealAllMap).
function hintsRoomsAsk() {
  if (isPane || worldMapOpen || panesActive) return;
  if (polygons.some(p => !p.material && !p.light)) return;   // a map that has rooms already needs no telling
  _hintShow('rooms', 'Show one room at a time',
    'Draw a room with the Room button, then use its clouds to reveal just that room.', 'btn-shape', _hintPlaceRooms);
}

// A drawn shape became a room (commitDrawnShape), or the screen changed under the toast (world map, scene switch).
function hintsRoomsDone() { hintClose('rooms'); }

// ─── Your seat at the TV: Settings opened ────────────────────────────────────

// Left of the dock, or of the element itself when it is on the rail (an open pane lies between), level with it,
// the pointer on its right edge.
function _hintPlaceBeside(id, onRail) {
  return el => {
    const sec = document.getElementById(id), dock = document.getElementById('dock');
    if (!sec || !dock || !sec.getBoundingClientRect().height) return false;
    // Placed again beside a toast or a window it leaves the pane where the DM scrolled it, and itself where it stood once
    // what it points at is scrolled away.
    const pane = el.classList.contains('hc-beside') && sec.closest('.dk-scroll');
    if (!pane) sec.scrollIntoView({ block: 'nearest' });
    else if (sec.getBoundingClientRect().bottom < pane.getBoundingClientRect().top) return true;
    const r = sec.getBoundingClientRect(), H = el.getBoundingClientRect().height;
    const z = parseFloat(getComputedStyle(el).zoom) || 1;
    // Level with the target, but kept inside the window: the world map button sits at its very top. The arrow slides.
    const cy = r.top + r.height / 2, top = Math.max(8, Math.min(innerHeight - H - 8, cy - H / 2));
    el.style.left = ((onRail ? r.left : dock.getBoundingClientRect().left) - 12) / z + 'px';
    el.style.top = top / z + 'px';
    el.classList.add('hc-beside');
    uiToastSide(el, 'left', Math.max(12, Math.min(H - 12, cy - top)) / z);
  };
}
const _hintPlaceSeat = _hintPlaceBeside('cp-sec-seat-align');

function _hintSeat() {
  _hintShow('seat', 'Sitting at the side of the TV?',
    'Your seat at the TV turns your map to face your chair. The TV never turns.', null, _hintPlaceSeat);
}

// ─── Settings' switch ────────────────────────────────────────────────────────

function _hintsInitSwitch() {
  const host = document.getElementById('settings-hints');
  if (!host) return;
  host.innerHTML = uiSwitchRowHtml({ label: t('Hints'), attrs: { 'data-no-i18n': true } });
  uiSwitchWire(host.firstChild, { get: () => !_hintsOff(), set: on => {
    try { if (on) localStorage.removeItem(HINTS_OFF_KEY); else localStorage.setItem(HINTS_OFF_KEY, '1'); } catch (_) {}
    if (!on) hintClose();
  } });
}

function initHints() {
  _hintsInitSwitch();
  document.addEventListener('dockpane', e => { if (e.detail === 'settings') _hintSeat(); else hintClose('seat'); });
  hintsNextMapInit();
  hintsCuesInit();
  const seat = document.getElementById('cp-sec-seat-align');
  if (seat) seat.addEventListener('click', e => { if (e.target.closest('[data-seat]')) hintClose('seat'); });
}
