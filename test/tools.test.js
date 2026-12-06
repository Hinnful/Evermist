'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const { segmentsIntersect } = require('../src/shapes/tools.js');

// ⚠ EVERY CASE ABOVE STARTS A SEGMENT AT THE ORIGIN AND IS GEOMETRICALLY SYMMETRIC, which is why
// the arithmetic inside this function was unprotected: with p1 at (0,0), `p2.x - p1.x` and
// `p2.x + p1.x` are the same number, and on a symmetric crossing t and u are both 0.5, so the two
// parameters can be computed from each other's formula and nothing notices. The cases below are
// off-origin, oblique, and deliberately have t ≠ u.
describe('segmentsIntersect — off-origin, asymmetric, and at the thresholds', () => {
  test('oblique crossing, neither segment axis-aligned, t = 0.25 and u = 0.75', () => {
    // (2,3)-(10,7) crossed by (1,10)-(5,2): meet at (4,4), a quarter along one and
    // three quarters along the other — so the two parameters cannot be swapped unnoticed.
    const p = segmentsIntersect({ x: 2, y: 3 },  { x: 10, y: 7 },
                                 { x: 1, y: 10 }, { x: 5,  y: 2 });
    assert.ok(p !== null, 'expected intersection');
    assert.ok(Math.abs(p.x - 4) < 1e-9, `x: expected 4, got ${p.x}`);
    assert.ok(Math.abs(p.y - 4) < 1e-9, `y: expected 4, got ${p.y}`);
  });

  // A long segment crossed by a short one placed at a chosen fraction along it. The first
  // helper varies t and holds u at 0.5; the second varies u and holds t at 0.5. Both are
  // off-origin, so neither doubles as an accidental origin case.
});

// The ray cast is only exercised above against axis-aligned edges and one arrow, which leaves the
// edge-crossing arithmetic — the divide by (yj - yi) in particular — free to be anything.