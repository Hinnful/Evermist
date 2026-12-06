'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

// fitLabelBox() calls getPolyBBox(), which the browser provides via script load order
// (fogGeometry.js loads long before roomPanel.js). Node has no such ambient scope, so the
// real implementation is hoisted to the global here rather than duplicated.
global.getPolyBBox = require('../src/fog/fogGeometry.js').getPolyBBox;
global.polyRings   = require('../src/fog/fogGeometry.js').polyRings;
global.shapeBBox   = require('../src/fog/fogGeometry.js').shapeBBox;

const {
  normalizeRoomFields, sanitizeRoomName, sanitizeRoomDesc,
  polygonRowSpans, fitLabelBox,
  ROOM_DESC_MAX,
} = require('../src/rooms/roomPanel.js');

// Helpers for the label-geometry suites.
const rect = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
const circle = (cx, cy, r, segs = 32) => Array.from({ length: segs }, (_, i) => {
  const a = (i / segs) * Math.PI * 2;
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
});
// ∪ shapes: wide at the bottom, split into two prongs at the top. The row that crosses
// the notch has two separate interior spans.
const uShape = [ {x:0,y:0},{x:20,y:0},{x:20,y:60},{x:80,y:60},{x:80,y:0},{x:100,y:0},
                 {x:100,y:100},{x:0,y:100} ];
const bigU   = [ {x:0,y:0},{x:120,y:0},{x:120,y:120},{x:280,y:120},{x:280,y:0},{x:400,y:0},
                 {x:400,y:300},{x:0,y:300} ];
const pointInPoly = (px, py, vs) => {
  let inside = false;
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i].x, yi = vs[i].y, xj = vs[j].x, yj = vs[j].y;
    if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const ROOM = id => 'Room ' + id;

describe('normalizeRoomFields', () => {
  test('backfills a missing name from the polygon id', () => {
    assert.equal(normalizeRoomFields([{ id: 7 }], ROOM)[0].name, 'Room 7');
  });

  test('leaves a name that is already there exactly as it was', () => {
    assert.equal(normalizeRoomFields([{ id: 4, name: 'Kitchen' }], ROOM)[0].name, 'Kitchen');
  });

  test('an empty name string is preserved — only null/undefined are backfilled', () => {
    // ?? not || : the card's own rename path is what enforces a non-empty name.
    assert.equal(normalizeRoomFields([{ id: 5, name: '' }], ROOM)[0].name, '');
  });

  test('non-array input yields an empty array rather than throwing', () => {
    assert.deepEqual(normalizeRoomFields(undefined, ROOM), []);
    assert.deepEqual(normalizeRoomFields(null, ROOM), []);
  });

  test('preserves every other field — cornerRadii and desc included', () => {
    // A field whitelist here would silently drop per-vertex corner overrides from every
    // saved scene on load. This is the regression that matters.
    const poly = {
      id: 2,
      vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }],
      mode: 'shroud',
      cornerRadius: 8,
      cornerRadii: [4, null, 12],
      desc: 'Twelve bunks.',
    };
    const out = normalizeRoomFields([poly], ROOM)[0];
    assert.deepEqual(out.cornerRadii, [4, null, 12]);
    assert.deepEqual(out.vertices, poly.vertices);
    assert.equal(out.mode, 'shroud');
    assert.equal(out.cornerRadius, 8);
    assert.equal(out.desc, 'Twelve bunks.');
    assert.equal(out.id, 2);
  });

  test('does not mutate the input polygons', () => {
    const poly = { id: 3 };
    normalizeRoomFields([poly], ROOM);
    assert.equal(poly.name, undefined);
  });
});

describe('sanitizeRoomName', () => {

  test('strips newlines — drawRoomLabels feeds this to fillText', () => {
    // A pasted multi-line name renders as a control glyph on the map otherwise.
    assert.equal(sanitizeRoomName('Guard\nRoom', 'Room 1'), 'Guard Room');
    assert.equal(sanitizeRoomName('Guard\r\nRoom', 'Room 1'), 'Guard Room');
    assert.equal(sanitizeRoomName('Guard\tRoom', 'Room 1'), 'Guard Room');
    assert.equal(sanitizeRoomName('\n\n', 'Room 1'), 'Room 1');
  });

});

describe('sanitizeRoomDesc', () => {
  test('keeps internal newlines — they are how prep notes are structured', () => {
    const v = 'Twelve bunks.\nA draught off the cold chimney.\n\nLoose flagstone: 60 gp.';
    assert.equal(sanitizeRoomDesc(v), v);
  });

  test('is generous enough for real prep notes', () => {
    assert.ok(ROOM_DESC_MAX >= 1000);
  });
});

describe('polygonRowSpans', () => {

  test('a concave shape yields two spans on a row crossing the notch', () => {
    const s = polygonRowSpans(uShape, 30);
    assert.equal(s.length, 2);
    assert.deepEqual([s[0].x0, s[0].x1], [0, 20]);
    assert.deepEqual([s[1].x0, s[1].x1], [80, 100]);
  });

});

describe('fitLabelBox', () => {

  test('keeps the whole label box inside a circle', () => {
    // A circle's bounding-box corner is OUTSIDE the shape — the case that makes naive
    // top-left placement wrong.
    const c = circle(200, 200, 120);
    const box = fitLabelBox(c, 90, 24, 6, 0);
    assert.ok(box, 'should fit somewhere');
    for (const dy of [-12, 0, 12]) {
      assert.ok(pointInPoly(box.x, box.y + dy, c), 'left edge outside at dy=' + dy);
      assert.ok(pointInPoly(box.x + 90, box.y + dy, c), 'right edge outside at dy=' + dy);
    }
  });

  test('falls back to the roomiest row when nothing fits the whole label', () => {
    // The caller ellipsises into box.avail rather than dropping the label entirely.
    const box = fitLabelBox(rect(0, 0, 80, 200), 500, 20, 6, 0);
    assert.ok(box, 'should still return a row');
    assert.ok(box.avail > 0 && box.avail < 500);
  });

  test('the returned anchor is inside a concave shape', () => {
    const box = fitLabelBox(bigU, 60, 20, 6, 0);
    assert.ok(pointInPoly(box.x, box.y, bigU));
    assert.ok(pointInPoly(box.x + 60, box.y, bigU));
  });
});

describe('a label keeps out of a courtyard', () => {
  const keep = { vertices: rect(0, 0, 200, 200), holes: [rect(60, 0, 80, 200)] };

  test('the row scan reports the ground either side of a hole, not across it', () => {
    assert.deepEqual(polygonRowSpans(keep, 100),
                     [{ x0: 0, x1: 60 }, { x0: 140, x1: 200 }]);
  });

  test('the label sits in the widest strip, never over the void', () => {
    const box = fitLabelBox(keep, 40, 10, 2, 0);
    assert.ok(box);
    assert.ok(box.x + 40 <= 60 || box.x >= 140, 'the label crossed the courtyard');
  });
});
