'use strict';
// playerMap.js — a map payload landing on the Player: the cover that hides the swap, the fog mask
// behind it, and the image or video the players end up looking at.

// _playerVideoGen bails a blob read that resolved after a newer switch. ⚠ A film still loading is dropped by kit.film.dropLoading()
// BEFORE cleanupVideo(), which cannot see it: a push overtaking it revokes the blob URL under an element still reading it, and
// Chromium reports net::ERR_FILE_NOT_FOUND while the newer push paints its own map.
var _playerVideoGen = 0;

// The map payload still decoding, image or video, and the newest fog-only update that arrived meanwhile.
// ⚠ A FOG-ONLY UPDATE DURING A LOAD NEVER REVEALS: the old map is still under the cover, and the new
// map's mask punched into it shows ground the players never earned. The landing applies it instead.
var _playerMapGen = 0;
var _playerMapLoad = null;   // { gen, fog }

// An older load goes on to its end, unseen: its address is given back only then (kit.map.readUrl).
function _playerMapLoadDrop() { _playerMapLoad = null; }
function _playerMapLoadStart() {
  _playerMapLoad = { gen: ++_playerMapGen, fog: null };
  return _playerMapGen;
}
function _playerMapLoadLive(gen) { return !!_playerMapLoad && _playerMapLoad.gen === gen; }

// The fog the landing applies: the newest that arrived while it decoded. Null when a newer load replaced it.
function _playerMapLoadEnd(gen, msg) {
  if (!_playerMapLoadLive(gen)) return null;
  const fog = _playerMapLoad.fog || msg;
  _playerMapLoad = null;
  return fog;
}

// The DM deleted the open scene: close the fog over it, drop it, and wait the way a Player does before its
// first map. The cover stays closed, which is where the next map's arrival expects it.
// ⚠ A MAP STILL LOADING IS DROPPED BEFORE THE CLOSE, not after it: one landing mid-close reveals itself.
function applyPlayerSceneClear() {
  _playerMapLoadDrop();
  kit.film.dropLoading();
  if (!closeFogOverMap(_playerDropMap)) _playerDropMap();
}

function _playerDropMap() {
  cleanupVideo();
  stopFogTransition();
  mapOffscreen = null; mapWidth = 0; mapHeight = 0;
  kit.fog.drop();
  setEffects([]);
  kit.map.noPicture();
  kit.map.empty(true);
  startLoadingFog();
}

// ⚠ A MAP THAT FAILS TO DECODE NEVER REVEALS: the old map is still under the cover, and the new scene's
// size, effects and later fog would land on it. It goes, the TV waits on its fog, and asks once again.
let _playerMapAskedAgain = false;
function _playerMapFailed() {
  _playerDropMap();
  if (_playerMapAskedAgain || !playerReplyTarget()) return;
  _playerMapAskedAgain = true;
  playerReplyTarget().tell({ type: 'need-map' });
}

function applyFogUpdate(msg) {
  if (msg.fogTheme !== undefined) receivePlayerFogTheme(msg.fogTheme, !!msg.mapUrl, true);
  // (retry loop in initPlayerMapRetry stops itself when mapOffscreen is set — no timer to clear)

  // Stay dark until map and fog are decoded and a render is queued, or the players see the old
  // scene or a half-applied fog. A first open has no 'out' phase, so the map would flash fog-less;
  // cover it the way a scene switch does, instantly, and let revealPlayer() ease it back.
  if (msg.mapUrl && fogCoverT < 1) {
    // The DM holds this payload back until the close has had its time, so normally this does
    // nothing. ⚠ If the cover has not landed, finish it NOW: everything below rewrites the map
    // size and camera, and doing that under a half-closed cover shows the swap.
    snapFogCover(1);              // also cancels the close, so the hold is stamped here
    kit.map.cover({ dark: true, blind: !(kit.fog.has() && kit.fog.cloudy()), now: true });
    _sceneFadeStart = Date.now();
  }
  // The scene's own Fit to TV, taken behind the cover with everything else about the new map.
  if (msg.mapUrl && msg.tvTurn !== undefined) setPlayerTurn(msg.tvTurn);
  // ⚠ THE WAITING FOG IS THE LOADING STATE and lies ABOVE the cover (map.css). It holds through the
  // first map's decode; onPlayerMapShown() takes it down once the map is on screen.
  if (mapOffscreen && !_playerGlLost) kit.map.empty(false);
  else if (msg.mapUrl) startLoadingFog();

  if (msg.view) lastDMView = msg.view;

  // Freeze the fog BEFORE anything the cloud transform reads changes. mapWidth is the first
  // of them; fitToScreen's camera and the new fog follow further down.
  if (msg.mapUrl && fogCoverT >= 1) kit.tv.fog.hold();

  mapWidth  = msg.mapWidth;
  mapHeight = msg.mapHeight;
  // Effects arrive as the polygon records themselves, so there is nothing to convert. ⚠ An empty
  // list is meaningful, which is why this checks for undefined rather than truthiness.
  if (msg.effects !== undefined) setEffects(msg.effects);
  if (msg.lights !== undefined) setLightPolys(msg.lights);
  if (msg.doors !== undefined) doorLights = msg.doors;   // lit with the mask they arrived with
  if (msg.mapUrl && msg.weather !== undefined) applyWeatherMessage({ weather: msg.weather, timeOfDay: msg.timeOfDay, mask: msg.weatherMask, instant: true });
  if (msg.gridEnabled !== undefined) {
    gridEnabled   = msg.gridEnabled;
    gridSize      = msg.gridSize      || gridSize;
    gridOffsetX   = msg.gridOffsetX   ?? gridOffsetX;
    gridOffsetY   = msg.gridOffsetY   ?? gridOffsetY;
    gridColor     = msg.gridColor     || gridColor;
    gridOpacity   = msg.gridOpacity   ?? gridOpacity;
    gridMode      = msg.gridMode      || gridMode;
    gridLineWidth = msg.gridLineWidth ?? gridLineWidth;
    gridLineStyle = normalizeGridLineStyle(msg.gridLineStyle);
    gridDirty   = true;
  }

  // revealPlayer() is defined in scenes.js — enforces SCENE_FADE_MIN_MS floor then lifts the cover.
  if (msg.mapUrl && msg.mapType === 'video') { startPlayerVideoMap(msg); return; }
  if (msg.mapUrl) { startPlayerImageMap(msg); return; }
  applyPlayerFogOnly(msg);
}

// skipTransition: scene switches must not blend old fog into new — show new state directly.
function loadPlayerFog(msg, skipTransition) {
  return new Promise(resolve => {
    const apply = () => {
      kit.fog.take(msg.fogImage, mapWidth, mapHeight);
      kit.fog.clouds();
      if (!skipTransition && msg.fogChanged) startFogTransition();
      rebuildFogEffect();
      // Now this scene has a cloud pattern, the flat blind hands over to real fog, which is what
      // gets the session's first map onto fog instead of navy. The cover is already at 1, so only
      // what draws it changes.
      // ⚠ GATED ON A TRANSITION BEING UP: every ordinary fog update lands here too, and touching
      // the cover on those blanks the players' screen mid-game.
      if (kit.map.covered() && kit.fog.has() && kit.fog.cloudy()) kit.map.cover({ blind: false });
      kit.fog.run();
      // The cloud transform stays PINNED here. It is re-anchored onto the new scene at the
      // end of the hold at full fog, one frame before the reveal — see openFogFromCover().
      resolve();
    };
    Promise.resolve().then(apply);   // after the caller has the promise, as the image's load event was
  });
}

function startPlayerVideoMap(msg) {
  kit.film.dropLoading();
  cleanupVideo();

  // ⚠ Play from a PRIVATE in-memory copy of the clip, never the file:// path the DM is already
  // streaming. Two <video> elements on one file starve Chromium's media pipeline and both
  // windows stall. Falls back to the shared URL if the in-memory read fails.
  const _gen = ++_playerVideoGen;
  const mapGen = _playerMapLoadStart();

  const beginPlayerVideo = (srcUrl) => {
    // A newer scene switch superseded this, video or image.
    if (_gen !== _playerVideoGen || !_playerMapLoadLive(mapGen)) {
      if (srcUrl && srcUrl.startsWith('blob:')) URL.revokeObjectURL(srcUrl);
      return;
    }
    kit.film.load(srcUrl).then(finishPlayerVideo, () => { if (_playerMapLoadEnd(mapGen, msg)) _playerMapFailed(); });

    function finishPlayerVideo(film) {
      const fogMsg = _playerMapLoadEnd(mapGen, msg);
      if (!fogMsg) return;
      _playerMapAskedAgain = false;
      mapOffscreen = kit.film.take(film, mapWidth, mapHeight);
      fitToScreen();
      const view = fogMsg.view || msg.view;
      if (playerFollowDM && view) applyView(view);
      reportPlayerView();
      // After the camera is settled, so the first texture holds the region the players will
      // see. Viewport-sized, never map-sized — the same cost on any map, and that figure is
      // also the per-frame GPU upload.
      kit.film.piece();
      loadPlayerFog(fogMsg, !!msg.sceneChange).then(() => {
        // loadFog already ran rebuildFogEffect(), which syncs the fog pass to the GPU.
        viewportDirty = true;
        scheduleRender();
        kit.film.play();
        revealPlayer();
      });
    }
  };

  if (window.electronAPI && window.electronAPI.readVideoFile && msg.mapSceneId) {
    const _mime = /\.mp4(\?|$)/i.test(msg.mapUrl) ? 'video/mp4' : 'video/webm';
    window.electronAPI.readVideoFile(msg.mapSceneId).then(function(buf) {
      if (buf) {
        // The DM's own URL goes UNUSED here, and for a legacy scene it is a blob: URL holding
        // the whole video. Nothing else releases it, so it is released at this one moment the
        // Player knows it will not be read.
        if (/^blob:/.test(msg.mapUrl)) URL.revokeObjectURL(msg.mapUrl);
        beginPlayerVideo(URL.createObjectURL(new Blob([buf], { type: _mime })));
      } else {
        beginPlayerVideo(msg.mapUrl);   // read failed — fall back to the shared file
      }
    }).catch(function() { beginPlayerVideo(msg.mapUrl); });
  } else {
    beginPlayerVideo(msg.mapUrl);
  }
}

function startPlayerImageMap(msg) {
  kit.film.dropLoading();
  cleanupVideo();
  // ⚠ THE FOG WAITS FOR THE MAP. Starting both decodes together saves a few tens of ms and
  // costs correctness: a map that fails to decode leaves the previous one on screen, and the
  // incoming scene's reveals would be punched into it - ground the players must not see.
  const gen = _playerMapLoadStart();
  kit.map.readUrl(msg.mapUrl, mapWidth, mapHeight, () => _playerMapLoadLive(gen)).then(picture => {
    // ⚠ A superseded decode must not land: mapWidth is already the newer map's.
    const fogMsg = _playerMapLoadEnd(gen, msg);
    if (!fogMsg) return;
    _playerMapAskedAgain = false;
    mapOffscreen = picture;
    kit.map.picture(mapOffscreen, mapWidth, mapHeight);
    fitToScreen();
    const view = fogMsg.view || msg.view;
    if (playerFollowDM && view) applyView(view);
    reportPlayerView();
    loadPlayerFog(fogMsg, !!msg.sceneChange).then(() => {
      viewportDirty = true;
      scheduleRender();
      revealPlayer();
    });
  }, () => { if (_playerMapLoadEnd(gen, msg)) _playerMapFailed(); });
}

function applyPlayerFogOnly(msg) {
  if (_playerMapLoad) { _playerMapLoad.fog = msg; return; }
  if (!mapOffscreen) return;   // a map that failed: no ground to reveal, and the next payload brings the fog
  if (playerFollowDM && msg.view) { applyView(msg.view); reportPlayerView(); }
  loadPlayerFog(msg, !!msg.sceneChange).then(() => {
    viewportDirty = true;
    scheduleRender();
    revealPlayer();
  });
}
