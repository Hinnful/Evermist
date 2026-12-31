'use strict';
// film.js — an animated map: its <video>, kept playing whatever the browser thinks of it. On the DM's screen it stands in the page
// under the map's layers, so the compositor shows it; on the players' it feeds the picture's texture and is never seen itself.

let mapVideo = null, mapVideoUrl = null;   // the open map's film, and its address, given back when it is a Blob's
let videoEnabled = false, videoDOMActive = false;
let videoRVFCId = null, videoLastRenderTs = 0;   // requestVideoFrameCallback's id: null is how a dead loop is known and restarted
let _filmLoading = null;                   // the players' next film, still loading: dropping the open one never touches it
let _videoWatchdogId = null, _videoLoopStartedAt = 0;
let _bufferingPause = false;               // stopped by us, to hold the presentation clock while the buffer fills

const FILM_FRAME_MS = 1000 / 24;           // the flat layers follow the film's place at most this often
const FILM_WATCH_MS = 3000;

const _filmTell = line => { if (_map.told) _map.told(line); };
const _filmPlay = () => mapVideo.play().catch(() => {});

// ── Opened and dropped ──
class _KitFilm { constructor(el) { this.w = el.videoWidth; this.h = el.videoHeight; _filmEls.set(this, el); Object.freeze(this); } }
_KitFilm.prototype.constructor = null;
const _filmEls = new WeakMap();

// The one way a film is opened: muted and looping. Resolves once its first frame is decoded; dropped and rejected when it will not
// play. ⚠ THE HANDLERS ARE on* PROPERTIES: a drop nulls them, and a dropped load never settles.
function _filmOpen(v, url) {
  v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
  return new Promise((resolve, reject) => {
    v.onerror = () => { _filmDrop(v); reject(new Error('Video load failed')); };
    v.oncanplay = () => {
      v.onerror = null; v.oncanplay = null;
      // Seeked, or 2 s on: a seek that never reports would hold the map for ever.
      v.onseeked = () => { v.onseeked = null; resolve(v); };
      v.currentTime = 0.001;
      setTimeout(() => { if (v.onseeked) { v.onseeked = null; resolve(v); } }, 2000);
    };
    v.src = url;
  });
}
// ⚠ removeAttribute + load(), never src = '': an empty src sends the element after the document.
function _filmDrop(v) {
  v.onerror = null; v.oncanplay = null; v.onseeked = null;
  v.pause();
  v.removeAttribute('src');
  v.load();
  v.remove();
}
function _filmMake() {
  const v = document.createElement('video');
  // ⚠ On the players' screen it fills the place from the start: the browser takes a tiny one for hidden and decodes it slowly. It is the
  // first thing in the place, so every canvas lies over it.
  v.className = _map.tv ? 'map-film' : 'map-film-aside';
  if (_map.tv) _map.el.insertBefore(v, _map.el.firstChild); else document.body.appendChild(v);
  return v;
}

// ── Kept playing ──
const _FILM_HEARS = {
  pause() {
    if (!videoEnabled || !mapVideo || _bufferingPause) return;
    _filmTell('event:pause rs=' + mapVideo.readyState);
    _filmPlay();
  },
  playing() {
    if (!videoEnabled || !mapVideo) return;
    _filmTell('event:playing rs=' + mapVideo.readyState);
    if (videoRVFCId === null) _filmFrames();
  },
  stalled() {
    if (!videoEnabled || !mapVideo) return;
    _filmTell('event:stalled rs=' + mapVideo.readyState);
    _filmPlay();
  },
  // The buffer ran dry. Paused, the presentation clock stands still; left running, the refill ends in a catch-up seek that jitters.
  waiting() {
    if (!videoEnabled || !mapVideo) return;
    _filmTell('event:waiting rs=' + mapVideo.readyState);
    if (mapVideo.paused) return;
    _bufferingPause = true;
    mapVideo.pause();
    const film = mapVideo;
    (function filled() {
      if (!_bufferingPause || !videoEnabled || mapVideo !== film) return;
      if (film.readyState < 3) { setTimeout(filled, 100); return; }
      _bufferingPause = false;
      _filmTell('buffer refilled rs=' + film.readyState + ' resuming');
      _filmPlay();
    })();
  },
};

// ⚠ NEITHER SCREEN DRAWS ITS MAP FROM HERE: the DM's is composited and the players' texture rides the ticker. It asks for a frame, so
// the film's place is written again, and it is the sign of life the watch reads.
function _filmFrames() {
  if (!videoEnabled || !mapVideo) return;
  videoRVFCId = mapVideo.requestVideoFrameCallback(() => {
    videoRVFCId = null;
    if (!videoEnabled || !mapVideo) return;
    const now = performance.now();
    if (now - videoLastRenderTs >= FILM_FRAME_MS) { videoLastRenderTs = now; _map.changed('frame'); }
    _filmFrames();
  });
}

// The browser silently pauses a muted film it takes for unseen. ⚠ Never seek here: with the buffer low it is refilling already, and a
// seek would break that off and jitter.
function _filmWatched() {
  if (!videoEnabled || !mapVideo) return;
  const rs = mapVideo.readyState, paused = mapVideo.paused;
  _filmTell('watchdog rs=' + rs + ' paused=' + paused + ' age=' + ((performance.now() - _videoLoopStartedAt) / 1000).toFixed(1) + 's');
  if (paused || rs < 3) {
    _filmTell('watchdog play() pa=' + paused + ' rs=' + rs);
    _filmTell('[STALL-FLUSH] best-effort disk sync point');
    _filmPlay();
  }
  if (videoRVFCId === null) { _filmTell('watchdog restart frame loop'); _filmFrames(); }
}

function _filmStop() {
  _filmTell('stopVideoLoop');
  clearInterval(_videoWatchdogId);
  _videoWatchdogId = null;
  videoEnabled = false;
  if (videoRVFCId !== null && mapVideo) { mapVideo.cancelVideoFrameCallback(videoRVFCId); videoRVFCId = null; }
}

// ── On the DM's screen: under the layers ──
function _filmShow() {
  _filmTell('activateVideoDom');
  mapVideo.className = 'map-film shown';
  mapVideo.removeAttribute('style');
  _map.el.insertBefore(mapVideo, _map.el.firstChild);
  videoDOMActive = true;
  dmFogView();
  if (pixiMapSprite) pixiMapSprite.visible = false;
  _filmPlace();
}
function _filmHide() {
  _filmTell('deactivateVideoDom');
  videoDOMActive = false;
  if (!_map.tv) dmFogView();
  if (pixiMapSprite) pixiMapSprite.visible = true;
}
function _filmPlace() {
  if (!videoDOMActive || !mapVideo) return;
  const at = _mapNow(), s = mapVideo.style;
  s.width = at.w + 'px';
  s.height = at.h + 'px';
  s.transform = _mapPlaced(at);
  dmShadePlace();
}

// ── On the players' screen: a piece of it, one texel to a screen px ──
// The cost is the screen's whatever the map's size. ⚠ The piece is the view GROWN BY A MARGIN, never the part of the map in view, which
// shrinks at an edge: a shrinking piece in a canvas of one size changes the texel's size with the camera, and the picture drifts
// against the fog. The margin takes float error and a late resize; the piece is worked out anew every frame.
const FILM_PIECE_MARGIN = 32;
let playerMapTexCanvas = null, playerMapTexCtx = null, _filmPieceBound = null;
let _filmDrawn = { t: -1, x: NaN, y: NaN, zoom: NaN };

function _filmPiece() {
  if (!mapVideo) return;
  const vp = kit.map.view(), w = Math.max(1, Math.round(vp.w) + FILM_PIECE_MARGIN * 2), h = Math.max(1, Math.round(vp.h) + FILM_PIECE_MARGIN * 2);
  if (!playerMapTexCanvas || playerMapTexCanvas.width !== w || playerMapTexCanvas.height !== h) {
    playerMapTexCanvas = _mapCanvas(w, h);
    playerMapTexCtx = playerMapTexCanvas.getContext('2d');
  }
  // The screen can tell its size several times for one change, and binding builds the texture anew.
  if (_filmPieceBound !== playerMapTexCanvas) { pixiSetMap(playerMapTexCanvas, w, h); _filmPieceBound = playerMapTexCanvas; }
  _filmPieceDraw();
  _map.changed('all');
}

// The piece's edge drawn on for a px past the map's: sampled between its last px and nothing, the outermost row fades to a dark rim.
// ⚠ It reads the FILM, not the canvas: a canvas drawn onto itself is read back, which costs more than the draw it protects.
function _filmBleed(c, k, zoom) {
  const px = 1 / zoom;   // one px of the canvas, in map units
  if (!(k.dw >= 1) || !(k.dh >= 1) || !(k.sw > px) || !(k.sh > px)) return;
  c.drawImage(mapVideo, k.sx, k.sy, k.sw, px, k.dx, k.dy - 1, k.dw, 1);
  c.drawImage(mapVideo, k.sx, k.sy + k.sh - px, k.sw, px, k.dx, k.dy + k.dh, k.dw, 1);
  c.drawImage(mapVideo, k.sx, k.sy, px, k.sh, k.dx - 1, k.dy, 1, k.dh);
  c.drawImage(mapVideo, k.sx + k.sw - px, k.sy, px, k.sh, k.dx + k.dw, k.dy, 1, k.dh);
}

function _filmPieceDraw() {
  if (!mapVideo || !playerMapTexCtx) return;
  const at = _mapNow(), c = playerMapTexCtx, w = playerMapTexCanvas.width, h = playerMapTexCanvas.height, vp = kit.map.view();
  const r = mapRegionForTexture(at.x, at.y, at.zoom, w, h, vp.w, vp.h), k = clampRegionToMap(r, at.w, at.h, at.zoom);
  // Cleared only where the map does not cover it: this runs on every frame of the film.
  if (!k || k.clear) c.clearRect(0, 0, w, h);
  if (k) {
    c.drawImage(mapVideo, k.sx, k.sy, k.sw, k.sh, k.dx, k.dy, k.dw, k.dh);
    if (k.clear) _filmBleed(c, k, at.zoom);
  }
  if (!pixiMapSprite) return;
  pixiMapSprite.position.set(r.x, r.y);
  pixiMapSprite.width = r.w;
  pixiMapSprite.height = r.h;
  pixiMapTexture.baseTexture.update();
}

// Each tick the film or the camera moved: on a paused film the frame never changes, and the piece would go stale under a moving
// camera. ⚠ AHEAD OF THE APP'S FRAME: the weather draws the map through the piece's place, and one moved after it slides against the fog.
function _filmTick() {
  if (!mapVideo || !playerMapTexCtx || mapVideo.readyState < 2) return;
  const at = _mapNow(), was = _filmDrawn, t = mapVideo.currentTime;
  if (t === was.t && at.x === was.x && at.y === was.y && at.zoom === was.zoom) return;
  was.t = t; was.x = at.x; was.y = at.y; was.zoom = at.zoom;
  _filmPieceDraw();
}

kit.film = {
  // A film by its address, or a file's: { w, h }, handed to take() once it is still wanted, or to drop(). ⚠ The open film goes first
  // (`close`), and its address with it.
  async load(from) {
    const url = typeof from === 'string' ? from : URL.createObjectURL(from), v = _filmMake();
    mapVideoUrl = url;
    if (_map.tv) _filmLoading = v;
    try { return new _KitFilm(await _filmOpen(v, url)); } catch (err) { if (_filmLoading === v) _filmLoading = null; kit.film.close(); throw err; }
  },
  drop(film) { _filmDrop(_filmEls.get(film)); },
  // The players' film still on its way, dropped.
  dropLoading() { const v = _filmLoading; _filmLoading = null; if (v) _filmDrop(v); },
  // The film becomes the open map's: answers its first frame as the map's picture, w by h. ⚠ The DM's screen holds no texture of it.
  take(film, w, h) {
    const v = _filmEls.get(film), still = _mapCanvas(w, h);
    still.getContext('2d').drawImage(v, 0, 0, w, h);
    if (_filmLoading === v) _filmLoading = null;
    mapVideo = v;
    if (_map.tv) { _filmDrawn = { t: -1, x: NaN, y: NaN, zoom: NaN }; pixiApp.ticker.add(_filmTick, null, PIXI.UPDATE_PRIORITY.INTERACTION); } else pixiClearMap();
    for (const [type, fn] of Object.entries(_FILM_HEARS)) v.addEventListener(type, fn);
    return still;
  },
  // ⚠ WITHOUT WAITING ON play(): a first play() that is broken off never settles, and nothing would ever restart the map.
  play() {
    if (!mapVideo) return;
    _filmStop();
    videoEnabled = true;
    videoLastRenderTs = 0;
    _videoLoopStartedAt = performance.now();
    _bufferingPause = false;
    _filmTell('startVideoLoop');
    if (!_map.tv) _filmShow();
    if (mapVideo.paused || mapVideo.ended) _filmPlay();
    _filmFrames();
    _videoWatchdogId = setInterval(_filmWatched, FILM_WATCH_MS);
  },
  close() {
    _filmTell('cleanupVideo');
    _filmHide();
    _filmStop();
    if (mapVideo) {
      for (const [type, fn] of Object.entries(_FILM_HEARS)) mapVideo.removeEventListener(type, fn);
      _filmDrop(mapVideo);
      mapVideo = null;
    }
    if (mapVideoUrl && mapVideoUrl.startsWith('blob:')) URL.revokeObjectURL(mapVideoUrl);
    mapVideoUrl = null;
    if (pixiApp) pixiApp.ticker.remove(_filmTick);
    playerMapTexCanvas = playerMapTexCtx = _filmPieceBound = null;
  },
  isOpen: () => !!mapVideo,
  // Whether the DM sees it, in the page itself.
  shown: () => videoDOMActive,
  // It stands where the camera says.
  place: () => _filmPlace(),
  // The players' screen, or its camera, is another one: the piece is cut anew.
  piece: () => _filmPiece(),
};
