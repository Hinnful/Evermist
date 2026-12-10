'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const tools = require('../src/shapes/tools.js');
const { segmentsIntersect } = tools;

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
// The tool rows are the one record a tool lives in; every list the bar, the keys, the repairs and the Effects well
// read is derived from them. These are the lists as they stood when they were hand-written, names and order.
describe('the tool rows', () => {
  test('every derived list is what it was by hand', () => {
    assert.deepEqual(tools.MODE_SHAPES, {
      rooms:   ['select', 'poly', 'rect', 'circle', 'brush', 'door', 'cut'],
      effects: ['select', 'poly', 'rect', 'circle', 'cone', 'line', 'wall', 'ring', 'cut'],
    });
    assert.deepEqual(tools.SHAPE_FAMILY, ['poly', 'rect', 'circle', 'cone', 'line', 'wall', 'ring']);
    assert.deepEqual(tools.SHAPE_ROWS, { poly: ['Polygon', 'P'], rect: ['Rectangle', 'R'], circle: ['Circle', 'O'],
      cone: ['Cone', 'C'], line: ['Line', ''], wall: ['Wall', ''], ring: ['Ring', ''] });
    assert.deepEqual(tools.HAND_SHAPES, ['poly', 'rect', 'circle', 'cone']);
    assert.deepEqual(tools.TOOL_KEYS, { P: 'poly', R: 'rect', O: 'circle', C: 'cone', B: 'brush' });
    // The lit list only toggles each button, so its order carries nothing; its names must match.
    assert.deepEqual([...tools.TOOL_BUTTONS].sort(),
      ['brush', 'rect', 'poly', 'circle', 'cone', 'line', 'wall', 'ring', 'select', 'door', 'cut'].sort());
    const { PRESET_MIN } = require('../src/shapes/presetGeometry.js');
    assert.deepEqual(tools.fxShapeOrder(s => !!PRESET_MIN[s]), ['rect', 'circle', 'cone', 'line', 'wall', 'ring', 'poly']);
    // The preview hooks: the brush always, the three dragged shapes while they drag.
    assert.deepEqual(Object.keys(tools.TOOLS).filter(n => tools.TOOLS[n].preview), ['rect', 'circle', 'cone', 'brush']);
  });

  test('every tool on the bar has its button in index.html', () => {
    const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
    for (const n of tools.TOOL_BUTTONS) assert.match(html, new RegExp(`id="btn-${n}"`), `index.html has no btn-${n}`);
  });
});
