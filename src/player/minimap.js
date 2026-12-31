'use strict';
// minimap.js — DM-window live mirror + remote control for the Player camera.
//
// Owns minimapView {mapCX, mapCY, zoom} — the triple that IS the Player's intended view — and what the small picture of the TV
// shows: the box has the TV's shape and the picture fills it edge to edge. Drag and wheel update the triple and post view-snap to
// playerWindow live. How it is drawn is kit/minimap.js; tvControl.js owns what sits over the picture. Called once
// from index.html; toolbar.js and mapTurn.js call minimapSetView, ...SyncFromPlayer, ...Layout.

// ─── Constants ────────────────────────────────────────────────────────────────
const MINIMAP_W        = 240;  // the box's width at seat 0/180, before the interface's zoom
const MINIMAP_MIN_LONG = 160;  // the box never shrinks below this on its long side
const MINIMAP_EDGE     = 16;   // the gap to the window's bottom and left edges (minimap.css)
const MINIMAP_ZOOM_MIN = 0.02;
const MINIMAP_ZOOM_MAX = 20;
// Two maps: the gap between the halves, as a share of the TV's width (kit/tv/chasm.js).
const MINIMAP_CHASM    = 46 / 1920;

// ─── Module-local state ───────────────────────────────────────────────────────
let _mini = null;        // the picture on the page; a column has none of its own
// The chosen TV's size while none is open, so the box takes its shape before the Player exists.
let _mmShape = null;
let _mmDrag = null;      // { half, x, y, cx, cy }: where the press found the pointer and the TV's view

// rAF-throttled view-snap posting
let _snapPending = false;

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Two maps: the left column's share of the Player screen, as the DM's divider has it.
function _mmSplit() { return Math.max(0.15, Math.min(0.85, paneShare() || 0.5)); }

// The TV's size in Player px: the chosen screen, else what the open Player reports, else 16:9.
function _mmTv() {
  if (_mmShape) return _mmShape;
  if (panesActive) {
    if (!stageIsOpen()) return { w: 1920, h: 1080 };
    const a = paneScopeOf('A'), b = paneScopeOf('B');
    return { w: ((a.playerScreenW || 960) + (b.playerScreenW || 960)) / (1 - MINIMAP_CHASM), h: a.playerScreenH || 1080 };
  }
  const s = paneScope();
  return { w: s.playerScreenW || 1920, h: s.playerScreenH || 1080 };
}

// Everything the draw and the pointer share: the picture (kit.minimap's area()), and each map in it with its own view,
// the TV size it is measured in, and the rectangle it fills. One entry, or two with two maps.
function _mmGeom() {
  const at = _mini.area(), cw = at.w, ch = at.h;
  const tv = _mmTv();
  let halves;
  if (!panesActive) {
    halves = [{ id: null, scope: paneScope(), view: minimapView, tv, dst: { x: 0, y: 0, w: cw, h: ch } }];
  } else {
    const gap = Math.round(cw * MINIMAP_CHASM);
    const frac = _mmSplit();
    const wA = Math.round((cw - gap) * frac);
    const live = stageIsOpen() && !_mmShape;
    halves = PANE_IDS.map((id, i) => {
      const scope = paneScopeOf(id);
      const share = i ? 1 - frac : frac;
      return {
        id, scope,
        view: id === panesSelected ? minimapView : (scope.minimapView || minimapView),
        tv: live ? { w: scope.playerScreenW || 960, h: scope.playerScreenH || 1080 }
                 : { w: tv.w * (1 - MINIMAP_CHASM) * share, h: tv.h },
        dst: i ? { x: wA + gap, y: 0, w: cw - gap - wA, h: ch } : { x: 0, y: 0, w: wA, h: ch },
      };
    });
  }
  return { at, cw, ch, tv, halves };
}

// A picture's Fit to TV: the turn the TV draws that map by (tvFit.js). It is the same turn the
// Player's canvas stack takes, so the picture below turns inside its half by it, on top of the seat.
function _mmFitTurn(scope) { return scope.tvFit ? scope.tvFit.turn : 0; }
function _mmFitSideways(scope) { return _mmFitTurn(scope) % 180 !== 0; }

// The map-space size one picture draws: the TV's own view, its sides swapped under a sideways fit.
function _mmRegion(half) {
  const z = half.view.zoom;
  return _mmFitSideways(half.scope) ? { w: half.tv.h / z, h: half.tv.w / z } : { w: half.tv.w / z, h: half.tv.h / z };
}

// The picture under a pointer: its place is the panel's centre turned back by My seat.
function _halfAt(geom, p) {
  if (geom.halves.length === 1) return geom.halves[0];
  const { at } = geom, d = turnDelta(p.clientX - at.x, p.clientY - at.y);
  const fx = (d.x + at.across / 2) / at.across;
  const [a, b] = geom.halves;
  return fx < (a.dst.w + (b.dst.x - a.dst.w) / 2) / geom.cw ? a : b;
}

function _postSnapThrottled() {
  if (_snapPending) return;
  _snapPending = true;
  kit.nextFrame(() => {
    _snapPending = false;
    // One minimap, and it drives whichever column is selected. Its Player is that column's.
    if (paneForward('player-view', { view: minimapView })) return;
    // Manual: the framing goes with the next Send.
    if (!autoSync) { tvHold('view'); return; }
    if (playerWindow && !playerWindow.closed) {
      // No viewW/viewH on purpose: minimapView.zoom is already in Player-canvas terms, so
      // resolveView's plain-zoom fallback replays it exactly. A region is only needed when the
      // zoom was measured on the DM's canvas.
      tvPost({ type: 'view-snap', ...minimapView });
    }
  });
}

function _markDirty() {
  minimapDirty = true;
  scheduleRender();
  // A column's own preview is never on screen; its job is to tell the parent's one.
  // ⚠ NOT BEFORE IT HAS A MAP: at boot the triple is still {0, 0, 1}, a view no map is at.
  if (isPane && mapWidth > 0) paneTellShell({ type: 'pane-player-view', view: minimapView });
}

// ─── Public API ───────────────────────────────────────────────────────────────

function minimapSetView(v) {
  minimapView = { mapCX: v.mapCX, mapCY: v.mapCY, zoom: v.zoom };
  _markDirty();
}

function minimapSyncFromPlayer(v) {
  if (v.mapCX == null || v.mapCY == null || v.zoom == null) return;
  minimapView = { mapCX: v.mapCX, mapCY: v.mapCY, zoom: v.zoom };
  _markDirty();
}

// Whether the map is on the TV now: the box breathes, or its picture dims.
function minimapLive(on) { if (_mini) _mini.live(on); }

// The box takes the TV's shape. Still called when playerScreenW/H arrive.
function minimapRefreshAspect() {
  minimapLayout();
}

// The size of the screen the TV will be, or null once the open Player reports its own.
function minimapSetShape(dims) {
  const same = (!dims && !_mmShape) || (dims && _mmShape && dims.w === _mmShape.w && dims.h === _mmShape.h);
  if (same) return;
  _mmShape = dims ? { w: dims.w, h: dims.h } : null;
  minimapLayout();
}

// The panel is the TV as the DM sees it from their seat: at 90/270 its sides swap and the picture
// turns inside it. On a window too narrow it shrinks rather than cover the centred toolbar.
function minimapLayout() {
  if (_mini) {
    const tv = _mmTv();
    let w = MINIMAP_W, h = w * tv.h / tv.w;
    const room = (kit.size().width / 2 - _dockBarW() / 2 - DOCK_TOOLBAR_GAP) / kit.zoom() - MINIMAP_EDGE;
    const across = seatSideways(seatTurn) ? h : w;
    if (across > room) {
      const k = Math.max(room / across, MINIMAP_MIN_LONG / Math.max(w, h));
      w *= k; h *= k;
    }
    _mini.size(Math.round(w), Math.round(h), seatTurn);
    tvRefresh();   // its buttons drop their words by its width
  }
  if (_mini || isPane) _markDirty();
}

// ─── Zoom ─────────────────────────────────────────────────────────────────────
// The wheel's path, pivoting about the view centre.
function minimapSetZoom(z) {
  if (!isFinite(z)) return;
  const nz = Math.max(MINIMAP_ZOOM_MIN, Math.min(MINIMAP_ZOOM_MAX, z));
  if (nz === minimapView.zoom) return;
  minimapView = { mapCX: minimapView.mapCX, mapCY: minimapView.mapCY, zoom: nz };
  _markDirty();
  _postSnapThrottled();
}

// ─── Render ───────────────────────────────────────────────────────────────────

// One map as the picture takes it, null while it has none.
function _mmMap(half) {
  const s = half.scope;
  if (!s.mapOffscreen || !s.mapWidth || !s.mapHeight || !(half.view.zoom > 0)) return null;
  const reg = _mmRegion(half);
  return { picture: s.mapOffscreen, mask: s.fogMask, base: s.fogBaseColor, tint: s.fogTintColor, turn: _mmFitTurn(s), to: half.dst,
    from: { x: half.view.mapCX - reg.w / 2, y: half.view.mapCY - reg.h / 2, w: reg.w, h: reg.h } };
}

function drawMinimap() {
  minimapDirty = false;
  // ⚠ A COLUMN DRAWS NO PREVIEW OF ITS OWN; it tells the parent its picture changed, because
  // the one preview draws from here and nothing else would say so.
  if (isPane) { paneTellShell({ type: 'pane-repaint' }); return; }
  if (_mini) _mini.draw(_mmGeom().halves.map(_mmMap).filter(Boolean));
}

// ─── Input ────────────────────────────────────────────────────────────────────

function _mmPress(p) {
  if (!paneScope().mapOffscreen) return false;
  // With two maps a press on a half selects its column, so the drag below drives that one.
  const half = _halfAt(_mmGeom(), p);
  if (half.id && half.id !== panesSelected) selectPane(half.id);
  _mmDrag = { half: half.id, x: p.clientX, y: p.clientY, cx: minimapView.mapCX, cy: minimapView.mapCY };
  return true;
}

function _mmMove(p) {
  // Screen px → map px against the picture actually on screen, so the map tracks the cursor
  // 1:1. ⚠ Dividing by the picture's own px over-shoots every drag.
  const geom = _mmGeom(), { at } = geom;
  const half = geom.halves.find(h => h.id === _mmDrag.half) || geom.halves[0];
  const reg = _mmRegion(half);
  // The preview turns with the DM's seat and then with this picture's fit, so the drag is turned
  // back through both into the map's own axes.
  const c = turnDelta(p.clientX - _mmDrag.x, p.clientY - _mmDrag.y);
  const d = turnVec(c.x, c.y, unturn(_mmFitTurn(half.scope)));
  const picW = at.across * half.dst.w / geom.cw, picH = at.down * half.dst.h / geom.ch;
  const sideways = _mmFitSideways(half.scope);
  const dx = d.x / (sideways ? picH : picW) * reg.w;
  const dy = d.y / (sideways ? picW : picH) * reg.h;
  _mmLook(_mmDrag.cx - dx, _mmDrag.cy - dy);
}
function _mmLook(mapCX, mapCY) {
  minimapView = { mapCX, mapCY, zoom: minimapView.zoom };
  _markDirty();
  _postSnapThrottled();
}

// ⚠ Zoom about the view CENTRE, never the cursor. This canvas is a remote control for the TV, and
// pivoting about an off-centre cursor shifts mapCX/mapCY, so zooming would also pan what the
// players see.
const _wheelSt = wheelState();
function _mmWheel(p) {
  if (!paneScope().mapOffscreen) return;
  const half = _halfAt(_mmGeom(), p);
  if (half.id && half.id !== panesSelected) selectPane(half.id);
  const kind = classifyWheel(p, _wheelSt, p.timeStamp);
  if (kind === 'touchpad') return;   // a two-finger scroll is not a zoom
  minimapSetZoom(minimapView.zoom * wheelZoomFactor(kind, p.deltaY, ZOOM_FACTOR));
}

// ─── Init ─────────────────────────────────────────────────────────────────────

function initMinimap() {
  if (_mini) return;
  // Seed view: fit the whole map if dimensions are known, else leave default.
  if (mapWidth && mapHeight) _seedView();
  if (isPane) { kit.when('resized', minimapLayout); return; }
  _mini = kit.minimap('minimap-panel', {
    picture: 'minimap-canvas', over: 'tv-ui',
    press: _mmPress, move: _mmMove, lift: () => { _mmDrag = null; }, wheel: _mmWheel,
    // Esc in the drag: the TV's view goes back to where the press found it. A press that has not travelled is no drag.
    dragged: () => !!_mmDrag && (minimapView.mapCX !== _mmDrag.cx || minimapView.mapCY !== _mmDrag.cy),
    cancel: () => { _mmLook(_mmDrag.cx, _mmDrag.cy); _mmDrag = null; },
    // The toolbar's width and the window's decide how wide the box may be.
    beside: ['toolbar-bottom', 'context-row'], resized: minimapLayout,
  });
  minimapLayout();
}

// Seed minimapView to fit the whole map (like fitToScreen but for the minimap).
// Called on init if mapWidth is already set, or externally when a map first loads.
function minimapSeedView() {
  const s = paneScope();
  if (!s.mapWidth || !s.mapHeight) return;
  _seedView();
  _markDirty();
}

function _seedView() {
  const s = paneScope();
  const sideways = _mmFitSideways(s);
  const w = sideways ? (s.playerScreenH || 1080) : (s.playerScreenW || 1920);
  const h = sideways ? (s.playerScreenW || 1920) : (s.playerScreenH || 1080);
  const z = Math.min(w / s.mapWidth, h / s.mapHeight) * 0.95;
  minimapView = { mapCX: s.mapWidth / 2, mapCY: s.mapHeight / 2, zoom: z };
}
