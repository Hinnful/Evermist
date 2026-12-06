'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const W = require('../src/render/weatherPlan.js');

describe('weatherNormalize', () => {
  it('keeps the six ids and turns anything else into none', () => {
    for (const id of W.WEATHER_IDS) assert.equal(W.weatherNormalize(id), id);
    for (const bad of [undefined, null, '', 'mist', 'RAIN', 4, {}, ['rain']]) assert.equal(W.weatherNormalize(bad), 'none');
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
