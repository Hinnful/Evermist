'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { pickTv, tvRemember } = require('../src/player/tvPick.js');

const disp = (id, label, o = {}) => ({
  id, label, internal: false,
  bounds: { x: o.x || 0, y: 0, width: o.w || 1920, height: o.h || 1080 },
  size: { width: o.w || 1920, height: o.h || 1080 },
  ...(o.internal ? { internal: true } : {}),
});

describe('pickTv', () => {
  it('prefers an external screen over an internal one', () => {
    const r = pickTv([disp(1, 'Desk'), disp(2, 'Laptop', { internal: true }), disp(3, 'TV', { x: 1920 })], 1, null);
    assert.equal(r.kind, 'one');
    assert.equal(r.display.id, 3);
  });

  it('offers no screen where the app cannot place windows', () => {
    const remembered = tvRemember(disp(2, 'LG TV', { x: 1920 }));
    const r = pickTv([disp(1, 'Laptop', { internal: true }), disp(2, 'LG TV', { x: 1920 })], 1, remembered, false);
    assert.equal(r.kind, 'window');
    assert.deepEqual(r.candidates, []);
  });

  it('asks when several screens and none is remembered', () => {
    const r = pickTv([disp(1, 'Laptop'), disp(2, 'TV A', { x: 1920 }), disp(3, 'TV B', { x: 3840 })], 1, null);
    assert.equal(r.kind, 'ask');
    assert.equal(r.candidates.length, 2);
  });

  it('uses the remembered screen when label and size match', () => {
    const displays = [disp(1, 'Laptop'), disp(2, 'TV A', { x: 1920 }), disp(3, 'TV B', { x: 3840 })];
    const r = pickTv(displays, 1, tvRemember(displays[2]));
    assert.equal(r.kind, 'one');
    assert.equal(r.display.id, 3);
  });

  it('asks again when the remembered size no longer matches', () => {
    const displays = [disp(1, 'Laptop'), disp(2, 'TV A', { x: 1920 }), disp(3, 'TV B', { x: 3840 })];
    const stale = { ...tvRemember(displays[2]), width: 1280, height: 720 };
    assert.equal(pickTv(displays, 1, stale).kind, 'ask');
  });

  it('never matches an empty label', () => {
    const displays = [disp(1, 'Laptop'), disp(2, '', { x: 1920 }), disp(3, '', { x: 3840 })];
    const r = pickTv(displays, 1, tvRemember(displays[2]));
    assert.equal(r.kind, 'ask');
  });

  it('breaks a tie between duplicate labels by position', () => {
    const displays = [disp(1, 'Laptop'), disp(2, 'TV', { x: 1920 }), disp(3, 'TV', { x: 3840 })];
    const r = pickTv(displays, 1, tvRemember(displays[2]));
    assert.equal(r.kind, 'one');
    assert.equal(r.display.id, 3);
  });

  it('drops the DM window even when it sits on the TV', () => {
    const r = pickTv([disp(1, 'TV'), disp(2, 'Laptop', { internal: true })], 1, null);
    assert.equal(r.display.id, 2);
  });

  it('survives a missing list', () => {
    assert.equal(pickTv(undefined, 1, null).kind, 'none');
  });
});

