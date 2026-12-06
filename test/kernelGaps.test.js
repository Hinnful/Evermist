'use strict';

// kernelGaps.test.js — exported kernels whose bigger callers' cases cannot localise a failure.

const { test } = require('node:test');
const assert = require('node:assert');

const { pointInRing, ringHomePiece } = require('../src/shapes/roomOps.js');
const { sampleCubic } = require('../src/fog/fogGeometry.js');
const { vttProjectToSegment } = require('../src/rooms/vttPlan.js');

const rect = (x1, y1, x2, y2) =>
  [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];
const near = (a, b, eps) => Math.abs(a - b) <= (eps == null ? 1e-9 : eps);

// ─── ringHomePiece ────────────────────────────────────────────────────────────

test('ringHomePiece falls back to the corners when the centroid is inside no piece', () => {
  // ⚠ THE CENTROID HAS TO MISS EVERY PIECE, or the first loop answers and the fallback never
  // runs — which is what an earlier version of this test did, and deleting the fallback outright
  // still passed it. The two pieces leave a corridor down the middle; the hole straddles it and
  // its centroid lands in the gap, so only its own corners can place it.
  const pieces = [{ verts: rect(0, 0, 30, 100) }, { verts: rect(70, 0, 100, 100) }];
  const straddling = rect(10, 40, 90, 60);          // centroid (50,50) is inside neither piece
  const centroid = { x: 50, y: 50 };
  assert.equal(pointInRing(centroid.x, centroid.y, pieces[0].verts), false,
               'the centroid landed in a piece, so the fallback is not being exercised');
  assert.equal(pointInRing(centroid.x, centroid.y, pieces[1].verts), false,
               'the centroid landed in a piece, so the fallback is not being exercised');
  assert.equal(ringHomePiece(straddling, pieces), 0,
               'a hole whose centroid misses every piece was placed nowhere, so it is dropped');
});

// ─── sampleCubic ────────────────────────────────────────────────

test('sampleCubic never answers with nothing', () => {
  // Every consumer walks the result, so an empty answer drops a whole wall from the outline.
  for (const steps of [0, -3, NaN]) {
    const pts = sampleCubic({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 0 }, steps);
    assert.ok(pts.length >= 1, 'steps=' + steps + ' produced an empty curve, so the wall vanishes');
  }
});

// ─── vttProjectToSegment ──────────────────────────────────────────────────────

test('vttProjectToSegment survives a segment of zero length', () => {
  // Two nodes snapped onto each other. Without the guard this divides by zero and every distance
  // downstream reads NaN, which compares false against every threshold and silently drops a wall.
  const at = vttProjectToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 });
  assert.ok(near(at.dist, 5), 'a zero-length segment measured ' + at.dist + ' rather than 5');
  assert.equal(at.t, 0, 'a zero-length segment answered with a position along itself');
});

