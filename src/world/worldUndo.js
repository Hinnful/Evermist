'use strict';
// worldUndo.js — the Campaign's Ctrl+Z and Claude's Campaign steps on it. A step opens with the whole Campaign as it
// stood and, once its action is over, keeps only what that action changed (worldUndoPlan.js): undo and redo touch
// those parts alone, so an edit made since, a notes line, a rename from the Notes tree or Claude's own change stays.

let _wuUndo = [], _wuRedo = [];

// ⚠ A STEP STAYS OPEN UNTIL ITS ACTION IS OVER, a drag's many moves included. Whatever changes the Campaign outside
// the DM's own steps seals it first (worldUndoSeal), or that change would be taken back with it.
function _wuState() {
  const pn = notesPlacesAll(), rn = notesRoadsAll(), out = { places: {}, roads: {}, scenes: {}, party: worldPartySnapshot() };
  for (const r of worldPlaceRecords()) out.places[r.uid] = worldPlaceUndoEntry(r, pn);
  for (const r of worldRoadRecords()) out.roads[r.uid] = worldRoadUndoEntry(r, rn);
  for (const s of allScenes) out.scenes[s.id] = { pos: s.worldPos ? { x: s.worldPos.x, y: s.worldPos.y } : null, group: sanitizeGroupName(s.group) };
  return out;
}

function _wuClose(step, now) {
  const d = wuDiff(step.before, now || _wuState());
  step.a = d ? d.a : wuEmpty();
  step.b = d ? d.b : wuEmpty();
  step.open = false;
}

function worldUndoSeal() {
  const top = _wuUndo[_wuUndo.length - 1];
  if (top && top.open) _wuClose(top);
}

function _wuTrim() { if (_wuUndo.length > 50) _wuUndo.shift(); }

function worldUndoPush() {
  const top = _wuUndo[_wuUndo.length - 1], step = { before: _wuState(), open: true };
  if (top && top.open) { _wuClose(top, step.before); top.sealedBy = step; }
  _wuUndo.push(step);
  _wuTrim();
  _wuRedo = [];
}

// The newest step taken back unused. One that closed the step before it opens that one again, so the two are one
// step.
function worldUndoDropLast() {
  const gone = _wuUndo.pop(), top = _wuUndo[_wuUndo.length - 1];
  if (gone && top && top.sealedBy === gone) { top.open = true; delete top.a; delete top.b; }
  if (top) delete top.sealedBy;
}

// A delete's Trash entries (sceneTrash.putItems' list) on `step`, else the newest: taking the step back drops their
// rows, redoing it puts them back.
function worldUndoTrash(items, step) {
  const s = step || _wuUndo[_wuUndo.length - 1];
  if (s) s.trash = items;
}

function _wuTrashRows(step, back) {
  if (!step.trash) return;
  (back ? sceneTrash.dropItems(step.trash.map(x => x.kind + ':' + x.key)) : sceneTrash.putItems(step.trash, Date.now()))
    .catch(err => uiSaveFailed('trash', err));
}

function worldUndoClear() { _wuUndo = []; _wuRedo = []; }

// One side of a step written over the Campaign. A place that goes leaves its notes on the other side.
function _wuApply(step, toA) {
  const t = toA ? step.a : step.b, other = toA ? step.b : step.a;
  const plan = wuPlan(t, _wuState());
  worldPlacesUndoApply(plan, (uid, notes) => { if (other.places[uid]) other.places[uid].notes = notes; });
  worldRoadsUndoApply(plan);
  for (const s of plan.scenes) worldSceneSet(s.id, s.patch);
  if (plan.party !== undefined) worldPartyRestore(plan.party);
}

function worldUndoStep(from, to, toA) {
  worldUndoSeal();
  const spent = s => (s.maps ? s.maps.used() : wuIsEmpty(s.a));
  while (from.length && spent(from[from.length - 1])) from.pop();
  if (!from.length) return;
  notesPanelSettle();   // as deleteGroup: or the Notes field writes a group the step takes away back
  const step = from.pop();
  if (step.maps) { step.maps(); return; }   // it comes back with its notes and rooms, and Delete takes it again
  _wuApply(step, toA);
  _wuTrashRows(step, toA);
  to.push(step);
  // As a room's undo: a place or road that survived stays picked at its level, only the indices go.
  if (selectedPolygonId == null || !activeShapeList().some(s => s.id === selectedPolygonId)) clearShapeSelection();
  else { selectedVertexIndex = -1; selectedHoleIndex = -1; holeEditMode = false; }
  worldMapRefresh();
}

function worldUndo() { worldUndoStep(_wuUndo, _wuRedo, true); }
function worldRedo() { worldUndoStep(_wuRedo, _wuUndo, false); }

// The gesture's own step taken back as if it was never made (undoDropStep).
function worldUndoCancel() {
  worldUndoSeal();
  const step = _wuUndo.pop();
  if (step) _wuApply(step, true);
}

// Maps moved to the Trash are a step too: `undo` brings them back, undo.used() says they are back already.
function worldUndoMaps(undo) {
  worldUndoSeal();
  _wuUndo.push({ maps: undo, a: wuEmpty(), b: wuEmpty(), open: false });
  _wuTrim();
  _wuRedo = [];
}

// The newest step as a way back for the Notes tree, which deleted a group or a road.
function worldUndoTop() {
  worldUndoSeal();
  const step = _wuUndo[_wuUndo.length - 1];
  return Object.assign(() => { worldStepRevert(step); if (worldMapOpen) worldMapRefresh(); }, { used: () => !_wuUndo.includes(step) });
}

// ─── Claude's steps ──────────────────────────────────────────────────────────
// A change of Claude's goes on the DM's Ctrl+Z as one step, as undoOutsideChange does for a map (undo.js).

function worldStepBegin() {
  worldUndoSeal();
  return _wuState();
}

// The step from `before` to now, on the DM's history, or null when nothing changed. `skip` names maps Claude
// just made, whose spots are theirs and not the Campaign's to take back.
function worldStepEnd(before, skip) {
  for (const id of skip || []) delete before.scenes[id];
  const d = wuDiff(before, _wuState());
  if (!d) return null;
  const step = { a: d.a, b: d.b, open: false };
  worldUndoSeal();
  _wuUndo.push(step);
  _wuTrim();
  _wuRedo = [];
  return step;
}

// Whether what a step touched stands otherwise now: the DM edited it since, or took the step back.
function worldStepChanged(step) {
  worldUndoSeal();
  return !!step && wuChanged(step.b, _wuState());
}

function worldStepRevert(step) {
  if (!step) return;
  worldUndoSeal();
  _wuApply(step, true);
  _wuTrashRows(step, true);
  _wuUndo = _wuUndo.filter(s => s !== step);
  _wuRedo = _wuRedo.filter(s => s !== step);
  if (worldMapOpen && selectedPolygonId != null && !activeShapeList().some(s => s.id === selectedPolygonId)) clearShapeSelection();
}
