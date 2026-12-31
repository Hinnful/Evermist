'use strict';
// hintsFirstMap.js — the first-map hints: reveal (a map opened, over the Brush), and for a room just drawn either
// room-edit (it touches no other room) or repair-keys (it does), beside that room. Built on hints.js.
// Every close but a scene switch is read off the state here, on the next repaint.
// Also the next-map hint, which counts TV time on a one-second tick.

const _HF_IDS = ['reveal', 'room-edit', 'repair-keys', 'room-reveal'];
const _HF_MARGIN = 8;

let _hfNewId = null;       // the room whose toast is up
let _hfBrushed = false;    // the map opened with a brushed revealed area; read once per open

// Read once when a map opens (hintsMapOpened): any clear ground in what the Brush painted.
// ⚠ Only while a hint that reads it can still show: the read stalls the window ~100 ms, and the TV shares it.
function hintsScanBrush() {
  _hfBrushed = (_hintsMayShow('reveal') || _hintsMayShow('show-on-tv')) && kit.fog.touched();
}

// A room's box on screen, so a hint beside it follows a pan or a zoom.
function _hfRoomBox(room) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const v of room.vertices) {
    const s = toScreen(v.x, v.y), c = viewToClient(s.sx, s.sy);
    left = Math.min(left, c.x); right = Math.max(right, c.x); top = Math.min(top, c.y); bottom = Math.max(bottom, c.y);
  }
  return { left, top, right, bottom };
}

// The room (no material, no light) whose screen box centre is nearest the centre of the map view.
function _hfCentralRoom() {
  const c = kit.box('canvas-container'), mx = (c.left + c.right) / 2, my = (c.top + c.bottom) / 2;
  let best = null, bestD = Infinity;
  for (const p of polygons) {
    if (p.material || p.light) continue;
    const b = _hfRoomBox(p), d = Math.hypot((b.left + b.right) / 2 - mx, (b.top + b.bottom) / 2 - my);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

// What the map shows now: the brushed area read at open, and the rooms' fog modes live.
function _hfFacts() {
  const rooms = roomHeads(polygons).filter(p => !p.material && !p.light);
  return { revealed: _hfBrushed || rooms.some(p => p.mode !== 'shroud'), rooms: rooms.length,
    shroudRooms: rooms.filter(p => p.mode === 'shroud').length, tvLive: _tvLive() };
}

// Rooms mode and a scene on screen: the DM window's own map, not the world map or a column.
function _hfLive() { return !isPane && !panesActive && !worldMapOpen && !!currentScene && placeMode === 'rooms'; }

// The map's window less the dock and the bar, and the boxes a hint must also stay off (the minimap, the room's popup).
function _hfClear() {
  const c = kit.box('canvas-container'), dock = kit.box('dock'), bars = kit.bars();
  return { within: { left: c.left + _HF_MARGIN, top: c.top + _HF_MARGIN, right: Math.min(c.right, dock ? dock.left : c.right) - _HF_MARGIN, bottom: Math.min(c.bottom, ...bars.map(r => r.top)) - _HF_MARGIN },
    off: [kit.box('minimap-panel'), kit.box('room-fog'), ...bars, dock].filter(b => b && b.width) };
}

// Beside a room, while it is there.
const _hfAtRoom = id => () => {
  const room = polygons.find(p => p.id === id);
  return room && { round: _hfRoomBox(room), ..._hfClear() };
};

// A room was just committed (commitDrawnShape); the drawing tool stays in hand. `touches`: it overlaps another room.
function hintsRoomDrawn(room, touches) {
  hintClose('room-edit');
  hintClose('repair-keys');
  _hfNewId = null;
  if (touches) {
    _hintShow('repair-keys', 'Merge, cut out or split rooms',
      'Double-click a room, then Shift+click another: the row over the bar merges, cuts out or splits them. Or hold Shift, Alt or Ctrl while you draw.',
      'btn-shape', _hfAtRoom(room.id));
  } else {
    _hintShow('room-edit', 'Edit this room',
      'Pick Select, then double-click the room: the row over the bar edits it. Drag a corner, or double-click a wall to add one.',
      'btn-select', _hfAtRoom(room.id));
  }
  if (_hintCur && (_hintCur.id === 'room-edit' || _hintCur.id === 'repair-keys')) _hfNewId = room.id;
}

// Every hint this sync (and hintsCuesSync under it) can start.
const _HF_SYNC_SHOWS = ['room-reveal', 'reveal', 'show-on-tv', 'effects', 'open-map', 'groups'];
function _hfAllSeen() { const seen = _hintsSeen(); return _HF_SYNC_SHOWS.every(id => seen.includes(id)); }

// From refreshRoomPanel on every repaint, with the selected room or null. An anchor not laid out
// yet leaves its hint unspent, so the next repaint tries again.
// ⚠ IT RUNS ON EVERY POINTER MOVE (drawCursor): with no toast up and none left to start, it returns before any room walk.
function hintsFirstSync(room) {
  if (!_hintCur && (_hintsOff() || _hfAllSeen())) return;
  const live = _hfLive();
  const select = live && shape === 'select';
  if (!select) hintClose('reveal');
  const cur = _hintCur && _hintCur.id;
  if ((cur === 'room-edit' || cur === 'repair-keys') &&
      (!live || !polygons.some(p => p.id === _hfNewId) ||
       (cur === 'room-edit' && shapeEditMode && selectedPolygonId === _hfNewId) ||
       (cur === 'repair-keys' && SHAPE_FAMILY.indexOf(shape) < 0))) hintClose(cur);
  const f = _hfFacts(), roomReveal = hintRoomRevealDue(f);
  if (cur === 'room-reveal' && (!live || !roomReveal)) hintClose('room-reveal');
  hintsFirstPlace();
  hintsCuesSync();
  if (live && roomReveal && !_hintCur && _hintQuiet() && _hintsMayShow('room-reveal')) {
    _hintShow('room-reveal', 'Show a room', 'Click a room, then its clouds to show it to the players.', null, _hfAtRoom(_hfCentralRoom().id));
  }
  if (live && !_hintCur && _hintQuiet() && hintShowOnTvOpenDue(f)) hintsShowOnTvShow();
  if (select && !room && hintRevealDue(f) && !roomReveal && _hintQuiet() && !_hintsSeen().includes('reveal')) {
    _hintShow('reveal', 'Reveal part of the map',
      'Pick the Brush and paint over the map to reveal that part to the players.', 'btn-brush', () => ({ over: 'btn-brush' }));
  }
}

// ⚠ ALSO RUN WHERE THE ROOM'S POPUP IS LAID OUT (refreshRoomSwitcher): it can land after the toast that dodges it.
function hintsFirstPlace() { if (_hintCur && _HF_IDS.includes(_hintCur.id)) _hintCur.up.place(); }

// A scene opened under the toast.
function hintsScreenChanged() { _HF_IDS.forEach(hintClose); _hnmHeld = 0; hintClose('next-map'); }

// ─── Next map: one map on the TV for ten minutes, others waiting ─────────────

let _hintNextMapMs = 10 * 60 * 1000;
let _hnmHeld = 0, _hnmAt = 0;   // ms of unbroken TV time on this map

// The count only runs while the TV is live, a scene is open, the world map is shut and the library holds another map.
function _hnmTick() {
  const now = Date.now(), dt = now - _hnmAt;
  _hnmAt = now;
  if (worldMapOpen || panesActive || !currentScene || !_tvLive()) { _hnmHeld = 0; hintClose('next-map'); return; }
  if (allScenes.length < 2) { _hnmHeld = 0; return; }
  _hnmHeld += Math.min(dt, 5000);   // a sleeping laptop is not time on the TV
  if (_hnmHeld >= _hintNextMapMs && _hintQuiet()) {
    _hintShow('next-map', 'Ready for the next map?', 'Your other maps are in the Campaign. Press M or click here.',
      'btn-world', () => ({ beside: 'btn-world', rail: true }));
  }
}

function hintsNextMapInit() { _hnmAt = Date.now(); setInterval(_hnmTick, 1000); }
