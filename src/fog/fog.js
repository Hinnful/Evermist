'use strict';
// fog.js — the open map's fog: what it is made of (the rooms, their doors), when it is built again and shown, and its colour. How it
// is painted and drawn is the library's (kit.fog, kit/map/fogSheet.js and its neighbours).

// ─── What it is made of ──────────────────────────────────────────────────────
// A fraction of a cell: two rooms sharing a doorway count, one across a corridor does not.
const DOOR_SHARED_WALL_TOL = 0.35;

// The rooms as the library builds the fog from them: polygons' own order, index 0 on top. Every door cuts as a reveal, but only one
// that doorCarves passes.
function _fogParts() {
  const reach = gridSize * DOOR_SHARED_WALL_TOL;
  return { shapes: polygons, door: doorSizeForCell(doorCellForGrid(gridSize, gridMode), doorWidthPct, doorDepthPct), reach,
    opens: (room, door) => doorCarves(doorPoint(room, door), polygons, reach) };
}

function rebuildFogFromPolygons() { kit.fog.build(_fogParts()); }
// After a change to rooms alone (a fog pill, a drag, a door, a delete): only what it touched is painted again.
function rebuildFogChanged() { kit.fog.rebuild(_fogParts()); }

// ─── Shown ────────────────────────────────────────────────────────────────────
// The mask made again and put on the screen.
function rebuildFogEffect() {
  kit.fog.lay();
  if (!isPlayer) return;
  kit.tv.fog.lay({ look: fogTheme, doors: doorLights });
  fogDirty = true;
  scheduleRender();
}

// One frame of the players' fog.
function renderFog() {
  kit.tv.fog.draw({ look: fogTheme, base: fogBaseColor, tint: fogTintColor, strength: FOG_TINT_ALPHA, cover: fogCoverT, closing: fogCoverTo >= 1 });
}

// A map just opened on this screen: its mask, and on the DM's the whole of it.
function startFogOnMap() {
  kit.fog.clouds();
  rebuildFogEffect();
  if (!isPlayer) showFogLayer();
}
// A map's fog put up on the DM's screen, after rebuildFogEffect, and taken down. A hover's preview belongs to the one going.
function showFogLayer() {
  fogPreviewEnd();
  kit.fog.show();
}
function dropFogLayer() {
  fogPreviewEnd();
  kit.fog.hide();
}

// ⚠ BEFORE rebuildFogEffect, which replaces the state it keeps. The Player finds the change itself once the new mask lands, so changes
// in a row each run their own clock.
function startFogTransition() { if (isPlayer) kit.tv.fog.changes(); else kit.fog.fade(); }
// On a scene switch and a window close, or the outgoing map's fade ticks on.
function stopFogTransition() {
  kit.fog.fadeStop();
  if (isPlayer) kit.tv.fog.still();
}

// ─── Colour ───────────────────────────────────────────────────────────────────
// Derives base+tint from the raw picked colour and shows them.
function applyFogColor(pickedHex) {
  fogPickedHex = pickedHex;
  const { base, tint } = deriveFogColors(pickedHex);
  fogBaseColor = base;
  fogTintColor = tint;
  _fogLookChanged();
}

function applyFogTintAlpha(alpha) {
  FOG_TINT_ALPHA = alpha;
  _fogLookChanged();
}

// The DM's clouds take the colours here. The Player's frame reads them itself (renderFog), and only the ground round the map is
// the library's.
function _fogLookChanged() {
  kit.fog.look({ base: fogBaseColor, tint: fogTintColor, strength: FOG_TINT_ALPHA });
  if (isPlayer) fogDirty = true; else viewportDirty = true;
  scheduleRender();
}
