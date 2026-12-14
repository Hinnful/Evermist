'use strict';
// dmFogLayer.js — the DM's fog. What the DM works over is the shade: hidden ground half grey and darker, one
// filter pass on the ground layer, plus a CSS-blended canvas that greys an animated map's <video>. The
// cloud sprites in pixiFogLayer are the players' view alone (held H), so they draw only then.

// ⚠ MAP-SIZED, AND DM-ONLY. The Player's fog is the full-screen pass in playerFogPass.js; these
// sprites end at the map edge, which is exactly what the Player cannot use.
//
// Inside pixiFogLayer: [0] the prior fog snapshot that fades out during a transition, [1] the
// blurred fog canvas, [2] the cloud container masked to fog-opaque pixels.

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
let pixiFogTintOverlay   = null; // PIXI.Graphics tint rect; re-filled by pixiUpdateFogTintColor()
let pixiFogBaseColorRect = null; // PIXI.Graphics base-color rect (first child in cloud container)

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
const DM_SHADE_GREY = '#808080';
let _dmShade = null;
let _dmShadeEl = null, _dmShadeCvs = null, _dmShadeCtx = null;
let _dmShadeT = 1;
let _dmPreview = null;   // fogPreview.js: 'reveal', 'hide', 'outside' or null
let _dmOutCvs = null, _dmOutTex = null;   // the 'outside' preview's mask (fogOutsideMask), while it shows
let _dmBrushing = false;

// fogBlurCvs    — fogBlurCanvas (fog-scale, updated on mouseup)
// cloudBlendCvs — cloudBlendCanvas (512×512, cross-faded cloud frame, updated per anim tick)
function pixiInitFog(fogDataCvs, fogBlurCvs, cloudBlendCvs, mapW, mapH) {
  if (!pixiApp) return;
  pixiDestroyFog();

  {
    // DM: blur sprite + cloud TilingSprites masked by blur + brush sprite for live strokes.

    // --- Blur sprite: base blurred fog, always visible ---
    pixiFogBlurSrcCvs = fogBlurCvs;
    pixiFogBlurProxy  = pixiClampCanvas(fogBlurCvs);
    const blurSrc     = pixiFogBlurProxy || fogBlurCvs;
    pixiFogBlurBT  = PIXI.BaseTexture.from(blurSrc, { scaleMode: PIXI.SCALE_MODES.LINEAR });
    pixiFogBlurTex = new PIXI.Texture(pixiFogBlurBT);
    pixiFogBlurSpr = new PIXI.Sprite(pixiFogBlurTex);
    pixiFogBlurSpr.width  = mapW;
    pixiFogBlurSpr.height = mapH;
    pixiFogLayer.addChild(pixiFogBlurSpr);

    // Cloud TilingSprites and their mask. The mask re-uses pixiFogBlurTex, so BT.update() keeps it
    // in sync. ⚠ The mask sprite MUST be a child of pixiFogLayer, so getBounds() uses the stage
    // transform. Unparented it returns map-sized bounds and SpriteMaskFilter allocates hundreds of
    // megabytes of intermediate RenderTexture.
    pixiFogCloudMaskSpr = new PIXI.Sprite(pixiFogBlurTex);
    pixiFogCloudMaskSpr.width      = mapW;
    pixiFogCloudMaskSpr.height     = mapH;
    pixiFogCloudMaskSpr.renderable = false; // in the tree for transform, not for drawing
    pixiFogLayer.addChild(pixiFogCloudMaskSpr);

    pixiFogCloudBT  = PIXI.BaseTexture.from(cloudBlendCvs, { scaleMode: PIXI.SCALE_MODES.LINEAR });
    pixiFogCloudTex = new PIXI.Texture(pixiFogCloudBT);

    pixiFogCloudContainer = new PIXI.Container();
    pixiFogCloudContainer.mask = pixiFogCloudMaskSpr;
    pixiFogLayer.addChild(pixiFogCloudContainer);

    // Base colour rect, first child so it renders beneath clouds and tint. The container mask
    // clips it to fog-opaque pixels, so it recolours without touching fogBlurCanvas.
    pixiFogBaseColorRect = new PIXI.Graphics();
    pixiFogBaseColorRect.beginFill(parseInt(fogBaseColor.slice(1), 16), 1.0);
    pixiFogBaseColorRect.drawRect(0, 0, mapW, mapH);
    pixiFogBaseColorRect.endFill();
    pixiFogCloudContainer.addChild(pixiFogBaseColorRect);

    // CLOUD_PASSES is fog.js's, which loads AFTER this file - so read it at call time, never at
    // evaluation time.
    pixiFogCloudSprs = CLOUD_PASSES.map(p => {
      const ts = new PIXI.TilingSprite(pixiFogCloudTex, mapW, mapH);
      // tileScale: 1 fog-pixel = FOG_SCALE map-pixels, so tile covers p.scale * FOG_SCALE map-px per texture-px
      ts.tileScale.set(p.scale * FOG_SCALE, p.scale * FOG_SCALE);
      // tileRotation rotates just the tile pattern (PixiJS v7 TilingSprite property)
      if (typeof ts.tileRotation === 'number') ts.tileRotation = p.angle;
      ts.alpha = p.alpha;
      pixiFogCloudContainer.addChild(ts);
      return ts;
    });

    // Luminosity tint overlay, the source-atop tint from the Canvas-2D path. Inside the masked
    // container it is restricted to fog-opaque pixels, and pixiUpdateFogTintColor() re-fills it.
    pixiFogTintOverlay = new PIXI.Graphics();
    pixiFogTintOverlay.beginFill(parseInt(fogTintColor.slice(1), 16), FOG_TINT_ALPHA);
    pixiFogTintOverlay.drawRect(0, 0, mapW, mapH);
    pixiFogTintOverlay.endFill();
    pixiFogCloudContainer.addChild(pixiFogTintOverlay);

    // --- Brush sprite: raw fog data, shown during active brushing only ---
    pixiFogDataSrcCvs = fogDataCvs;
    pixiFogDataProxy  = pixiClampCanvas(fogDataCvs);
    const dataSrc     = pixiFogDataProxy || fogDataCvs;
    pixiFogDataBT  = PIXI.BaseTexture.from(dataSrc, { scaleMode: PIXI.SCALE_MODES.LINEAR });
    pixiFogDataTex = new PIXI.Texture(pixiFogDataBT);
    pixiFogBrushSpr = new PIXI.Sprite(pixiFogDataTex);
    pixiFogBrushSpr.width  = mapW;
    pixiFogBrushSpr.height = mapH;
    pixiFogBrushSpr.visible = false;
    pixiFogLayer.addChild(pixiFogBrushSpr);
  }

  _dmShadeInit(fogBlurCvs, mapW, mapH);
  dmFogView();
}

function _dmShadeInit(fogBlurCvs, mapW, mapH) {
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
    _dmShadeEl.id = 'dm-shade';
    _dmShadeEl.style.cssText = 'position:absolute;top:0;left:0;transform-origin:0 0;pointer-events:none;mix-blend-mode:saturation;opacity:.5;display:none;';   // half the colour, as the shader
    _dmShadeCvs = document.createElement('canvas');
    _dmShadeCvs.style.cssText = 'display:block;width:100%;height:100%;';
    _dmShadeEl.appendChild(_dmShadeCvs);
    _dmShadeCtx = _dmShadeCvs.getContext('2d');
  }
  // Behind the PixiJS canvas and over the <video>, which is the backdrop it greys.
  pixiApp.view.parentNode.insertBefore(_dmShadeEl, pixiApp.view);
  _dmShadeCvs.width = fogBlurCvs.width;
  _dmShadeCvs.height = fogBlurCvs.height;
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
  if (!_dmShadeCtx || _dmShadeEl.style.display === 'none') return;
  const c = _dmShadeCtx, w = _dmShadeCvs.width, h = _dmShadeCvs.height;
  c.globalCompositeOperation = 'copy';
  c.globalAlpha = 1;
  if (_dmPreview === 'hide') { c.fillStyle = DM_SHADE_GREY; c.fillRect(0, 0, w, h); return; }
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
  c.fillStyle = DM_SHADE_GREY;
  c.fillRect(0, 0, w, h);
}

// Placed exactly as the <video> is, from syncVideoDomTransform, so the two move in the same frame.
function dmShadePlace() {
  if (_dmShadeEl) _dmShadeEl.style.transform = seatTurnCss() + 'translate(' + panX + 'px,' + panY + 'px) scale(' + zoom + ')';
}

// Which fog the DM sees: the players' view shows the cloud sprites, a Reveal all preview nothing, else the shade.
function dmFogView(preview) {
  if (preview !== undefined) { _dmPreview = preview; _dmOutMask(preview === 'outside' ? fogOutsideMask() : null); }
  const tv = playersViewOn && _dmPreview !== 'reveal';
  const on = !!_dmShade && !!pixiGroundLayer && pixiGroundLayer.filters !== null && !playersViewOn && _dmPreview !== 'reveal';
  if (pixiFogLayer) pixiFogLayer.visible = tv;
  if (_dmShade) {
    _dmShade.enabled = on;
    _dmShade.uniforms.uView[3] = _dmPreview === 'hide' ? 1 : -1;
  }
  if (_dmShadeEl) {
    _dmShadeEl.style.display = on && videoDOMActive ? '' : 'none';
    _dmShadeDraw();
  }
  if (typeof scheduleRender === 'function') scheduleRender();
}

// Reveal outside rooms' preview: the shade reads this mask in place of the fog's own.
function _dmOutMask(cvs) {
  if (_dmOutTex) { _dmOutTex.destroy(true); _dmOutTex = null; }
  _dmOutCvs = cvs;
  if (cvs) _dmOutTex = new PIXI.Texture(new PIXI.BaseTexture(pixiClampCanvas(cvs) || cvs, { scaleMode: PIXI.SCALE_MODES.LINEAR }));
  _dmShadeMasks();
}

// Called on mouseup / polygon rebuild — uploads new fogBlurCanvas to GPU.
// Both pixiFogBlurSpr and pixiFogCloudMaskSpr share pixiFogBlurBT, so one update covers both.
function pixiUpdateFogBlurTexture() {
  if (!pixiFogBlurBT) return;
  if (pixiFogBlurProxy && pixiFogBlurSrcCvs) pixiRefreshProxy(pixiFogBlurProxy, pixiFogBlurSrcCvs);
  pixiFogBlurBT.update();
  _dmShadeDraw();
}

// Re-fills the PixiJS base color rect with a new hex color. Called on DM color picker change.
function pixiUpdateFogBaseColor(hexStr) {
  if (!pixiFogBaseColorRect) return;
  const { width: w, height: h } = pixiFogBaseColorRect;
  pixiFogBaseColorRect.clear();
  pixiFogBaseColorRect.beginFill(parseInt(hexStr.slice(1), 16), 1.0);
  pixiFogBaseColorRect.drawRect(0, 0, w, h);
  pixiFogBaseColorRect.endFill();
}

// Re-fills the PixiJS tint overlay with a new hex color. Called on DM color picker change.
// The overlay lives inside pixiFogCloudContainer (masked to fog-opaque pixels automatically).
function pixiUpdateFogTintColor(hexStr) {
  if (!pixiFogTintOverlay) return;
  const { width: w, height: h } = pixiFogTintOverlay;
  pixiFogTintOverlay.clear();
  pixiFogTintOverlay.beginFill(parseInt(hexStr.slice(1), 16), FOG_TINT_ALPHA);
  pixiFogTintOverlay.drawRect(0, 0, w, h);
  pixiFogTintOverlay.endFill();
}

// Called every fog animation tick: TilingSprite drift, plus the cloud frame upload.
// offsets and alphas are per pass, and a null entry keeps the current value.
// cloudChanged is true only when the caller repainted cloudBlendCanvas. The upload is the
// expensive part, so it is skipped otherwise.
function pixiUpdateFogAnim(offsets, alphas, cloudChanged) {
  if (!pixiFogCloudSprs.length) return;
  for (let i = 0; i < pixiFogCloudSprs.length; i++) {
    const spr = pixiFogCloudSprs[i];
    if (offsets && offsets[i]) {
      spr.tilePosition.x = offsets[i].x;
      spr.tilePosition.y = offsets[i].y;
    }
    if (alphas && alphas[i] != null) spr.alpha = alphas[i];
  }
  if (cloudChanged && pixiFogCloudBT) pixiFogCloudBT.update();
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

// prevCanvas starts a fade from that mask (a fade already running is replaced by one from its baked
// state, fogAnim.js); t then moves it.
function pixiSetFogTransition(prevCanvas, t) {
  if (!pixiApp) return;

  if (prevCanvas) {
    _dmTransDrop();
    const proxied = pixiClampCanvas(prevCanvas);
    const src = proxied || prevCanvas;
    pixiFogTransCvs = prevCanvas;
    pixiFogTransBT  = PIXI.BaseTexture.from(src, { scaleMode: PIXI.SCALE_MODES.LINEAR });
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

function pixiDestroyFog() {
  fogPreviewEnd();
  if (pixiGroundLayer) pixiGroundLayer.filters = null;
  if (_dmShadeEl) { _dmShadeEl.style.display = 'none'; if (_dmShadeEl.parentNode) _dmShadeEl.parentNode.removeChild(_dmShadeEl); }
  // Release mask before destroying container to avoid PixiJS filter teardown warnings
  if (pixiFogCloudContainer) pixiFogCloudContainer.mask = null;

  if (pixiFogCloudContainer) {
    pixiFogLayer.removeChild(pixiFogCloudContainer);
    pixiFogCloudContainer.destroy({ children: true });
    pixiFogCloudContainer = null;
  }
  pixiFogCloudSprs = [];

  // Mask sprite shares pixiFogBlurTex — destroy sprite only, not texture
  if (pixiFogCloudMaskSpr) { pixiFogLayer.removeChild(pixiFogCloudMaskSpr); pixiFogCloudMaskSpr.destroy(); pixiFogCloudMaskSpr = null; }

  if (pixiFogCloudTex) { pixiFogCloudTex.destroy(true); pixiFogCloudTex = null; }
  pixiFogCloudBT = null;

  if (pixiFogBlurSpr)  { pixiFogLayer.removeChild(pixiFogBlurSpr);  pixiFogBlurSpr.destroy();  pixiFogBlurSpr = null; }
  if (pixiFogBlurTex)  { pixiFogBlurTex.destroy(true);  pixiFogBlurTex = null; }
  pixiFogBlurBT     = null;
  pixiFogBlurProxy  = null;
  pixiFogBlurSrcCvs = null;

  if (pixiFogBrushSpr) { pixiFogLayer.removeChild(pixiFogBrushSpr); pixiFogBrushSpr.destroy(); pixiFogBrushSpr = null; }
  if (pixiFogDataTex)  { pixiFogDataTex.destroy(true);  pixiFogDataTex = null; }
  pixiFogDataBT     = null;
  pixiFogDataProxy  = null;
  pixiFogDataSrcCvs = null;

  pixiEndFogTransition();
}
