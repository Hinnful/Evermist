'use strict';

// ─── Undo/Redo state ─────────────────────────────────────────────────────────
let undoStack = [];
let redoStack = [];
const UNDO_MAX_BYTES = 120 * 1024 * 1024; // ~8 entries on a 10k×6k map, undo+redo together

// ─── Undo/Redo ────────────────────────────────────────────────────────────────

function cloneCanvas(src) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}

function _undoBytes(e) { return e.baseFog ? e.baseFog.width * e.baseFog.height * 4 : 0; }

// Pure eviction: trims oldest entries until the footprint is within maxBytes, always keeping one.
function evictUndoStack(stack, maxBytes) {
  while (stack.length > 1 &&
         stack.reduce((s, e) => s + _undoBytes(e), 0) > maxBytes) {
    stack.shift();
  }
  return stack;
}

// ⚠ UNDO_MAX_BYTES is the budget for BOTH stacks together. Redo is trimmed first, since it is only
// non-empty after an undo. Capping the two independently lets the pair reach twice the budget.
function evictUndoPair(undo, redo, maxBytes) {
  const bytes = s => s.reduce((t, e) => t + _undoBytes(e), 0);
  // length > 1, the same floor evictUndoStack keeps: redo() checks the length, then pushes
  // and evicts before popping, so a stack this can empty would pop undefined.
  while (redo.length > 1 && bytes(undo) + bytes(redo) > maxBytes) redo.shift();
  evictUndoStack(undo, maxBytes - bytes(redo));
  return { undo, redo };
}

// ⚠ UIDS FIRST, ON THE LIVE LIST: a room is otherwise given its uid by the first autosave, so a step taken before it
// would bring the room back with none, the next save would mint another, and every note mention of it would go dead.
function undoShapesCopy(list) {
  esAssignUids(list);
  return list.map(copyShapeRings);
}

function _undoSnapshot() {
  return {
    baseFog: cloneCanvas(baseFogCanvas),
    polygons: undoShapesCopy(polygons),
    nextPolygonId,
    // Effects ride the same history, so one Ctrl+Z means the same thing in either mode.
    // ⚠ copyShapeRings copies every ring: an aliased hole is edited out from under this entry.
    effects: undoShapesCopy(effects),
    nextEffectId,
    lights: lightsSceneFields(),
  };
}

function pushUndo() {
  if (worldMapOpen) { worldUndoPush(); return; }
  if (!baseFogCanvas) return;
  fogEditedSinceSave = true;
  undoStack.push(_undoSnapshot());
  redoStack = [];
  evictUndoPair(undoStack, redoStack, UNDO_MAX_BYTES);
}

// ─── Grid and fog colour ──────────────────────────────────────────────────────
// They ride the same history as light entries. The first change after a pause pushes the
// settings as they stood before it, and the rest of that drag or scrub joins the same step.
const UNDO_SETTINGS_GAP_MS = 800;
let _undoSettings = null, _undoSettingsAt = 0, _undoApplying = false;

function _undoCaptureSettings() {
  // Room names are every map's and both columns', so a column's step leaves them.
  return { grid: captureGridConfig(), fogTheme, time: timeOfDayId, weather: weatherId, names: isPane ? null : showRoomLabels };
}

function clearUndo() {
  undoStack = []; redoStack = [];
  _undoSettings = _undoCaptureSettings();
  _undoSettingsAt = 0;
}

// Time of day, weather and Room names change in one press: a step of its own, taken before it.
function undoSettingsPush() {
  if (_undoApplying || isPlayer) return;
  undoStack.push({ settings: _undoCaptureSettings() });
  redoStack = [];
  evictUndoPair(undoStack, redoStack, UNDO_MAX_BYTES);
}

function noteSettingsChange() {
  if (_undoApplying || isPlayer) return;
  const now = Date.now();
  if (_undoSettings && now - _undoSettingsAt > UNDO_SETTINGS_GAP_MS) {
    const { time, weather, names } = _undoCaptureSettings();   // these keep steps of their own
    undoStack.push({ settings: { ..._undoSettings, time, weather, names } });
    redoStack = [];
    evictUndoPair(undoStack, redoStack, UNDO_MAX_BYTES);
  }
  _undoSettingsAt = now;
  _undoSettings = _undoCaptureSettings();
}

function _undoApplySettings(s) {
  _undoApplying = true;
  try {
    applyGridConfig(s.grid);
    commitGridChange();
    setFogTheme(s.fogTheme, true);
    if (s.time !== timeOfDayId) applyTimeOfDayChoice(s.time);
    if (s.weather !== weatherId) applyWeatherChoice(s.weather);
    if (s.names !== null && s.names !== showRoomLabels) toggleRoomLabels();
    if (typeof refreshGridControlUI === 'function') refreshGridControlUI();
  } finally { _undoApplying = false; }
  _undoSettings = s;
  _undoSettingsAt = 0;
}

// A change the DM's hands did not make (Claude's, on the open scene), as steps the DM's Ctrl+Z takes back:
// a snapshot for rooms, effects, lights and fog, a settings entry for the grid and the fog colour.
// `apply` runs with the settings tracker paused, so the grid's own commit does not count it twice.
function undoOutsideChange(shapes, settings, apply) {
  if (settings) undoStack.push({ settings: _undoCaptureSettings() });
  if (shapes && baseFogCanvas) undoStack.push(_undoSnapshot());
  if (shapes || settings) { redoStack = []; evictUndoPair(undoStack, redoStack, UNDO_MAX_BYTES); }
  _undoApplying = true;
  try { apply(); } finally { _undoApplying = false; }
  if (settings) { _undoSettings = _undoCaptureSettings(); _undoSettingsAt = 0; }
}

function restoreState(snapshot) {
  if (snapshot.settings) { _undoApplySettings(snapshot.settings); return; }
  fogEditedSinceSave = true;
  baseFogCanvas = cloneCanvas(snapshot.baseFog);
  baseFogCtx = baseFogCanvas.getContext('2d', FOG_CTX_OPTS);
  polygons = snapshot.polygons.map(copyShapeRings);
  nextPolygonId = snapshot.nextPolygonId;
  // Snapshots taken before effects existed carry neither field, so an undo across that point
  // must leave the live ones alone rather than emptying them.
  if (snapshot.effects) {
    setEffects(snapshot.effects);
    nextEffectId = snapshot.nextEffectId || nextEffectId;
  }
  // Snapshots from before lights carry none, so an undo across that point leaves them alone.
  if (snapshot.lights) restoreLights(snapshot.lights);
  // Keep the selection when the shape survived the undo, or the room card slams shut on every
  // Ctrl+Z. Only a shape missing from the restored set clears it, checked against the list the
  // placement mode names.
  if (selectedPolygonId == null || !activeShapeList().some(s => s.id === selectedPolygonId)) {
    selectedPolygonId = null;
  }
  // ⚠ EDIT MODE SURVIVES, only the indices go - ring counts differ across a snapshot, but dropping
  // the level too costs a double-click back on every Ctrl+Z mid-reshape.
  selectedVertexIndex = -1;
  selectedHoleIndex = -1;
  // ⚠ WITH THE HOLE INDEX, or the level below outlives the hole it named and hides the corners
  // of every ring that is left.
  holeEditMode = false;
  if (selectedPolygonId == null) leaveShapeEditMode();
  activePolygon = null;
  rebuildFogFromPolygons();
  rebuildFogEffect();
  fogDirty = true;
  scheduleRender();
  scheduleAutoSync(true);   // carries fog and effects together, on the Auto/Manual gate
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
}

// A dead key and a broken key look identical, and both stacks empty legitimately - a scene
// switch clears them, eviction caps them - so say so rather than nothing.
let _undoHintTimer = null;
function undoHint(msg) {
  const el = document.getElementById('key-hint');
  if (!el) return;
  el.querySelector('.m').textContent = t(msg);
  showToast(el, () => el.classList.add('on'));
  clearTimeout(_undoHintTimer);
  _undoHintTimer = setTimeout(() => hideToast(el, () => el.classList.remove('on')), 1400);
}

// The opposite stack takes the present in the same kind as the entry being left, and the hint
// says the step happened: a note or a grid colour can change with nothing on screen showing it.
function _undoStep(from, to, done) {
  const entry = from.pop();
  to.push(entry.settings ? { settings: _undoCaptureSettings() } : _undoSnapshot());
  evictUndoPair(undoStack, redoStack, UNDO_MAX_BYTES);
  restoreState(entry);
  undoHint(done);
}

// ⚠ NO MAP OPEN, NO STEP: mid-switch the stacks still hold the outgoing map's fog, and it would land on the new one.
function undo() {
  if (!currentScene) return;
  if (!undoStack.length) { undoHint('Nothing to undo'); return; }
  _undoStep(undoStack, redoStack, 'Undone');
}

// The newest step taken back as if it was never made: no hint, nothing to redo (a drag Esc cancelled).
function undoDropStep() {
  if (worldMapOpen) { worldUndoCancel(); return; }
  if (undoStack.length) restoreState(undoStack.pop());
}

function redo() {
  if (!currentScene) return;
  if (!redoStack.length) { undoHint('Nothing to redo'); return; }
  _undoStep(redoStack, undoStack, 'Redone');
}

// ─── Node.js export guard (unit tests only) ──────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { evictUndoStack, evictUndoPair, undoShapesCopy };
}
