// sceneSwitch.js — one scene leaving the screen and the next arriving.
//
// ⚠ EVERY PATH INTO A LOADED MAP COMES THROUGH HERE. A direct load leaves the PixiJS fog and the
// video uninitialised, so the map renders fully revealed and shroud does nothing.

// ⚠ THE MAP BEING OPENED, from its record read to its install: currentScene is null all that while, so a writer
// that patches only currentScene would write the store alone, and the install would save the copy read before it back.
// `{ id }` until the read lands, then the record itself; a change that needs the record waits in the stub's `patches`. Writers patch it as they patch currentScene; sync and Claude
// treat it as open.
let sceneOpening = null;
let _sceneLeft = null;   // the map the switch in flight left, for a cancelled one to go back to

// The map being opened was deleted: its switch stops where it stands and installs nothing, and the map the DM
// left is the one to go back to. Returns it, or null.
function sceneOpeningCancel() {
  switchGeneration++;
  sceneOpening = null;
  kit.map.dim(false);
  return _sceneLeft;
}

async function switchScene(id, _isRecovery = false, keepTvClear = false) {
  // Opening the scene the DM already has is how a held TV gets it after the open scene was deleted.
  if (currentScene && currentScene.id === id) { if (tvHeld && !keepTvClear) sendToPlayerNow(); return; }
  const myGen = ++switchGeneration;
  kit.menuShut();   // the map's right-click menu belongs to the map going away
  // A push queued for the outgoing map would fire mid-switch, carrying half of each map.
  clearTimeout(scenePushTimer); scenePushTimer = 0;
  clearTimeout(autoSyncTimer);
  // Its span and held still belong to the outgoing map.
  armGridCalibration(false);
  if (!keepTvClear) tvHeldSet(false);   // the DM opening a scene is what lifts the hold
  kit.settled();
  if (typeof roomCardLeaveScene === 'function') roomCardLeaveScene();
  // ⚠ The TV is live and follows: its fog closes over the old map, and the DM window must start
  // nothing heavy until then, since the Player shares this renderer thread. A first map (nothing
  // to close over), a recovery and a column keep the plain path.
  const tvFollows = () => !isPlayer && autoSync && !tvHeld && playerWindow && !playerWindow.closed;
  const deferLoad = !!currentScene && !_isRecovery && !isPane && tvFollows();
  kit.map.dim(deferLoad);
  // ⚠ AWAITED, or a switch BACK reads the store before these edits land.
  if (currentScene) {
    try { await doAutoSave(); } catch (e) { kit.map.dim(false); throw e; }
  }
  const prevId = currentScene ? currentScene.id : null;
  _sceneLeft = prevId;
  currentScene = null;
  hintsRoomsDone();
  hintsScreenChanged();
  cleanupVideo();
  // Abort the outgoing crossfade, so its tick cannot run against orphaned snapshots. The drifting
  // anim loop is idempotent - leave it running.
  stopFogTransition();
  // ⚠ MANUAL POSTS NOTHING: the TV keeps the old map, uncovered, until Send runs the whole change.
  // Opening the map the TV holds again is no change, unless a Send had already started covering it.
  const manualTv = !isPlayer && !autoSync && !tvHeld && playerWindow && !playerWindow.closed;
  const backToTv = manualTv && id === tvSceneId && !tvSceneSendTimer;
  dropHeldSceneSend();
  if (manualTv) { if (backToTv) tvRelease('scene'); else tvHold('scene'); }
  let outPosted = false;
  if (tvFollows()) {
    playerWindow.tell({ type: 'scene-transition', phase: 'out' });
    _sceneOutPostedAt = Date.now();
    outPosted = true;
  }
  let opening = { id };
  sceneOpening = opening;
  try {
  const scene = await sceneStore.loadScene(id);
  if (myGen !== switchGeneration) return;
  if (!scene) throw new Error('Scene not found.');
  // What the DM changed while the record was being read.
  const early = { ...opening }, patches = early.patches || [];
  delete early.id; delete early.patches;
  opening = sceneOpening = Object.assign(scene, early);
  for (const patch of patches) patch(scene);
  searchRecentAdd('map:' + id);

  // Decoding and drawing the new map would freeze the TV's closing fog, so wait for it to close.
  if (deferLoad && outPosted) {
    const wait = FOG_SCENE_COVER_MS - (Date.now() - _sceneOutPostedAt);
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    if (myGen !== switchGeneration) return;
  }

  mapWidth   = scene.mapWidth;
  mapHeight  = scene.mapHeight;
  if (!isPlayer) tvFit = cleanFit(scene.tvFit);   // before the minimap seeds its view

  // Lazy migration: move legacy IDB video blob to filesystem on first access
  if (scene.mapType === 'video' && scene.mapBlob && !scene.mapPath && window.electronAPI) {
    showMapProgress('Moving the animated map to disk…');
    // ⚠ Hidden on every way out: the overlay sits above the error dialog, so a failed move left it up for good.
    try {
      const ab = await scene.mapBlob.arrayBuffer();
      if (myGen !== switchGeneration) return;
      const mime = scene.mapBlob.type || 'video/webm';
      const ext = mime === 'video/mp4' ? '.mp4' : '.webm';
      await window.electronAPI.saveVideoBlob(scene.id, ab, mime);
      if (myGen !== switchGeneration) return;
      scene.mapPath = 'maps/' + scene.id + ext;
      scene.mapBlob = undefined;
      await sceneStore.saveScene(scene);
      if (myGen !== switchGeneration) return;
    } finally { hideMapProgress(); }
  }

  if (scene.mapType === 'video') {
    let from;
    if (scene.mapPath && window.electronAPI) {
      const absPath = await window.electronAPI.getVideoFilePath(scene.id);
      if (myGen !== switchGeneration) return;
      if (!absPath) throw new Error('The video file is missing. It may have been moved or deleted.');
      from = 'file:///' + absPath.replace(/\\/g, '/');
    } else if (scene.mapBlob) {
      from = scene.mapBlob;
    } else {
      throw new Error('Video data not found for this scene.');
    }
    const film = await kit.film.load(from);
    if (myGen !== switchGeneration) { kit.film.drop(film); return; }
    mapOffscreen = kit.film.take(film, mapWidth, mapHeight);
    mapVideoBlob = scene.mapBlob || null;
    kit.fog.make(mapWidth, mapHeight, true);
    await loadFogFromScene(scene);
    if (myGen !== switchGeneration) return;
  } else {
    kit.fog.make(mapWidth, mapHeight, true);
    // The picture and the fog are decoded at once.
    const [picture] = await Promise.all([kit.map.read(scene.mapBlob, mapWidth, mapHeight), loadFogFromScene(scene)]);
    if (myGen !== switchGeneration) return;
    mapOffscreen = picture;
    kit.map.picture(mapOffscreen, mapWidth, mapHeight);
  }

  // Progressive render (DM only): show map immediately while fog rebuilds below.
  // The fog is already filled, so the frame is safe.
  if (!isPlayer) {
    fitToScreen();
    minimapSeedView();
    viewportDirty = true; gridDirty = true; fogDirty = true;
    scheduleRender();
    kit.map.empty(false);
    kit.map.pointer('crosshair');
  }

  // normalizeRoomFields backfills `name` on scenes saved before rooms had names (roomPanel.js),
  // copyShapeRings spreads additively, and decodeShapeFromSave gives a held room its mode back.
  polygons      = reconcileRoomPieces(esWithUids(normalizeRoomFields(scene.polygons || [], id => t('Room {n}', { n: id }))
                    .map(p => decodeShapeFromSave(copyShapeRings(p)))));
  nextPolygonId = scene.nextPolygonId || 1;
  pictureBlobs = picturesReferenced(polygons, scene.pictureBlobs || {});
  clearShapeSelection();
  activePolygon = null;
  // Same additive spread the rooms above take: a field whitelist drops cornerRadii from every
  // saved effect on load. A scene predating effects carries none, clearing the outgoing scene's.
  setEffects(reconcileRoomPieces(esWithUids(scene.effects || [])));
  nextEffectId = scene.nextEffectId || 1;
  if (scene.gridConfig) applyGridConfig(scene.gridConfig);

  rebuildFogFromPolygons();
  startFogOnMap();

  if (!isPlayer) restoreSceneFogSettings(scene); // fog.js
  if (!isPlayer) { setWeather(weatherNormalize(scene.weather), true); mapSettingsDraw({ weather: undefined }); }
  if (!isPlayer) { setTimeOfDay(scene.timeOfDay, true); mapSettingsDraw({ timeOfDay: undefined }); }

  clearUndo();
  fogEditedSinceSave = false;
  // Back on the TV's own map, the next push is fog only. Re-read: a Player asking mid-switch clears it.
  playerMapSent = backToTv && tvSceneId === id;
  currentScene = scene;
  sceneOpening = null;
  loadSceneLights(scene);   // after currentScene: the plan's lights come from it
  // ⚠ A column must not write this: the parent restores from it at startup, so column B's map
  // would be the one that came back.
  // ⚠ A full storage only costs which map comes back at start: thrown into the catch, it unloads the map installed above.
  if (!isPane) { try { localStorage.setItem('evermist-current-scene-id', id); } catch (_) { /* full or blocked */ } }
  kit.map.empty(false);
  if (!isPlayer) kit.map.pointer('crosshair');
  fitToScreen();
  // ⚠ cursorDirty TOO: the room outlines and labels live on the overlay canvas, and nothing else
  // marks it. Without it the new scene's rooms stay unpainted until the first mouse move.
  viewportDirty = true; gridDirty = true; fogDirty = true; cursorDirty = true;
  scheduleRender();
  sceneListChanged();
  if (worldMapOpen) worldMapHide();   // a scene opened from anywhere else is the one to look at
  // Selection was cleared above, so close the room card rather than leaving it floating
  // over the new scene with the previous scene's room in it.
  if (typeof resetRoomLabelCache === 'function') resetRoomLabelCache();
  if (typeof refreshRoomPanel === 'function') refreshRoomPanel();
  // Draw Rooms belongs to the scene, not the session: it enables only where this
  // particular map came with a floor plan.
  if (typeof refreshFloorPlanUI === 'function') refreshFloorPlanUI();
  kit.film.play();
  // ⚠ HOLD THE PAYLOAD until the Player's fog has closed over the outgoing map. The Player rewrites
  // its map size and camera the moment this lands, and under a half-closed cover that shows the
  // swap. A cached scene loads well inside the close, so the race is the common case.
  if (autoSync && !tvHeld) {
    const closedIn = _sceneOutPostedAt
      ? Math.max(0, FOG_SCENE_COVER_MS - (Date.now() - _sceneOutPostedAt))
      : 0;
    scenePushTimer = setTimeout(() => { scenePushTimer = 0; sendToPlayer(false, true); }, Math.max(150, closedIn));
  } else if (outPosted && !tvHeld) {
    // Auto closed the TV's fog and the DM turned Manual since: the map waits for Send, marked.
    tvHold('scene');
  }
  if (deferLoad) kit.nextFrame(() => kit.nextFrame(() => { if (myGen === switchGeneration) kit.map.dim(false); }));
  hintsMapOpened();      // hintsCues.js
  onSceneLoaded(); // viewport.js: flush pending player resync if Player asked while loading
  reportPaneMapSize();   // panes.js: the parent sizes the columns from the two maps' shapes
  takePlanOffer();       // floorPlan.js: a scene added on the world map settles its plan now
  } catch (err) {
    if (myGen !== switchGeneration) return;
    mapOffscreen = null;
    kit.fog.drop();
    cleanupVideo();
    kit.map.dim(false);
    onSwitchSceneError(prevId, _isRecovery, err); // scenes.js
  } finally {
    if (sceneOpening === opening) sceneOpening = null;
  }
}

