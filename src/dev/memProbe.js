'use strict';

// memProbe.js — memory-footprint probe. Activated ONLY when ?memprobe=1 is present
// (injected by main.js under `npm run memprobe`). Inert under plain `npm start` and in
// the shipped .exe.
//
// The question it answers: what does ONE large map cost at rest? Not a leak hunt, so there is no
// soak and no trend tracking.
//
// performance.memory is the JS HEAP ONLY, and canvas backing stores, GPU textures and the video
// decoder are native allocations outside it — so it is a footnote, never the answer.
// app.getAppMetrics() gives per-process workingSetSize, the number Task Manager shows.
// The library counts its canvases and textures (kit.probe), so a budget reconciles against them.
//
// ⚠ Cross-run comparison on this machine is worthless: one configuration read 9.3% and 24.1% minutes apart. Every figure worth trusting
// comes from two samples inside ONE run, which is why the sequencer works in a single instance.

var _mpActive     = false;
var _mpSampleNum  = 0;
var _mpNoSave     = false;   // stub doAutoSave(), a minimize suspect

function initMemProbe() {
  var sp = new URLSearchParams(location.search);
  if (sp.get('memprobe') !== '1') return;
  _mpActive  = true;
  _mpNoSave  = sp.get('memprobeNoSave')  === '1';

  // Route through the existing diag surface — overlay plus the disk log via the
  // diag-append-line IPC. No second debug surface.
  if (typeof _diagToggle === 'function' && typeof _diagActive !== 'undefined' && !_diagActive) {
    _diagToggle();
  }

  _mpLog('memprobe: init mode=' + (isPlayer ? 'player' : 'dm') +
    ' noSave=' + _mpNoSave);

  _mpApplyStubs();

  if (isPlayer) {
    // The Player is driven entirely by the DM's postMessages, so it has no sequence of
    // its own. It samples on a slow tick; the DM's log carries the ordering.
    _mpSample('player-idle');
    setInterval(function() { _mpSample('player-tick'); }, 20000);
    return;
  }

  _mpRunSequence();
}

// ── Stub levers ───────────────────────────────────────────────────────────────
function _mpApplyStubs() {
  if (_mpNoSave) doAutoSave = function() { _mpLog('memprobe: doAutoSave STUBBED'); };
}

function _mpLog(msg) {
  _diagAppend(msg);
}

// ── Undo/redo accounting ──────────────────────────────────────────────────────
// UNDO_MAX_BYTES is one budget across both stacks, counted separately so a regression that caps
// only one shows as a split.

function _mpUndoBytes() {
  function sum(stack) {
    if (typeof stack === 'undefined' || !stack) return { n: 0, bytes: 0 };
    var b = 0;
    for (var i = 0; i < stack.length; i++) {
      var f = stack[i].baseFog;
      if (f) b += f.width * f.height * 4;
    }
    return { n: stack.length, bytes: b };
  }
  return {
    undo: sum(typeof undoStack !== 'undefined' ? undoStack : null),
    redo: sum(typeof redoStack !== 'undefined' ? redoStack : null),
  };
}

// ── Context fields ────────────────────────────────────────────────────────────
// A figure without these is not comparable: texture size is display-dependent, and opening the
// Player re-textures mid-run.

function _mpContext() {
  var di = displayInfo, tex = kit.probe.textures().items.find(function(t) { return t.label === 'picture'; });
  return {
    mode:     isPlayer ? 'player' : 'dm',
    scene:    currentScene ? (currentScene.name || currentScene.id) : '—',
    mapType:  kit.film.isOpen() ? 'video' : 'image',
    mapW:     mapWidth,
    mapH:     mapHeight,
    display:  di ? (di.w + 'x' + di.h + '@' + di.scaleFactor + 'x') : 'null',
    maxTex:   kit.probe.mostTexture(),
    texture:  tex ? (tex.w + 'x' + tex.h) : 'none',
    // Recorded as a FIELD, never as a gate. A hidden renderer's working set does not read
    // zero, and gating here would block the very sample the minimize test needs.
    hidden:   kit.probe.hidden(),
    polygons: polygons.length,
    effects:  effects.length,
    zoom:     Number(zoom).toFixed(3),
  };
}

// ── One sample ────────────────────────────────────────────────────────────────

function _mpSample(label) {
  if (!_mpActive) return Promise.resolve(null);
  var n = ++_mpSampleNum;
  var ctx  = _mpContext();
  var inv  = kit.probe.canvases(mapOffscreen);
  var pix  = kit.probe.textures();
  var un   = _mpUndoBytes();
  var canvasTotal = inv.reduce(function(s, i) { return s + i.bytes; }, 0);

  function mb(b) { return (b / 1048576).toFixed(1); }

  var head = 'MEMPROBE#' + n + ' [' + label + '] ' + ctx.mode +
    ' scene="' + ctx.scene + '" ' + ctx.mapType + ' ' + ctx.mapW + 'x' + ctx.mapH +
    ' disp=' + ctx.display + ' maxTex=' + ctx.maxTex + ' tex=' + ctx.texture +
    ' hidden=' + ctx.hidden + ' polys=' + ctx.polygons + ' effects=' + ctx.effects +
    ' zoom=' + ctx.zoom;
  _mpLog(head);

  inv.forEach(function(i) {
    _mpLog('  canvas ' + i.label + ' ' + i.w + 'x' + i.h + ' = ' + mb(i.bytes) + 'MB');
  });
  _mpLog('  canvasTotal = ' + mb(canvasTotal) + 'MB');

  pix.items.forEach(function(i) {
    _mpLog('  gputex ' + i.label + (i.shares
      ? ' (shares ' + i.shares + ')'
      : ' ' + i.w + 'x' + i.h + ' = ' + mb(i.bytes) + 'MB'));
  });
  _mpLog('  gputexTotal = ' + mb(pix.total) + 'MB  pool=' + pix.pool.count +
    ' rt = ' + mb(pix.pool.bytes) + 'MB');

  _mpLog('  undo n=' + un.undo.n + ' ' + mb(un.undo.bytes) + 'MB  redo n=' +
    un.redo.n + ' ' + mb(un.redo.bytes) + 'MB');

  // JS heap last and labelled, so it is never mistaken for the footprint.
  if (performance && performance.memory) {
    _mpLog('  jsHeap(ONLY-HEAP) = ' + mb(performance.memory.usedJSHeapSize) + 'MB');
  }

  if (!window.electronAPI || !window.electronAPI.memMetrics) {
    _mpLog('  workingSet: unavailable (no electronAPI)');
    return Promise.resolve(null);
  }
  return window.electronAPI.memMetrics().then(function(rows) {
    var sum = 0;
    rows.forEach(function(r) {
      sum += r.workingSetKB;
      _mpLog('  ws ' + r.type + (r.name ? '/' + r.name : '') + ' pid=' + r.pid +
        ' = ' + (r.workingSetKB / 1024).toFixed(1) + 'MB (peak ' +
        (r.peakWorkingSetKB / 1024).toFixed(1) + 'MB)');
    });
    _mpLog('  wsTOTAL = ' + (sum / 1024).toFixed(1) + 'MB across ' + rows.length + ' processes');
    _mpLog('MEMPROBE#' + n + ' end');
    return sum;
  }).catch(function(e) {
    _mpLog('  workingSet: failed ' + e);
    return null;
  });
}

// ── Self-sequencing run ───────────────────────────────────────────────────────
// No human at the keyboard. The actions are the ones stress.js drives — switchScene, open the
// Player, toggle a polygon — at fast pace rather than table pace. This is not a soak.

async function _mpRunSequence() {
  await _sleep(3000);              // let init settle
  await _mpSample('01-idle-startup');

  var metas = [];
  try { metas = await sceneStore.listScenes(); } catch (_) {}

  // Largest of each kind, by stored pixel area where the metadata carries it, else by
  // stored blob size. Falls back to first-of-kind so a thin metadata record still runs.
  function pick(type) {
    var best = null, bestScore = -1;
    for (var i = 0; i < metas.length; i++) {
      var m = metas[i];
      var isVideo = m.mapType === 'video';
      if ((type === 'video') !== isVideo) continue;
      var score = (m.mapWidth && m.mapHeight) ? m.mapWidth * m.mapHeight : (m.mapSize || 0);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  var img = pick('image');
  var vid = pick('video');
  _mpLog('memprobe: scenes=' + metas.length +
    ' largestImage=' + (img ? '"' + img.name + '"' : 'none') +
    ' largestVideo=' + (vid ? '"' + vid.name + '"' : 'none'));

  if (img) {
    _mpLog('memprobe: switching to image scene "' + img.name + '"');
    await switchScene(img.id);
    await _sleep(4000);
    await _mpSample('02-image-loaded-dm-only');
  }

  // Opening the Player re-textures the DM mid-run (onDisplayInfoUpdated). Samples either
  // side of this line are under DIFFERENT texture sizes — do not average across it.
  _mpLog('memprobe: opening Player');
  tvWindowToggle();
  await _sleep(9000);
  await _mpSample('03-image-player-open');

  // Reveals: the Select-tool path, same call the DM makes at the table.
  if (typeof polygons !== 'undefined' && polygons.length && typeof toggleSelectedPolygon === 'function') {
    for (var r = 0; r < 4; r++) {
      selectedPolygonId = polygons[r % polygons.length].id;
      toggleSelectedPolygon();
      await _sleep(2500);
    }
    await _mpSample('04-image-after-4-reveals');
  } else {
    _mpLog('memprobe: no polygons in image scene — skipping reveals');
  }

  if (vid) {
    _mpLog('memprobe: switching to video scene "' + vid.name + '"');
    await switchScene(vid.id);
    await _sleep(12000);
    await _mpSample('05-video-loaded-both-windows');

    if (typeof polygons !== 'undefined' && polygons.length && typeof toggleSelectedPolygon === 'function') {
      for (var v = 0; v < 4; v++) {
        selectedPolygonId = polygons[v % polygons.length].id;
        toggleSelectedPolygon();
        await _sleep(2500);
      }
      await _mpSample('06-video-after-4-reveals');
    }
  }

  await _mpRunVideoBranch();
  await _mpRunMinimizeBranch();
}

// ── Video branch ──────────────────────────────────────────────────────────────
// Animated maps have to be measured even when no scene record points at a video file. This drives
// the same load switchScene does, against the largest map on disk.
//
// ⚠ It writes NOTHING to IndexedDB: currentScene is set in memory only and doAutoSave is stubbed
// for the duration, so that record can never reach the store.
async function _mpRunVideoBranch() {
  if (!window.electronAPI || !window.electronAPI.listMapFiles) {
    _mpLog('memprobe: no listMapFiles — skipping video branch');
    return;
  }
  var files = await window.electronAPI.listMapFiles();
  if (!files || !files.length) { _mpLog('memprobe: no video maps on disk'); return; }
  // Largest by default. ?memprobeSmall=1 picks the smallest instead, so a before/after
  // comparison can be run without tying the machine up on the 12900×11700 test map.
  files.sort(function(a, b) { return b.size - a.size; });
  var pick = (new URLSearchParams(location.search).get('memprobeSmall') === '1')
    ? files[files.length - 1] : files[0];
  _mpLog('memprobe: video maps on disk=' + files.length +
    ' largest=' + pick.id + '.' + pick.ext + ' ' + (pick.size / 1048576).toFixed(1) + 'MB');

  var _savedAutoSave = doAutoSave;
  doAutoSave = function() {};

  try {
    var absPath = await window.electronAPI.getVideoFilePath(pick.id);
    if (!absPath) { _mpLog('memprobe: getVideoFilePath returned nothing'); return; }

    cleanupVideo();
    stopFogTransition();
    var film;
    try { film = await kit.film.load('file:///' + absPath.replace(/\\/g, '/')); } catch (_) { _mpLog('memprobe: video failed to load'); return; }
    mapWidth = film.w; mapHeight = film.h;
    mapOffscreen = kit.film.take(film, mapWidth, mapHeight);
    kit.fog.make(mapWidth, mapHeight);
    polygons = []; activePolygon = null; selectedPolygonId = null; nextPolygonId = 1;
    playerMapSent = false;
    startFogOnMap();
    fitToScreen();
    viewportDirty = true; fogDirty = true;
    scheduleRender();
    kit.film.play();

    await _sleep(10000);
    await _mpSample('10-video-dm-playing');

    // In-memory only — never saved. Gives sendToPlayer its file:// video branch, which is
    // what the Player uses at the table.
    currentScene = { id: pick.id, name: 'memprobe-video', mapPath: 'maps/' + pick.id + '.' + pick.ext, mapType: 'video' };
    sendToPlayer();
    await _sleep(15000);
    await _mpSample('11-video-both-windows');

    // Reveals on the video path. The scene carries no saved rooms, so draw two the way the
    // Rectangle tool does, then toggle them through the Select tool's own call.
    _mpAddRect(mapWidth * 0.10, mapHeight * 0.10, mapWidth * 0.40, mapHeight * 0.45);
    _mpAddRect(mapWidth * 0.55, mapHeight * 0.50, mapWidth * 0.85, mapHeight * 0.90);
    for (var i = 0; i < 4 && polygons.length; i++) {
      selectedPolygonId = polygons[i % polygons.length].id;
      toggleSelectedPolygon();
      await _sleep(3000);
    }
    await _mpSample('12-video-after-reveals');

    currentScene = null;
  } catch (e) {
    _mpLog('memprobe: video branch failed ' + e);
  } finally {
    doAutoSave = _savedAutoSave;
  }
}

// Mirrors the shape the Rectangle tool commits (tools.js), minus the undo push and the
// cursor redraw — the probe wants the room, not the gesture.
function _mpAddRect(x1, y1, x2, y2) {
  var pid = nextPolygonId++;
  polygons.push({
    id: pid,
    vertices: [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }],
    mode: 'shroud',
    cornerRadius: 0,
    name: 'memprobe ' + pid,
  });
}

// ── Minimize ──────────────────────────────────────────────────────────────────
async function _mpRunMinimizeBranch() {
  // The window-visibility IPC is what fires on Windows OS-minimize; visibilitychange does not.
  // Nothing in the page can minimize its own window, so this fires the same renderer path.
  _mpLog('memprobe: minimize simulation — invoking the same renderer path the IPC drives');
  await _mpSample('07-before-minimize');

  if (typeof doAutoSave === 'function') doAutoSave();
  // Ticker pause only: the real handler no longer flushes the texture pool, and simulating a call
  // the app does not make would measure the wrong thing.
  kit.map.asleep(true);
  await _sleep(4000);
  await _mpSample('08-while-minimized');

  kit.map.asleep(false);
  viewportDirty = true;
  if (typeof scheduleRender === 'function') scheduleRender();
  await _sleep(4000);
  await _mpSample('09-after-restore');

  _mpLog('memprobe: SEQUENCE COMPLETE — window is now usable; minimize by hand to compare');
}
