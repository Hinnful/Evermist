'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  matTranslate, boxFromPoints, boxScaleFactors,
  transformHandle,
  BOX_MIN_SPAN,
} = require('../src/shapes/shapeBox.js');

const rect = (x1, y1, x2, y2) =>
  [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
describe('scaling', () => {
  const b = boxFromPoints(rect(0, 0, 100, 100));

  // Dragging past the anchor would mirror the shape, and a mirrored ring reverses its winding.
  it('never goes negative, whatever the cursor does', () => {
    const f = boxScaleFactors(b, 'se', { x: -400, y: -400 }, false);
    assert.ok(f.sx > 0 && f.sy > 0);
    assert.ok(near(f.sx, BOX_MIN_SPAN / 100));
    assert.ok(near(f.sy, BOX_MIN_SPAN / 100));
  });

});

describe('a curve handle through a transform', () => {
  const h = { ix: -10, iy: 0, ox: 10, oy: 0 };

  // It is an offset from its anchor, so the anchor's own move must not be added to it twice.
  it('ignores a pure translation', () => {
    const out = transformHandle(h, matTranslate(500, -300));
    assert.deepEqual(out, { ix: -10, iy: 0, ox: 10, oy: 0 });
  });

});
