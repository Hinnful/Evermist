'use strict';
// stage.js — what the map is drawn on: the WebGL canvas, its layers one on another, and the map's picture. One clock drives every
// layer: the ticker presents the picture, and the app's own frame rides it just before. Depends on window.PIXI (lib/pixi.min.js).

let pixiApp = null;
let pixiMapSprite = null, pixiMapTexture = null;

// ⚠ The effects lie ABOVE the picture and BELOW the fog. That order is the whole reason an effect in an unexplored room is hidden on
// the players' screen with no stripping guard. pixiGroundLayer holds the picture and the weather on it: what the DM's grey fog filters.
let pixiGroundLayer = null, pixiMapLayer = null, pixiWeatherLayer = null, pixiEffectsLayer = null, pixiFogLayer = null;
// ⚠ PAN AND ZOOM LIVE ON pixiWorld, NOT ON THE STAGE. The players' fog is drawn in SCREEN space and must escape that transform,
// which a child of a transformed stage cannot do.
let pixiWorld = null, pixiScreenLayer = null;

function _stageStart(o) {
  try {
    pixiApp = new PIXI.Application({ width: _map.el.clientWidth, height: _map.el.clientHeight, backgroundAlpha: 0, antialias: false, preferWebGLVersion: 2, view: document.createElement('canvas') });
  } catch (err) { o.failed(err); throw err; }   // no WebGL at all
  // ⚠ The ticker starts by itself and presents the stage; nothing calls render(). It carries the frame cap and is the ONLY clock.
  // Never cap a second loop beside it: same interval, different phase, and the flat layers slip against the picture during a pan.
  pixiApp.ticker.maxFPS = o.rate;
  // ABOVE Pixi's own render, so the app's frame draws the flat layers and moves the camera in the tick that presents them.
  pixiApp.ticker.add(o.frame, null, PIXI.UPDATE_PRIORITY.HIGH);
  pixiApp.view.id = _map.names.view;
  pixiApp.view.className = 'map-layer';
  _map.el.insertBefore(pixiApp.view, _map.layers.grid.el);

  const layer = into => into.addChild(new PIXI.Container());
  pixiWorld = layer(pixiApp.stage);
  pixiGroundLayer = layer(pixiWorld);
  pixiMapLayer = layer(pixiGroundLayer);
  pixiWeatherLayer = layer(pixiGroundLayer);
  pixiEffectsLayer = layer(pixiWorld);
  pixiFogLayer = layer(pixiWorld);
  pixiScreenLayer = layer(pixiApp.stage);   // above the world and outside its transform
}

// ── The map's picture ──
function pixiClearMap() {
  if (pixiMapTexture) { pixiMapTexture.destroy(true); pixiMapTexture = null; }
  if (pixiMapSprite) { pixiMapSprite.destroy(); pixiMapSprite = null; }
}
function pixiSetMap(picture, width, height) {
  if (!pixiApp) return;
  pixiClearMap();
  pixiMapTexture = new PIXI.Texture(_stageBase(pixiClampCanvas(picture) || picture));
  pixiMapSprite = new PIXI.Sprite(pixiMapTexture);
  pixiMapSprite.width = width;
  pixiMapSprite.height = height;
  pixiMapLayer.addChild(pixiMapSprite);
}
const _stageBase = (src, o) => PIXI.BaseTexture.from(src, { scaleMode: PIXI.SCALE_MODES.LINEAR, ...o });
const _stageTexture = src => new PIXI.Texture(_stageBase(src));

// A picture brought to the size this screen can show. ⚠ The one handed in stays whole: the loupe, the minimap and the thumbnail read it.
function _stagePicture(picture, w, h) {
  const screen = _mapNow().screen;
  let to;
  if (screen && screen.w && screen.h) to = computeOptimalTextureSize(screen.w, screen.h, w, h, pixiGetMaxTexSize(), coverageFactorFor(_map.tv));
  else {
    // ⚠ NOT DEAD: the screen is told a moment after the page starts, and a map opened before that lands here.
    const k = Math.min(1, Math.max(innerWidth, innerHeight) * 2 / Math.max(w, h));
    to = { w: Math.round(w * k), h: Math.round(h * k) };
  }
  if (to.w >= w && to.h >= h) return picture;
  const small = _mapCanvas(to.w, to.h);
  small.getContext('2d').drawImage(picture, 0, 0, to.w, to.h);
  return small;
}

// ── What the graphics card can hold ──
// WebGL's MAX_TEXTURE_SIZE is a hard limit, so an oversized map or fog is drawn through a smaller copy.
let pixiMaxTexSize = 0;
function pixiGetMaxTexSize() {
  if (!pixiMaxTexSize && pixiApp) { const gl = pixiApp.renderer.gl; pixiMaxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE); }
  return pixiMaxTexSize || 4096;
}
function pixiClampCanvas(src) {
  const max = pixiGetMaxTexSize();
  if (src.width <= max && src.height <= max) return null;
  const k = Math.min(max / src.width, max / src.height), copy = _mapCanvas(Math.floor(src.width * k), Math.floor(src.height * k));
  copy.getContext('2d').drawImage(src, 0, 0, copy.width, copy.height);
  return copy;
}
function pixiRefreshProxy(copy, src) {
  const c = copy.getContext('2d');
  c.clearRect(0, 0, copy.width, copy.height);
  c.drawImage(src, 0, 0, copy.width, copy.height);
}

// True when WebGL draws without the graphics card; false when the driver hides its name.
function pixiRendererIsSoftware() {
  const gl = pixiApp && pixiApp.renderer.gl, info = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return !!info && isSoftwareRenderer(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

// A file's or a Blob's picture, whole, on a canvas of its own size or of w by h. An <img> reads what createImageBitmap refuses, an SVG
// among it, and a Blob known to be a photograph is decoded off the main thread.
function _stageImage(url) {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('unreadable')); img.src = url; });
}
async function _stageRead(blob, w, h) {
  const url = w ? null : URL.createObjectURL(blob);
  try {
    const src = w ? await createImageBitmap(blob) : await _stageImage(url), cv = _mapCanvas(w || src.naturalWidth, h || src.naturalHeight);
    cv.getContext('2d').drawImage(src, 0, 0);
    if (src.close) src.close();
    return cv;
  } finally { if (url) URL.revokeObjectURL(url); }
}

// A picture by its address, w by h; the address is a Blob's and is given back once the decode ends. ⚠ NEVER SOONER: given back while it is
// read, the read fails. Null when `wanted()` says no more, so nothing is drawn for it.
async function _stageReadUrl(url, w, h, wanted) {
  try {
    const img = await _stageImage(url);
    if (!wanted()) return null;
    const cv = _mapCanvas(w, h);
    cv.getContext('2d').drawImage(img, 0, 0);
    return cv;
  } finally { URL.revokeObjectURL(url); }
}

Object.assign(kit.map, {
  // o: { rate: frames a second at most, frame(): the app's own part of each one, failed(err): there is no WebGL here }.
  start: o => _stageStart(o),
  // One tick of what moves by itself: the effects, the weather, the lights. The app calls it first in its own frame.
  step() { pumpEffects(); pumpWeather(); pumpLights(); },
  // Frames a second at most from here on, 0 for as many as the screen takes.
  rate(fps) { if (pixiApp) pixiApp.ticker.maxFPS = fps; },
  running: () => !!pixiApp,
  // Nobody looks at the window: nothing is presented until it is seen again.
  asleep(on) { if (pixiApp) { if (on) pixiApp.ticker.stop(); else pixiApp.ticker.start(); } },
  software: () => pixiRendererIsSoftware(),

  // The view's own size, in the px everything on the map is drawn in.
  view: () => (pixiApp ? { w: pixiApp.renderer.width, h: pixiApp.renderer.height } : kit.marks.size()),
  camera(zoom, x, y) { if (pixiWorld) { pixiWorld.position.set(x, y); pixiWorld.scale.set(zoom, zoom); } },

  // Answers the picture, which the app hands back whole: `picture`, `loupe` and the minimap's drawing take it.
  read: _stageRead,
  readUrl: _stageReadUrl,
  picture(picture, w, h) { pixiSetMap(_stagePicture(picture, w, h), w, h); },
  noPicture: () => pixiClearMap(),
  hasPicture: () => !!pixiMapSprite,
});
