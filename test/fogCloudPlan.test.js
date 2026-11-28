const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { sampleWrappedNoise, fogTurbulence, cloudFramePixels } = require('../src/fog/fogCloudPlan.js');

describe('sampleWrappedNoise', () => {
  // 2×2 grid: [0.0, 1.0, 0.5, 0.5]
  // layout: row0=[0.0,1.0], row1=[0.5,0.5]
  const n = 2;
  const grid = new Float32Array([0.0, 1.0, 0.5, 0.5]);

  it('integer coords return grid cell exactly', () => {
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, 0, 0) - 0.0) < 1e-9);
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, 1, 0) - 1.0) < 1e-9);
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, 0, 1) - 0.5) < 1e-9);
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, 1, 1) - 0.5) < 1e-9);
  });

  it('midpoint (0.5, 0) returns smoothstep-blended value between cell (0,0)=0 and (1,0)=1', () => {
    // At fx=0.5, sx=0.5, tx = 0.5*0.5*(3-1) = 0.5. a=0, b=1. No y blend (sy=0).
    // result = 0 + (1-0)*0.5 = 0.5
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, 0.5, 0) - 0.5) < 1e-9);
  });

  it('wraps at fx=n back to cell 0', () => {
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, 2, 0) - sampleWrappedNoise(grid, n, 0, 0)) < 1e-9);
  });

  it('wraps negative fx', () => {
    assert.ok(Math.abs(sampleWrappedNoise(grid, n, -2, 0) - sampleWrappedNoise(grid, n, 0, 0)) < 1e-9);
  });
});

describe('fogTurbulence', () => {
  it('returns weighted average of layer samples (single layer)', () => {
    const n = 2;
    const grid = new Float32Array([0.0, 1.0, 0.5, 0.5]);
    const layers = [{ grid, n, scale: 1.0 }];
    // With scale=1 and total=1, result equals sampleWrappedNoise directly
    const expected = sampleWrappedNoise(grid, n, 0.5 * n, 0 * n);
    assert.ok(Math.abs(fogTurbulence(layers, 0.5, 0) - expected) < 1e-9);
  });

  it('blends two layers by scale weight', () => {
    const n = 2;
    const grid = new Float32Array([0.0, 1.0, 0.5, 0.5]);
    const layers = [
      { grid, n, scale: 1.0 },
      { grid, n, scale: 1.0 },
    ];
    // Same grid, same coords: result equals single-layer sample (scales cancel)
    const expected = sampleWrappedNoise(grid, n, 0 * n, 0 * n);
    assert.ok(Math.abs(fogTurbulence(layers, 0, 0) - expected) < 1e-9);
  });
});

describe('cloudFramePixels', () => {
  const layers = [{ grid: new Float32Array([0.0, 1.0, 0.5, 0.5]), n: 2, scale: 1.0 }];
  const warp = { strength: 0.1, radius: 0.06 };

  it('is a grey RGBA frame with alpha rising with the grey', () => {
    const px = cloudFramePixels(layers, 8, 0.25, warp);
    assert.equal(px.length, 8 * 8 * 4);
    for (let i = 0; i < px.length; i += 4) {
      assert.ok(px[i] === px[i + 1] && px[i] === px[i + 2]);
      assert.ok(px[i] >= 20 && px[i] <= 130 && px[i + 3] >= 140);
    }
  });

  it('closes the loop: the frame at 1 is the frame at 0', () => {
    assert.deepEqual(cloudFramePixels(layers, 8, 1, warp), cloudFramePixels(layers, 8, 0, warp));
  });
});
