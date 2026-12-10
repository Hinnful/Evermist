'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { lerpHex } = require('../src/fog/fogColor.js');

describe('lerpHex', () => {
  it('t outside 0..1 clamps, so a late frame cannot overshoot the destination', () => {
    assert.equal(lerpHex('#000000', '#ffffff', 1.4), '#ffffff');
    assert.equal(lerpHex('#000000', '#ffffff', -0.2), '#000000');
  });
});
