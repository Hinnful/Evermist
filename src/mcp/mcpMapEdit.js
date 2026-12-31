'use strict';
// mcpMapEdit.js — the one way a Claude tool changes a map: live on the DM's screen when the DM has it open, in the
// store when it is closed. Refused when the TV shows it, a column of two maps holds it, or the DM is mid-gesture on it.
// ⚠ NOTHING HERE POSTS TO THE PLAYER. A live change takes the DM's own paths, which a closed or held TV gates.

// A drag, a shape being drawn, a brush stroke or the grid's calibration square in progress.
function _mcpDmEditing() {
  return isDrawing || !!activePolygon || selectDragging() || gridCalArmed;
}

// Why the map cannot be changed now, or null.
function _mcpMapBlocked(scene, what) {
  const tv = _mcpTvRefuse(scene, what);
  if (tv) return tv.text;
  const at = _mcpHolder(scene.id);
  if (at && at !== 'here') return 'Not done: "' + scene.name + '" is open in a column of two maps. Ask the DM to close the column first.';
  if (sceneOpening && sceneOpening.id === scene.id) return 'Not done: the DM is opening "' + scene.name + '" right now. Try again in a moment.';
  if (at === 'here' && _mcpDmEditing()) return 'Not done: the DM is editing "' + scene.name + '" right now. Try again in a moment.';
  return null;
}

async function _mcpFogBlob(picture) {
  const blob = await kit.fog.bytes(picture);
  if (!blob) throw new Error('The fog could not be encoded.');
  return blob;
}

// The named fields in the plain shape, from the window's state or the store, with the map's size.
async function _mcpMapRead(scene, keys) {
  if (_mcpHolder(scene.id) === 'here') {
    const d = mcpMapSnapshot({ polygons, nextPolygonId, effects, nextEffectId, ...lightsSceneFields(),
      gridConfig: captureGridConfig(), fogTheme, weather: weatherId, timeOfDay: timeOfDayId, floorPlan: currentScene.floorPlan, floorPlanName: currentScene.floorPlanName }, keys);
    if (keys.includes('fog')) d.fog = kit.fog.copy();
    return Object.assign(d, { mapWidth, mapHeight });
  }
  const rec = await sceneStore.loadScene(scene.id);
  if (!rec) throw new Error('The map "' + scene.name + '" is no longer in the library.');
  const d = mcpMapRecordRead(rec, keys, { grid: captureGridConfig() });
  if (keys.includes('fog')) {
    const src = rec.baseFogBlob || (rec.baseFogPNG ? await (await fetch(rec.baseFogPNG)).blob() : null);
    // Nothing, or a fog that will not decode, is fully fogged, as a scene load does.
    d.fog = await kit.fog.picture(src, rec.mapWidth, rec.mapHeight);
  }
  return Object.assign(d, { mapWidth: rec.mapWidth, mapHeight: rec.mapHeight });
}

// The open scene takes the fields through the DM's own undo, restore, grid and fog-settings paths, then saves.
function _mcpLiveWrite(keys, d) {
  const has = k => keys.includes(k);
  const shapes = ['polygons', 'effects', 'lightShapes', 'fog'].some(has);
  const settings = has('gridConfig') || (has('fogTheme') && d.fogTheme !== fogTheme);
  undoOutsideChange(shapes, settings, () => {
    if (shapes) {
      restoreState({
        baseFog: has('fog') ? d.fog : kit.fog.copy(),
        polygons: has('polygons') ? d.polygons : polygons,
        nextPolygonId: has('nextPolygonId') ? d.nextPolygonId : nextPolygonId,
        effects: has('effects') ? d.effects : effects,
        nextEffectId: has('nextEffectId') ? d.nextEffectId : nextEffectId,
        lights: has('lightShapes') ? { lightsHidden: d.lightsHidden, lightShapes: d.lightShapes } : lightsSceneFields(),
      });
    }
    if (has('gridConfig')) { applyGridConfig(d.gridConfig); commitGridChange(); }
    if (has('fogTheme')) restoreSceneFogSettings({ fogTheme: d.fogTheme, fogSettings: fogSettingsKept });
    if (has('weather')) applyWeatherChoice(d.weather);
    if (has('timeOfDay')) applyTimeOfDayChoice(d.timeOfDay);
  });
  if (has('floorPlan')) { currentScene.floorPlan = d.floorPlan; currentScene.floorPlanName = d.floorPlanName; refreshFloorPlanUI(); }
  scheduleAutoSave();
}

// `data`'s named fields put on the map wherever it lives now: a refusal's text, or null once written. `from` is
// where the map was when `data` was read, so a map opened or closed since is refused rather than half-written.
async function _mcpMapWrite(id, keys, data, what, from) {
  const scene = allScenes.find(s => s.id === id);
  if (!scene) return 'Not done: the map is no longer in the library.';
  const at = _mcpHolder(id);
  let fog;
  if (keys.includes('fog')) {
    fog = at === 'here' ? await kit.fog.picture(data.fog, mapWidth, mapHeight)
      : data.fog instanceof Blob ? data.fog : await _mcpFogBlob(data.fog);
  }
  const why = _mcpMapBlocked(scene, what);
  if (why) return why;
  if (_mcpHolder(id) !== at || (from !== undefined && from !== at)) {
    return 'Not done: the DM opened or closed "' + scene.name + '" while Claude was changing it. Try again.';
  }
  if (at === 'here') { _mcpLiveWrite(keys, { ...data, fog }); return null; }
  await sceneStore.updateScene(id, rec => {
    mcpMapRecordWrite(rec, data, keys);
    if (fog) { rec.baseFogBlob = fog; delete rec.baseFogPNG; }
  });
  return null;
}

// The part as undo compares it, to tell whether the DM changed it since Claude's step. Uids are left out (a save
// adds them) and so are the id counters, which only grow; the painted fog counts by its alpha alone, since a PNG
// round trip keeps alpha exact but not colour.
function _mcpMapPrint(d, keys) {
  const plain = {};
  for (const k of keys) {
    if (k === 'fog' || k === 'nextPolygonId' || k === 'nextEffectId') continue;
    plain[k] = Array.isArray(d[k]) ? d[k].map(x => { const c = copyShapeRings(x); delete c.uid; return c; }) : d[k];
  }
  let text = esCanon(plain);
  if (keys.includes('fog')) {
    text += '|' + kit.fog.print(d.fog);
  }
  return text;
}

// `before` written back, unless the part changed since Claude's step left it as `after`: undoing would erase the
// DM's later rooms or reveals with it.
async function _mcpMapUndo(id, keys, before, after) {
  const scene = allScenes.find(s => s.id === id);
  if (!scene) return 'Not done: the map is no longer in the library.';
  const why = _mcpMapBlocked(scene, 'undoing Claude\'s change');
  if (why) return why;
  const from = _mcpHolder(id);
  const now = await _mcpMapRead(scene, keys);
  if (_mcpMapPrint(now, keys) !== after) return 'Not undone: "' + scene.name + '" has changed there since Claude\'s change, and undoing it would erase that too.';
  const back = { ...before };
  // Ids only grow, or a room, effect or light made since would share one with the next.
  for (const k of ['nextPolygonId', 'nextEffectId']) if (keys.includes(k)) back[k] = Math.max(before[k] || 1, now[k] || 1);
  return _mcpMapWrite(id, keys, back, 'undoing Claude\'s change', from);
}

// Changes one map wherever it lives. `parts` names what `change` may touch (MCP_MAP_PARTS, mcpMapPlan.js); `what`
// ends the TV refusal ("… and changing its rooms would change what the players see"). `change(data)` edits the
// plain shape in place, may be async, and returns a string to refuse with that text, nothing written.
// Resolves { no } with the reply, or { undo } for mcpDone; the undo writes the fields back through here.
function mcpEditMap(scene, what, parts, change) {
  return mcpInTurn('map:' + scene.id, () => _mcpEditMapNow(scene, what, parts, change));
}

async function _mcpEditMapNow(scene, what, parts, change) {
  const keys = mcpMapKeys(parts);
  const why = _mcpMapBlocked(scene, what);
  if (why) return { no: _mcpNo(why) };
  const from = _mcpHolder(scene.id);
  const data = await _mcpMapRead(scene, keys);
  const before = mcpMapSnapshot(data, keys);
  if (data.fog) before.fog = await _mcpFogBlob(data.fog);
  const refused = await change(data);
  if (typeof refused === 'string') return { no: _mcpNo(refused) };
  const failed = await _mcpMapWrite(scene.id, keys, data, what, from);
  if (failed) return { no: _mcpNo(failed) };
  const after = _mcpMapPrint(await _mcpMapRead(scene, keys), keys);
  return { undo: () => mcpInTurn('map:' + scene.id, async () => {
    const no = await _mcpMapUndo(scene.id, keys, before, after);
    if (no) throw Object.assign(new Error(no), { mcpKeep: true });
  }) };
}
