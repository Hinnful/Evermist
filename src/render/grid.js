'use strict';
// grid.js — when the grid shows and what lights it, how a change to it is committed, and its saved config. Its state is state.js's.

const GRID_LINE_STYLES = ['solid', 'dashed', 'dotted'];
// A saved grid with no style, or one this release does not know, reads as solid.
function normalizeGridLineStyle(style) {
  return GRID_LINE_STYLES.includes(style) ? style : 'solid';
}

// ─── Rendering ───────────────────────────────────────────────────────────────
// How it is drawn is the library's (kit.grid); here is whether, where and what lights it.

const gridShown = () => ({ kind: gridMode, cell: gridSize, x: gridOffsetX, y: gridOffsetY, colour: gridColor, strength: gridOpacity, weight: gridLineWidth, line: gridLineStyle });

function renderGrid(vp) {
  kit.grid.clear('grid');
  // In Player view the grid lies under the fog (renderPlayerGrid), which hides it in shrouded areas.
  if (isPlayer) return;
  // ⚠ The Door tool shows the grid even when the DM has it switched off, because a door IS one
  // cell and placing one blind is guesswork. Do NOT do this by flipping gridEnabled: that value is
  // the scene's and reaches the TV, so picking a tool would put a grid in front of the players
  // mid-session. renderPlayerGrid stays gated on gridEnabled alone.
  // Calibration hides it instead: the old grid over the map art is what the DM is not aiming at,
  // and the shape draws its own cells.
  if (gridCalArmed) return;
  if (!gridEnabled && (shape !== 'door' || playersViewOn)) return;
  kit.grid.draw('grid', vp, gridShown(), _gridLight());
  // Held H shows the TV, whose grid lies under the fog: this one is over it, so the clouds' cover is cut out.
  if (playersViewOn) {
    const scale = vp.dstW / vp.srcW;
    kit.grid.cutByFog('grid', vp.dstX - vp.srcX * scale, vp.dstY - vp.srcY * scale, mapWidth * scale, mapHeight * scale);
  }
}

// Edge squares: the grid relit in each effect's and light's own colour, bright at its edge and gone within one
// cell inward, so the middle shows the plain map grid and the cells along the edge stay countable.
function _gridLight() {
  const shapes = [];
  for (const e of effects) {
    if (!e.vertices || e.vertices.length < 3) continue;
    shapes.push({ key: _gridGlowKey(e), tone: kit.effects.tone(e.material), shapes: [_glowRingsOf(e)] });
  }
  // Every light as one union, as lights.js draws their glow; lightPolys is what both screens hold.
  if (lightPolys.length) {
    shapes.push({ key: lightPolys, tone: 'light', shapes: lightPolys.map(rings => rings.map(flat => {
      const pts = [];
      for (let i = 0; i < flat.length; i += 2) pts.push({ x: flat[i], y: flat[i + 1] });
      return pts;
    })) });
  }
  // On the TV, and while the DM looks as the players do, only fully cleared ground is lit.
  return { shapes, cut: isPlayer || playersViewOn ? { w: mapWidth, h: mapHeight } : null };
}

// One effect's rings, corners and curves resolved the way its shader draws them.
function _glowRingsOf(e) {
  let offset = 0;
  return polyRings(e).map(ring => {
    const pts = roundEffectRing(ring, e.cornerRadius || 0, e.cornerRadii || null, offset, e.handles);
    offset += ring.length;
    return pts;
  });
}

function _gridGlowKey(e) {
  return 'fx' + e.id + '|' + e.material + '|' + (e.cornerRadius || 0) + '|' + (e.cornerRadii || '') + '|' +
    JSON.stringify(e.handles || null) + '|' + polyRings(e).map(r => r.map(v => (v.x | 0) + ',' + (v.y | 0)).join(';')).join('/');
}

function renderPlayerGrid(vp) {
  // ⚠ NOTHING IS DRAWN OR UPLOADED WHILE THE GRID IS OFF. This runs on every viewport-dirty
  // frame, and the upload is the size of the screen - a pan would pay for a blank canvas.
  if (!gridEnabled) { kit.tv.grid(false); return; }
  kit.grid.draw('under', vp, gridShown(), _gridLight());
  // It is drawn off the page; this is what puts it on the screen, under the fog.
  kit.tv.grid(true);
}

// ─── Committing a change ──────────────────────────────────────────────────────
// ⚠ EVERY grid control goes through this, the on/off toggle and Reset included. The grid belongs to
// the scene, so a change has to reach the Player AND the store, and scheduleAutoSync debounces both.
function commitGridChange() {
  if (paneForward('grid', { config: captureGridConfig() })) return;
  if (isPane) paneTellShell({ type: 'pane-grid-changed' });
  noteSettingsChange();
  gridDirty = true;
  // A door is one cell wide, so the cell changing resizes every door already placed.
  rebuildFogForGridChange();
  if (typeof updateContextPanels === 'function') updateContextPanels();
  if (presetArmed) drawCursor(lastScreenX, lastScreenY);   // a size follows the cell, so its outline does too
  scheduleRender();
  scheduleAutoSync();
}

// What the DM changed in the grid, by the names of its own settings: gridSet({ gridSize: 70 }).
function gridSet(part) {
  if (part.gridEnabled !== undefined) gridEnabled = part.gridEnabled;
  if (part.gridMode !== undefined) gridMode = part.gridMode;
  if (part.gridSize !== undefined) gridSize = part.gridSize;
  if (part.gridColor !== undefined) gridColor = part.gridColor;
  if (part.gridOpacity !== undefined) gridOpacity = part.gridOpacity;
  if (part.gridLineWidth !== undefined) gridLineWidth = part.gridLineWidth;
  if (part.gridLineStyle !== undefined) gridLineStyle = normalizeGridLineStyle(part.gridLineStyle);
  commitGridChange();
  mapSettingsDraw();
}
function gridReset() {
  gridOffsetX = 0;
  gridOffsetY = 0;
  gridSet({ gridSize: GRID_DEFAULT_SIZE, gridColor: '#ffffff', gridOpacity: 0.25, gridMode: 'square', gridLineWidth: 1, gridLineStyle: 'solid' });
}

// The grid a freshly imported map starts with. The DM's LOOK carries over — colour, opacity,
// thickness, grid type, on/off — because that is a preference, not a property of the map. The
// FIT does not: cell size and offset describe whatever map was on screen a moment ago, and
// inheriting them is what made the grid look shared between scenes. Where the map came with a
// floor plan, floorPlan.js overwrites cellSize with the size the plan implies.
function freshGridConfig() {
  return { ...captureGridConfig(), cellSize: GRID_DEFAULT_SIZE, offsetX: 0, offsetY: 0 };
}

// ─── Config serialization ─────────────────────────────────────────────────────
// Flat-top hex was dropped: a saved one loads as pointy-top and needs one recalibration.
const GRID_MODES = ['square', 'hex-pointy'];
function normalizeGridMode(mode, current) {
  if (mode === 'hex-flat') return 'hex-pointy';
  return GRID_MODES.includes(mode) ? mode : current;
}

function captureGridConfig() {
  return { enabled: gridEnabled, cellSize: gridSize, offsetX: gridOffsetX, offsetY: gridOffsetY, color: gridColor, opacity: gridOpacity, mode: gridMode, lineWidth: gridLineWidth, lineStyle: gridLineStyle };
}

function applyGridConfig(cfg) {
  if (!cfg) return;
  gridEnabled   = cfg.enabled   ?? gridEnabled;
  gridSize      = cfg.cellSize  ?? gridSize;
  gridOffsetX   = cfg.offsetX   ?? gridOffsetX;
  gridOffsetY   = cfg.offsetY   ?? gridOffsetY;
  gridColor     = cfg.color     ?? gridColor;
  gridOpacity   = cfg.opacity   ?? gridOpacity;
  gridMode      = normalizeGridMode(cfg.mode, gridMode);
  gridLineWidth = cfg.lineWidth ?? gridLineWidth;
  gridLineStyle = normalizeGridLineStyle(cfg.lineStyle);
  if (!isPlayer) mapSettingsDraw();
  gridDirty = true;
}

// ─── Node.js export guard (unit tests only) ──────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { normalizeGridMode, normalizeGridLineStyle };
}
