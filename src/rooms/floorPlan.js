'use strict';

// floorPlan.js — turning a Dungeon Alchemist floor plan into this scene's rooms.
//
// The geometry is vttPlan.js, pure and tested. This file is the app side: finding the plan on
// disk, storing it on the scene, asking the DM once, and rewriting the polygon set. Rules live in
// the `floor-plan` skill.
//
// ELECTRON ONLY: finding the sibling file needs the preload bridge, so bare file:// finds no plan.
// It degrades to silence rather than an error.

// ─── Finding the plan ─────────────────────────────────────────────────────────

// The dropped map's own path, then its sibling, as { name, text }. getPathForFile must be called in the
// preload — Electron 32 removed File.path, and the renderer cannot reach webUtils.
async function findPlanForFile(file) {
  try {
    const api = window.electronAPI;
    if (!api || !api.findFloorPlan || !api.getPathForFile) return null;
    const mapPath = api.getPathForFile(file);
    if (!mapPath) return null;
    const found = await api.findFloorPlan(mapPath);
    return found && found.text ? { name: found.name || null, text: found.text } : null;
  } catch (_) {
    return null;
  }
}

// Reads a plan's text and derives it. ⚠ A truncated file must behave EXACTLY like no plan, and
// throw nothing into the import path, where an unhandled rejection strands the progress overlay.
// ⚠ ONE PARSE PER PLAN: the last answer is kept for its text, since a scene switch, an L press and every frame of a
// light or effect drag (the dock's "N rooms, M lights") ask again, and a big plan takes most of a second. Every
// caller only reads what it gets; one that wrote into it would change the next caller's plan.
let _fpLast = { text: null, parsed: null, derived: null, compact: null };
function _fpRead(planText) {
  if (_fpLast.text === planText) return _fpLast;
  let parsed = null;
  try { parsed = JSON.parse(planText); } catch (_) { parsed = null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    _fpLast = { text: planText, parsed: null, derived: null, compact: planText };
    return _fpLast;
  }
  const compact = vttCompactPlanText(planText, parsed);
  // Only the compact plan is kept in memory; it parses again just once, and only where an image was dropped.
  _fpLast = { text: planText, parsed: compact === planText ? parsed : JSON.parse(compact), derived: _derivePlan(parsed), compact };
  return _fpLast;
}

function describePlan(planText) {
  if (typeof planText !== 'string' || !planText.trim()) return null;
  return _fpRead(planText).derived;
}

// The parsed plan, from the same one parse: what planLights reads. Null where there is none.
function storedPlanObject(planText) {
  if (typeof planText !== 'string' || !planText.trim()) return null;
  return _fpRead(planText).parsed;
}

// The text as it is stored: without the image a Universal VTT file embeds (vttCompactPlanText). The cache moves to
// the compact text, so the stored plan is not parsed again.
function compactPlanText(planText) {
  if (typeof planText !== 'string' || !planText.trim()) return planText;
  const e = _fpRead(planText);
  if (e.compact !== planText) _fpLast = { ...e, text: e.compact };
  return e.compact;
}

function _derivePlan(parsed) {
  try {
    const derived = vttDerivePlan(parsed);
    // Nothing to draw is not an offer. Callers must never ask about zero rooms.
    if (!derived || !derived.rooms.length) return null;
    return derived;
  } catch (err) {
    console.warn('[floorPlan] deriving rooms failed', err);
    return null;
  }
}

// Drives the Draw Rooms button's enabled state.
function hasFloorPlan() {
  return floorPlanRoomCount() > 0;
}

function floorPlanRoomCount() {
  const derived = currentScene && currentScene.floorPlan ? describePlan(currentScene.floorPlan) : null;
  return derived ? derived.rooms.length : 0;
}

// ─── Drawing the rooms ────────────────────────────────────────────────────────

// The doors this plan implies, against the rooms applyPlanToScene is about to draw. ONE source, so
// the count the DM is promised is the count that lands. No grid means no cells to snap to, and the
// rooms still draw.
function planDoorsFor(derived) {
  return _planDoorsOn(derived, mapWidth, captureGridConfig());
}

// The same on a map `mapW` wide with grid `grid` (captureGridConfig's shape), open or not.
function _planDoorsOn(derived, mapW, grid) {
  if (!derived || !derived.rooms.length || !(grid.cellSize > 0)) return [];
  const rooms = vttRoomRecords(vttScaleRooms(derived.rooms, mapW, derived.srcW),
                               vttScaleRooms(derived.boundaries, mapW, derived.srcW));
  const portals = vttScaleRooms([derived.portals || []], mapW, derived.srcW)[0];
  return planDoorPlacements(rooms, portals, doorCellForGrid(grid.cellSize, grid.mode), grid.offsetX, grid.offsetY,
                            grid.mode === 'square');
}

// The rooms Draw Rooms makes on a map `mapW` wide with grid `grid`, doors placed, open or not.
function planPolygons(derived, mapW, grid) {
  // ⚠ THE KERNEL'S COORDINATES ARE IN THE EXPORT'S PIXEL SPACE, NOT THIS MAP'S. vttPlan.js has no
  // map-width term, so a map shrunk at import gets every room too large.
  const rooms = vttScaleRooms(derived.rooms, mapW, derived.srcW);
  // Numbered from 1 in the kernel's spatial order, so the names read down the map. Same shape the
  // drawing tools produce, or the card and the fog rebuild would not recognise them.
  const polys = rooms.map((verts, i) => ({
    id: i + 1,
    vertices: verts.map(v => ({ x: v.x, y: v.y })),
    // A freshly prepped map starts hidden. Rooms get revealed at the table, not now.
    mode: 'shroud',
    cornerRadius: 0,
    name: t('Room {n}', { n: i + 1 }),
  }));
  // A building standing inside a room is cut out of it, or revealing the room reveals the building.
  vttRoomHoles(derived.rooms, derived.boundaries).forEach((hs, i) => {
    if (hs.length) polys[i].holes = vttScaleRooms(hs, mapW, derived.srcW);
  });
  for (const p of _planDoorsOn(derived, mapW, grid)) {
    const poly = polys[p.roomIndex];
    if (poly) poly.doors = (poly.doors || []).concat([p.door]);
  }
  return polys;
}

function applyPlanToScene(derived) {
  if (!derived || !derived.rooms.length) return;
  pushUndo();
  // Wipe-and-rebuild can delete the selected room, leaving selectedPolygonId on a dead id and the
  // card open on a ghost. Every wholesale polygon rewrite nulls both first.
  activePolygon = null;
  clearShapeSelection();

  polygons = planPolygons(derived, mapWidth, captureGridConfig());
  nextPolygonId = polygons.length + 1;

  rebuildFogFromPolygons();
  rebuildFogEffect();
  fogDirty = true;
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
  // The press lands in the dock, so no map mousemove paints the new outlines and labels.
  drawCursor(lastScreenX, lastScreenY);
  scheduleRender();
  scheduleAutoSync();
  doAutoSave();
}

// ─── Grid size from the plan ──────────────────────────────────────────────────

// The grid the control can actually hold: #grid-size is a 10–400 range, and a value outside it
// leaves the slider and the global disagreeing.
const FP_GRID_MIN = 10;
const FP_GRID_MAX = 400;

// The cell size this plan implies for the loaded map: PIXELS ACROSS DIVIDED BY SQUARES ACROSS,
// which self-corrects a resolution mismatch. ⚠ Reading pixels_per_grid straight off the file hands
// back the untouched export's number and puts the grid out of step. That field is only the
// fallback for a file omitting map_size; null where neither is usable.
function planGridSize(planText, mapW) {
  const derived = describePlan(planText);
  if (!derived) return null;
  const w = Number(mapW);
  const raw = (derived.squaresX > 0 && isFinite(w) && w > 0)
    ? w / derived.squaresX
    : derived.gridPx;
  if (!isFinite(raw) || raw <= 0) return null;
  return Math.max(FP_GRID_MIN, Math.min(FP_GRID_MAX, Math.round(raw)));
}

// ⚠ IMPORT PATH ONLY, and SIZE ONLY. Draw Rooms runs applyPlanToScene on the same plan later and a
// hand-tuned grid must survive that; offset stays a manual nudge, since a correctly-sized grid can
// still land out of phase on a plan with a non-zero origin.
function applyPlanGridSize() {
  if (!currentScene) return null;
  const size = planGridSize(currentScene.floorPlan, mapWidth);
  if (size == null || size === gridSize) return null;
  // Through applyGridConfig so the slider, the number chip and the control panel's own fill all
  // move with the global; writing gridSize alone leaves the UI reading the old number.
  applyGridConfig({ ...captureGridConfig(), cellSize: size });
  commitGridChange();
  // Committed now rather than left on the 5s debounce: this is the one grid change the DM did
  // not make, and losing it to a close-during-import would look like the feature never ran.
  doAutoSave();
  return size;
}

// ─── The offer ────────────────────────────────────────────────────────────────

// The " with 4 doors" tail, or nothing at all. A plan whose openings are all windows and outside
// doors says nothing about doors, rather than promising zero of them.
function _fpDoorTail(derived) {
  const n = planDoorsFor(derived).length;
  return n ? ' ' + t.plural(n, 'with {n} door', 'with {n} doors') : '';
}

// Draws, asking first ONLY where rooms already exist, because that is a delete the DM did not come
// here for. A confirmation for what was explicitly asked is noise.
function applyPlanWithGuard(derived) {
  if (!derived || !derived.rooms.length) return;
  const existing = Array.isArray(polygons) ? roomHeads(polygons).length : 0;
  if (!existing) { applyPlanToScene(derived); return; }
  confirmDialog({
    title: 'Replace existing rooms?',
    message: t('This map has {rooms} drawn. Importing the floor plan removes them and draws {fresh}{doors}.', {
      rooms: t.plural(existing, '{n} room', '{n} rooms'),
      fresh: t.plural(derived.rooms.length, '{n} new one', '{n} new ones'),
      doors: _fpDoorTail(derived),
    }),
    confirmLabel: 'Replace them',
    cancelLabel: 'Keep them',
    danger: true,
    onConfirm: () => applyPlanToScene(derived),
  });
}

// ⚠ NOT A DIALOG. An import is good news, not a question, and a modal here blocks panning the map
// it is talking about. One CTA, one close, no backdrop, and no open-wall report.
let _fpNoticeRoot = null;

function _fpBuildNotice() {
  if (_fpNoticeRoot) return;
  const root = toastEl('fp-notice', 'plan');
  root.querySelector('.m').id = 'fp-notice-msg';
  root.insertAdjacentHTML('beforeend',
    uiButtonHtml({ kind: 'accent', label: 'Draw them', attrs: { id: 'fp-notice-cta' } }) +
    uiButtonHtml({ kind: 'icon', icon: 'x', title: 'Dismiss', attrs: { id: 'fp-notice-x', 'aria-label': 'Dismiss' } }));
  _fpNoticeRoot = root;
  document.getElementById('fp-notice-x').addEventListener('click', hideFloorPlanNotice);
  // A keystroke must not reach the global map shortcuts.
  root.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); hideFloorPlanNotice(); }
  });
}

function hideFloorPlanNotice() {
  hideToast(_fpNoticeRoot);
}

function showFloorPlanNotice(sceneName, derived) {
  if (!derived || !derived.rooms.length) return;
  _fpBuildNotice();
  document.getElementById('fp-notice-msg').textContent =
    t(sceneName ? '{name} has a floor plan with {rooms}{doors}' : 'This map has a floor plan with {rooms}{doors}', {
      rooms: t.plural(derived.rooms.length, '{n} room', '{n} rooms'), name: sceneName,
      doors: (n => n ? ' ' + t.plural(n, 'and {n} door', 'and {n} doors') : '')(planDoorsFor(derived).length),
    });
  document.getElementById('fp-notice-cta').onclick = () => {
    hideFloorPlanNotice();
    applyPlanWithGuard(derived);
  };
  showToast(_fpNoticeRoot);
}

// The stored plan for the current scene, offered rather than drawn. Used by the post-import
// path and by a lone .dd2vtt drop; the Fog tab button draws instead of offering.
function offerStoredFloorPlan() {
  if (!currentScene) return;
  const derived = describePlan(currentScene.floorPlan);
  if (!derived) return;
  showFloorPlanNotice(currentScene.name, derived);
}

// A scene added on the world map was never open, so its plan waits for the first open: the grid size
// from the plan, then the offer. The flag clears with the save.
function takePlanOffer() {
  if (!currentScene || !currentScene.planOfferPending) return;
  delete currentScene.planOfferPending;
  if (applyPlanGridSize() == null) doAutoSave();
  if (!isPane) offerStoredFloorPlan();
}

// What the Fog tab button does: draw, with the replacement guard if rooms are there.
function drawStoredFloorPlan() {
  if (!currentScene) return;
  const derived = describePlan(currentScene.floorPlan);
  if (!derived) return;
  hideFloorPlanNotice();
  applyPlanWithGuard(derived);
}

// Stores a plan dropped on its own against the open scene, for the case where the two
// files got separated. `name` is its file's, for the card. Returns true if it was kept.
async function attachPlanText(planText, name) {
  if (!currentScene) return false;
  if (!describePlan(planText)) return false;
  currentScene.floorPlan = compactPlanText(planText);
  currentScene.floorPlanName = name || null;
  doAutoSave();
  refreshFloorPlanUI();
  return true;
}

// The card's trash, after it asked: the plan leaves the scene, and the rooms and lights it drew stay.
// Null, never a deleted key, so the save overwrites the stored plan.
function removeFloorPlan() {
  if (!currentScene) return;
  currentScene.floorPlan = null;
  currentScene.floorPlanName = null;
  currentScene.planOfferPending = false;
  doAutoSave();
  refreshFloorPlanUI();
}

// The load row: a plan picked by hand, offered the way a dropped one is.
async function loadPlanFile(file) {
  if (!currentScene || !file) return;
  if (await file.text().then(text => attachPlanText(text, file.name), () => false)) { offerStoredFloorPlan(); return; }
  messageDialog({ title: 'That file is not a floor plan',
                  message: 'This file is not a floor plan Evermist can read. Nothing was changed.' });
}

// ─── The Fog tab button ───────────────────────────────────────────────────────

// Called on every scene switch. Static label, enabled only where this scene has a plan, like every
// other .cp-btn. It also clears the notice, because an offer about the previous scene must not
// outlive it.
function refreshFloorPlanUI() {
  hideFloorPlanNotice();
  // A plan stored before plans were kept compact loses its image here, and the next save stores it so.
  if (currentScene && currentScene.floorPlan) currentScene.floorPlan = compactPlanText(currentScene.floorPlan);
  const btn = document.getElementById('btn-floorplan');
  if (!btn) return;
  uiDisable(btn, !hasFloorPlan() && 'The floor plan has no rooms');
  uiDisable(document.getElementById('cp-src-plan'), !currentScene && 'Open a map first');
  refreshRoomsControlUI();
  refreshLightsControlUI();
}
