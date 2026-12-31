'use strict';
// mapPicturePlan.js — how large a map's picture goes to the graphics card, and which piece of an animated one the players' screen
// holds; and whether a graphics card draws it at all. Pure. Tested.

// Coverage IS zoom headroom: 3 means the view stays crisp to 3× the fit-to-screen zoom.
//
// The DM zooms in to draw rooms and keeps the full 3×. The Player shows the whole map, and on an
// animated map its texture is re-uploaded every frame, so area there is a per-frame cost.
// Player coverage of 2 leaves an ordinary map untouched and halves an oversized export.
const COVERAGE_FACTOR = 3, PLAYER_COVERAGE_FACTOR = 2;
function coverageFactorFor(isPlayerView) { return isPlayerView ? PLAYER_COVERAGE_FACTOR : COVERAGE_FACTOR; }

// The size of the texture: the display's long side × coverage along the map's long side. No zoom parameter: it is chosen once at
// load time, before the map is fitted, and coverage bakes in the expected zoom.
// Never upscales past the source, clamps to maxTex, keeps the aspect, and answers the source's size when no display is known.
function computeOptimalTextureSize(dispW, dispH, srcW, srcH, maxTex, coverageFactor) {
  if (!srcW || !srcH) return { w: srcW || 0, h: srcH || 0 };
  if (!dispW || !dispH) return { w: srcW, h: srcH };
  const cf = typeof coverageFactor === 'number' && coverageFactor > 0 ? coverageFactor : COVERAGE_FACTOR;
  const cap = typeof maxTex === 'number' && maxTex > 0 ? maxTex : Infinity;
  const scale = Math.max(dispW, dispH) * cf / Math.max(srcW, srcH);
  // At or below the target the source's size stands, but the GPU's cap still applies to it.
  let w = scale >= 1 ? srcW : Math.round(srcW * scale), h = scale >= 1 ? srcH : Math.round(srcH * scale);
  if (w > cap || h > cap) {
    const k = cap / Math.max(w, h);
    w = Math.round(w * k);
    h = Math.round(h * k);
  }
  // Rounding can push a side fractionally over the source.
  return { w: Math.min(w, srcW), h: Math.min(h, srcH) };
}

// The map-space rectangle a texW×texH texture covers, one texel to a screen px, round the middle of the view.
function mapRegionForTexture(panX, panY, zoom, texW, texH, vpW, vpH) {
  const w = texW / zoom, h = texH / zoom;
  return { x: (vpW / 2 - panX) / zoom - w / 2, y: (vpH / 2 - panY) / zoom - h / 2, w, h };
}

// A map-space region clamped to the map, and where it lies inside the texture, so nothing is read from outside the film's frame.
// `clear` tells an overhang, where the texture would otherwise keep the previous frame. Null when it misses the map.
function clampRegionToMap(r, mapW, mapH, zoom) {
  const sx = Math.max(0, r.x), sy = Math.max(0, r.y);
  const sw = Math.min(mapW, r.x + r.w) - sx, sh = Math.min(mapH, r.y + r.h) - sy;
  if (!(sw > 0) || !(sh > 0)) return null;
  return { sx, sy, sw, sh, dx: (sx - r.x) * zoom, dy: (sy - r.y) * zoom, dw: sw * zoom, dh: sh * zoom, clear: sw < r.w || sh < r.h };
}

// A WebGL renderer name that is Chromium's own software drawing, or a system one it lands on when no graphics card is
// usable.
function isSoftwareRenderer(name) {
  return /swiftshader|llvmpipe|softpipe|microsoft basic render driver/i.test(String(name || ''));
}

if (typeof module !== 'undefined' && module.exports) module.exports = { computeOptimalTextureSize, coverageFactorFor, mapRegionForTexture, clampRegionToMap, isSoftwareRenderer };
