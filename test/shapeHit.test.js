'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const { closestPointOnSegment, edgeEndFlat, edgePolyline, distToEdge, closestOnEdge,
        pointInShape, distPointToSegment } = require('../src/shapes/shapeHit.js');

// A 100x100 square, walked clockwise from the origin. Flat indices 0..3 are its corners.
const room = () => ({
  vertices: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }],
});

// The same square with its top wall bowed DOWN into the room by pulling both control points to
// y = 60. The bulge reaches roughly y = 45 at the middle of the wall.
const bowed = () => ({
  vertices: room().vertices,
  handles: [{ ix: 0, iy: 0, ox: 0, oy: 60 }, { ix: 0, iy: 60, ox: 0, oy: 0 }, null, null],
});

describe('closestPointOnSegment', () => {
  test('a point past an end clamps to that end', () => {
    assert.deepEqual(closestPointOnSegment(-4, 0, 0, 0, 10, 0), { x: 0, y: 0 });
    assert.deepEqual(closestPointOnSegment(99, 0, 0, 0, 10, 0), { x: 10, y: 0 });
  });
  test('a zero-length segment answers with its own point', () => {
    assert.deepEqual(closestPointOnSegment(5, 5, 7, 7, 7, 7), { x: 7, y: 7 });
  });
});

describe('edgeEndFlat', () => {
  const ring = room().vertices;
  // ⚠ The wrap is what puts the last wall back on corner 0 instead of past the end of the ring.
  test('the last wall wraps back to the ring start', () => {
    assert.equal(edgeEndFlat(ring, 3, 3), 0);
  });
  test('a hole ring wraps within its own flat range, not the shape\'s', () => {
    const hole = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }];
    assert.equal(edgeEndFlat(hole, 2, 6), 4);
  });
});

describe('edgePolyline', () => {
  test('a bent wall is sampled, and every sample carries a point', () => {
    const p = bowed();
    const pts = edgePolyline(p, p.vertices, 0, 0);
    assert.ok(pts.length > 2);
    assert.deepEqual(pts[0], p.vertices[0]);
    assert.deepEqual(pts[pts.length - 1], p.vertices[1]);
  });
});

describe('distToEdge', () => {
  // A bent wall bows into the room, so a point in the bulge is ON the wall, not 45 away from it.
  test('a bent wall is measured against its curve', () => {
    const straight = distToEdge(room(), room().vertices, 0, 0, 50, 45);
    const bent = distToEdge(bowed(), bowed().vertices, 0, 0, 50, 45);
    assert.equal(straight, 45);
    assert.ok(bent < 5);
  });
});

describe('closestOnEdge', () => {
  // ⚠ t is a fraction of the wall's own LENGTH, so on a curve it is measured along the arc. A
  // door placed at t = 0.5 sits at the middle of the bow, not below the anchors' midpoint.
  test('t runs along the arc of a bent wall', () => {
    const p = bowed();
    const r = closestOnEdge(p, p.vertices, 0, 0, 50, 90);
    assert.ok(Math.abs(r.t - 0.5) < 0.05);
    assert.ok(r.pt.y > 40);
  });

  // A corner added on a bent wall splits the cubic at `u`: split at the length share it lands away from the click.
  test('u is the curve parameter of the nearest point on a wall bent harder at one end', () => {
    const FG = require('../src/fog/fogGeometry.js');
    const p = { vertices: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 100 }, { x: 0, y: 100 }],
      handles: [{ ix: 0, iy: 0, ox: 20, oy: -120 }, { ix: -5, iy: -10, ox: 0, oy: 0 }, null, null] };
    const c = FG.edgeCubic(p.vertices[0], p.vertices[1], FG.handleAt(p.handles, 0), FG.handleAt(p.handles, 1));
    const click = FG.splitCubic(c[0], c[1], c[2], c[3], 0.5).mid;
    const r = closestOnEdge(p, p.vertices, 0, 0, click.x, click.y);
    const at = FG.splitCubic(c[0], c[1], c[2], c[3], r.u).mid;
    assert.ok(Math.hypot(at.x - click.x, at.y - click.y) < 0.5);
    assert.ok(Math.abs(r.t - 0.5) > 0.03, 'the length share differs from the parameter here');
  });
});

describe('pointInShape — bent walls', () => {
  test('a point under a wall bowed into the room falls outside it', () => {
    assert.equal(pointInShape(50, 20, bowed()), false);
  });
});

describe('distPointToSegment — a zero-length wall', () => {
  test('answers the straight distance to the point', () => {
    assert.equal(distPointToSegment(3, 4, 0, 0, 0, 0), 5);
  });
});

describe('an open line (a road)', () => {
  const line = () => ({ ...room(), open: true });

  test('has no inside, so a click in its middle picks nothing', () => {
    assert.equal(pointInShape(50, 50, line()), false);
    assert.equal(pointInShape(50, 50, room()), true);
  });

  test('has no closing wall', () => {
    const l = line(), ring = l.vertices;
    assert.equal(distToEdge(l, ring, 3, 3, 0, 50), Infinity, 'the wall from the last point back to the first');
    assert.equal(distToEdge(room(), ring, 3, 3, 0, 50), 0, 'a room still has it');
    assert.equal(distToEdge(l, ring, 0, 0, 50, 0), 0, 'the first wall is there');
  });
});

describe('ringsInRadius', () => {
  const { ringsInRadius } = require('../src/shapes/shapeHit.js');
  const circle = (r, n = 32) => Array.from({ length: n }, (_, i) => ({ x: r * Math.cos(i / n * 2 * Math.PI), y: r * Math.sin(i / n * 2 * Math.PI) }));
  test('a 1 ft wall is half a foot deep, however long', () => {
    const d = ringsInRadius([[{ x: 0, y: 0 }, { x: 144, y: 0 }, { x: 144, y: 7.2 }, { x: 0, y: 7.2 }]]);
    assert.ok(Math.abs(d - 3.6) < .2, String(d));
  });
  test('a ring is half its band deep, not its radius', () => {
    const d = ringsInRadius([circle(72), circle(64.8).reverse()]);
    assert.ok(d > 3 && d < 4, String(d));
  });
});
