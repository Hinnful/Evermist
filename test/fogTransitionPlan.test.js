'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  FOG_ORDER_REVEAL, FOG_ORDER_HIDE,
  fogValueNoise, fogChangedRegion, fogEdgeDistance, fogNearestRegion, fogRankNormalise, fogTakePixels,
} = require('../src/fog/fogTransitionPlan.js');

describe('fogChangedRegion', () => {
  const rgba = (alphas) => Uint8Array.from(alphas);

  it('marks less fog a reveal, more fog a hide, and ignores a faint difference', () => {
    const region = new Uint8Array(4);
    const n = fogChangedRegion(rgba([255, 0, 100, 100]), rgba([0, 255, 103, 100]), region);
    assert.equal(n, 2);
    assert.deepEqual(Array.from(region), [FOG_ORDER_REVEAL, FOG_ORDER_HIDE, 0, 0]);
  });
});

describe('fogRankNormalise', () => {
  function rank(count) {
    const vals = new Float32Array(count + 50), region = new Uint8Array(count + 50);
    for (let i = 0; i < count; i++) { vals[i] = fogValueNoise(i * .37, 3) * .5 + .25; region[i] = 255; }
    vals.fill(.9, count);
    fogRankNormalise(vals, region, count);
    return { vals, count };
  }

  it('starts the first pixel at 0 and the last at 1 whatever the size', () => {
    for (const count of [30, 600, 9000]) {
      const { vals } = rank(count);
      let lo = 1, hi = 0;
      for (let i = 0; i < count; i++) { lo = Math.min(lo, vals[i]); hi = Math.max(hi, vals[i]); }
      assert.equal(lo, 0);
      assert.equal(hi, 1);
      assert.equal(vals[count + 10], Math.fround(.9), 'outside the region it is left alone');
    }
  });

  it('survives a region where every value is equal', () => {
    const vals = new Float32Array(5).fill(.5), region = new Uint8Array(5).fill(1);
    fogRankNormalise(vals, region, 5);
    assert.deepEqual(Array.from(vals), [0, 0, 0, 0, 0]);
  });
});

describe('fogEdgeDistance', () => {

  it('counts a hole inside the region as a wall', () => {
    const gw = 9, gh = 9, region = new Uint8Array(gw * gh).fill(255), out = new Float32Array(gw * gh);
    region[4 * gw + 4] = 0;
    fogEdgeDistance(region, gw, gh, out);
    assert.ok(out[4 * gw + 5] < out[4 * gw + 7]);
    assert.equal(out[4 * gw + 4], 0);
  });
});

describe('fogNearestRegion', () => {
  it('points each pixel within reach at its nearest region pixel, and the rest at nothing', () => {
    const gw = 20, gh = 5, region = new Uint8Array(gw * gh), near = new Int32Array(gw * gh);
    region[2 * gw + 3] = 255; region[2 * gw + 14] = 255;
    fogNearestRegion(region, gw, gh, 4, near);
    assert.equal(near[2 * gw + 3], 2 * gw + 3);
    assert.equal(near[2 * gw + 5], 2 * gw + 3);
    assert.equal(near[2 * gw + 7], 2 * gw + 3);
    assert.equal(near[2 * gw + 12], 2 * gw + 14);
    assert.equal(near[0 * gw + 3], 2 * gw + 3);
    assert.equal(near[2 * gw + 9], -1);
    assert.equal(near[2 * gw + 19], -1);
  });

});

describe('fogTakePixels', () => {
  it('takes every pixel of a change no other change is moving', () => {
    const take = new Uint8Array(3);
    fogTakePixels(Uint8Array.from([255, 0, 0]), Uint8Array.from([255, 255, 0]), new Uint8Array(3), new Uint8Array(3), take);
    assert.deepEqual(Array.from(take), [1, 1, 0]);
  });

  it('takes a changed pixel another change is moving', () => {
    const take = new Uint8Array(1);
    fogTakePixels(Uint8Array.from([FOG_ORDER_HIDE]), Uint8Array.from([FOG_ORDER_HIDE]), Uint8Array.from([3]), Uint8Array.from([1]), take);
    assert.equal(take[0], 1);
  });

  it('leaves a ring pixel to a change still moving it as its own changed pixel', () => {
    const take = Uint8Array.from([1]);
    fogTakePixels(new Uint8Array(1), Uint8Array.from([FOG_ORDER_REVEAL]), Uint8Array.from([3]), Uint8Array.from([1]), take);
    assert.equal(take[0], 0);
  });

  it('takes a ring pixel that is only in the ring of a running change', () => {
    const take = new Uint8Array(1);
    fogTakePixels(new Uint8Array(1), Uint8Array.from([FOG_ORDER_REVEAL]), Uint8Array.from([3]), new Uint8Array(1), take);
    assert.equal(take[0], 1);
  });
});
