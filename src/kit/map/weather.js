'use strict';
// weather.js — weather over the map. One full-screen mesh between the picture and the fog, a second one that fades the outgoing preset
// away, a mask of the ground under a roof so nothing falls indoors, and the map's blurred brightness and sand-pile mask baked once per
// map. The numbers are weatherPlan.js's, the shader weatherShader.js's.
//
// ⚠ UNDER THE FOG ON BOTH SCREENS, which is what keeps weather off ground nobody has revealed. It lies above the picture and below the
// effects, because the pass REPLACES the map's px.
// ⚠ NO WEATHER AND NO TIME OF DAY MEANS NO DRAW: the meshes hide once the last puddles and snow dry.
// The time of day (dayLight.js) grades the map inside this pass, so weather runs on the graded px.

const WEATHER_DM_STRENGTH = 1 / 3;
const WEATHER_BLUR_W = 128;

let _wxId = 'none';
let _wxGeom = null, _wxMain = null, _wxOld = null;
let _wxSize = '';
let _wxPrev = null, _wxPrevLevel = 1, _wxSwitchAt = 0;
let _wxLast = performance.now(), _wxSim = 0;
const _wxT0 = performance.now();
let _wxLevels = { wet: 0, snow: 0, ash: 0, sand: 0 };
let _wxNextFlash = 0, _wxFlashAt = -1e9, _wxGustNext = 0, _wxGust = null, _wxGustAt = 0;
let _wxMaskCvs = null, _wxMaskTex = null, _wxGlowReveal = null;
let _wxBlurTex = null, _wxPileTex = null, _wxGroundFor = null;

const _wxActive = () => _wxId !== 'none' || !!_wxPrev || weatherGroundLeft(_wxLevels) || todActive();

// ── The ground under a roof ──
function _wxSetMask(cvs) {
  const old = _wxMaskTex;
  _wxMaskCvs = cvs;
  _wxMaskTex = _stageTexture(cvs);
  for (const m of [_wxMain, _wxOld]) if (m) m.shader.uniforms.uRoom = _wxMaskTex;
  if (old) old.baseTexture.destroy();
  todRoomGlow(cvs);
}

// Through the same rounded path the fog is painted by, at the fog's own scale, so a rounded or holed shape matches it.
function _wxPaintRooms(cvs, shapes) {
  const c = cvs.getContext('2d');
  c.clearRect(0, 0, cvs.width, cvs.height);
  c.fillStyle = _mapInk('edit');
  // The first in the list last, so it wins: one under the open sky takes out what lies under it.
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (!s.vertices || s.vertices.length < 3) continue;
    c.globalCompositeOperation = s.sky ? 'destination-out' : 'source-over';
    _fogTrace(c, _fogShape(s), _fogHere);
    c.fill();
  }
  c.globalCompositeOperation = 'source-over';
}
const _wxMaskSize = () => { const { w, h } = _mapNow(); return [Math.max(1, Math.ceil(w / FOG_SCALE)), Math.max(1, Math.ceil(h / FOG_SCALE))]; };

// ── The ground ──
// Mist, ash and dust read the map's brightness over a small area (a tree or a rock counts, a dark px does not), and dust its
// sand-pile mask, both from one still of the map, on both screens (dayLight.js).

function _wxNeedsGround(p) {
  return p.w >= 4 || _wxLevels.ash > 0.001 || _wxLevels.sand > 0.001 || (!!_wxPrev && WEATHER_PRESETS[_wxPrev].w >= 4);
}

function _wxGroundTextures(p) {
  const src = _wxNeedsGround(p) ? todMapStill() : null;
  if (!src) return;
  const key = todStillKey(src);
  if (key === _wxGroundFor) return;
  _wxGroundFor = key;
  const sw = src.videoWidth || src.width, sh = src.videoHeight || src.height;
  const w = Math.min(WEATHER_BLUR_W, sw), h = Math.max(1, Math.round(sh * w / sw));
  const cvs = _mapCanvas(w, h);
  const ctx = cvs.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  const L = new Float32Array(w * h).fill(0.5);
  try {
    ctx.drawImage(src, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  } catch (_) { /* a still the page may not read leaves flat ground: even mist, no piles */ }
  const B = todBlur(L, w, h, 1.2);
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const v = Math.round(B[i] * 255); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  const pw = w * 2, ph = h * 2, pile = weatherPileMask(B, w, h, pw, ph, sw / sh);
  const pc = _mapCanvas(pw, ph);
  const pctx = pc.getContext('2d'), pimg = pctx.createImageData(pw, ph);
  for (let i = 0; i < pw * ph; i++) { pimg.data[i * 4] = Math.round(pile[i] * 255); pimg.data[i * 4 + 3] = 255; }
  pctx.putImageData(pimg, 0, 0);
  const oldB = _wxBlurTex, oldP = _wxPileTex;
  _wxBlurTex = _stageTexture(cvs);
  _wxPileTex = _stageTexture(pc);
  if (oldB) oldB.baseTexture.destroy();
  if (oldP) oldP.baseTexture.destroy();
}

// ── The meshes ──

function _wxMakeMesh() {
  const shader = PIXI.Shader.from(WEATHER_VERT, weatherFrag(), {
    uMap: PIXI.Texture.WHITE, uRoom: _wxMaskTex,
    uT: 0, uSim: 0, uWind: 0, uAspect: 1, uInt: 0, uCell: 0, uLines: 0, uBeams: 0, uAlpha: 1, uGustA: 0,
    uDark: 0, uFlash: 0, uWet: 0, uSnowC: 0, uStr: 1, uOverlay: 0, uFloor: 0,
    uRoomGlow: PIXI.Texture.EMPTY, uLamp: PIXI.Texture.EMPTY, uTod: new Float32Array(3),
    uBlur: PIXI.Texture.EMPTY, uPile: PIXI.Texture.EMPTY, uAshC: 0, uSandC: 0,
    uGustC: new Float32Array(2), uMapSize: new Float32Array(2),
    uRect: new Float32Array(4), uP1: new Float32Array(4), uP2: new Float32Array(4), uW: 3,
  });
  const mesh = new PIXI.Mesh(_wxGeom, shader);
  mesh.blendMode = PIXI.BLEND_MODES.NORMAL;
  mesh.visible = false;
  pixiWeatherLayer.addChild(mesh);
  return mesh;
}

function _wxBuild() {
  _wxGeom = new PIXI.Geometry()
    .addAttribute('aPos', new PIXI.Buffer(new Float32Array(8), false, false), 2)
    .addIndex([0, 1, 2, 0, 2, 3]);
  if (!_wxMaskTex) _wxSetMask(_mapCanvas(1, 1));
  _wxMain = _wxMakeMesh();
  _wxOld = _wxMakeMesh();
  _wxSize = '';
}

// One draw of one preset. `alpha` is what the fade lets through; `floor` draws the graded map under it.
function _wxDraw(mesh, p, I, flash, alpha, f, floor) {
  const u = mesh.shader.uniforms;
  u.uMap = f.tex; u.uOverlay = f.overlay;
  u.uFloor = floor ? 1 : 0; u.uTod.set(f.tod); u.uRoomGlow = todGlowTexture(); u.uLamp = f.lamp;
  u.uRect.set(f.rect); u.uMapSize[0] = f.w; u.uMapSize[1] = f.h;
  u.uAspect = f.w / f.h;
  u.uT = f.t; u.uSim = _wxSim; u.uWind = p.wind * Math.PI / 180;
  u.uInt = I; u.uCell = p.cell; u.uLines = p.lines; u.uBeams = p.w === 2 ? 1 : 0;
  u.uAlpha = alpha; u.uStr = f.str;
  u.uGustA = f.gust.a; u.uGustC[0] = f.gust.x; u.uGustC[1] = f.gust.y;
  u.uDark = p.dark; u.uFlash = flash;
  u.uWet = _wxLevels.wet; u.uSnowC = _wxLevels.snow; u.uAshC = _wxLevels.ash; u.uSandC = _wxLevels.sand;
  u.uBlur = _wxBlurTex || PIXI.Texture.EMPTY; u.uPile = _wxPileTex || PIXI.Texture.EMPTY;
  u.uW = p.w; u.uP1.set(p.p1); u.uP2.set(p.p2);
  mesh.visible = true;
}

// Once a frame, on the map's one clock.
function pumpWeather() {
  const at = _mapNow(), now = performance.now();
  const dt = Math.min(0.1, (now - _wxLast) / 1000);
  _wxLast = now;
  if (_map.tv && _wxMaskCvs && todActive()) {
    const reveal = fogCleared();
    if (reveal !== _wxGlowReveal) { _wxGlowReveal = reveal; todRoomGlow(_wxMaskCvs); }
  }
  if (!_wxActive() || !at.w || !at.h) {
    if (_wxMain) _wxMain.visible = _wxOld.visible = false;
    if (!_map.tv) todSyncVideoFilter([0, 0, 0], 0);
    return;
  }
  if (!_wxMain) _wxBuild();
  _wxSim += dt;

  const p = WEATHER_PRESETS[_wxId];
  const I = weatherStrength(p, _wxSim);
  _wxLevels = weatherStepGround(_wxLevels, dt, p, I);
  let k = 1;
  if (_wxPrev) { k = (now - _wxSwitchAt) / WEATHER_FADE_MS; if (k >= 1) { _wxPrev = null; k = 1; } }
  const e = weatherFadeCurve(k);

  if (p.flash) {
    if (!_wxNextFlash) _wxNextFlash = now + 3000;
    if (now >= _wxNextFlash) { _wxFlashAt = now; _wxNextFlash = now + 10000 + Math.random() * 15000; }
  }
  const flash = p.flash ? weatherFlashAmp((now - _wxFlashAt) / 1000) : 0;
  if (!_wxGustNext) _wxGustNext = now + 5000;
  if (now >= _wxGustNext) { _wxGust = { x: 0.2 + Math.random() * 0.7, y: 0.2 + Math.random() * 0.6 }; _wxGustAt = now; _wxGustNext = now + 20000 + Math.random() * 20000; }

  const size = at.w + 'x' + at.h;
  if (size !== _wxSize) {
    _wxSize = size;
    _wxGeom.getBuffer('aPos').update(new Float32Array([0, 0, at.w, 0, at.w, at.h, 0, at.h]));
  }
  const tex = pixiMapTexture && pixiMapSprite ? pixiMapTexture : null;
  const f = {
    w: at.w, h: at.h,
    tex: tex || PIXI.Texture.WHITE, overlay: tex ? 0 : 1, t: (now - _wxT0) / 1000,
    rect: tex ? [pixiMapSprite.x, pixiMapSprite.y, Math.max(1, pixiMapSprite.width), Math.max(1, pixiMapSprite.height)] : [0, 0, at.w, at.h],
    str: _map.tv || at.players ? 1 : WEATHER_DM_STRENGTH,
    gust: weatherGustAt(_wxGust, (now - _wxGustAt) / 4500),
    tod: todWeightsNow(now),
  };
  f.lamp = tex ? todLampTexture(f.tod) : PIXI.Texture.EMPTY;
  if (!_map.tv) todSyncVideoFilter(f.tod, f.str);
  _wxGroundTextures(p);

  // The new preset lies under; fading in from nothing it is let through by the curve instead.
  const tod = todActive();
  const idle = _wxId === 'none' && !weatherGroundLeft(_wxLevels) && !tod;
  if (idle) _wxMain.visible = false;
  else _wxDraw(_wxMain, p, I, flash, weatherInAlpha(_wxPrevLevel, e), f, tod);
  if (_wxPrev && _wxPrev !== 'none') {
    const pp = WEATHER_PRESETS[_wxPrev];
    _wxDraw(_wxOld, pp, weatherStrength(pp, _wxSim), 0, _wxPrevLevel * (1 - e), f, false);
  } else _wxOld.visible = false;
}

kit.sky = {
  // Another preset (weatherPlan.js). `instant`: a map opening, which starts at the preset's settled levels with no fade; otherwise the old
  // one stays on screen and fades out over the new.
  set(id, instant) {
    if (instant) {
      _wxPrev = null;
      _wxLevels = weatherStartLevels(WEATHER_PRESETS[id], _wxSim);
    } else {
      const now = performance.now(), h = weatherHandover(_wxPrev, _wxId, _wxPrevLevel, weatherFadeCurve((now - _wxSwitchAt) / WEATHER_FADE_MS));
      _wxPrev = h.out; _wxPrevLevel = h.level;
      _wxSwitchAt = now;
    }
    _wxId = id;
    _wxNextFlash = 0; _wxGustNext = 0;
  },
  // Another time of day (timeOfDayPlan.js); `instant` as above, otherwise it fades from what is on screen.
  time: (id, instant) => todSet(id, instant),
  // Whether anything falls, lies, or fades, or the day is graded.
  on: () => _wxActive(),
  // The shapes nothing falls into: [{ vertices, holes, handles, cornerRadius, cornerRadii, sky: it has no roof }], the first over the rest.
  roofs(shapes) {
    const [w, h] = _wxMaskSize(), fresh = !_wxMaskCvs || _wxMaskCvs.width !== w || _wxMaskCvs.height !== h, cvs = fresh ? _mapCanvas(w, h) : _wxMaskCvs;
    _wxPaintRooms(cvs, shapes);
    if (fresh) _wxSetMask(cvs); else { _wxMaskTex.baseTexture.update(); todRoomGlow(cvs); }
  },
  // The mask for the players' screen, as an address: of the roofs last told, or of `shapes`. And taken from one there; null: no roofs.
  roofsUrl(shapes) {
    if (!shapes) return _wxMaskCvs && _wxMaskCvs.toDataURL('image/png');
    const cvs = _mapCanvas(..._wxMaskSize());
    _wxPaintRooms(cvs, shapes);
    return cvs.toDataURL('image/png');
  },
  takeRoofs(url) {
    if (!url) { _wxSetMask(_mapCanvas(1, 1)); return; }
    const img = new Image();
    img.onload = () => { const cvs = _mapCanvas(img.naturalWidth, img.naturalHeight); cvs.getContext('2d').drawImage(img, 0, 0); _wxSetMask(cvs); };
    img.src = url;
  },
};
