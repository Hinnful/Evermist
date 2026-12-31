'use strict';
// fogShade.js — the DM's fog on the screen. What the DM works over is the shade: hidden ground half grey and darker, one filter on the
// ground layer, plus a CSS-blended canvas that greys a film. The clouds are the players' view alone, so they draw only while the DM
// looks as they do.

let pixiFogBlurBT     = null; // BaseTexture from fogBlurCanvas
let pixiFogBlurTex    = null;
let pixiFogBlurSpr    = null;
let pixiFogBlurProxy  = null; // downscaled proxy when fogBlurCanvas exceeds MAX_TEXTURE_SIZE
let pixiFogBlurSrcCvs = null; // source canvas ref

let pixiFogCloudBT       = null; // BaseTexture from cloudBlendCanvas (512×512)
let pixiFogCloudTex      = null;
let pixiFogCloudSprs     = [];   // 3 TilingSprites, one per CLOUD_PASSES entry
let pixiFogCloudContainer = null;
let pixiFogCloudMaskSpr  = null; // standalone mask sprite (not in display list); shares pixiFogBlurTex
let pixiFogTintOverlay   = null; // the glow over the clouds
let pixiFogBaseColorRect = null; // the ground under them

let pixiFogDataBT     = null;
let pixiFogDataTex    = null;
let pixiFogBrushSpr   = null;
let pixiFogDataProxy  = null;
let pixiFogDataSrcCvs = null;

let pixiFogTransBT    = null;
let pixiFogTransTex   = null;
let pixiFogTransSpr   = null;
let pixiFogTransCvs   = null;

// The shade: mask m mixed from the outgoing mask to the current one by uT, so a fog change moves only the
// pixels whose mask changed. Hidden = half its colour, luminance x 0.75 plus a faint cool lift, blended by m; it reads the
// map and the weather under it, so it sits under the effects and the grid.
// ⚠ PREMULTIPLIED, AND OVER WHATEVER IS BEHIND. On an animated map the ground is see-through to the <video>,
// so the darkening is carried in alpha (k) and the video's grey comes from _dmShadeEl's CSS blend.
const DM_SHADE_FRAG = `
precision highp float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler, uMask, uPrev;
uniform vec4 inputSize, outputFrame, uView;
uniform vec2 uMapSize;
uniform float uT;
void main() {
  vec4 c = texture2D(uSampler, vTextureCoord);
  vec2 uv = (vTextureCoord * inputSize.xy + outputFrame.xy - uView.xy) / (uView.z * uMapSize);
  float m = uView.w >= 0. ? uView.w : mix(texture2D(uPrev, uv).a, texture2D(uMask, uv).a, uT);
  m *= step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  float k = 0.25 * m;
  vec3 g = mix(c.rgb, vec3(dot(c.rgb, vec3(.3, .59, .11))), .5 * m);
  gl_FragColor = vec4(g * (1. - k) + vec3(6., 6., 10.) / 255. * m, c.a + (1. - c.a) * k);
}`;
let _dmShade = null;
let _dmShadeEl = null, _dmShadeCvs = null, _dmShadeCtx = null;
let _dmShadeT = 1;
let _dmPreview = null;   // kit.fog.preview's
let _dmOutCvs = null, _dmOutTex = null;   // the 'outside' preview's mask, while it shows
let _dmBrushing = false;

// The colours over the clouds, and how strong the second is (kit.fog.look).
const _fogLook = { base: '', tint: '', strength: 0 };
const _fogNumber = hex => parseInt(hex.slice(1), 16);
function _fogRect(g, hex, alpha, w, h) { g.clear(); g.beginFill(_fogNumber(hex), alpha); g.drawRect(0, 0, w, h); g.endFill(); return g; }
function _fogSprite(texture, w, h) { const s = new PIXI.Sprite(texture); s.width = w; s.height = h; pixiFogLayer.addChild(s); return s; }

// ⚠ MAP-SIZED, AND FOR THE DM'S SCREEN ALONE: these end at the map's edge, which the players' fog must not.
function _fogShow() {
  if (!pixiApp) return;
  _fogHide();
  const { w, h } = _mapNow();
  pixiFogBlurSrcCvs = fogBlurCanvas;
  pixiFogBlurProxy = pixiClampCanvas(fogBlurCanvas);
  pixiFogBlurBT = _stageBase(pixiFogBlurProxy || fogBlurCanvas);
  pixiFogBlurTex = new PIXI.Texture(pixiFogBlurBT);
  pixiFogBlurSpr = _fogSprite(pixiFogBlurTex, w, h);

  // The clouds, masked by the same texture, so one upload keeps both in step. ⚠ The mask MUST stand in the fog's layer, or its bounds
  // are the map's own px and the mask's filter takes hundreds of MB for them.
  pixiFogCloudMaskSpr = _fogSprite(pixiFogBlurTex, w, h);
  pixiFogCloudMaskSpr.renderable = false;   // there for its place, not to be drawn
  pixiFogCloudBT = _stageBase(cloudBlendCanvas);
  pixiFogCloudTex = new PIXI.Texture(pixiFogCloudBT);
  pixiFogCloudContainer = new PIXI.Container();
  pixiFogCloudContainer.mask = pixiFogCloudMaskSpr;
  pixiFogLayer.addChild(pixiFogCloudContainer);
  pixiFogBaseColorRect = pixiFogCloudContainer.addChild(_fogRect(new PIXI.Graphics(), _fogLook.base, 1, w, h));
  pixiFogCloudSprs = CLOUD_PASSES.map(p => {
    const s = pixiFogCloudContainer.addChild(new PIXI.TilingSprite(pixiFogCloudTex, w, h));
    s.tileScale.set(p.scale * FOG_SCALE, p.scale * FOG_SCALE);   // a px of the fog is FOG_SCALE of the map
    s.tileRotation = p.angle;
    s.alpha = p.alpha;
    return s;
  });
  pixiFogTintOverlay = pixiFogCloudContainer.addChild(_fogRect(new PIXI.Graphics(), _fogLook.tint, _fogLook.strength, w, h));

  // The fog itself, shown only while a stroke is being painted.
  pixiFogDataSrcCvs = fogDataCanvas;
  pixiFogDataProxy = pixiClampCanvas(fogDataCanvas);
  pixiFogDataBT = _stageBase(pixiFogDataProxy || fogDataCanvas);
  pixiFogDataTex = new PIXI.Texture(pixiFogDataBT);
  pixiFogBrushSpr = _fogSprite(pixiFogDataTex, w, h);
  pixiFogBrushSpr.visible = false;

  _dmShadeInit(w, h);
  dmFogView();
}

function _dmShadeInit(mapW, mapH) {
  if (!_dmShade) {
    _dmShade = new PIXI.Filter(undefined, DM_SHADE_FRAG, {
      uMask: PIXI.Texture.EMPTY, uPrev: PIXI.Texture.EMPTY, uT: 1,
      uView: new Float32Array([0, 0, 1, -1]), uMapSize: new Float32Array(2),
    });
    _dmShade.apply = function (fm, input, output, clear) {
      const u = this.uniforms.uView;
      u[0] = pixiWorld.position.x; u[1] = pixiWorld.position.y; u[2] = pixiWorld.scale.x;
      fm.applyFilter(this, input, output, clear);
    };
  }
  _dmShade.uniforms.uMapSize[0] = mapW;
  _dmShade.uniforms.uMapSize[1] = mapH;
  _dmShadeT = 1;
  _dmBrushing = false;
  _dmShadeMasks();
  // The ground's bounds are nothing on an animated map, so the filter is given the screen to run over.
  pixiGroundLayer.filterArea = pixiApp.screen;
  pixiGroundLayer.filters = [_dmShade];

  if (!_dmShadeEl) {
    _dmShadeEl = document.createElement('div');
    _dmShadeEl.id = _map.names.shade;
    _dmShadeEl.className = 'map-shade';
    _dmShadeCvs = _dmShadeEl.appendChild(_mapCanvas());
    _dmShadeCtx = _dmShadeCvs.getContext('2d');
  }
  // Behind the map's own canvas and over the film, which is the backdrop it greys.
  _map.el.insertBefore(_dmShadeEl, pixiApp.view);
  _dmShadeCvs.width = fogBlurCanvas.width;
  _dmShadeCvs.height = fogBlurCanvas.height;
  _dmShadeEl.style.width = mapW + 'px';
  _dmShadeEl.style.height = mapH + 'px';
  dmShadePlace();
}

// The textures the shade mixes: the live brush stroke while brushing, else the outgoing mask to the current.
function _dmShadeMasks() {
  if (!_dmShade) return;
  const u = _dmShade.uniforms;
  if (_dmOutTex) { u.uMask = u.uPrev = _dmOutTex; u.uT = 1; _dmShadeDraw(); return; }
  const cur = (_dmBrushing ? pixiFogDataTex : pixiFogBlurTex) || PIXI.Texture.EMPTY;
  const fading = !_dmBrushing && !!pixiFogTransTex;
  u.uMask = cur;
  u.uPrev = fading ? pixiFogTransTex : cur;
  u.uT = fading ? _dmShadeT : 1;
  _dmShadeDraw();
}

// The <video>'s grey: the same mixed mask in a neutral grey, which mix-blend-mode turns into the video's
// own luminance. Redrawn only when the mask moves.
function _dmShadeDraw() {
  if (!_dmShadeCtx || !_dmShadeEl.classList.contains('shown')) return;
  const c = _dmShadeCtx, w = _dmShadeCvs.width, h = _dmShadeCvs.height;
  c.globalCompositeOperation = 'copy';
  c.globalAlpha = 1;
  if (_dmPreview === 'hide') { c.fillStyle = _mapValue('--map-shade'); c.fillRect(0, 0, w, h); return; }
  const cur = _dmOutCvs || (_dmBrushing ? pixiFogDataSrcCvs : pixiFogBlurSrcCvs);
  if (!cur) { c.clearRect(0, 0, w, h); return; }
  // 'lighter' adds alpha, so the two draws land on (1 - t) x old + t x new, the shader's own mix.
  if (!_dmOutCvs && !_dmBrushing && pixiFogTransCvs) {
    c.globalAlpha = 1 - _dmShadeT;
    c.drawImage(pixiFogTransCvs, 0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = _dmShadeT;
  }
  c.drawImage(cur, 0, 0, w, h);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = _mapValue('--map-shade');
  c.fillRect(0, 0, w, h);
}

// Placed exactly as the film is and in the same call, so the two move in one frame.
function dmShadePlace() { if (_dmShadeEl) _dmShadeEl.style.transform = _mapPlaced(_mapNow()); }

// Which fog the DM sees: looking as the players do, the clouds; what clearing it all would leave, nothing; else the shade.
function dmFogView() {
  const players = _mapNow().players, bare = _dmPreview === 'reveal';
  const on = !!_dmShade && pixiGroundLayer.filters !== null && !players && !bare;
  if (pixiFogLayer) pixiFogLayer.visible = players && !bare;
  if (_dmShade) {
    _dmShade.enabled = on;
    _dmShade.uniforms.uView[3] = _dmPreview === 'hide' ? 1 : -1;
  }
  if (_dmShadeEl) {
    _dmShadeEl.classList.toggle('shown', on && videoDOMActive);
    _dmShadeDraw();
  }
  _map.changed('frame');
}

// The shade reads this mask in place of the fog's own.
function _dmOutMask(cvs) {
  if (_dmOutTex) { _dmOutTex.destroy(true); _dmOutTex = null; }
  _dmOutCvs = cvs;
  if (cvs) _dmOutTex = new PIXI.Texture(new PIXI.BaseTexture(pixiClampCanvas(cvs) || cvs, { scaleMode: PIXI.SCALE_MODES.LINEAR }));
  _dmShadeMasks();
}

function pixiUpdateFogBlurTexture() {
  if (!pixiFogBlurBT) return;
  if (pixiFogBlurProxy && pixiFogBlurSrcCvs) pixiRefreshProxy(pixiFogBlurProxy, pixiFogBlurSrcCvs);
  pixiFogBlurBT.update();
  _dmShadeDraw();
}

// Each tick of the drift; `blended`: the clouds were painted anew. ⚠ The upload is the costly part, so it waits for that.
function pixiUpdateFogAnim(blended) {
  pixiFogCloudSprs.forEach((s, i) => { s.tilePosition.set(fogAnimOffsets[i].x, fogAnimOffsets[i].y); s.alpha = fogAnimAlphas[i]; });
  if (blended && pixiFogCloudBT) pixiFogCloudBT.update();
}

function pixiUpdateFogDataTexture() {
  if (!pixiFogDataBT) return;
  if (pixiFogDataProxy && pixiFogDataSrcCvs) pixiRefreshProxy(pixiFogDataProxy, pixiFogDataSrcCvs);
  pixiFogDataBT.update();
  if (_dmBrushing) _dmShadeDraw();
}

function pixiSetFogBrushing(active) {
  if (pixiFogBlurSpr)        pixiFogBlurSpr.visible        = !active;
  if (pixiFogCloudContainer) pixiFogCloudContainer.visible = !active;
  if (pixiFogBrushSpr)       pixiFogBrushSpr.visible       = active;
  _dmBrushing = !!active && !!pixiFogDataTex;
  if (active) pixiUpdateFogDataTexture();
  _dmShadeMasks();
}

// `prevCanvas` starts a fade from that mask; t then moves it.
function pixiSetFogTransition(prevCanvas, t) {
  if (!pixiApp) return;

  if (prevCanvas) {
    _dmTransDrop();
    pixiFogTransCvs = prevCanvas;
    pixiFogTransBT = _stageBase(pixiClampCanvas(prevCanvas) || prevCanvas);
    pixiFogTransTex = new PIXI.Texture(pixiFogTransBT);
    pixiFogTransSpr = new PIXI.Sprite(pixiFogTransTex);
    pixiFogTransSpr.width  = pixiFogBlurSpr ? pixiFogBlurSpr.width  : 0;
    pixiFogTransSpr.height = pixiFogBlurSpr ? pixiFogBlurSpr.height : 0;
    pixiFogLayer.addChildAt(pixiFogTransSpr, 0);
  }

  if (!pixiFogTransSpr) return;

  pixiFogTransSpr.alpha = 1 - t;
  if (pixiFogBlurSpr)        pixiFogBlurSpr.alpha        = t;
  if (pixiFogCloudContainer) pixiFogCloudContainer.alpha = t;
  _dmShadeT = t;
  _dmShadeMasks();
}

function _dmTransDrop() {
  if (pixiFogTransSpr) {
    pixiFogLayer.removeChild(pixiFogTransSpr);
    pixiFogTransSpr.destroy();
    pixiFogTransSpr = null;
  }
  if (pixiFogTransTex) { pixiFogTransTex.destroy(true); pixiFogTransTex = null; }
  pixiFogTransBT = null;
  pixiFogTransCvs = null;
}

function pixiEndFogTransition() {
  _dmTransDrop();
  if (pixiFogBlurSpr)        pixiFogBlurSpr.alpha        = 1;
  if (pixiFogCloudContainer) pixiFogCloudContainer.alpha = 1;
  _dmShadeT = 1;
  _dmShadeMasks();
}

function _fogHide() {
  _dmPreview = null;
  _dmOutMask(null);
  if (pixiGroundLayer) pixiGroundLayer.filters = null;
  if (_dmShadeEl) { _dmShadeEl.classList.remove('shown'); _dmShadeEl.remove(); }
  // The mask is let go of before what it masks, and it shares the blur's texture, so that is destroyed once.
  if (pixiFogCloudContainer) { pixiFogCloudContainer.mask = null; pixiFogCloudContainer.destroy({ children: true }); }
  for (const s of [pixiFogCloudMaskSpr, pixiFogBlurSpr, pixiFogBrushSpr]) if (s) s.destroy();
  for (const tex of [pixiFogCloudTex, pixiFogBlurTex, pixiFogDataTex]) if (tex) tex.destroy(true);
  pixiFogCloudContainer = pixiFogBaseColorRect = pixiFogTintOverlay = pixiFogCloudMaskSpr = pixiFogBlurSpr = pixiFogBrushSpr = null;
  pixiFogCloudSprs = [];
  pixiFogCloudTex = pixiFogBlurTex = pixiFogDataTex = pixiFogCloudBT = pixiFogBlurBT = pixiFogDataBT = null;
  pixiFogBlurProxy = pixiFogBlurSrcCvs = pixiFogDataProxy = pixiFogDataSrcCvs = null;
  pixiEndFogTransition();
}

Object.assign(kit.fog, {
  // On the DM's screen: the open map's fog put up, once it is laid, and taken down.
  show() { _fogShow(); pixiUpdateFogBlurTexture(); },
  hide: () => _fogHide(),
  // Its colours, '#rrggbb': the ground of it, and a glow over that of such a `strength`. On the players' screen the place round the map
  // takes the ground's.
  look(o) {
    Object.assign(_fogLook, o);
    if (_map.tv) { if (o.base) _map.el.style.setProperty('--fog-ground', o.base); return; }
    if (!pixiFogBaseColorRect) return;
    const { w, h } = _mapNow();
    _fogRect(pixiFogBaseColorRect, _fogLook.base, 1, w, h);
    _fogRect(pixiFogTintOverlay, _fogLook.tint, _fogLook.strength, w, h);
  },
  // What an action would leave, shown and nothing changed: 'reveal' all of it, 'hide' all of it, 'outside' all but the shapes of `o`, a
  // build's own; null puts the fog back.
  preview(kind, o) { _dmPreview = kind; _dmOutMask(kind === 'outside' ? _fogOutside(o) : null); dmFogView(); },
  // The DM begins or ends to look as the players do (the fact `players`). ⚠ The cleared ground is read once, as it begins.
  looked(on) { _fogBits = _fogCleared = null; if (on) _fogClearedRead(); dmFogView(); },
  // A stroke is being painted: the fog itself is shown in place of its soft mask, and `live` shows what was painted since.
  brushing: on => pixiSetFogBrushing(on),
  live: () => pixiUpdateFogDataTexture(),
});
