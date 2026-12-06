'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { zoomToFitRegion, visibleMapRegion, regionSwaps } = require('../src/render/viewport.js');

describe('zoomToFitRegion', () => {

  // The region the DM can see, in map units, for a viewport of vpW×vpH at `zoom`.
  const region = (vpW, vpH, zoom) => ({ viewW: vpW / zoom, viewH: vpH / zoom });

  // ─── Matching aspect: the region lands exactly, whatever the pixel size ────

  it('bigger Player canvas, same aspect: zoom scales up by the size ratio', () => {
    // DM 1536×864 @ zoom 1 → 1536×864 map units. TV 1920×1080 must zoom 1.25×
    // to cover the same region, NOT stay at 1 (which is the shipped bug).
    const r = region(1536, 864, 1);
    assert.equal(zoomToFitRegion(r.viewW, r.viewH, 1920, 1080), 1.25);
  });

  // ─── Mismatched aspect: fit, never crop ───────────────────────────────────

  it('DM region wider than the Player: width is the binding constraint', () => {
    // Region 1600×900 (16:9) onto a 1000×1000 square canvas.
    // min(1000/1600, 1000/900) = 0.625 — the width limit.
    assert.equal(zoomToFitRegion(1600, 900, 1000, 1000), 0.625);
  });

  it('never crops: the fitted region always covers the DM region on both axes', () => {
    const cases = [
      [1600, 900, 1000, 1000],   // Player squarer than the DM
      [900, 1600, 1000, 1000],   // Player wider than the DM
      [1536, 864, 1920, 1080],   // same aspect, bigger
      [1920, 1080, 1280, 1024],  // 16:9 region onto a 5:4 screen
    ];
    for (const [viewW, viewH, vpW, vpH] of cases) {
      const z = zoomToFitRegion(viewW, viewH, vpW, vpH);
      // What the Player ends up seeing, in map units.
      const shownW = vpW / z, shownH = vpH / z;
      assert.ok(shownW >= viewW - 1e-9, `shownW=${shownW} < viewW=${viewW}`);
      assert.ok(shownH >= viewH - 1e-9, `shownH=${shownH} < viewH=${viewH}`);
    }
  });

  // ─── Invalid inputs: null, so callers fall back to the raw zoom ───────────

  it('returns null for each non-positive or missing argument', () => {
    assert.equal(zoomToFitRegion(0, 900, 1920, 1080), null);
    assert.equal(zoomToFitRegion(1600, 0, 1920, 1080), null);
    assert.equal(zoomToFitRegion(1600, 900, 0, 1080), null);
    assert.equal(zoomToFitRegion(1600, 900, 1920, 0), null);
    assert.equal(zoomToFitRegion(-1600, 900, 1920, 1080), null);
    assert.equal(zoomToFitRegion(undefined, undefined, 1920, 1080), null);
    assert.equal(zoomToFitRegion(1600, 900, undefined, undefined), null);
    assert.equal(zoomToFitRegion(NaN, 900, 1920, 1080), null);
  });

});

describe('visibleMapRegion', () => {

  const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

  // ─── Zoomed out: the map sits inside the viewport, margins get trimmed ─────

  it('map entirely inside the viewport: returns the map, not the viewport', () => {
    // map 2000×1200 at zoom 0.25 draws 500×300, centred in an 800×600 canvas.
    const r = visibleMapRegion(150, 150, 0.25, 2000, 1200, 800, 600);
    near(r.w, 2000, 'w'); near(r.h, 1200, 'h');
    near(r.cx, 1000, 'cx'); near(r.cy, 600, 'cy');
  });

  // ─── Partial overlap: the map edge crosses the viewport ───────────────────

  it('map edge inside the viewport: clips that side and shifts the centre', () => {
    // vp covers map x -200..600 — the left 200 units are off-map.
    const r = visibleMapRegion(200, 0, 1, 2000, 1200, 800, 600);
    near(r.w, 600, 'w');    // 0..600, not -200..600
    near(r.cx, 300, 'cx');  // centre moved off the viewport centre, by design
    near(r.h, 600, 'h');
  });

  // ─── The property that makes clipping safe ────────────────────────────────

  it('never drops map the viewport shows: clipped region contains the overlap', () => {
    const cases = [
      [-300, -200, 1, 800, 600],
      [200, 0, 0.5, 1400, 600],
      [200, 0, 1, 800, 600],
      [-1600, -800, 1, 800, 600],
      [150, 150, 0.25, 800, 600],
    ];
    for (const [px, py, z, vpW, vpH] of cases) {
      const r = visibleMapRegion(px, py, z, 2000, 1200, vpW, vpH);
      // The viewport's own map-space rect, and the map, and the returned region.
      const vx0 = -px / z, vx1 = (vpW - px) / z, vy0 = -py / z, vy1 = (vpH - py) / z;
      const ox0 = Math.max(0, vx0), ox1 = Math.min(2000, vx1);
      const oy0 = Math.max(0, vy0), oy1 = Math.min(1200, vy1);
      const rx0 = r.cx - r.w / 2, rx1 = r.cx + r.w / 2;
      const ry0 = r.cy - r.h / 2, ry1 = r.cy + r.h / 2;
      assert.ok(rx0 <= ox0 + 1e-9 && rx1 >= ox1 - 1e-9, `x overlap not covered: ${JSON.stringify(r)}`);
      assert.ok(ry0 <= oy0 + 1e-9 && ry1 >= oy1 - 1e-9, `y overlap not covered: ${JSON.stringify(r)}`);
      // And it never grows past the viewport itself.
      assert.ok(r.w <= vx1 - vx0 + 1e-9 && r.h <= vy1 - vy0 + 1e-9, 'region exceeds viewport');
    }
  });

  // ─── Degenerate: nothing to clip to ───────────────────────────────────────

  it('viewport entirely off the map: falls back to the raw viewport rect', () => {
    // Map pushed 3000px right of an 800-wide canvas — no map on screen at all.
    const r = visibleMapRegion(3000, 0, 1, 2000, 1200, 800, 600);
    near(r.w, 800, 'w'); near(r.h, 600, 'h');
    near(r.cx, -2600, 'cx');
  });

  it('zero-size map: falls back rather than returning a degenerate region', () => {
    const r = visibleMapRegion(0, 0, 1, 0, 0, 800, 600);
    near(r.w, 800, 'w'); near(r.h, 600, 'h');
  });

});

describe('regionSwaps', () => {
  it('swaps only when exactly one of the seat and the fit is sideways', () => {
    assert.equal(regionSwaps(0, 0), false);
    assert.equal(regionSwaps(180, 180), false);
    assert.equal(regionSwaps(90, 0), true);
    assert.equal(regionSwaps(0, 90), true);
    assert.equal(regionSwaps(270, 180), true);
    assert.equal(regionSwaps(180, 270), true);
  });
  it('does not swap for seat 90 with fit 270, where both views lie sideways', () => {
    assert.equal(regionSwaps(90, 270), false);
    assert.equal(regionSwaps(270, 90), false);
  });
});
