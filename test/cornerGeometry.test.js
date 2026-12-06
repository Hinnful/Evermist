'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
// cornerGeometry.js reaches the fillet kernel as bare globals, the way the browser's script order provides them.
const _fg = require('../src/fog/fogGeometry.js');
for (const k of ['computeFillet', 'edgeIsCurved', 'edgeCubic', 'handleAt', 'polygonWindingSign']) global[k] = _fg[k];
const { cornerRadiusAt, cornerMaxRadius, cornerHandle } =
  require('../src/shapes/cornerGeometry.js');

const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
// An L: corner 3 (60,60) is the reflex one.
const ell = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 60, y: 60 },
             { x: 60, y: 100 }, { x: 0, y: 100 }];
describe('cornerRadiusAt', () => {
  test('a per-corner value wins, null falls back to the shape radius', () => {
    const poly = { cornerRadius: 8, cornerRadii: [null, 20] };
    assert.equal(cornerRadiusAt(poly, 0), 8);
    assert.equal(cornerRadiusAt(poly, 1), 20);
    assert.equal(cornerRadiusAt({}, 0), 0);
  });
});

describe('cornerMaxRadius', () => {
  test('half the shorter wall', () => {
    assert.equal(cornerMaxRadius(square, 0), 50);
    assert.equal(cornerMaxRadius(ell, 3), 20);
  });
});

describe('cornerHandle', () => {
  test('a reflex corner keeps its circle inside the shape', () => {
    const h = cornerHandle(ell, null, 0, 3, 0, 10);
    assert.ok(h.x < 60 && h.y < 60, `circle at ${h.x},${h.y} left the L`);
    assert.ok(h.dir.x < 0 && h.dir.y < 0);
  });

  test('a corner whose bent wall leaves it in line with the other wall still gets a circle', () => {
    const rect = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 300 }, { x: 0, y: 300 }];
    const bent = [{ ix: 0, iy: 0, ox: 0, oy: -133 }, { ix: 0, iy: -133, ox: 0, oy: 0 }, null, null];
    assert.ok(cornerHandle(rect, bent, 0, 0, 30, 20));
  });

});

