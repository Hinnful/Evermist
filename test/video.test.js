'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  computeOptimalTextureSize, coverageFactorFor,
  mapRegionForTexture, clampRegionToMap,
} = require('../src/render/mapPicturePlan.js');

// Helpers
function aspectRatio(w, h) { return w / h; }
const EPSILON = 0.02; // 2% tolerance for aspect-ratio rounding checks

describe('computeOptimalTextureSize', () => {

  // ─── No downscale needed ──────────────────────────────────────────────────

  // ─── scale >= 1 boundary ─────────────────────────────────────────────────
  // NOTE: the `scale >= 1` vs `scale > 1` mutant is a known-benign survivor.
  // At scale === 1 both branches return source dims, so output is identical —
  // cannot be killed by assertion alone.

  // ─── Downscale needed ────────────────────────────────────────────────────

  it('downscales a large landscape map for a 1080p display', () => {
    // 9746×5850 source, 1920×1080 display, cf=3 → target long = 5760
    // scale = 5760/9746 ≈ 0.5910 → 5757×3457 (rounding)
    const r = computeOptimalTextureSize(1920, 1080, 9746, 5850, 16384, 3);
    assert.ok(r.w < 9746, 'width should be reduced');
    assert.ok(r.h < 5850, 'height should be reduced');
    // Long axis should be close to target (within 1px rounding)
    assert.ok(Math.abs(Math.max(r.w, r.h) - 5760) <= 1, `long axis ${Math.max(r.w, r.h)} should be ~5760`);
  });

  // ─── coverageFactor effect ────────────────────────────────────────────────

  // ─── per-view coverage ────────────────────────────────────────────────────
  // The Player gets less zoom headroom than the DM on purpose: it shows the whole map,
  // and on an animated map its texture is re-uploaded to the GPU every frame, so the
  // area is a per-frame cost. The DM zooms in to draw rooms and keeps the full 3×.

  it('more than halves the texture for an oversized export', () => {
    const dm     = computeOptimalTextureSize(2560, 1392, 12900, 11700, 16384, coverageFactorFor(false));
    const player = computeOptimalTextureSize(2560, 1392, 12900, 11700, 16384, coverageFactorFor(true));
    assert.ok((dm.w * dm.h) / (player.w * player.h) > 2,
      'Player texture must be less than half the DM texture on an oversized map');
  });

  // ─── maxTex clamp ────────────────────────────────────────────────────────

  it('clamps to maxTex when target exceeds it', () => {
    // 4K display, cf=3 → target = 11520. Source 9746×5850 clamps to source (9746).
    // But with a tiny maxTex=2048 it should clamp there.
    const r = computeOptimalTextureSize(1920, 1080, 9746, 5850, 2048, 3);
    assert.ok(r.w <= 2048, `w=${r.w} should be ≤ 2048`);
    assert.ok(r.h <= 2048, `h=${r.h} should be ≤ 2048`);
  });

  it('maxTex clamp preserves aspect ratio', () => {
    const src = { w: 9746, h: 5850 };
    const r = computeOptimalTextureSize(1920, 1080, src.w, src.h, 2048, 3);
    const origRatio = aspectRatio(src.w, src.h);
    const newRatio  = aspectRatio(r.w, r.h);
    assert.ok(Math.abs(newRatio - origRatio) < EPSILON,
      `aspect ratio drift: ${newRatio.toFixed(4)} vs ${origRatio.toFixed(4)}`);
  });

  // ─── Never upscale ───────────────────────────────────────────────────────

  it('never upscales: returns source when display is tiny', () => {
    // 320×240 display, cf=3 → target = 960. Source 640×480 is larger → downscale.
    // But source 200×150 is smaller → no upscale.
    const r = computeOptimalTextureSize(320, 240, 200, 150, 16384, 3);
    assert.deepEqual(r, { w: 200, h: 150 });
  });

  // ─── Aspect ratio preservation ───────────────────────────────────────────

  // ─── Zero / absent input guards ──────────────────────────────────────────

  it('returns source dims when dispW is zero (displayInfo not available yet)', () => {
    const r = computeOptimalTextureSize(0, 0, 9746, 5850, 16384, 3);
    assert.deepEqual(r, { w: 9746, h: 5850 });
  });

  // ─── One axis zero, not both ─────────────────────────────────────────────
  // ⚠ EVERY GUARD CASE ABOVE ZEROES BOTH AXES AT ONCE, which is the one shape that cannot tell
  // `||` from `&&`: with 0 and 0 both readings of the condition are true. A half-formed record
  // — one dimension read, the other still 0 — is also the real one, since that is what a
  // display push or a decode looks like partway through.

  it('a source with only its height zero returns unchanged, not downscaled', () => {
    // Big enough that falling past the guard would resize the width to 1920.
    const r = computeOptimalTextureSize(1920, 1080, 5000, 0, 16384, 1);
    assert.deepEqual(r, { w: 5000, h: 0 });
  });

  // ─── The two `> 0` guards, at zero and below ─────────────────────────────

  it('a zero maxTex means no cap, not a cap of zero', () => {
    const r = computeOptimalTextureSize(1920, 1080, 9746, 5850, 0, 3);
    assert.deepEqual(r, computeOptimalTextureSize(1920, 1080, 9746, 5850, Infinity, 3));
    assert.ok(r.w > 0 && r.h > 0, `expected a real texture, got ${r.w}x${r.h}`);
  });

  // ─── scale exactly 1, where the cap would otherwise bite ─────────────────
  // The note above says `scale >= 1` vs `scale > 1` cannot be told apart. It can, but only
  // where taking the long way round would then hit the clamp: returning source dims skips the
  // cap entirely, which is the behaviour that matters when a map is exactly display-sized.

  // ─── The cap, with one axis over it and one under ────────────────────────
  // Either axis over the cap has to trigger the clamp on its own; a check that needs both
  // lets a wide map through at full width.

  it('clamps when only the width is over maxTex', () => {
    // 1000x1000 display, cf=1, source 4000x1000 → scale 0.25 → 1000x250, cap 500.
    const r = computeOptimalTextureSize(1000, 1000, 4000, 1000, 500, 1);
    assert.deepEqual(r, { w: 500, h: 125 });
  });

  it('keeps a map no bigger than the screen inside the GPU cap too', () => {
    // 1000x1000 display, cf=1, source 1000x500 → scale 1, no downscale; a cap of 800 still binds.
    assert.deepEqual(computeOptimalTextureSize(1000, 1000, 1000, 500, 800, 1), { w: 800, h: 400 });
  });
});


// ─── Viewport-sized region texture ────────────────────────────────────────────
// The property that matters is not the numbers, it is that the sprite this feeds lands
// on the SAME screen rectangle whatever the camera does. A drift here is the bright or
// dark rim at the map boundary that the hybrid fog architecture exists to avoid.

describe('mapRegionForTexture', () => {
  const TEX_W = 2624, TEX_H = 1456;   // 2560×1392 viewport + 32px margin each side
  const VP_W = 2560, VP_H = 1392;

  // Where the sprite's top-left lands on screen, given the stage transform.
  function screenX(r, panX, zoom) { return r.x * zoom + panX; }
  function screenY(r, panY, zoom) { return r.y * zoom + panY; }

  it('the sprite screen rect is identical under any pan', () => {
    const a = mapRegionForTexture(0,     0,    1, TEX_W, TEX_H, VP_W, VP_H);
    const b = mapRegionForTexture(-4000, 900,  1, TEX_W, TEX_H, VP_W, VP_H);
    assert.ok(Math.abs(screenX(a, 0, 1) - screenX(b, -4000, 1)) < 1e-6);
    assert.ok(Math.abs(screenY(a, 0, 1) - screenY(b, 900, 1)) < 1e-6);
  });

  it('the sprite screen rect is identical under any zoom', () => {
    const a = mapRegionForTexture(-500, -300, 0.25, TEX_W, TEX_H, VP_W, VP_H);
    const b = mapRegionForTexture(-500, -300, 3.5,  TEX_W, TEX_H, VP_W, VP_H);
    assert.ok(Math.abs(screenX(a, -500, 0.25) - screenX(b, -500, 3.5)) < 1e-6);
    assert.ok(Math.abs(screenY(a, -300, 0.25) - screenY(b, -300, 3.5)) < 1e-6);
  });

});

describe('clampRegionToMap', () => {
  const MAP_W = 4320, MAP_H = 2592;

  it('overhanging the top-left → source clamped, destination offset to match', () => {
    const zoom = 2;
    const r = { x: -100, y: -50, w: 1000, h: 600 };
    const c = clampRegionToMap(r, MAP_W, MAP_H, zoom);
    assert.equal(c.sx, 0);
    assert.equal(c.sy, 0);
    assert.equal(c.dx, 200);   // the 100 map-px gap, in texture pixels
    assert.equal(c.dy, 100);
    assert.equal(c.clear, true);
  });

  it('overhanging the bottom-right → source trimmed to the map edge', () => {
    const r = { x: MAP_W - 200, y: MAP_H - 100, w: 1000, h: 600 };
    const c = clampRegionToMap(r, MAP_W, MAP_H, 1);
    assert.equal(c.sw, 200);
    assert.equal(c.sh, 100);
    assert.equal(c.dx, 0);
    assert.equal(c.clear, true);
  });

  it('region entirely off the map → null, so the caller clears instead of drawing', () => {
    assert.equal(clampRegionToMap({ x: -5000, y: 0, w: 1000, h: 600 }, MAP_W, MAP_H, 1), null);
    assert.equal(clampRegionToMap({ x: 0, y: MAP_H + 10, w: 100, h: 50 }, MAP_W, MAP_H, 1), null);
  });

});
