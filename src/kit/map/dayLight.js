'use strict';
// dayLight.js — the time of day over the map: its fade, the two textures the weather's pass grades the map with (the rooms' blurred
// glow and the lamp mask), and a film on the DM's screen, which plays under the canvas. The numbers are timeOfDayPlan.js's; the grade
// itself runs in weatherShader.js.
//
// ⚠ BOTH TEXTURES ARE BUILT ON THE CPU ONCE PER MAP OR ROOM CHANGE, never per frame.

let _todId = 'none';
let _todFrom = [0, 0, 0], _todTo = [0, 0, 0], _todAt = 0, _todFading = false;
let _todGlowCvs = null, _todGlowTex = null;
let _todLampTex = null, _todLampFor = null;
let _todVideoFilter = '';

const todActive = () => _todId !== 'none' || _todFading;

// [day, dusk, night] on screen now.
function todWeightsNow(now) {
  if (!_todFading) return _todTo;
  const k = (now - _todAt) / WEATHER_FADE_MS;
  if (k >= 1) { _todFading = false; return _todTo; }
  return todWeightsMix(_todFrom, _todTo, weatherFadeCurve(k));
}

function todSet(id, instant) {
  const now = performance.now();
  if (!instant) { _todFrom = todWeightsNow(now).slice(); _todAt = now; }
  _todTo = todWeights(id);
  _todFading = !instant;
  _todId = id;
}

// ── The rooms' glow ──

// The room mask blurred as the board's window glow; the shader takes the room itself back out.
// ⚠ ON THE TV ONLY THE CLEARED ROOMS GLOW: the spill reaches past the fog's feather, so a hidden or half
// room would draw its outline on revealed ground beside it. No reveal yet there means nothing glows.
function todRoomGlow(maskCvs) {
  const w = maskCvs.width, h = maskCvs.height;
  const fresh = !_todGlowCvs || _todGlowCvs.width !== w || _todGlowCvs.height !== h;
  if (fresh) _todGlowCvs = _mapCanvas(w, h);
  let src = maskCvs;
  if (_map.tv) {
    src = _mapCanvas(w, h);
    const reveal = fogCleared();
    if (reveal) {
      const s = src.getContext('2d');
      s.drawImage(maskCvs, 0, 0);
      s.globalCompositeOperation = 'destination-in';
      s.drawImage(reveal, 0, 0, w, h);
    }
  }
  const ctx = _todGlowCvs.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  ctx.filter = 'blur(' + (TOD.glowBlur * w / 1.7).toFixed(2) + 'px)';
  ctx.drawImage(src, 0, 0);
  ctx.filter = 'none';
  if (fresh || !_todGlowTex) {
    const old = _todGlowTex;
    _todGlowTex = _stageTexture(_todGlowCvs);
    if (old) old.baseTexture.destroy();
  } else _todGlowTex.baseTexture.update();
}

function todGlowTexture() { return _todGlowTex || PIXI.Texture.EMPTY; }

// ── The lamp mask ──

// One still of the map: an animated map's current frame, else the picture the map texture holds.
function todMapStill() {
  if (mapVideo && mapVideo.videoWidth && mapVideo.readyState >= 2) return mapVideo;
  const r = pixiMapTexture && pixiMapTexture.baseTexture && pixiMapTexture.baseTexture.resource;
  return (r && r.source) || null;
}

// ⚠ A still is known by the texture's uid, never by the picture: a cached source holds the old map after a switch.
const todStillKey = still => (still === mapVideo ? still.currentSrc : pixiMapTexture.baseTexture.uid);

// Only Day reads it, so it is built the first time Day is on screen for this map.
function todLampTexture(weights) {
  const src = weights[0] > 0 ? todMapStill() : null;
  if (!src) return _todLampTex || PIXI.Texture.EMPTY;
  const key = todStillKey(src);
  if (key === _todLampFor) return _todLampTex;
  _todLampFor = key;
  const sw = src.videoWidth || src.width, sh = src.videoHeight || src.height;
  const w = Math.min(TOD.lamp.width, sw), h = Math.max(1, Math.round(sh * w / sw));
  const cvs = _mapCanvas(w, h);
  const ctx = cvs.getContext('2d', { willReadFrequently: true });
  let mask = null;
  try {
    ctx.drawImage(src, 0, 0, w, h);
    mask = todLampMaskRgba(ctx.getImageData(0, 0, w, h).data, w, h);
  } catch (_) { mask = null; }   // a still the page may not read leaves Day without its lamp correction
  const img = ctx.createImageData(w, h);
  if (mask) for (let i = 0; i < mask.length; i++) { img.data[i * 4] = Math.round(mask[i] * 255); img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  const old = _todLampTex;
  _todLampTex = _stageTexture(cvs);
  if (old) old.baseTexture.destroy();
  return _todLampTex;
}

// ── A film on the DM's screen ──
// It plays under the canvas, so the pass has no picture to grade. Day is a CSS filter on the
// video (it covers rooms anyway); Dusk and Night are the pass's tint over it, rooms cut out.

// brightness and contrast fitted to Day's tone curve in sRGB at full strength.
const TOD_DAY_CSS = { brightness: 1.11, contrast: 0.82, saturate: 1.04 };

function todVideoFilterFor(dayWeight, str) {
  const k = dayWeight * str;
  if (k <= 0.001) return '';
  const at = v => (1 + (v - 1) * k).toFixed(3);
  return 'contrast(' + at(TOD_DAY_CSS.contrast) + ') brightness(' + at(TOD_DAY_CSS.brightness) + ') saturate(' + at(TOD_DAY_CSS.saturate) + ')';
}

function todSyncVideoFilter(weights, str) {
  const want = videoDOMActive && mapVideo ? todVideoFilterFor(weights[0], str) : '';
  if (mapVideo && (want !== _todVideoFilter || mapVideo.style.filter !== want)) mapVideo.style.filter = want;
  _todVideoFilter = want;
}
