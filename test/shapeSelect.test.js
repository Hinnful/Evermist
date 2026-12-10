'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
// shapeEdit.js reaches these as bare globals, the way the browser's script order provides them.
// The real implementations are hoisted rather than duplicated; pushUndo is a counter, since what
// matters here is that one delete spends exactly one step.
const _fg = require('../src/fog/fogGeometry.js');
global.polyRings = _fg.polyRings;
global.polyHoleRings = _fg.polyHoleRings;
global.flatVertexRef = _fg.flatVertexRef;
global.flatVertexCount = _fg.flatVertexCount;
global.remapDoorsForVertexChange = require('../src/shapes/doorGeometry.js').remapDoorsForVertexChange;
global.edgeCubic = _fg.edgeCubic;
global.handleAt = _fg.handleAt;
let undoPushes = 0;
global.pushUndo = () => { undoPushes++; };
global.armDragUndo = () => { undoPushes++; };
// setShapeHoles lives in tools.js with the shape-commit kernel; editHoles is the only caller here.
global.setShapeHoles = (shape, holes) => {
  if (holes && holes.length) shape.holes = holes; else delete shape.holes;
};

const {
  pointInPolygon,
  pointInShape,
  findHoleAt,
  holeStaysOnRoom,
  distPointToSegment,
  edgeEndFlat,
  closestOnEdge,
} = require('../src/shapes/shapeHit.js');
global.edgeEndFlat = edgeEndFlat;
global.closestOnEdge = closestOnEdge;

const {
  deleteShapeVertex,
  deleteShapeHole,
  editCornerRadii,
  editHoles,
  computeBendStart,
} = require('../src/shapes/shapeEdit.js');

// A simple convex quad (unit square)
const square = [
  { x: 0, y: 0 }, { x: 1, y: 0 },
  { x: 1, y: 1 }, { x: 0, y: 1 },
];

// A concave arrow pointing right: a shape where naive even-odd fails without ray-casting
const arrow = [
  { x: 0, y: 1 }, { x: 2, y: 0 }, { x: 1, y: 1 },
  { x: 2, y: 2 }, { x: 0, y: 1 },
];
// The notch point (1, 1) is inside the bounding box but outside the arrow body

describe('pointInPolygon', () => {
  test('concave polygon — point in the notch (outside)', () => {
    // (1, 1) is the indent tip — the notch is outside the arrow polygon
    assert.equal(pointInPolygon(1, 1, arrow), false);
  });
  test('winding independence — CW and CCW quad give the same answer', () => {
    const cw = [...square].reverse();
    assert.equal(pointInPolygon(0.5, 0.5, square), pointInPolygon(0.5, 0.5, cw));
    assert.equal(pointInPolygon(2, 2, square), pointInPolygon(2, 2, cw));
  });
});

describe('pointInPolygon — oblique edges', () => {
  // A parallelogram leaning right: no edge is axis-aligned on the sloped sides.
  test('a triangle with three oblique edges', () => {
    const tri = [{ x: 0, y: 0 }, { x: 10, y: 3 }, { x: 4, y: 9 }];
    assert.equal(pointInPolygon(4, 4, tri), true);
    assert.equal(pointInPolygon(9, 8, tri), false);
    assert.equal(pointInPolygon(1, 6, tri), false);
  });
});

// ⚠ ALL FOUR CASES ABOVE PUT THE SEGMENT ON AN AXIS, so the projection arithmetic was never held
// to anything: with dy = 0 the dot product loses a term and the foot of the perpendicular is the
// point's own x. These are oblique and off-origin, with distances that come out exact.
describe('distPointToSegment — oblique segments', () => {
  test('perpendicular foot partway along an oblique segment', () => {
    // (1,1)-(4,5), point (1,5): foot at (2.92, 3.56), distance 2.4
    const d = distPointToSegment(1, 5, 1, 1, 4, 5);
    assert.ok(Math.abs(d - 2.4) < 1e-9, `expected 2.4, got ${d}`);
  });
  test('projection lands exactly on the A end of an oblique segment', () => {
    // (0,0)-(3,4), point (4,-3): the dot product is zero, so t clamps to 0 and the
    // distance is |(4,-3)| = 5
    const d = distPointToSegment(4, -3, 0, 0, 3, 4);
    assert.ok(Math.abs(d - 5) < 1e-9, `expected 5, got ${d}`);
  });

  // The degenerate case above collapses the segment onto the ORIGIN, where `px - ax` and
  // `px + ax` are the same number. A zero-length segment is a room whose two vertices landed on
  // each other, which can be anywhere.
  test('a zero-length segment away from the origin measures from where it actually is', () => {
    // both ends at (10, 20); the point is a 3-4-5 away from it
    const d = distPointToSegment(13, 24, 10, 20, 10, 20);
    assert.ok(Math.abs(d - 5) < 1e-9, `expected 5, got ${d}`);
  });
});

// ─── Rooms with holes ─────────────────────────────────────────────────────────
const rect = (x1, y1, x2, y2) =>
  [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];

describe('pointInShape', () => {
  const keep = { vertices: rect(0, 0, 100, 100), holes: [rect(30, 30, 70, 70)] };

  test('inside the courtyard reads as outside the room', () => {
    assert.equal(pointInShape(50, 50, keep), false);
  });
  test('two holes each cut their own void', () => {
    const two = { vertices: rect(0, 0, 100, 100),
                  holes: [rect(10, 10, 30, 30), rect(60, 60, 90, 90)] };
    assert.equal(pointInShape(20, 20, two), false);
    assert.equal(pointInShape(70, 70, two), false);
    assert.equal(pointInShape(45, 45, two), true);
  });
});

describe('deleteShapeVertex', () => {
  test('takes one point off the outer outline and renumbers nothing else', () => {
    const p = { vertices: rect(0, 0, 100, 100).concat([{ x: 50, y: 120 }]),
                holes: [rect(30, 30, 70, 70)],
                cornerRadii: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
    assert.equal(deleteShapeVertex(p, 4), true);
    assert.equal(p.vertices.length, 4);
    assert.equal(p.holes.length, 1);
    assert.deepEqual(p.cornerRadii, [1, 2, 3, 4, 6, 7, 8, 9]);
  });

  test('refuses to take the outer outline below three points', () => {
    const p = { vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }] };
    assert.equal(deleteShapeVertex(p, 1), false);
    assert.equal(p.vertices.length, 3);
  });

  // ⚠ THE WHOLE RING'S FLAT INDICES GO. Splicing one entry for a ring that took three away shifts
  // every later ring's radii and moves its doors onto other walls.
  test('drops a hole that falls below three points, and every index it held', () => {
    const p = {
      vertices: rect(0, 0, 100, 100),
      holes: [[{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 10, y: 20 }], rect(60, 60, 90, 90)],
      cornerRadii: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      doors: [{ edge: 1, t: 0.5 }, { edge: 5, t: 0.5 }, { edge: 8, t: 0.5 }],
    };
    assert.equal(deleteShapeVertex(p, 5), true);   // the first hole's second point
    assert.equal(p.holes.length, 1);
    assert.deepEqual(p.holes[0], rect(60, 60, 90, 90));
    // Flat indices 4, 5 and 6 went with the ring.
    assert.deepEqual(p.cornerRadii, [1, 2, 3, 4, 8, 9, 10, 11]);
    // The door on the dropped ring is gone; the one past it moves down by three, not by one.
    assert.deepEqual(p.doors, [{ edge: 1, t: 0.5 }, { edge: 5, t: 0.5 }]);
  });

  test('a first corner takes its ring\'s closing wall with it, never another ring\'s', () => {
    const p = { vertices: rect(0, 0, 100, 100), holes: [rect(30, 30, 70, 70)],
                doors: [{ edge: 3, t: 0.5 }, { edge: 5, t: 0.5 }, { edge: 7, t: 0.5 }] };
    assert.equal(deleteShapeVertex(p, 4), true);
    assert.deepEqual(p.doors, [{ edge: 3, t: 0.5 }, { edge: 4, t: 0.5 }]);
    const q = { vertices: rect(0, 0, 100, 100), doors: [{ edge: 1, t: 0.5 }, { edge: 3, t: 0.5 }] };
    assert.equal(deleteShapeVertex(q, 0), true);
    assert.deepEqual(q.doors, [{ edge: 0, t: 0.5 }]);
  });

  test('takes one point off a hole that can spare it', () => {
    const p = { vertices: rect(0, 0, 100, 100), holes: [rect(30, 30, 70, 70)],
                cornerRadii: [1, 2, 3, 4, 5, 6, 7, 8] };
    assert.equal(deleteShapeVertex(p, 6), true);
    assert.equal(p.holes[0].length, 3);
    assert.deepEqual(p.cornerRadii, [1, 2, 3, 4, 5, 6, 8]);
  });

  test('spends one undo step per delete, and none on a refusal', () => {
    const before = undoPushes;
    const p = { vertices: rect(0, 0, 100, 100) };
    deleteShapeVertex(p, 0);
    assert.equal(undoPushes, before + 1);
    deleteShapeVertex(p, 0);          // now at three points, refused
    assert.equal(undoPushes, before + 1);
  });
});

// ─── The hole as a grabbable thing ────────────────────────────────────────────
// A 10x10 room with a 2x2 hole centred at (5,5), plus a second at (8,8).
function bagel() {
  return {
    vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
    holes: [
      [{ x: 4, y: 4 }, { x: 6, y: 4 }, { x: 6, y: 6 }, { x: 4, y: 6 }],
      [{ x: 7, y: 7 }, { x: 9, y: 7 }, { x: 9, y: 9 }, { x: 7, y: 9 }],
    ],
  };
}

describe('findHoleAt', () => {
  test('a point in the second hole names it', () => {
    assert.equal(findHoleAt(bagel(), 8, 8), 1);
  });
  test('the LATER of two overlapping holes wins, as the newer room does', () => {
    const poly = {
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
      holes: [
        [{ x: 3, y: 3 }, { x: 7, y: 3 }, { x: 7, y: 7 }, { x: 3, y: 7 }],
        [{ x: 4, y: 4 }, { x: 8, y: 4 }, { x: 8, y: 8 }, { x: 4, y: 8 }],
      ],
    };
    assert.equal(findHoleAt(poly, 5, 5), 1);
  });
});

describe('deleteShapeHole', () => {
  test('takes the whole ring and leaves the other hole', () => {
    const poly = bagel();
    assert.equal(deleteShapeHole(poly, 0), true);
    assert.equal(poly.holes.length, 1);
    assert.equal(poly.holes[0][0].x, 7);
  });
  test('the last hole leaves the record with none at all', () => {
    const poly = bagel();
    deleteShapeHole(poly, 0);
    deleteShapeHole(poly, 0);
    assert.equal(poly.holes, undefined);
  });
  test('refuses a hole index that is not there', () => {
    assert.equal(deleteShapeHole(bagel(), 5), false);
  });
  // cornerRadii and doors are keyed by the flat index across the outer ring then each hole, so a
  // dropped ring has to take its own span and pull everything after it back.
  test('takes exactly the radii the ring held and renumbers the rest', () => {
    const poly = bagel();
    poly.cornerRadii = [1, 2, 3, 4, 10, 11, 12, 13, 20, 21, 22, 23];
    deleteShapeHole(poly, 0);
    assert.deepEqual(poly.cornerRadii, [1, 2, 3, 4, 20, 21, 22, 23]);
  });
  test('drops the doors on the ring and pulls later doors back', () => {
    const poly = bagel();
    poly.doors = [{ edge: 1 }, { edge: 5 }, { edge: 9 }];
    deleteShapeHole(poly, 0);
    assert.deepEqual(poly.doors, [{ edge: 1 }, { edge: 5 }]);
  });
  test('spends one undo step per delete, and none on a refusal', () => {
    const before = undoPushes;
    deleteShapeHole(bagel(), 0);
    assert.equal(undoPushes, before + 1);
    deleteShapeHole(bagel(), 9);
    assert.equal(undoPushes, before + 1);
  });
});

describe('deleteShapeHole — indices that are not holes', () => {
  // ⚠ rings[0] is the OUTER ring, so an unguarded -1 would splice the outline's own radii away.
  test('refuses a negative index and leaves the record alone', () => {
    const poly = bagel();
    poly.cornerRadii = [1, 2, 3, 4, 10, 11, 12, 13, 20, 21, 22, 23];
    assert.equal(deleteShapeHole(poly, -1), false);
    assert.equal(poly.holes.length, 2);
    assert.deepEqual(poly.cornerRadii, [1, 2, 3, 4, 10, 11, 12, 13, 20, 21, 22, 23]);
  });
});

describe('holeStaysOnRoom', () => {
  test('a hole hanging over the wall still stays, because it bites rather than leaves', () => {
    const moved = [{ x: 8.5, y: 4 }, { x: 10.5, y: 4 }, { x: 10.5, y: 6 }, { x: 8.5, y: 6 }];
    assert.equal(holeStaysOnRoom(bagel(), moved), true);
  });
  test('a hole clear of the room does not', () => {
    const gone = [{ x: 11, y: 4 }, { x: 13, y: 4 }, { x: 13, y: 6 }, { x: 11, y: 6 }];
    assert.equal(holeStaysOnRoom(bagel(), gone), false);
  });
});

describe('editCornerRadii', () => {
  test('starts a fresh array the size of the shape when none exists yet', () => {
    const poly = { vertices: square };
    editCornerRadii(poly, r => { r[1] = 5; });
    assert.deepEqual(poly.cornerRadii, [null, 5, null, null]);
  });
  test('copies rather than mutating the array in place', () => {
    const poly = { vertices: square, cornerRadii: [1, 2, 3, 4] };
    const before = poly.cornerRadii;
    editCornerRadii(poly, r => { r[0] = 9; });
    assert.deepEqual(before, [1, 2, 3, 4]);
    assert.deepEqual(poly.cornerRadii, [9, 2, 3, 4]);
  });
});

describe('editHoles', () => {
  test('drops a ring the edit leaves under three points', () => {
    const poly = bagel();
    editHoles(poly, hs => { hs[0] = [hs[0][0], hs[0][1]]; });
    assert.equal(poly.holes.length, 1);
  });
});

describe('computeBendStart', () => {
  test('leans the bend toward the grabbed point, clamped off the ends', () => {
    // Grabbed near the wall's start (0,0)-(1,0): t should clamp toward the 0.05 floor.
    const start = computeBendStart({ vertices: square }, 0, { x: 0.02, y: 0 });
    assert.ok(start.t >= 0.05 && start.t < 0.5, `expected a low t, got ${start.t}`);
  });

  // bendMove weighs the control points at start.t, so the cubic at start.t is the point that follows the
  // cursor. On a strongly bent wall the length share sits 14-22 px off it; the parameter sits on it.
  test('on a bent wall the bend grabs the point under the cursor', () => {
    global.edgeIsCurved = _fg.edgeIsCurved;
    global.sampleCubic = _fg.sampleCubic;
    const at = (c, t) => {
      const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return { x: k.reduce((a, w, i) => a + w * c[i].x, 0), y: k.reduce((a, w, i) => a + w * c[i].y, 0) };
    };
    const poly = {
      vertices: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }, { x: 0, y: 200 }],
      handles: [{ ix: 0, iy: 0, ox: 20, oy: -160 }, { ix: -10, iy: -20, ox: 0, oy: 0 }, null, null],
    };
    const wall = _fg.edgeCubic(poly.vertices[0], poly.vertices[1], poly.handles[0], poly.handles[1]);
    for (const p of [0.3, 0.5, 0.7]) {
      const grab = at(wall, p);
      const start = computeBendStart(poly, 0, grab);
      const held = at(start.cubic, start.t);
      const off = Math.hypot(held.x - grab.x, held.y - grab.y);
      assert.ok(off < 0.5, `grabbed at parameter ${p}: the bend holds a point ${off.toFixed(1)} px off the cursor`);
    }
  });
});
