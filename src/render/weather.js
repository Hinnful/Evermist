'use strict';
// weather.js — the open map's weather: the DM's pick, which rooms it stays out of, and the push of both to the TV. How it falls is
// the library's (kit/map/weather.js), and its presets weatherPlan.js's.

const WEATHER_MASK_CHECK_MS = 500;

let _wxMaskKey = '', _wxMaskCheckAt = 0;
let _wxMaskUrl = null, _wxMaskDirty = false, _wxMaskSent = false, _wxSendPending = false;
let _wxHeldRooms = null, _wxHeldUrl = null;

// A Time of day change rides the weather's push to the TV.
function weatherMarkSend() { _wxSendPending = true; }

// instant: a map opening, with no fade. Answers whether anything changed.
function setWeather(id, instant) {
  const next = weatherNormalize(id);
  if (!instant && next === weatherId) return false;
  weatherId = next;
  kit.sky.set(next, instant);
  if (!instant) _wxSendPending = true;
  return true;
}

// What the DM's control does: in two-map mode the selected column owns the map.
function chooseWeather(id) {
  if (paneForward('weather', { id })) { mapSettingsDraw({ weather: weatherNormalize(id) }); return; }
  applyWeatherChoice(id);
}

function applyWeatherChoice(id) {
  if (weatherNormalize(id) !== weatherId) undoSettingsPush();
  if (setWeather(id, false)) scheduleAutoSave();
  mapSettingsDraw({ weather: undefined });
}

// ─── The rooms nothing falls into ─────────────────────────────────────────────

// DM only: every polygon of the scene, whatever its fog mode. Looked at twice a second, and told only when an outline changed.
function _wxRefreshMask(now) {
  if (now < _wxMaskCheckAt) return;
  _wxMaskCheckAt = now + WEATHER_MASK_CHECK_MS;
  const key = weatherRoomsKey(polygons) + '|' + mapWidth + 'x' + mapHeight;
  if (key === _wxMaskKey) return;
  _wxMaskKey = key;
  kit.sky.roofs(polygons);
  _wxMaskUrl = null;
  _wxMaskDirty = true;
}

// The rooms as the TV last got them (a delivery or Send). A cloned copy: a drag edits the live outlines in place.
function _wxHoldRooms() {
  _wxHeldRooms = structuredClone(polygons);
  _wxHeldUrl = null;
}

function _wxHeldMaskUrl() { return _wxHeldUrl || (_wxHeldUrl = kit.sky.roofsUrl(_wxHeldRooms || [])); }
function _wxMaskDataUrl() { return _wxMaskUrl || (_wxMaskUrl = kit.sky.roofsUrl()); }

// On the DM's clock, just before the frame is drawn (render.js).
// ⚠ NOT MID-DRAG: a drag edits the outlines live, and every change re-encodes a map-sized PNG for
// the TV on this thread. The mask catches up when the gesture lands.
function weatherTick() {
  if (kit.sky.on() && !selectDragging()) _wxRefreshMask(performance.now());
  else _wxMaskCheckAt = 0;
  _wxFlushToPlayer();
  if (!kit.sky.on()) _wxMaskKey = '';
}

// ─── To the TV ────────────────────────────────────────────────────────────────

// Riding a map's first delivery (playerWindow.js): the preset and, when something falls, the mask.
function weatherPayload() {
  _wxSendPending = false;
  _wxHoldRooms();
  if (!kit.sky.on()) { _wxMaskSent = false; return { weather: weatherId, timeOfDay: timeOfDayId, weatherMask: null }; }
  _wxMaskCheckAt = 0;
  _wxRefreshMask(performance.now());
  _wxMaskDirty = false;
  _wxMaskSent = true;
  return { weather: weatherId, timeOfDay: timeOfDayId, weatherMask: _wxMaskDataUrl() };
}

// A preset change reaches the TV at once, never held for Send. ⚠ AN EDITED MASK IS HELD IN MANUAL like
// the rooms' fog: it carries the outline of a room the DM is still prepping. `send` is Send itself.
function _wxFlushToPlayer(send) {
  if (!_wxSendPending && !_wxMaskDirty) return;
  if (!playerWindow || playerWindow.closed || !playerMapSent || tvShowsOtherMap()) { _wxSendPending = false; return; }
  const hasMask = kit.sky.on() && (!_wxMaskSent || (_wxMaskDirty && (autoSync || send)));
  if (!_wxSendPending && !hasMask) return;
  // ⚠ THE FIRST MASK AFTER A DELIVERY WITH NOTHING FALLING rides a preset change, which is never held: in
  // Manual it is the rooms as of the last Send, and the live outlines still wait for the next one.
  const held = hasMask && !_wxMaskSent && !autoSync && !send;
  const msg = { type: 'weather', weather: weatherId, timeOfDay: timeOfDayId };
  if (hasMask) msg.mask = held ? _wxHeldMaskUrl() : _wxMaskDataUrl();
  _wxSendPending = false;
  tvPost(msg);   // tvSent.js keeps it, for a TV that reopens in Manual
  if (hasMask) { _wxMaskSent = true; if (!held) _wxMaskDirty = false; }
}

// Send in Manual: the room outlines held since the last one.
function weatherSendHeld() {
  _wxHoldRooms();
  _wxFlushToPlayer(true);
}

// Both ends of the push: the Player's inbox and the first delivery.
function applyWeatherMessage(msg) {
  if (msg.weather !== undefined) setWeather(msg.weather, !!msg.instant);
  if (msg.timeOfDay !== undefined) setTimeOfDay(msg.timeOfDay, !!msg.instant);
  if (msg.mask !== undefined) kit.sky.takeRoofs(msg.mask);
}
