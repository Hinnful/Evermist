'use strict';
// player.js — the players' screen: fog alone until its first map, the PLAYER_READY handshake, resize, and its own
// pan and zoom. Called once from index.html in player mode. The DM's messages are
// playerMessages.js's, and a map payload playerMap.js's.

// ⚠ STARTS ON THE DM'S FIRST WORD, NEVER AT INIT. A pre-warmed window sits unheld, and a retry
// through that lands a `need-map` the DM accepts on adoption, blanking the players' fog.
var _playerRetryStarted = false;
function startPlayerMapRetryOnce() {
  if (_playerRetryStarted) return;
  _playerRetryStarted = true;
  initPlayerMapRetry();   // viewport.js: need-map to the DM until a map arrives
}

// Fog alone while the first map decodes, over the cover: the map's own frame has nothing to draw then.
function startLoadingFog() { kit.tv.waiting(() => ({ base: fogBaseColor, tint: fogTintColor, strength: FOG_TINT_ALPHA })); }

// Called from revealPlayer() when the cover lifts. ⚠ THE FOG STOPS EVEN WITH NO MAP: the error paths reveal too, and a map that never
// decodes would leave its loop running all session. Its place goes only when there IS a map.
function onPlayerMapShown() {
  if (_playerGlLost) return;
  kit.tv.waiting(null);
  if (mapOffscreen) kit.map.empty(false);
}

// ⚠ A LOST WEBGL CONTEXT TAKES THE FOG WITH IT, and an animated map's film under the clear canvas
// shows whole. The waiting fog covers until the context is back and has drawn a frame.
var _playerGlLost = false;
// The window's size, and the screen it is on as this window sees it. ⚠ On Wayland main cannot tell
// which screen holds a window, so 1″ grid (tvOneInch.js) finds the TV's screen from this.
function playerScreenReport() {
  const { width, height } = kit.size();
  return { screenW: width, screenH: height, scr: kit.screen() };
}
const _playerScreenSay = () => { const to = playerReplyTarget(); if (to) to.tell({ type: 'PLAYER_SCREEN', ...playerScreenReport() }); };

// The hello the DM adopts this window by. A single Player carries its fullscreen state, which main pushed
// at load while a warm window's own report could not reach the DM; a half's is the shell's.
function playerReadyMessage() {
  const m = { type: 'PLAYER_READY', ...playerScreenReport() };
  if (!paneId) m.fullScreen = !!playerIsFullscreen;
  return m;
}

function initPlayerContextLoss() {
  kit.tv.card(() => {
    _playerGlLost = true;
    kit.map.empty(true);
    startLoadingFog();
  }, () => {
    if (kit.fog.has()) rebuildFogEffect();
    viewportDirty = true; gridDirty = true;
    scheduleRender();
    kit.nextFrame(() => kit.nextFrame(() => {
      _playerGlLost = false;
      if (mapOffscreen) onPlayerMapShown();   // with no map yet the fog alone is the screen
    }));
  });
}

// Every effect kind compiled one at a time behind the half's own drawing, so a later placement does not freeze it.
function _fxWarmAside() {
  const next = () => { const p = kit.effects.warm.one(); if (p) p.then(() => setTimeout(next, 200)); };
  setTimeout(next, 1000);
}

// What the DM's window, or the shell of two maps, asks of this one.
if (isPlayer) kit.pages.gives({
  answerTo: page => bindReplyTarget(page),
  warmFog: look => kit.tv.fog.warm(look),
  warmNextFog: () => kit.tv.fog.warmNext(),
  warmEffects: kinds => kit.effects.warm.named(kinds),
  turnsLook: () => turnsLook(),
});

function initPlayer() {
  // ⚠ FOG ALONE: this screen says nothing, so with no map it is all there is on it.
  if (!mapOffscreen) startLoadingFog();

  // Pre-generate the cloud texture while the player sits on the idle screen. The first
  // set blocks for a second or two, and doing it lazily inside loadPlayerFog shows
  // the players a fully-revealed map until it finishes.
  kit.fog.clouds();

  // Before PLAYER_READY, which the DM's splash waits on for the warm window: the kinds the DM window has compiled,
  // which this window then takes from the GPU's program cache.
  // ⚠ A HALF OF THE TWO-MAP TV WARMS IN THE BACKGROUND INSTEAD: by then the DM window holds every kind, and two halves
  // compiling them all before they reported kept both dark for minutes on a slow GPU (a Windows CI runner).
  const dm = kit.pages.opener();
  if (paneId) _fxWarmAside(); else kit.effects.warm.named((dm && dm.asks('warmedEffects')) || []);
  if (playerReplyTarget()) playerReplyTarget().tell(playerReadyMessage());
  kit.when('rescaled', _playerScreenSay);   // a screen of another scale may resize nothing

  // Relay this window's fullscreen state to the DM. It is native window fullscreen, driven
  // from main.js, so this window has nothing to read it from either — main pushes it here.
  if (window.electronAPI && window.electronAPI.onFullscreenState) {
    window.electronAPI.onFullscreenState((data) => {
      playerIsFullscreen = !!(data && data.fullScreen);
      if (playerReplyTarget()) playerReplyTarget().tell({ type: 'PLAYER_FULLSCREEN', fullScreen: playerIsFullscreen });
    });
  }

  // A resize keeps the framing the DM gave (the newest view, a 1 inch zoom included) or, in free-look, the
  // centre and zoom the TV had, re-fitted to the new size.
  kit.when('resized', () => {
    const held = playerFollowDM ? null : captureCamera();   // ⚠ before syncSize, while the old size reads
    syncSize();
    _playerScreenSay();
    if (mapOffscreen) {
      viewLerpActive = false;   // its target was resolved for the old size
      if (playerFollowDM && lastDMView) applyView(lastDMView);
      else if (held) applyCamera(held);
      else fitToScreen();
      // The animated-map texture is sized from the viewport, so this is the one event
      // that has to reallocate it. Pan and zoom must not, and do not.
      kit.film.piece();
      viewportDirty = true;
      scheduleRender();
      reportPlayerView();
    }
  });

  initPlayerMessages();
  kit.tv.fullKeys(PLAYER_INBOX.fullscreen, () => !!playerIsFullscreen);
  initPlayerContextLoss();
  initPlayerHands();

  initStress();
  initMemProbe();
}

// The TV moved by its own mouse, which lets it go from the DM's view.
function initPlayerHands() {
  let held = null;   // where the press found the pointer and the map
  let toldAt = 0;
  const tell = () => {
    const now = performance.now();
    if (now - toldAt < 100) return;
    toldAt = now;
    reportPlayerView();
  };
  const moved = () => {
    tell();
    viewportDirty = true;
    scheduleRender();
  };
  const letGo = () => { if (playerFollowDM) { playerFollowDM = false; notifyDMOfMode(); } };
  const none = () => {};
  kit.mapHands({
    press: p => { if (mapOffscreen) held = { x: p.clientX, y: p.clientY, panX, panY }; return !!held; },
    move: p => {
      if (!held || !mapOffscreen) return;
      const { x: dx, y: dy } = turnDelta(p.clientX - held.x, p.clientY - held.y);
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) letGo();
      panX = held.panX + dx;
      panY = held.panY + dy;
      if (!playerFollowDM) tell();
      viewportDirty = true;
      scheduleRender();
    },
    // ⚠ The throttle drops the last moves of a quick drag, so the release reports where it ended.
    end: () => { if (held && !playerFollowDM) reportPlayerView(); held = null; },
    wheel: p => {
      if (!mapOffscreen) return true;
      const newZoom = Math.max(0.02, Math.min(20, zoom * (p.deltaY < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR)));
      const { x: mx, y: my } = clientToView(p.clientX, p.clientY);
      panX = mx - (mx - panX) * (newZoom / zoom);
      panY = my - (my - panY) * (newZoom / zoom);
      zoom = newZoom;
      letGo();
      moved();
      return true;
    },
    lift: none, left: none, right: none, double: none, drag: { on: () => false, cancel: none },
  });
}
