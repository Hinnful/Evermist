'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeDisplayRecord } = require('../src/render/display.js');
const { isSoftwareRenderer } = require('../src/render/mapPicturePlan.js');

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

// ─── isSoftwareRenderer ───────────────────────────────────────────────────────

test('isSoftwareRenderer names every software drawing and no graphics card', () => {
  // A miss leaves the DM on a slow map with no word why; a false hit nags a working card every start.
  for (const name of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 17.0.6, 256 bits)', 'softpipe', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)']) {
    assert.equal(isSoftwareRenderer(name), true, name);
  }
  for (const name of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon RX 6800 (radeonsi, navi21, LLVM 17.0.6)',
    'Apple M2', '', null]) {
    assert.equal(isSoftwareRenderer(name), false, String(name));
  }
});
