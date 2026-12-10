'use strict';
// playerWindow.js — the DM side of the Player window: opening it, warming one ready, what it is
// sent and when. viewport.js owns the camera the pushes carry.

// ⚠ PRE-WARMED, AND `playerWindow` STAYS NULL UNTIL THE BUTTON IS PRESSED. Adopting the warm
// window early would send every fog push, and pull every map, into a window nobody opened.
let _playerPrewarm = null;

// ⚠ ONE NAME PER COLUMN. window.open reuses a browsing context BY NAME, so two columns sharing
// the fixed name would hand the second one the first's window and the first TV would go dark.
// ⚠ Keyed on `paneId` alone, not on the mode: a column's Player carries the same `?pane=` and
// has to answer to the same name, or main.js's display push never reaches it.
// ⚠ ONE NAME, because one window serves both columns. A per-column name made a column reject
// the display push describing its own half, so its map texture was never sized to the screen.
function playerWindowName() {
  // A Player FRAME sits inside the shell, and the shell is the window main.js knows about.
  if (isPlayer && parent !== window) { try { return parent.name || 'evermist-player'; } catch (_) {} }
  return 'evermist-player';
}

function playerWindowUrl() {
  const sp = new URLSearchParams(window.location.search);
  let url = window.location.href.split('?')[0] + '?mode=player';
  if (sp.get('stress') === '1') url += '&stress=1';
  const stressMs = sp.get('stressMs');
  if (stressMs) url += '&stressMs=' + encodeURIComponent(stressMs);
  // A second process with its own copy of every canvas, so the probe has to run there too.
  if (sp.get('memprobe') === '1') url += '&memprobe=1';
  return url;
}

function openPlayerWindow() {
  return window.open(playerWindowUrl(), playerWindowName(), 'toolbar=no,menubar=no,scrollbars=no');
}

// ⚠ NEVER WHILE A PLAYER IS OPEN. window.open reuses a browsing context by NAME, so warming one
// over a live Player re-navigates it and the TV reloads mid-session.
function prewarmPlayer() {
  if (isPlayer || isPane || panesActive) return;   // two-map mode has one shell, opened by the DM
  if (_playerPrewarm && !_playerPrewarm.closed) return;
  if (playerWindow && !playerWindow.closed) return;
  _playerPrewarm = openPlayerWindow();
}

// The start-up work runs under the splash: main reveals the DM window only once told it is idle. The last map opens,
// and the programs it needs at once compile while the cloud set builds in its workers: its effects and the bar's fire.
// Then the TV window warms and compiles the map's fog theme. Every other program compiles after the reveal, while the
// DM is idle.
// ⚠ THE CLOUD SET BEFORE THE WARM PLAYER. That window shares this thread, and with no whole set to
// copy it builds its own.
const BOOT_STEP_MS = 8000;
const LAST_RUN_KEY = 'evermist.lastRunVersion';
// A step done, for the splash's bar (main.js passes it on); `line` is the text under the bar.
function _bootReport(step, line) {
  if (window.electronAPI && window.electronAPI.bootProgress) window.electronAPI.bootProgress(step, line);
}
// The line under the bar on the first start after an update, when the programs compile anew.
function _bootUpdateLine() {
  if (!window.electronAPI || !window.electronAPI.getAppVersion) return;
  window.electronAPI.getAppVersion().then((v) => {
    let prev = null;
    try { prev = localStorage.getItem(LAST_RUN_KEY); localStorage.setItem(LAST_RUN_KEY, v); } catch (e) { /* no storage */ }
    if (prev && prev !== v) _bootReport('start', t('Getting graphics ready after the update'));
  }).catch(() => {});
}

function bootUnderSplash() {
  if (isPane) return;
  _bootUpdateLine();
  let told = false;
  const tellMain = () => {
    if (told) return;
    told = true;
    if (window.electronAPI && window.electronAPI.bootIdle) window.electronAPI.bootIdle();
    gpuNoticeShow();
    // Any effect program the splash did not build (an app started unseen), one at a time while the DM is idle, then
    // the TV's fog themes.
    if (!appInBackground) fxWhenIdle(() => effectsWarmNext() || _tvWarmFogThemeNext());
  };
  if (!cloudPattern) generateCloudFrames(512, CLOUD_FRAME_COUNT);
  const started = Date.now();
  const afterClouds = () => {
    if (cloudFrames.length !== CLOUD_FRAME_COUNT && Date.now() - started < BOOT_STEP_MS) {
      setTimeout(afterClouds, 50);
      return;
    }
    _bootReport('clouds');
    if (!appInBackground) prewarmPlayer();
    const warm = _playerPrewarm;
    if (!warm) { tellMain(); return; }
    // toolbar.js's handler drops this window's messages until the button adopts it.
    const onReady = (e) => {
      if (e.source !== warm || !e.data || e.data.type !== 'PLAYER_READY') return;
      window.removeEventListener('message', onReady);
      try { warm.pixiWarmFogTheme(fogTheme); } catch (err) { /* the window went away */ }
      tellMain();
    };
    window.addEventListener('message', onReady);
    setTimeout(() => { window.removeEventListener('message', onReady); tellMain(); }, BOOT_STEP_MS);
  };
  const mapOpen = Promise.race([scenesReady, new Promise(r => setTimeout(r, BOOT_STEP_MS))]);
  mapOpen.then(() => {
    _bootReport('map');
    return appInBackground ? null : effectsWarmAll(BOOT_STEP_MS).then(modeFrameBuild);
  }).then(() => {
    _bootReport('effects');
    afterClouds();
  });
}

// The TV window, warm or live, that the DM window compiles programs in ahead of their use; null when there is none.
function _tvWindow() {
  return playerWindow && !playerWindow.closed ? playerWindow : _playerPrewarm && !_playerPrewarm.closed ? _playerPrewarm : null;
}

// The next fog theme compiled in the TV window (playerFogWarm.js); false when none is left or there is no TV window.
function _tvWarmFogThemeNext() {
  const w = _tvWindow();
  try { return !!w && typeof w.pixiWarmFogThemeNext === 'function' && w.pixiWarmFogThemeNext(); } catch (e) { return false; }
}

// An effect kind the DM window has just compiled, compiled in the TV window too while the GPU's cache holds it: left
// to the first map on the TV, it compiled in full there and froze both windows.
function tvWarmEffectKind(kind) {
  const w = _tvWindow();
  try { if (w && typeof w.effectsWarm === 'function') w.effectsWarm([kind]); } catch (e) { /* the window went away */ }
}

// Same name reuse, the other way round: a window still closing can answer to the name, so the
// warm handle lands on a corpse. Bounded, or a window that never closes stops the warming.
function prewarmPlayerAfter(dying) {
  if (!dying || dying.closed) { prewarmPlayer(); return; }
  let tries = 0;
  const poll = () => {
    if (dying.closed || ++tries > 40) prewarmPlayer();
    else setTimeout(poll, 50);
  };
  setTimeout(poll, 50);
}

// A whole hidden renderer, so a parent handing its map to the columns drops it.
// Answers the window still closing, for whatever is warmed next under its name.
function closePrewarmedPlayer() {
  const dying = _playerPrewarm;
  if (_playerPrewarm && !_playerPrewarm.closed) _playerPrewarm.close();
  _playerPrewarm = null;
  return dying;
}

// The button's "open": main.js keeps every Player window hidden until this.
function revealPlayerWindow() {
  playerWindow = (_playerPrewarm && !_playerPrewarm.closed) ? _playerPrewarm : openPlayerWindow();
  _playerPrewarm = null;
  if (!playerWindow) return;   // window.open can answer null; a throw here kills the button
  if (window.electronAPI && window.electronAPI.playerReveal) {
    window.electronAPI.playerReveal(playerWindowName());
  }
  // ⚠ A pre-warmed window announced itself while playerWindow was still null, so its PLAYER_READY
  // was dropped by the handler's source check. Ask again or nothing is ever sent to it.
  playerWindow.postMessage({ type: 'player-hello' }, '*');
}

// The Player button is a toggle: window.open on an already-open named window only re-navigates
// it, so without the close branch the second press looks dead.
function togglePlayerWindow() {
  if (playerWindow && !playerWindow.closed) {
    const dying = playerWindow;
    playerWindow.close();
    playerWindow = null;
    playerIsFullscreen = false;   // the next window reports its own state with PLAYER_READY
    if (typeof refreshPlayerControlUI === 'function') refreshPlayerControlUI();
    prewarmPlayerAfter(dying);   // the next press should be as fast as this one was
    return;
  }
  revealPlayerWindow();
}

// ─── Player map-request protocol ─────────────────────────────────────────────

// Deferred player resync: set when the Player asks for the map but the DM has no scene loaded yet.
// onSceneLoaded() flushes the pending request.
let _playerResyncPending = false;

// Retries need-map every 5s, up to 6 attempts, until mapOffscreen is populated.
// ⚠ NOT WHILE A MAP IS LOADING (playerMap.js): the DM's answer restarts that load, and a slow one never ends.
function initPlayerMapRetry() {
  let attempts = 0;
  function tryNeedMap() {
    if (mapOffscreen || !playerReplyTarget() || attempts >= 6) return;
    if (!_playerMapLoad) {
      attempts++;
      playerReplyTarget().postMessage({ type: 'need-map' }, '*');
    }
    setTimeout(tryNeedMap, 5000);
  }
  setTimeout(tryNeedMap, 4000);
}

// The one condition under which a push can go out at all. Shared with sendToPlayer's own guard.
// ⚠ currentScene is null while a switch or an import swaps the globals, and a push then carries
// the old map with the new map's size and a blank fog. A deferred resync flushes once it lands.
function canSendToPlayer() {
  return !!(currentScene && mapOffscreen && fogDataCanvas && playerWindow && !playerWindow.closed && !tvHeld);
}

// The DM's own push (Send, Space, Shift+S) lifts a hold; every automatic path stays behind it. In
// Manual it also delivers what was held besides fog (tvSent.js): animation and Turn first, then a map
// change the way Auto does it - cover, and the new map once the fog has closed.
function sendToPlayerNow() {
  tvHeldSet(false);
  deliverToPlayer();
}

function deliverToPlayer() {
  if (!canSendToPlayer() || tvSceneSendTimer) return;
  if (tvWaiting('theme')) syncFogThemeToPlayer(true);
  if (tvWaiting('scene')) {
    tvRelease('scene');
    playerWindow.postMessage({ type: 'scene-transition', phase: 'out' }, '*');
    tvSceneSendTimer = setTimeout(() => { tvSceneSendTimer = 0; deliverHeld(true); }, FOG_SCENE_COVER_MS);
    return;
  }
  deliverHeld(false);
}

function deliverHeld(sceneChange) {
  if (!canSendToPlayer()) return;
  // A first delivery carries the turn in its map message; a map already there is told apart.
  if (tvWaiting('turn') && !sceneChange) tvPost({ type: 'tv-fit', turn: tvFit.turn });
  // The drag's own framing, and the message that makes the Player follow the DM again.
  if (tvWaiting('view')) tvPost({ type: 'view-snap', ...minimapView });
  sendToPlayer(false, sceneChange);
  if (!sceneChange) weatherSendHeld();
}

// The TV shows a map other than the one open here: a ping would point at the wrong place.
function tvShowsOtherMap() { return tvWaiting('scene') || !!tvSceneSendTimer; }

// The map this window's TV shows now, else null. A column answers for its half of the TV (panes.js).
function tvShownSceneId() {
  if (!playerWindow || playerWindow.closed || tvHeld) return null;
  return tvShowsOtherMap() ? tvSceneId : (currentScene ? currentScene.id : null);
}

// A map change the DM left on the laptop is cancelled by opening another map.
function dropHeldSceneSend() {
  if (!tvSceneSendTimer) return;
  clearTimeout(tvSceneSendTimer);
  tvSceneSendTimer = 0;
}

// The open scene is gone: the TV closes its fog over it and falls back to its waiting screen.
function holdTvClear() {
  tvHeldSet(true);
  playerMapSent = false;
  tvSceneId = null;
  clearTimeout(autoSyncTimer);
  tvPost({ type: 'scene-clear' });
}

// Sends now if mapOffscreen is ready, else defers to onSceneLoaded(). True when the TV got tvSent.js's record.
//
// ⚠ THE FLAG MEANS "ASKED AND NOT YET SERVED", AND ONLY A REAL DELIVERY CLEARS IT, in sendMap()
// at the moment the payload goes out. Clearing it in onSceneLoaded leaves it clear after a flush
// that delivered nothing, and never clearing it leaves it set after a send that went out — which
// makes the next scene switch push a second payload mid-cover.
//
// Clearing it up front on "a send is possible" loses the deferred retry: the first send is
// ASYNCHRONOUS for a video scene, and its callback returns without sending when the clip is
// missing.
function onPlayerResyncRequest() {
  _playerResyncPending = true;
  playerMapSent = false;
  tvSceneId = null;   // a Player asking holds no map
  // Manual with anything held: the asking TV gets what it was last sent (tvSent.js), and the prep waits
  // for Send. ⚠ sendToPlayer reads the LIVE fog, so answering from it hands the TV every unsent reveal.
  if (!autoSync && (tvWaiting('scene') || tvUnsent())) {
    const sceneHeld = tvWaiting('scene');
    tvHold('scene');
    return tvReplay(rec => {
      _playerResyncPending = false;
      tvSceneId = rec.mapSceneId;
      // The same map back: Send then brings the held fog and view over it, with no cover.
      if (currentScene && rec.mapSceneId === currentScene.id) { playerMapSent = true; if (!sceneHeld) tvRelease('scene'); }
    });
  }
  sendToPlayer();
  return false;
}

// Called at the end of a successful switchScene load: if the Player asked for the map while the
// scene was loading, send it now. In Manual the TV waits on its fog for Send instead.
// ⚠ DOES NOT CLEAR THE FLAG. sendMap() clears it when the payload goes out, so a flush that
// delivers nothing leaves the request standing for the next scene load.
function onSceneLoaded() {
  if (!_playerResyncPending) return;
  if (!autoSync) { tvHold('scene'); return; }
  sendToPlayer();
}

function sendToPlayer(fogOnly = false, sceneChange = false) {
  if (!canSendToPlayer()) return;
  const viewHeld = tvWaiting('view');
  tvDelivered();

  // The fog's own pixels at 1/4 scale (native fogDataCanvas size). ⚠ NEVER ENCODED: a PNG encode of a
  // big map's fog ran 60+ ms on this thread, on the click's own path, and the Player decoded it again.
  const fogImage = fogDataCtx.getImageData(0, 0, fogDataCanvas.width, fogDataCanvas.height);

  // fogOnly=true (Auto-sync): omit view so player keeps its pan/zoom.
  // fogOnly=false (manual Send/Sync): include view so player follows DM viewport.
  let view;
  if (!fogOnly) view = viewHeld ? { ...minimapView } : dmVisibleRegion();

  // Only trigger a Player transition when fog actually changed.
  // Grid toggles / manual Send leave fogTransRafId null → fogChanged=false → no flash.
  const fogChanged = fogTransRafId !== null;

  if (!playerMapSent) {
    const sendMap = (mapUrl, mapType, mapSrc) => {
      tvPost({
        type: 'fog-update',
        mapUrl, mapType, mapWidth, mapHeight, fogImage, view, sceneChange, fogChanged,
        mapSceneId: currentScene ? currentScene.id : null,
        effects,
        lights: lightPolys, doors: doorLightQuads(),
        gridEnabled, gridSize, gridOffsetX, gridOffsetY, gridColor, gridOpacity, gridMode, gridLineWidth, gridLineStyle,
        fogTheme,
        tvTurn: tvFit.turn,
        ...weatherPayload(),
      }, mapSrc);
      playerMapSent = true;
      tvSceneId = currentScene ? currentScene.id : null;
      // THE ONE PLACE A FIRST DELIVERY ACTUALLY HAPPENS, so it is the one place the Player's
      // outstanding request is answered. Every branch above this can bail without sending.
      _playerResyncPending = false;
    };
    if (currentScene && currentScene.mapPath && window.electronAPI) {
      const sceneId = currentScene.id;
      window.electronAPI.getVideoFilePath(sceneId).then(absPath => {
        if (!absPath || !playerWindow || playerWindow.closed) return;
        sendMap('file:///' + absPath.replace(/\\/g, '/'), 'video', { sceneId });
      }).catch(() => {});   // the request stays pending, so the Player asks again
    } else if (mapVideoBlob) {
      sendMap(URL.createObjectURL(mapVideoBlob), 'video', { blob: mapVideoBlob });
    } else if (currentScene && currentScene.mapBlob) {
      sendMap(URL.createObjectURL(currentScene.mapBlob), 'image', { blob: currentScene.mapBlob });
    } else if (mapOffscreen) {
      mapOffscreen.toBlob(blob => {
        if (!playerWindow || playerWindow.closed) return;
        sendMap(URL.createObjectURL(blob), 'image', { blob });
      }, 'image/jpeg', 0.9);
    }
  } else {
    // Effects ride along as SHAPE DESCRIPTORS PLUS A MATERIAL NAME, never as pixels. The Player
    // paints the material itself from the same seeded masks.
    tvPost({
      type: 'fog-update',
      mapWidth, mapHeight, fogImage, view, sceneChange, fogChanged, effects,
      lights: lightPolys, doors: doorLightQuads(),
      gridEnabled, gridSize, gridOffsetX, gridOffsetY, gridColor, gridOpacity, gridMode, gridLineWidth, gridLineStyle,
    });
  }
}

// Sends the open map's fog theme to the Player: colour, tint and motion travel as one message, and
// the Player derives the rest from its own copy of the theme.
function syncFogThemeToPlayer(deliver) {
  // Manual holds a change until Send. `deliver` is Send itself and the Player's own hello.
  if (!autoSync && !deliver) { tvHold('theme'); return; }
  // A held TV waits too; the push that lifts the hold delivers it.
  if (tvHeld && !deliver) { tvOwe('theme'); return; }
  tvRelease('theme');
  tvPost({ type: 'fog-theme', theme: fogTheme });
}

// Turn: the open scene's picture of the TV, one of the three tiles (tvFit.js). Its own message, never a
// fog-update: that carries the live fog, so in Manual it would hand the TV every pending reveal. In
// Manual it waits for Send; a held or not-yet-mapped Player gets it with its next map.
function setSceneFit(tile) {
  if (paneForward('tv-fit', { tile })) return;   // two maps: the selected column owns the scene
  if (!currentScene) return;
  const next = fitForTile(tile);
  if (next.step === tvFit.step && next.turn === tvFit.turn) return;
  tvFit = next;
  doAutoSave();
  minimapSeedView();
  if (!autoSync) tvHold('turn');
  else if (canSendToPlayer() && playerMapSent) tvPost({ type: 'tv-fit', turn: tvFit.turn });
  minimapLayout();
}

// The DM sees the ping too, so they know what the TV got. A column's playerWindow is its own half.
function pingAt(mx, my) {
  showPing(mx, my);
  if (canSendToPlayer() && !tvShowsOtherMap()) playerWindow.postMessage({ type: 'ping', x: mx, y: my }, '*');
}

// ─── Auto-Sync helper ─────────────────────────────────────────────────────────
// Debounces an auto-save + Player fog push after every fog-changing operation. A discrete change
// (a room's fog, Reveal/Hide all, a door, an undo) passes true and goes out on the next tick, so the
// TV starts moving at once; a continuous one keeps the debounce. Manual still holds either way.
function scheduleAutoSync(now) {
  scheduleAutoSave();
  if (!autoSync) { tvHold('fog'); return; }
  clearTimeout(autoSyncTimer);
  autoSyncTimer = setTimeout(() => sendToPlayer(true), now ? 0 : 300);
}
