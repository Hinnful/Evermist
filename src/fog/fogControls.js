'use strict';
// fogControls.js — the door's two sizes, each a percent of one grid square: how wide it is and how far it reaches either side of the wall.
// A preference the DM sets once, so it is kept on this computer and never in a scene or a backup. The theme itself is fog.js
// (setFogTheme) and mapSettingsPane.js.

const DOOR_SIZE = { min: 0, max: 300 };

// `which`: 'width' or 'depth'. In two maps every column takes it (paneRuntime.js) and this window redraws no fog of its own.
function doorSizeSet(which, pct) {
  if (which === 'width') doorWidthPct = pct; else doorDepthPct = pct;
  if (paneBroadcast('door-size', { which, pct })) return;
  try { localStorage.setItem(DOOR_SIZE_KEY, doorWidthPct + ',' + doorDepthPct); } catch (_) {}
  rebuildFogFromPolygons();
  rebuildFogEffect();
  fogDirty = true;
  scheduleRender();
  scheduleAutoSync();
}

// A garbage entry is skipped, leaving the defaults.
function initFogControls() {
  try {
    const [width, depth] = String(localStorage.getItem(DOOR_SIZE_KEY) || '').split(',').map(v => kit.number(v, DOOR_SIZE));
    if (width != null) doorWidthPct = width;
    if (depth != null) doorDepthPct = depth;
  } catch (_) {}
}

// The Door tool's row. ⚠ BOTH NUMBERS ARE A PERCENT OF ONE GRID SQUARE, NOT PIXELS, and each field carries its own %: a suffix after the
// pair reads as pixels, and a DM who types their grid size here gets a door that overhangs every grid line. The square's size stands
// after them because it is what the percentages are of: a scene whose grid was never fitted reads 70 px and gives itself away.
function doorRowParts() {
  return kit.toolGroup([
    kit.toolNumber({ name: 'door-width-num', pre: 'W', unit: '%', value: doorWidthPct, title: 'Door width, as a percent of one grid square', act: 'door', at: 'width' }),
    kit.toolNumber({ name: 'door-depth-num', pre: 'D', unit: '%', value: doorDepthPct, title: 'How far a door reaches either side of the wall, as a percent of one grid square', act: 'door', at: 'depth' }),
    kit.note(['of ', kit.words(String(Math.round(gridSize))), ' px cell'], { kind: 'line' }),
  ], { apart: true });
}
const doorRowActs = {
  door(which, { value }) {
    const was = which === 'width' ? doorWidthPct : doorDepthPct, now = kit.number(value, DOOR_SIZE);
    if (now !== null && now !== was) doorSizeSet(which, now);
    kit.set('door-' + which + '-num', { value: now === null ? was : now });
  },
};
