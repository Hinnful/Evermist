const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { sampleWrappedNoise, cloudFramePixels } = require('../src/fog/fogCloudPlan.js');

describe('sampleWrappedNoise', () => {
  // 2×2 grid: [0.0, 1.0, 0.5, 0.5]
  // layout: row0=[0.0,1.0], row1=[0.5,0.5]
  const n = 2;
  const grid = new Float32Array([0.0, 1.0, 0.5, 0.5]);

  it('wraps at fx=n back to cell 0', () => {
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, 2, 0) - sampleWrappedNoise(grid, n, 0, 0)) < 1e-9);
  });
});

describe('cloudFramePixels', () => {
  const layers = [{ grid: new Float32Array([0.0, 1.0, 0.5, 0.5]), n: 2, scale: 1.0 }];
  const warp = { strength: 0.1, radius: 0.06 };

  it('closes the loop: the frame at 1 is the frame at 0', () => {
    assert.deepEqual(cloudFramePixels(layers, 8, 1, warp), cloudFramePixels(layers, 8, 0, warp));
  });
});
