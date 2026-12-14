// mapImport.js — a picked or dropped file on its way to being a scene.

// importMapFiles imports one file after another and opens the result; the rig builds its scenes with it. The world map's
// Add a scene is addMapsToLibrary, which adds and never opens. THE LOOPS LIVE HERE, in the module that owns scene
// creation — never a second one in toolbar.js.

// What either route accepts, so the picker and a drop cannot disagree about what imports.
const MAP_FILE_RE = /\.(jpe?g|png|gif|bmp|webp|svg|mp4|webm)$/i;

function isImportableMapFile(f) {
  return !!f && (MAP_FILE_RE.test(f.name) ||
                 !!(f.type && (f.type.startsWith('image/') || f.type.startsWith('video/'))));
}

// A Universal VTT floor plan: a map when it embeds its picture, a refusal naming it a floor plan when it does not.
const PLAN_FILE_RE = /\.(dd2vtt|uvtt|df2vtt)$/i;
const _planOfPicture = new WeakMap();

// The plan's embedded picture as a File that carries the plan, which _importFront takes in place of a sibling lookup.
async function _mapFromPlan(f) {
  showMapProgress('Reading the map…');
  const text = await f.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch (_) { parsed = undefined; }
  const pic = vttPlanPicture(text, parsed);
  if (!pic) return { ok: false, reason: t('is a floor plan with no map picture inside. Import the map\'s picture from the same folder, and its rooms come with it.') };
  // ⚠ fetch decodes the base64 off the main thread; a charCodeAt loop over a 30MB picture holds the window.
  const blob = await (await fetch('data:' + pic.mime + ';base64,' + pic.base64)).blob();
  const ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }[pic.mime];
  const file = new File([blob], f.name.replace(/\.[^.]+$/, '') + '.' + ext, { type: pic.mime });
  _planOfPicture.set(file, { name: f.name, text: vttCompactPlanText(text, parsed) });
  return { ok: true, file };
}

function isZipFile(f) {
  return !!f && (/\.zip$/i.test(f.name) || f.type === 'application/zip' ||
                 f.type === 'application/x-zip-compressed');
}

// ⚠ A SECOND IMPORT WAITS FOR THE FIRST, including the batch's closing switch: both load a video,
// and each load's cleanupVideo revokes the other's URL, so the later map "could not be played".
let _importQueue = Promise.resolve();
function importMapFiles(files) {
  const run = _importQueue.then(() => _importMapFiles(files));
  _importQueue = run.catch(() => {});
  return run;
}

// Imports every file, STRICTLY ONE AFTER ANOTHER.
//
// Nothing appears at the end of a clean run. A run with failures ends in ONE dialog naming what
// did not make it, and each map's own dialog is suppressed so nothing stops an unattended run.
async function _importMapFiles(files) {
  const list = Array.from(files || []);
  if (!list.length) return;
  const batch = list.length > 1;

  // ⚠ A ZIP IN A CROWD IMPORTS NOTHING. Restoring carries the module text, of which the app holds
  // one, so it is a blocking question in the middle of an unattended run. Alone it still restores.
  const zip = list.find(isZipFile);
  if (zip) {
    messageDialog({
      title: 'Import the file on its own',
      message: t('“{name}” is an export, and importing one is its own job. Import it by ' +
                 'itself, then come back for the maps.', { name: zip.name }),
    });
    return;
  }

  // Filtered UP FRONT, before anything loads: the picker does no type filtering of its own, so
  // without this an unimportable file reaches createNewScene and reports from inside the run.
  const failures = [];
  const queue = [];
  for (const f of list) {
    if (isImportableMapFile(f) || PLAN_FILE_RE.test(f.name)) queue.push(f);
    else failures.push(t('“{name}” {reason}', { name: f.name, reason: t('is not an image or an animated map.') }));
  }

  const ids = [];
  const job = batch ? mapJobStart({ title: 'Stop importing?', message: 'The maps already imported stay. The rest are skipped.' }) : null;
  try {
    for (let i = 0; i < queue.length; i++) {
      if (job && job.stopped) break;
      const f = queue[i];
      if (batch) {
        setMapProgressRun(t('{i} of {n}', { i: i + 1, n: queue.length }), f.name);
        showMapProgress('Reading the map…');
      }
      // ⚠ THE ORIGINALLY PICKED File, STRAIGHT THROUGH: findPlanForFile needs its path on disk, so
      // a rebuilt File arrives with no floor plan. Caught per file, so one bad map costs one map.
      let r = null;
      try {
        const m = PLAN_FILE_RE.test(f.name) ? await _mapFromPlan(f) : { ok: true, file: f };
        if (!m.ok && !batch) { hideMapProgress(); messageDialog({ title: 'Map would not open', message: t('“{name}” {reason}', { name: f.name, reason: m.reason }) }); }
        r = m.ok ? await createNewScene(m.file, { quiet: batch }) : m;
      } catch (err) { console.error('[importMapFiles] import threw', err); }
      if (r && r.ok) ids.push(r.id);
      else if (!(r && r.stopped)) failures.push(t('“{name}” {reason}', { name: f.name, reason: (r && r.reason) || t('would not open.') }));
    }
  } finally {
    mapJobEnd(job);
    setMapProgressRun('');
    hideMapProgress();
  }

  // A single import lands on its map, exactly as it always has. A batch lands on the FIRST of
  // the batch, and that is the one map whose floor plan gets offered.
  if (batch && ids.length) {
    if (ids.length > 1) await switchScene(ids[0]).catch(err => console.error('switchScene failed:', err));
    if (typeof offerStoredFloorPlan === 'function') offerStoredFloorPlan();
  }

  // ⚠ THE OVERLAY IS z-index 10000 AND THE DIALOG ANCHOR IS 620, so a dialog raised under it is
  // invisible. It is already down (the finally above) and this is the last thing to run.
  if (batch && failures.length) {
    messageDialog({
      title: t.plural(failures.length, 'One map did not make it', '{n} maps did not make it'),
      message: failures.join('\n'),
    });
  }
}

// The scene name a file will get, so a batch's progress label and the scene it creates agree.
function sceneNameForFile(file) {
  return file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ').trim() || t('New Map');
}

// What an import does before it touches a map.
//
// ⚠ THE FLOOR PLAN IS RESOLVED FIRST, FROM THE FILE THE DM PICKED. findPlanForFile needs
// getPathForFile, and a File built in-page has none, so converting first loses the plan silently
// on exactly the oversized exports that ship a .dd2vtt.
async function _importFront(file, quiet) {
  const isVid = isVideoFile(file);
  const plan = _planOfPicture.get(file) || (typeof findPlanForFile === 'function' ? await findPlanForFile(file) : null);

  // Then shrink it, if the library's Compression setting names a size. No confirmation — it is a setting.
  // The overlay is raised from onStart, so a map that already fits never flashes a progress bar.
  let shrunk = null;
  const box = isVid && typeof compressBox === 'function' ? compressBox() : null;
  if (box && typeof convertVideoForImport === 'function') {
    // A batch's own Cancel covers its shrinks.
    const own = quiet ? null : mapJobStart({ title: 'Stop shrinking this map?', message: 'The map will not be imported.' });
    shrunk = await convertVideoForImport(file, {
      box,
      onStart: () => showMapProgress('Shrinking the animated map…'),
      onProgress: updateMapProgress,
      stopped: mapJobStopped,
    });
    mapJobEnd(own);
    hideMapProgress();
    if (shrunk.stopped) return { stopped: true };
    if (shrunk.converted) file = shrunk.file;
    else shrunk = null;
  }
  // Stored compact (floorPlan.js): a Universal VTT file's embedded image would ride every save and sync.
  return { file, floorPlan: plan ? compactPlanText(plan.text) : null, floorPlanName: plan ? plan.name : null, shrunk };
}

// Resolves { ok, id, name, reason } once the map is on screen or refused — NEVER BEFORE, and never
// not at all. That is what lets importMapFiles run a batch one at a time, since the loaders are
// callback-based.
//
// ⚠ SETTLE ON EVERY FAILURE EXIT: both loaders' early returns, both decode failures, and anything
// the save path throws. Miss one and a single bad file hangs the batch with the overlay up.
//
// opts.quiet: a batch is doing the reporting, so no dialog and no floor-plan notice from here.
async function createNewScene(file, opts) {
  const o = opts || {};
  const isVid = isVideoFile(file);
  const name = sceneNameForFile(file);
  const front = await _importFront(file, o.quiet);
  if (front.stopped) return { ok: false, stopped: true, name };
  file = front.file;
  const { floorPlan, floorPlanName, shrunk } = front;

  if (!isVid) showMapProgress('Loading map…');
  // ⚠ AWAITED: the save is dropped once the new scene is current, which a slow decode wins.
  if (typeof roomCardLeaveScene === 'function') roomCardLeaveScene();
  if (currentScene) await doAutoSave();
  // ⚠ Detached before the loader swaps in the new map's globals: an autosave in between would
  // write them into the old map. A failure reopens the old map from the store.
  const prevId = currentScene ? currentScene.id : null;
  currentScene = null;
  cleanupVideo();
  const maxOrder = allScenes.length > 0 ? Math.max(...allScenes.map(s => s.sortOrder ?? 0)) : -1;

  // One deferred, settled by whichever of the paths below gets there first.
  let settle = null;
  const settled = new Promise(r => { settle = r; });
  const finish = async result => {
    if (!settle) return;
    const answer = settle; settle = null;
    if (!result.ok) {
      hideMapProgress();
      if (prevId && !currentScene && allScenes.some(s => s.id === prevId)) {
        try { await switchScene(prevId); } catch (err) { console.error('[createNewScene] reopening the previous map failed', err); }
      }
      if (!o.quiet) messageDialog({
        title: isVid ? 'Animated map would not play' : 'Map would not open',
        message: t('“{name}” {reason}', { name: file.name, reason: result.reason }),
      });
    }
    answer(result);
  };

  const onLoaded = async (bitmap, blob) => {
   try {
    const thumb = await generateThumbnail(bitmap, mapWidth, mapHeight);
    const id = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : Date.now().toString(36) + Math.random().toString(36).slice(2);

    let mapBlob = undefined;
    let mapPath = undefined;
    if (isVid && window.electronAPI) {
      // A statement of what happened, carried on the label of the longest step that follows it,
      // so it is on screen long enough to read. Never a dialog: nothing here needs an answer.
      showMapProgress(shrunk
        ? t('Saving — shrunk {srcW}×{srcH} to {outW}×{outH}', shrunk)
        : 'Saving animated map…');
      const mimeType = file.type || (file.name.endsWith('.mp4') ? 'video/mp4' : 'video/webm');
      try {
        mapPath = await persistVideoMap(file, id, mimeType);
      } catch (err) {
        // ⚠ Never leave the progress overlay up: an unhandled rejection here reads as a permanent
        // "Saving video map…" hang. The legacy in-IndexedDB blob keeps the import working, and
        // switchScene's lazy migration retries the move to disk.
        console.error('[createNewScene] saving video map to disk failed', err);
        mapBlob = mapVideoBlob;
      }
      hideMapProgress();
    } else {
      mapBlob = isVid ? mapVideoBlob : blob;
    }

    // floorPlan was captured at the top of createNewScene, before conversion — persistVideoMap has
    // since copied the map into userData/maps, away from its .dd2vtt.
    const scene = {
      id, name,
      group:         '',   // a new map is Ungrouped; the DM files it, never the import
      mapBlob, mapPath,
      mapType:       isVid ? 'video' : 'image',
      mapWidth, mapHeight,
      floorPlan,
      floorPlanName,
      polygons:      [],
      nextPolygonId: 1,
      baseFogBlob:   await fogToBlob(),
      // ⚠ NOT captureGridConfig(): the live cell size and offset belong to the previous map, and
      // inheriting them makes the grid look shared. freshGridConfig keeps the look, resets the fit.
      gridConfig:    freshGridConfig(),
      thumbnail:     thumb,
      createdAt:     Date.now(),
      sortOrder:     maxOrder + 1,
    };
    await sceneStore.saveScene(scene, { create: true });
    allScenes.push(sceneMetaOf(scene));
    hideMapProgress();
    // ⚠ Reload through switchScene. The direct drop-load path leaves the PixiJS fog and video
    // uninitialised: the map renders fully revealed, shroud does nothing, video is frozen.
    await switchScene(id);
    // AFTER the switch, never before: mapWidth is unknown until the map loads, and switchScene
    // applies the stored gridConfig on its way in. Import only — Draw Rooms later leaves the grid.
    if (typeof applyPlanGridSize === 'function') applyPlanGridSize();
    // Asked once the map is on screen, so the DM is deciding about something they can see. Cancel
    // means "later", via the Fog tab's Draw Rooms. Suppressed during a batch, which shows one.
    if (!o.quiet && typeof offerStoredFloorPlan === 'function') offerStoredFloorPlan();
    finish({ ok: true, id, name });
   } catch (err) {
    // The fifth way this ends: the save path itself throwing. Left unhandled that is an
    // unsettled promise with the overlay up, which is a hang rather than a failure.
    console.error('[createNewScene] import failed', err);
    finish({ ok: false, name, reason: t('could not be saved.') + ' ' + (err && err.message ? err.message : '') });
   }
  };
  if (isVid) loadVideoFromFile(file, onLoaded, reason => finish({ ok: false, name, reason }));
  else loadMapFromFile(file, onLoaded, reason => finish({ ok: false, name, reason }));
  return settled;
}

// A map Claude read from disk: getPathForFile knows no path for a File built in-page, so its path is kept here.
const _mapDiskPath = new WeakMap();
function mapFileFromDisk(bytes, name, type, diskPath) {
  const file = new File([bytes], name, { type });
  _mapDiskPath.set(file, diskPath);
  return file;
}

// Writes a picked video map into userData/maps and returns its relative mapPath.
//
// Two routes, because Electron 32 removed File.path: prefer a real filesystem path (webUtils via
// preload) so main can STREAM the copy with progress; fall back to shipping the bytes for a File
// that has no path on disk.
async function persistVideoMap(file, sceneId, mimeType) {
  const ext = mimeType === 'video/mp4' ? '.mp4' : '.webm';
  const srcPath = (window.electronAPI.getPathForFile && window.electronAPI.getPathForFile(file)) || _mapDiskPath.get(file) || null;
  if (srcPath) {
    await window.electronAPI.saveVideoFile(srcPath, sceneId, mimeType);
  } else {
    const ab = await file.arrayBuffer();
    await window.electronAPI.saveVideoBlob(sceneId, ab, mimeType);
  }
  return 'maps/' + sceneId + ext;
}

// ─── Adding without opening ──────────────────────────────────────────────────

// The world map's Add a scene. ⚠ NEVER THE LIVE MAP: no autosave, no cleanupVideo, no switchScene, so
// the open scene and the TV stay as they are. Each file lands loose, side by side around `at`.
// `quiet` (Claude's create_scene) raises no dialog and answers { ids, failures } instead.
function addMapsToLibrary(files, at, quiet) {
  const run = _importQueue.then(() => _addMaps(Array.from(files || []), at, quiet));
  _importQueue = run.catch(() => {});
  return run;
}

async function _addMaps(list, at, quiet) {
  const queue = list.filter(f => (isImportableMapFile(f) || PLAN_FILE_RE.test(f.name)) && !isZipFile(f));
  const failures = list.filter(f => !queue.includes(f))
    .map(f => t('“{name}” {reason}', { name: f.name, reason: t('is not an image or an animated map.') }));
  const spots = wmSideBySide(at.x, at.y, queue.length);
  const batch = queue.length > 1;
  const ids = [];
  const job = batch && !quiet ? mapJobStart({ title: 'Stop importing?', message: 'The maps already imported stay. The rest are skipped.' }) : null;
  try {
    for (let i = 0; i < queue.length; i++) {
      if (job && job.stopped) break;
      if (batch && !quiet) { setMapProgressRun(t('{i} of {n}', { i: i + 1, n: queue.length }), queue[i].name); showMapProgress('Reading the map…'); }
      let r = null;
      try {
        const m = PLAN_FILE_RE.test(queue[i].name) ? await _mapFromPlan(queue[i]) : { ok: true, file: queue[i] };
        r = m.ok ? await _addOneMap(m.file, spots[i], batch) : m;
      } catch (err) { console.error('[addMapsToLibrary] failed', err); }
      if (r && r.ok) ids.push(r.id);
      if (!(r && (r.ok || r.stopped))) failures.push(t('“{name}” {reason}', { name: queue[i].name, reason: (r && r.reason) || t('would not open.') }));
    }
  } finally {
    mapJobEnd(job);
    setMapProgressRun('');
    hideMapProgress();
  }
  if (quiet) return { ids, failures };
  if (failures.length) messageDialog({
    title: t.plural(failures.length, 'One map did not make it', '{n} maps did not make it'),
    message: failures.join('\n'),
  });
}

// Size and a first frame, read off screen. The element is never put in the page. `file` is a Blob or a URL.
async function _decodeOffscreen(file, isVid) {
  const url = typeof file === 'string' ? file : URL.createObjectURL(file);
  const el = document.createElement(isVid ? 'video' : 'img');
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timed out')), 30000);
      const ok = () => { clearTimeout(timer); resolve(); };
      const bad = () => { clearTimeout(timer); reject(new Error('unreadable')); };
      if (isVid) { openMapVideo(url, el).then(ok, bad); return; }
      el.onload = ok;
      el.onerror = bad;
      el.src = url;
    });
    const w = isVid ? el.videoWidth : el.naturalWidth, h = isVid ? el.videoHeight : el.naturalHeight;
    if (!w || !h) throw new Error('no size');
    return { w, h, thumb: await generateThumbnail(el, w, h) };
  } finally {
    if (url !== file) URL.revokeObjectURL(url);
    if (isVid) dropMapVideo(el);
  }
}

async function _addOneMap(file, at, quiet) {
  const isVid = isVideoFile(file);
  const front = await _importFront(file, quiet);
  if (front.stopped) return { ok: false, stopped: true };
  file = front.file;
  if (!isVid) showMapProgress('Loading map…');
  let decoded;
  try { decoded = await _decodeOffscreen(file, isVid); }
  catch (err) {
    hideMapProgress();
    return { ok: false, reason: t(isVid ? 'could not be played. WebM and MP4 are the safe choices.' : 'could not be read. It may be damaged, or saved in a format the app does not handle.') };
  }
  const id = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  let mapBlob = file, mapPath;
  if (isVid && window.electronAPI) {
    showMapProgress('Saving animated map…');
    try { mapPath = await persistVideoMap(file, id, file.type || (file.name.endsWith('.mp4') ? 'video/mp4' : 'video/webm')); mapBlob = undefined; }
    catch (err) { console.error('[addMapsToLibrary] saving video map to disk failed', err); }
  }
  const maxOrder = allScenes.length ? Math.max(...allScenes.map(s => s.sortOrder ?? 0)) : -1;
  // No baseFogBlob: the scene opens fully fogged (loadFogFromScene).
  const scene = {
    id, name: sceneNameForFile(file), group: '', worldPos: at,
    mapBlob, mapPath, mapType: isVid ? 'video' : 'image',
    mapWidth: decoded.w, mapHeight: decoded.h,
    floorPlan: front.floorPlan, floorPlanName: front.floorPlanName, planOfferPending: !!front.floorPlan,
    polygons: [], nextPolygonId: 1,
    gridConfig: freshGridConfig(), thumbnail: decoded.thumb,
    createdAt: Date.now(), sortOrder: maxOrder + 1,
  };
  await sceneStore.saveScene(scene, { create: true });
  allScenes.push(sceneMetaOf(scene));
  hideMapProgress();
  sceneListChanged();
  return { ok: true, id };
}
