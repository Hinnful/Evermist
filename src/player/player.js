'use strict';
// Player-mode runtime: the loading card, the PLAYER_READY handshake, resize, and player
// pan/zoom. Called once from index.html in player mode. The DM's messages are
// playerMessages.js's, and a map payload playerMap.js's.

// ⚠ STARTS ON THE DM'S FIRST WORD, NEVER AT INIT. A pre-warmed window sits unheld, and a retry
// through that lands a `need-map` the DM accepts on adoption, blanking the players' fog.
var _playerRetryStarted = false;
function startPlayerMapRetryOnce() {
  if (_playerRetryStarted) return;
  _playerRetryStarted = true;
  initPlayerMapRetry();   // viewport.js: need-map to the DM until a map arrives
}

// The card's backdrop while the first map decodes: the app's own fog, drifting. Its own loop,
// because the render pipeline has no map to draw and does nothing on these frames.
var _loadingFogRaf = null;
function startLoadingFog() {
  if (_loadingFogRaf || !landing) return;
  landing.classList.add('loading');
  startFogAnim();   // fog.js: what advances the drift and morph this reads
  const cv = document.getElementById('landing-fog');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const tick = () => {
    const w = landing.clientWidth, h = landing.clientHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    drawLoadingFog(ctx, w, h);
    _loadingFogRaf = requestAnimationFrame(tick);
  };
  _loadingFogRaf = requestAnimationFrame(tick);
}

// Called from revealPlayer() when the cover lifts. ⚠ THE LOOP AND THE LOADING LINE STOP EVEN WITH
// NO MAP: the error paths reveal too, and a map that never decodes would leave the TV reading
// "Loading map…" all session. The card goes only when there IS a map.
function onPlayerMapShown() {
  if (!landing || _playerGlLost) return;
  if (_loadingFogRaf) { cancelAnimationFrame(_loadingFogRaf); _loadingFogRaf = null; }
  landing.classList.remove('loading');
  if (mapOffscreen) landing.style.display = 'none';
}

// ⚠ A LOST WEBGL CONTEXT TAKES THE FOG WITH IT, and an animated map's <video> under the clear canvas
// shows whole. The card's own 2D fog covers until the context is back and has drawn a frame.
var _playerGlLost = false;
// The window's size, and the screen it is on as this window sees it. ⚠ On Wayland main cannot tell
// which screen holds a window, so 1″ grid (tvOneInch.js) finds the TV's screen from this.
function playerScreenReport() {
  return { screenW: window.innerWidth, screenH: window.innerHeight,
    scr: { w: screen.width, h: screen.height, dpr: window.devicePixelRatio || 1 } };
}

// The hello the DM adopts this window by. A single Player carries its fullscreen state, which main pushed
// at load while a warm window's own report could not reach the DM; a half's is the shell's.
function playerReadyMessage() {
  const m = { type: 'PLAYER_READY', ...playerScreenReport() };
  if (!paneId) m.fullScreen = !!playerIsFullscreen;
  return m;
}

// A move to a screen of another scale may resize nothing, so the scale is watched on its own.
function watchPlayerScreenScale() {
  const mq = matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
  mq.addEventListener('change', () => {
    if (playerReplyTarget()) playerReplyTarget().postMessage({ type: 'PLAYER_SCREEN', ...playerScreenReport() }, '*');
    watchPlayerScreenScale();
  }, { once: true });
}

function initPlayerContextLoss() {
  const cv = pixiApp && pixiApp.view;
  if (!cv) return;
  cv.addEventListener('webglcontextlost', () => {
    _playerGlLost = true;
    landing.style.display = '';
    startLoadingFog();
  });
  cv.addEventListener('webglcontextrestored', () => {
    if (fogDataCanvas) rebuildFogEffect();
    viewportDirty = true; gridDirty = true;
    scheduleRender();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      _playerGlLost = false;
      if (mapOffscreen) onPlayerMapShown();   // with no map yet the card is the waiting screen
    }));
  });
}

// F11 and a double-click toggle the window's fullscreen, and Esc leaves it. The Player shows no UI,
// so these are the only way to reach it from the TV's own keyboard and mouse.
function initPlayerFullscreenKeys() {
  const toggle = () => {
    if (window.electronAPI) window.electronAPI.toggleFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };
  document.addEventListener('keydown', e => {
    if (e.code === 'F11') { e.preventDefault(); toggle(); }
    else if (e.code === 'Escape' && (playerIsFullscreen || document.fullscreenElement)) toggle();
  });
  document.addEventListener('dblclick', toggle);
}

// The effect kinds the window that opened this one has compiled; none when it cannot be read.
function _fxSourceKinds() {
  for (const w of [window.opener, window.parent !== window && window.parent, window.parent !== window && window.parent.opener]) {
    try { if (w && w !== window && typeof w.effectsWarmedKinds === 'function') return w.effectsWarmedKinds(); } catch (e) { /* gone */ }
  }
  return [];
}

// Every effect kind compiled one at a time behind the half's own drawing, so a later placement does not freeze it.
function _fxWarmAside() {
  const next = () => { const p = effectsWarmNext(); if (p) p.then(() => setTimeout(next, 200)); };
  setTimeout(next, 1000);
}

function initPlayer() {
  fogAnimEnabled = true; // player view always animates
  if (paneId) document.body.classList.add('stage-half');
  // ⚠ FOG ALONE: the card's text is hidden here (overlays.css), so a mapless Player needs this.
  if (!mapOffscreen) startLoadingFog();

  // Pre-generate the cloud texture while the player sits on the idle screen. The first
  // generateCloudFrames() blocks for a second or two, and doing it lazily inside loadFog shows
  // the players a fully-revealed map until it finishes.
  generateCloudFrames(512, CLOUD_FRAME_COUNT);

  // Before PLAYER_READY, which the DM's splash waits on for the warm window: the kinds the DM window has compiled,
  // which this window then takes from the GPU's program cache.
  // ⚠ A HALF OF THE TWO-MAP TV WARMS IN THE BACKGROUND INSTEAD: by then the DM window holds every kind, and two halves
  // compiling them all before they reported kept both dark for minutes on a slow GPU (a Windows CI runner).
  if (paneId) _fxWarmAside(); else effectsWarm(_fxSourceKinds());
  if (playerReplyTarget()) playerReplyTarget().postMessage(playerReadyMessage(), '*');
  watchPlayerScreenScale();

  // Relay this window's fullscreen state to the DM. It is native window fullscreen, driven
  // from main.js, so this window has nothing to read it from either — main pushes it here.
  if (window.electronAPI && window.electronAPI.onFullscreenState) {
    window.electronAPI.onFullscreenState((data) => {
      playerIsFullscreen = !!(data && data.fullScreen);
      if (!playerReplyTarget()) return;
      playerReplyTarget().postMessage({
        type: 'PLAYER_FULLSCREEN', fullScreen: !!(data && data.fullScreen),
      }, '*');
    });
  }

  // A resize keeps the framing the DM gave (the newest view, a 1 inch zoom included) or, in free-look, the
  // centre and zoom the TV had, re-fitted to the new size.
  window.addEventListener('resize', () => {
    const held = playerFollowDM ? null : captureCamera();   // ⚠ before syncSize, while the old size reads
    syncSize();
    if (playerReplyTarget()) playerReplyTarget().postMessage({ type: 'PLAYER_SCREEN', ...playerScreenReport() }, '*');
    if (mapBitmap || mapOffscreen) {
      viewLerpActive = false;   // its target was resolved for the old size
      if (playerFollowDM && lastDMView) applyView(lastDMView);
      else if (held) applyCamera(held);
      else fitToScreen();
      // The animated-map texture is sized from the viewport, so this is the one event
      // that has to reallocate it. Pan and zoom must not, and do not.
      if (mapVideo) initPlayerMapRegionTexture();
      viewportDirty = true;
      scheduleRender();
      reportPlayerView();
    }
  });

  initPlayerMessages();
  initPlayerFullscreenKeys();
  initPlayerContextLoss();

  // Player pan/zoom (free-look)
  let playerIsPanning = false;
  let playerPanStartX, playerPanStartY, playerPanStartPanX, playerPanStartPanY;
  let _playerViewThrottleTs = 0;
  function _postPlayerView() {
    const now = performance.now();
    if (now - _playerViewThrottleTs < 100) return;
    _playerViewThrottleTs = now;
    reportPlayerView();
  }

  container.addEventListener('mousedown', e => {
    if (!mapOffscreen) return;
    playerIsPanning = true;
    playerPanStartX = e.clientX; playerPanStartY = e.clientY;
    playerPanStartPanX = panX;   playerPanStartPanY = panY;
    e.preventDefault();
  });

  container.addEventListener('mousemove', e => {
    if (!playerIsPanning || !mapOffscreen) return;
    const { x: dx, y: dy } = turnDelta(e.clientX - playerPanStartX, e.clientY - playerPanStartY);
    if (playerFollowDM && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      playerFollowDM = false;
      notifyDMOfMode();
    }
    panX = playerPanStartPanX + dx;
    panY = playerPanStartPanY + dy;
    if (!playerFollowDM) _postPlayerView();
    viewportDirty = true;
    scheduleRender();
  });

  // ⚠ The throttle drops the last moves of a quick drag, so the release reports where it ended.
  window.addEventListener('mouseup', () => {
    if (playerIsPanning && !playerFollowDM) reportPlayerView();
    playerIsPanning = false;
  });

  container.addEventListener('wheel', e => {
    e.preventDefault();
    if (!mapOffscreen) return;
    const factor  = e.deltaY < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR;
    const newZoom = Math.max(0.02, Math.min(20, zoom * factor));
    const { x: mx, y: my } = clientToView(e.clientX, e.clientY);
    panX = mx - (mx - panX) * (newZoom / zoom);
    panY = my - (my - panY) * (newZoom / zoom);
    zoom = newZoom;
    if (playerFollowDM) {
      playerFollowDM = false;
      notifyDMOfMode();
    }
    _postPlayerView();
    viewportDirty = true;
    scheduleRender();
  }, { passive: false });

  initStress();
  initMemProbe();
}
