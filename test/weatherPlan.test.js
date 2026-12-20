'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/render/weatherPlan.js');

describe('weatherNormalize', () => {
  it('keeps the nine ids, mist, ash and dust included, and turns anything else into none', () => {
    for (const id of W.WEATHER_IDS) assert.equal(W.weatherNormalize(id), id);
    for (const id of ['mist', 'ash', 'dust']) assert.equal(W.weatherNormalize(id), id);
    for (const bad of [undefined, null, '', 'fog', 'RAIN', 4, {}, ['rain']]) assert.equal(W.weatherNormalize(bad), 'none');
  });
});

describe('weatherStartLevels', () => {
  it('a map that opens with ash or dust starts at its settled piles', () => {
    for (const [id, key] of [['ash', 'ash'], ['dust', 'sand']]) {
      const p = W.WEATHER_PRESETS[id];
      const start = W.weatherStartLevels(p, 0);
      let lv = { wet: 0, snow: 0, ash: 0, sand: 0 };
      for (let t = 0; t < 600; t++) lv = W.weatherStepGround(lv, 1, p, W.weatherStrength(p, t));
      assert.ok(start[key] > 0.5, id + ' opens with piles');
      assert.ok(Math.abs(start[key] - lv[key]) < 0.05, id + ' opens where ten minutes of it settle');
      assert.ok(W.weatherGroundLeft(start));
    }
  });
  it('piles build in about 3 minutes and go in about 5 after a switch', () => {
    const ash = W.WEATHER_PRESETS.ash, none = W.WEATHER_PRESETS.none;
    let lv = { wet: 0, snow: 0, ash: 0, sand: 0 };
    for (let t = 0; t < 90; t++) lv = W.weatherStepGround(lv, 1, ash, 1);
    assert.ok(lv.ash > 0.4 && lv.ash < 0.6);
    for (let t = 0; t < 120; t++) lv = W.weatherStepGround(lv, 1, ash, 1);
    assert.equal(lv.ash, 1);
    for (let t = 0; t < 150; t++) lv = W.weatherStepGround(lv, 1, none, 0);
    assert.ok(lv.ash > 0.4 && lv.ash < 0.6);
    for (let t = 0; t < 200; t++) lv = W.weatherStepGround(lv, 1, none, 0);
    assert.equal(W.weatherGroundLeft(lv), false);
  });
});

describe('weatherPileMask', () => {
  it('piles sand on the windward side of a dark blob and trails it behind, and nowhere on open ground', () => {
    const lw = 128, lh = 80, L = new Float32Array(lw * lh).fill(0.4);
    for (let y = 36; y < 44; y++) for (let x = 60; x < 68; x++) L[y * lw + x] = 0.02;
    const m = W.weatherPileMask(L, lw, lh, lw, lh, lw / lh);
    const at = (x, y) => m[y * lw + x];
    assert.ok(at(57, 40) > 0.9, 'windward');
    assert.ok(at(71, 41) > 0.3 && at(71, 41) < at(57, 40), 'a weaker tail behind');
    assert.equal(at(64, 40), 0, 'never on the blob itself');
    assert.equal(at(20, 10), 0, 'open ground far away');
  });
});

describe('weatherHandover', () => {
  it('a second pick early in a fade-in carries the faint preset out from where it was, not from full', () => {
    const e = 0.1;   // None -> Rain, Rain at 10%
    const h = W.weatherHandover('none', 'rain', 0, e);
    assert.equal(h.out, 'rain');
    assert.ok(Math.abs(h.level - 0.1) < 1e-9);
    assert.ok(Math.abs(W.weatherInAlpha(h.level, 0) - 0.1) < 1e-9, 'the newest starts at what was on screen');
  });
  it('a second pick early in a cross-fade keeps the mostly shown old preset going out from its level', () => {
    const e = 0.1;   // Rain -> Storm, Rain still at 90% over Storm
    const h = W.weatherHandover('rain', 'storm', 1, e);
    assert.equal(h.out, 'rain');
    assert.ok(Math.abs(h.level - 0.9) < 1e-9);
  });
});

describe('weatherRoomsKey', () => {
  const sq = (x, y, w) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + w }, { x, y: y + w }];
  it('changes when a room is added, moved, rounded or holed, and not otherwise', () => {
    const a = [{ vertices: sq(0, 0, 10) }];
    const key = W.weatherRoomsKey(a);
    assert.equal(W.weatherRoomsKey([{ vertices: sq(0, 0, 10), mode: 'reveal', name: 'x' }]), key);
    assert.notEqual(W.weatherRoomsKey(a.concat([{ vertices: sq(20, 0, 5) }])), key);
    assert.notEqual(W.weatherRoomsKey([{ vertices: sq(1, 0, 10) }]), key);
    assert.notEqual(W.weatherRoomsKey([{ vertices: sq(0, 0, 10), cornerRadius: 3 }]), key);
    assert.notEqual(W.weatherRoomsKey([{ vertices: sq(0, 0, 10), holes: [sq(2, 2, 3)] }]), key);
    assert.equal(W.weatherRoomsKey([]), '0:0');
  });
});
