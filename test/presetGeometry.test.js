'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { presetRings, stepPresetSize, presetMaxFt, presetClampSize } = require('../src/shapes/presetGeometry');

const O = { x: 500, y: 400 };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);




test('a 20 ft circle is 20 ft of radius at the grid scale', () => {
  for (const cell of [70, 48.5]) {
    const ppf = cell / 5;
    const { vertices, holes } = presetRings('circle', 20, 0, O, 0, ppf);
    assert.strictEqual(holes, undefined);
    for (const v of vertices) near(Math.hypot(v.x - O.x, v.y - O.y), 20 * ppf);
  }
});


test('a cone starts at the click and reaches its length along the angle', () => {
  const { vertices } = presetRings('cone', 30, 0, O, Math.PI / 2, 14);
  assert.deepStrictEqual(vertices[0], O);
  const far = Math.max(...vertices.map(v => v.y - O.y));
  assert.ok(far >= 30 * 14 && far < 30 * 14 * 1.1, String(far));
});



test('a ring is a band of its own thickness around a real hole', () => {
  const ppf = 14;
  const { vertices, holes } = presetRings('ring', 20, 5, O, 0, ppf);
  assert.strictEqual(holes.length, 1);
  for (const v of vertices) near(Math.hypot(v.x - O.x, v.y - O.y), 10 * ppf);
  for (const v of holes[0]) near(Math.hypot(v.x - O.x, v.y - O.y), (10 - 5) * ppf);
  const thin = presetRings('ring', 20, 1, O, 0, ppf);
  for (const v of thin.holes[0]) near(Math.hypot(v.x - O.x, v.y - O.y), (10 - 1) * ppf);
  assert.ok(vertices.length + holes[0].length <= 64, 'fits the effect shader cap');
});


test('the largest size is the one whose widest span fits the map', () => {
  // 2000 x 1000 px at 10 px a foot: 200 ft along the longer side.
  assert.strictEqual(presetMaxFt('rect', 2000, 1000, 10), 200);
  assert.strictEqual(presetMaxFt('line', 1000, 2000, 10), 200);
  assert.strictEqual(presetMaxFt('circle', 2000, 1000, 10), 100);
  assert.strictEqual(presetMaxFt('rect', 2047, 1000, 10), 200);
  assert.strictEqual(presetMaxFt('rect', 20, 20, 10), 5, 'never below the smallest');
});

test('stepping goes one square at a time past the usual sizes and stops at the map', () => {
  assert.strictEqual(stepPresetSize('rect', 30, 1, true, 200), 35);
  assert.strictEqual(stepPresetSize('rect', 35, 1, true, 200), 40);
  assert.strictEqual(stepPresetSize('rect', 200, 1, true, 200), 200);
  assert.strictEqual(stepPresetSize('rect', 40, -1, true, 200), 35);
  assert.strictEqual(stepPresetSize('ring', 10, -1, false, 200), 5);
  assert.strictEqual(stepPresetSize('ring', 5, -1, false, 200), 5);
});


test('a typed size lands on the nearest square between the smallest and the map', () => {
  assert.strictEqual(presetClampSize('rect', 41, 200), 40);
  assert.strictEqual(presetClampSize('rect', 999, 200), 200);
  assert.strictEqual(presetClampSize('ring', 1, 200), 5);
});



