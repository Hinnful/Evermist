'use strict';
// mapTurn.js — My seat on the DM window, and Fit to TV on the Player (docs/ARCHITECTURE.md).
//
// ⚠ TWO COORDINATE SPACES. Drawing code works in VIEW space, the turned canvas's own pixels, and
// never converts. A mouse event or a panel placed beside the map is in CLIENT space, where the
// container sits upright; that code converts through here or lands a quarter turn off.

const SEAT_TURN_KEY = 'evermist.seatTurn';
const SEAT_TURNS = [0, 90, 180, 270];

// ─── Pure ─────────────────────────────────────────────────────────────────────

function seatSideways(deg) { return deg === 90 || deg === 270; }

// A vector as the screen shows it once the view is turned `deg` clockwise (y points down).
function turnVec(x, y, deg) {
  switch (deg) {
    case 90:  return { x: -y, y:  x };
    case 180: return { x: -x, y: -y };
    case 270: return { x:  y, y: -x };
    default:  return { x, y };
  }
}

function unturn(deg) { return (360 - deg) % 360; }

// Both boxes share a centre: the turned canvas is centred on the container it fills.
function containerToView(px, py, deg, vw, vh, cw, ch) {
  const d = turnVec(px - cw / 2, py - ch / 2, unturn(deg));
  return { x: d.x + vw / 2, y: d.y + vh / 2 };
}

function viewToContainer(x, y, deg, vw, vh, cw, ch) {
  const d = turnVec(x - vw / 2, y - vh / 2, deg);
  return { x: d.x + cw / 2, y: d.y + ch / 2 };
}

// A shape as the screen shows it, handles included. An additive spread, so no field is dropped.
function turnShape(poly, deg) {
  const pt = v => ({ ...v, ...turnVec(v.x, v.y, deg) });
  const out = { ...poly, vertices: poly.vertices.map(pt) };
  if (poly.holes) out.holes = poly.holes.map(r => r && r.map(pt));
  if (poly.handles) {
    out.handles = poly.handles.map(h => {
      if (!h) return h;
      const i = turnVec(h.ix || 0, h.iy || 0, deg), o = turnVec(h.ox || 0, h.oy || 0, deg);
      return { ...h, ix: i.x, iy: i.y, ox: o.x, oy: o.y };
    });
  }
  return out;
}

const _SEAT_CURSOR_SWAP = { nwse: 'nesw', nesw: 'nwse' };
function turnCursor(c, deg) { return (seatSideways(deg) && _SEAT_CURSOR_SWAP[c]) || c; }

// ─── The DM window ────────────────────────────────────────────────────────────

// The view's own size on the map's place `at` (kit.map.area).
function _seatSize(at) { return seatSideways(seatTurn) ? { w: at.h, h: at.w } : { w: at.w, h: at.h }; }
function mapAreaSize() { return _seatSize(kit.map.area()); }

function clientToView(clientX, clientY) {
  const at = kit.map.area(), px = clientX - at.left, py = clientY - at.top;
  if (!seatTurn) return { x: px, y: py };
  const a = _seatSize(at);
  return containerToView(px, py, seatTurn, a.w, a.h, at.w, at.h);
}

function viewToClient(x, y) {
  const at = kit.map.area(), a = _seatSize(at);
  const p = seatTurn ? viewToContainer(x, y, seatTurn, a.w, a.h, at.w, at.h) : { x, y };
  return { x: p.x + at.left, y: p.y + at.top };
}

// A view-space box as the client-space box around it.
function viewRectToClient(x, y, w, h) {
  const p = viewToClient(x, y), q = viewToClient(x + w, y + h);
  return { left: Math.min(p.x, q.x), top: Math.min(p.y, q.y),
           right: Math.max(p.x, q.x), bottom: Math.max(p.y, q.y) };
}

function turnDelta(dx, dy) { return turnVec(dx, dy, unturn(seatTurn)); }

// ⚠ CAPTURE BEFORE syncSize, which is what swaps the view's width and height.
function applySeatTurn() {
  minimapLayout();
  settingsDraw();
  // The shell's own map is hidden behind the columns; each column turns its own.
  if (paneBroadcast('seat-turn', { deg: seatTurn })) return;
  const held = mapWidth > 0 ? captureCamera() : null;
  syncSize();
  if (held) applyCamera(held);
  else kit.map.camera(zoom, panX, panY);
  kit.film.place();
  viewportDirty = true;
  gridDirty = true;
  scheduleRender();
  // The pointer's last spot was measured in the old view.
  lastScreenX = lastScreenY = null;
  drawCursor(null, null);
}

function setSeatTurn(deg) {
  if (!SEAT_TURNS.includes(deg) || deg === seatTurn) return;
  seatTurn = deg;
  try { localStorage.setItem(SEAT_TURN_KEY, String(deg)); } catch (e) {}
  applySeatTurn();
}

// ─── The Player ───────────────────────────────────────────────────────────────

// Fit to TV turns the Player's whole canvas stack through the same layout My seat gives the DM.
// ⚠ NEVER setSeatTurn here: it writes localStorage['evermist.seatTurn'], which the DM window reads.
// The region texture is sized to the viewport and rebuilt only on a resize, so a turn rebuilds it.
function setPlayerTurn(deg) {
  if (!isPlayer) return;
  const turn = SEAT_TURNS.includes(deg) ? deg : 0;
  if (turn === seatTurn) return;
  seatTurn = turn;
  syncSize();
  if (mapWidth > 0 && mapOffscreen) {
    fitToScreen();
    kit.film.piece();
    reportPlayerView();
  }
  viewportDirty = true;
  gridDirty = true;
  scheduleRender();
}

function initSeatTurn() {
  if (isPlayer) return;
  let saved = 0;
  try { saved = parseInt(localStorage.getItem(SEAT_TURN_KEY), 10) || 0; } catch (e) {}
  if (!SEAT_TURNS.includes(saved) || !saved) return;
  seatTurn = saved;
  applySeatTurn();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { turnVec, containerToView, viewToContainer, turnShape, turnCursor, seatSideways };
}
