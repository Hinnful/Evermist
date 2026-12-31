'use strict';
// lights.js — a scene's lights: polygons the DM draws or seeds from the floor plan. The soft outline round their union is the
// library's (kit/map/lightGlow.js), the same on both screens; the Player is sent the outlines.

// ─── The lights ───────────────────────────────────────────────────────────────

// The light the Select tool holds, in Effects mode.
function selectedLightShape() {
  return placeMode === 'effects' && selectedPolygonId != null
    ? lightShapes.find(l => l.id === selectedPolygonId) || null : null;
}

// The tone of what is about to be drawn, as a mark takes it.
function effectPreviewEdge() { return currentMaterial === 'light' ? 'light' : kit.effects.tone(currentMaterial); }

// ⚠ NOT `flattenRing`: fogGeometry.js owns that name and returns points, which made every outline NaN.
function _flatPoints(pts) {
  const out = new Array(pts.length * 2);
  pts.forEach((v, i) => { out[i * 2] = Math.round(v.x * 10) / 10; out[i * 2 + 1] = Math.round(v.y * 10) / 10; });
  return out;
}

// One light's rings, corners and curves resolved the way an effect's are, as flat lists.
function _lightRings(shape) {
  const out = [];
  let offset = 0;
  for (const ring of polyRings(shape)) {
    const pts = roundEffectRing(ring, shape.cornerRadius || 0, shape.cornerRadii || null, offset, shape.handles);
    out.push(_flatPoints(pts));
    offset += ring.length;
  }
  return out;
}

function _liveLightPolys() {
  if (lightsHidden) return [];
  return lightShapes.filter(l => l.vertices && l.vertices.length >= 3).map(_lightRings);
}

// Every change to the lights ends here. The caller owns the Player push and the save.
function lightsChanged() {
  if (!isPlayer) lightPolys = _liveLightPolys();
  kit.lights.show(lightPolys);
  cursorDirty = true;   // the editing outlines are on the overlay canvas
  gridDirty = true;     // the grid's relight along the edge (grid.js)
  if (typeof scheduleRender === 'function') scheduleRender();
  mapSettingsDraw();
}

function setLightShapes(list) {
  lightShapes = (list || []).map(copyShapeRings);
  lightsChanged();
}

// The scene's light fields, read with a default so a scene saved before lights opens with none.
function loadSceneLights(scene) {
  lightsHidden = !!scene.lightsHidden;
  lightShapes = (Array.isArray(scene.lightShapes) ? scene.lightShapes : [])
    .filter(l => l && Array.isArray(l.vertices)).map(copyShapeRings);
  // A light shares its id space with the fires, and scenes saved before they shared it can collide.
  const taken = new Set(effects.map(e => e.id));
  for (const l of lightShapes) {
    if (l.id == null || taken.has(l.id)) l.id = nextEffectId++;
    taken.add(l.id);
  }
  nextEffectId = Math.max(nextEffectId, ...lightShapes.map(l => l.id + 1));
  lightsChanged();
}

function lightsSceneFields() {
  return { lightsHidden, lightShapes: lightShapes.map(copyShapeRings) };
}

// An undo entry's lights, applied.
function restoreLights(s) {
  lightsHidden = s.lightsHidden;
  setLightShapes(s.lightShapes);
  updateContextPanels();
}

// The Player: the outlines it is sent. An empty list is meaningful, so only undefined is ignored.
function setLightPolys(list) {
  lightPolys = Array.isArray(list) ? list : [];
  kit.lights.show(lightPolys);
  gridDirty = true;
  scheduleRender();
}

// A hand-drawn light, from the shape tools and the Light preset, which passes its `preset` as addEffect does.
function addLightShape(vertices, preset) {
  pushUndo();
  const id = nextEffectId++;
  const l = { id, vertices, cornerRadius: 0, light: true, ...(preset ? { preset } : {}) };
  lightShapes.push(l);
  lightsHidden = false;   // a light drawn while they are hidden would be invisible
  lightsChanged();
  scheduleAutoSync();
  return l;
}

// One edit: undo first, then the change, the Player and the save.
function editLights(change) {
  pushUndo();
  change();
  lightsChanged();
  scheduleAutoSync();
}

function toggleLightsHidden() {
  editLights(() => { lightsHidden = !lightsHidden; });
}

// ─── From the floor plan ──────────────────────────────────────────────────────

function planLightCount() {
  // The parsed plan floorPlan.js keeps, never the text: a drag asks on every frame.
  const plan = currentScene && currentScene.floorPlan ? storedPlanObject(currentScene.floorPlan) : null;
  return plan ? planLights(plan, mapWidth).length : 0;
}

// One shape per light in the file, each as lightShapeFor works it out from the plan's rooms. The
// shapes are the DM's from then on: nothing follows the plan afterwards.
function applyPlanLights() {
  const shapes = planLightShapes(currentScene.floorPlan, mapWidth, nextEffectId);
  if (!shapes.length) return;
  editLights(() => {
    lightShapes = shapes;
    nextEffectId += shapes.length;
    clearShapeSelection();
  });
  doAutoSave();
}

// The light shapes a plan draws on a map `mapW` wide, ids from `firstId`, open or not.
function planLightShapes(planText, mapW, firstId) {
  const lights = planLights(storedPlanObject(planText), mapW);
  if (!lights.length) return [];
  const derived = describePlan(planText);
  const rooms = derived ? vttScaleRooms(derived.rooms, mapW, derived.srcW) : [];
  return seedLightShapes(lights, rooms).map((s, i) => ({
    id: firstId + i, vertices: s.vertices, ...(s.holes ? { holes: s.holes } : {}), cornerRadius: 0, light: true,
  }));
}

function drawPlanLights() {
  if (!planLightCount()) return;
  if (!lightShapes.length) { applyPlanLights(); return; }
  kit.ask({
    title: 'Replace existing lights?',
    message: t('This map has {n} drawn. Drawing from the floor plan removes them.',
               { n: t.plural(lightShapes.length, '{n} light', '{n} lights') }),
    confirmLabel: 'Replace them',
    cancelLabel: 'Keep them',
    danger: true,
    onConfirm: applyPlanLights,
  });
}

// Picked, or about to be drawn: the lights shine whole while the DM works on them (render.js).
function lightInHand() { return placeMode === 'effects' && (currentMaterial === 'light' || !!selectedLightShape()); }
