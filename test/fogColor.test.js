'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { lerpHex, parseSceneFogSettings } = require('../src/fog/fogColor.js');

describe('parseSceneFogSettings', () => {
  const DEFAULTS = {
    hex: '#3a3a8c', alpha: 0.18,
    anim: { enabled: true, speed: 1.0, drift: 1.0, morph: 0.35, warpStr: 0.15, warpRad: 0.08, pulse: 0.30 },
  };

  it('missing fogSettings → all defaults', () => {
    const r = parseSceneFogSettings({}, DEFAULTS);
    assert.equal(r.hex, '#3a3a8c');
    assert.equal(r.alpha, 0.18);
    assert.equal(r.anim.enabled, true);
    assert.equal(r.anim.speed, 1.0);
  });

  it('valid fogSettings fields are kept', () => {
    const r = parseSceneFogSettings({ fogSettings: { pickedHex: '#ff0000', tintAlpha: 0.5 } }, DEFAULTS);
    assert.equal(r.hex, '#ff0000');
    assert.equal(r.alpha, 0.5);
  });

  it('tintAlpha: 0 is kept (falsy but valid)', () => {
    const r = parseSceneFogSettings({ fogSettings: { tintAlpha: 0 } }, DEFAULTS);
    assert.equal(r.alpha, 0);
  });

  it('enabled: false is kept (boolean false)', () => {
    const r = parseSceneFogSettings({ fogSettings: { anim: { enabled: false } } }, DEFAULTS);
    assert.equal(r.anim.enabled, false);
  });

  it('NaN anim field falls back to default, valid neighbor kept', () => {
    const r = parseSceneFogSettings({ fogSettings: { anim: { speed: NaN, drift: 2.5 } } }, DEFAULTS);
    assert.equal(r.anim.speed, 1.0);
    assert.equal(r.anim.drift, 2.5);
  });
});

describe('lerpHex', () => {
  it('t outside 0..1 clamps, so a late frame cannot overshoot the destination', () => {
    assert.equal(lerpHex('#000000', '#ffffff', 1.4), '#ffffff');
    assert.equal(lerpHex('#000000', '#ffffff', -0.2), '#000000');
  });
});
