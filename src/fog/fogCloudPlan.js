'use strict';
// fogCloudPlan.js — the pure kernel of the fog's drifting clouds: tiling value noise, its turbulence, and one frame's
// pixels. Tested. Its functions are also a worker's source (kit/map/fogClouds.js), so they read nothing but their arguments.

// Bilinear interpolation over a tiling n×n Float32Array grid. Wraps on both axes.
function sampleWrappedNoise(grid, n, fx, fy) {
  const x = ((fx % n) + n) % n;
  const y = ((fy % n) + n) % n;
  const x0 = x | 0, y0 = y | 0;
  const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
  const sx = x - x0, sy = y - y0;
  const tx = sx * sx * (3 - 2 * sx), ty = sy * sy * (3 - 2 * sy);
  const a = grid[y0 * n + x0], b = grid[y0 * n + x1];
  const c = grid[y1 * n + x0], d = grid[y1 * n + x1];
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

// Multi-octave turbulence over a stack of { grid, n, scale } layers.
// Pure: layers passed in, no global reads.
function fogTurbulence(layers, px, py) {
  let val = 0, total = 0;
  for (const L of layers) {
    val += sampleWrappedNoise(L.grid, L.n, px * L.n, py * L.n) * L.scale;
    total += L.scale;
  }
  return val / total;
}

// One cloud frame's RGBA pixels at tNorm (0..1 round the loop): a warped turbulence in neutral grey, so the fog's
// own colours tint it. Pure, so a worker runs the same code from its source (kit/map/fogClouds.js).
function cloudFramePixels(layers, size, tNorm, warp) {
  const d = new Uint8ClampedArray(size * size * 4);
  const tA = tNorm * 2 * Math.PI, tC = Math.cos(tA) * warp.radius, tS = Math.sin(tA) * warp.radius;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size, ny = y / size;
      const w1 = fogTurbulence(layers, nx + tC, ny + tS);
      const w2 = fogTurbulence(layers, nx + tS + 5.2, ny - tC + 1.3);
      const v = fogTurbulence(layers, nx + w1 * warp.strength, ny + w2 * warp.strength);
      const i = (y * size + x) * 4;
      const grey = (20 + 110 * v) | 0;
      d[i] = d[i + 1] = d[i + 2] = grey;
      d[i + 3] = (140 + 115 * v) | 0;
    }
  }
  return d;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { sampleWrappedNoise, fogTurbulence, cloudFramePixels };
}
