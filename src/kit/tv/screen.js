'use strict';
// screen.js — the players' screen as a page: a map that follows the camera sent to it and nothing over it, no button, no word. Fog alone
// while there is no map, the grid under the fog, a graphics card that went away, and the window's own full screen. The fog itself is
// fogFrame.js, a picture shown to both sides picture.js, the turn order turns.js.

// ── The grid under the fog ──
// Drawn flat, off the page (kit.map.under), and shown INSIDE the picture's canvas beneath the fog: a layer of the page above that canvas
// would put its lines over unexplored ground.
let pixiPGridSpr = null;
let pixiPGridBT  = null;
let pixiPGridCvs = null;

function pixiSetPlayerGrid(cvs) {
  if (!pixiApp || !pixiScreenLayer || !cvs || pixiPGridCvs === cvs) return;
  pixiDestroyPlayerGrid();
  pixiPGridCvs = cvs;
  pixiPGridBT  = PIXI.BaseTexture.from(cvs, { scaleMode: PIXI.SCALE_MODES.NEAREST });
  pixiPGridSpr = new PIXI.Sprite(new PIXI.Texture(pixiPGridBT));
  pixiScreenLayer.addChildAt(pixiPGridSpr, 0);   // index 0: under the fog mesh, always
}

// ⚠ Only once the grid was drawn again: this uploads a texture of the screen's size and costs more than the fog's own pass.
// ⚠ THE SIZE FIRST: the canvas is resized in place and BaseTexture.update() does not read it again, so a stale one stretches the sprite
// and the grid slides against the map.
function pixiUploadPlayerGrid() {
  if (!pixiPGridBT) return;
  if (pixiPGridBT.realWidth  !== pixiPGridCvs.width ||
      pixiPGridBT.realHeight !== pixiPGridCvs.height) {
    pixiPGridBT.setRealSize(pixiPGridCvs.width, pixiPGridCvs.height);
  }
  if (pixiPGridSpr) {
    pixiPGridSpr.width = pixiPGridCvs.width;
    pixiPGridSpr.height = pixiPGridCvs.height;
    pixiPGridSpr.visible = true;
  }
  pixiPGridBT.update();
}

// The grid switched off. Hiding beats uploading a blank canvas, and keeps the texture for later.
function pixiHidePlayerGrid() {
  if (pixiPGridSpr) pixiPGridSpr.visible = false;
}

function pixiDestroyPlayerGrid() {
  if (pixiPGridSpr) {
    if (pixiScreenLayer) pixiScreenLayer.removeChild(pixiPGridSpr);
    pixiPGridSpr.destroy();
    pixiPGridSpr = null;
  }
  if (pixiPGridBT) { pixiPGridBT.destroy(); pixiPGridBT = null; }
  pixiPGridCvs = null;
}

// ── Fog alone ──
// Its own loop: the map's frame has no map to draw and does nothing then.
const _tvWait = { el: null, stop: null };
function _tvWaiting(facts) {
  const place = _map.empty;
  if (!place || (!!facts === !!_tvWait.stop)) return;
  place.classList.toggle('waiting', !!facts);
  if (!facts) { _tvWait.stop(); _tvWait.stop = null; return; }
  if (!_tvWait.el) { _tvWait.el = _mapCanvas(); _tvWait.el.className = 'map-empty-fog'; place.prepend(_tvWait.el); }
  const el = _tvWait.el, c = el.getContext('2d');
  const tick = () => {
    _mapFit(el, { w: place.clientWidth, h: place.clientHeight });
    _tvWaitDraw(c, el.width, el.height, facts());
    _tvWait.stop = kit.nextFrame(tick);
  };
  kit.fog.run();   // what moves the clouds this draws
  _tvWait.stop = kit.nextFrame(tick);
}

kit.tv = {
  // Fog alone, drifting, over the whole of the screen and over a closed cover, for as long as there is no map; null takes it off. facts()
  // answers { base, tint, strength } at every frame.
  waiting: facts => _tvWaiting(facts),
  // The grid drawn (kit.grid, on 'under') put on the screen under the fog; `on` false takes it off and keeps it for later.
  grid(on) { if (on) { pixiSetPlayerGrid(kit.map.under()); pixiUploadPlayerGrid(); } else pixiHidePlayerGrid(); },
  // ⚠ A graphics card that went away TAKES THE FOG WITH IT, and a film under the clear canvas shows whole. gone() as it goes; back() as it
  // is back, before anything was drawn on it again.
  card(gone, back) {
    if (!pixiApp) return;
    pixiApp.view.addEventListener('webglcontextlost', () => gone());
    pixiApp.view.addEventListener('webglcontextrestored', () => back());
  },
  // The screen shows no control, so these are the only way to its full screen from the keyboard and the mouse of the TV itself: F11 and a
  // double press toggle it, Esc leaves it. on(): whether the window fills its screen now.
  fullKeys(toggle, on) {
    document.addEventListener('keydown', e => {
      if (e.code === 'F11') { e.preventDefault(); toggle(); } else if (e.code === 'Escape' && (on() || document.fullscreenElement)) toggle();
    });
    document.addEventListener('dblclick', () => toggle());
  },
  // Nothing of the browser's own on the page: no scroll, no zoom, no menu.
  bare() { for (const type of ['wheel', 'touchmove', 'contextmenu']) window.addEventListener(type, e => e.preventDefault(), { passive: false }); },
};
