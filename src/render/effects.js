'use strict';
// effects.js — map effects: the `effects` array's model. The array and its id counter live in state.js beside `polygons`; how one is
// drawn is the library's (kit/map/effects.js).

// AN EFFECT IS A POLYGON: the same record as a room, carrying a `material` where a room carries a
// fog `mode`. That is what lets the Select tool, vertex and edge dragging, corner rounding and
// Delete serve both from one set of paths in tools.js.
//
// What crosses to the Player is that record, never pixels — the Player paints the same fire from
// the same material name.

// Called by tools.js when a shape is committed in Effects mode. Takes the SAME vertex list a room
// would have been built from. A placed size passes its `preset` (presetGeometry.js), an additive field.
function addEffect(vertices, preset) {
  pushUndo();
  const id = nextEffectId++;
  const mat = EFFECT_MATERIALS[currentMaterial] ? currentMaterial : 'fire';
  const e = { id, vertices, material: mat, cornerRadius: 0, ...(preset ? { preset } : {}) };
  effects.push(e);
  effectsChanged();
  // Rides the Auto/Manual sync gate exactly as a fog reveal does. scheduleAutoSync sends fog and
  // effects together, so the two never disagree about when the Player updates.
  if (!isPlayer) { scheduleAutoSync(); scheduleAutoSave(); }
  return e;
}

// Replace the whole list — a scene load, an undo, or a Player receiving a push.
function setEffects(list) {
  effects = (list || []).map(copyShapeRings);
  effectsChanged();
}

function clearEffects() {
  if (!effects.length) return;
  effects = [];
  effectsChanged();
}

// Every change to the list ends here: the library draws it, and the grid lit along the edges (grid.js) is drawn again with it.
// ⚠ AND ASKS FOR THE FRAME: the fire rides the ticker, but the grid paints only inside doRender.
function effectsChanged() {
  kit.effects.show(effects);
  gridDirty = true;
  scheduleRender();
}
