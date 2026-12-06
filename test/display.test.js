'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeDisplayRecord } = require('../src/render/display.js');

describe('normalizeDisplayRecord — scaleFactor', () => {
  // NaN and Infinity are both typeof 'number', so the guard is isFinite, not typeof.
  test('NaN scaleFactor falls back to 1', () => {
    const result = normalizeDisplayRecord({ workAreaSize: { width: 1920, height: 1080 }, scaleFactor: NaN });
    assert.equal(result.scaleFactor, 1);
  });
});

describe('normalizeDisplayRecord — field preference', () => {
  test('missing workAreaSize falls back to size', () => {
    const result = normalizeDisplayRecord({ size: { width: 3840, height: 2160 }, scaleFactor: 2 });
    assert.deepEqual(result, { w: 3840, h: 2160, scaleFactor: 2 });
  });
  test('null raw → {w:0, h:0, scaleFactor:1}', () => {
    const result = normalizeDisplayRecord(null);
    assert.deepEqual(result, { w: 0, h: 0, scaleFactor: 1 });
  });
});
