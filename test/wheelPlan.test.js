'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { wheelState, classifyWheel, wheelZoomFactor, wheelSteps } = require('../src/ui/wheelPlan');

const ev = (o) => ({ deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, ...o });

describe('classifyWheel', () => {
  it('reads a notch with scale-conversion float noise as a mouse', () => {
    assert.equal(classifyWheel(ev({ deltaY: 119.99999821186069 }), wheelState(), 0), 'mouse');
    assert.equal(classifyWheel(ev({ deltaY: -119.99999821186069 }), wheelState(), 0), 'mouse');
    assert.equal(classifyWheel(ev({ deltaY: 80.5 }), wheelState(), 0), 'touchpad');
  });
  it('keeps a gesture touchpad until a 150ms gap', () => {
    const s = wheelState();
    assert.equal(classifyWheel(ev({ deltaY: 5 }), s, 0), 'touchpad');
    assert.equal(classifyWheel(ev({ deltaY: 100 }), s, 100), 'touchpad');
    assert.equal(classifyWheel(ev({ deltaY: 100 }), s, 200), 'touchpad');
    assert.equal(classifyWheel(ev({ deltaY: 100 }), s, 351), 'mouse');
  });
  it('a pinch does not start a touchpad gesture', () => {
    const s = wheelState();
    classifyWheel(ev({ deltaY: 2, ctrlKey: true }), s, 0);
    assert.equal(classifyWheel(ev({ deltaY: 100 }), s, 10), 'mouse');
  });
});

describe('wheelSteps', () => {
  it('gives a touchpad one step per 60px, carrying the remainder', () => {
    let r = wheelSteps('touchpad', -25, 0);
    assert.equal(r.steps, 0);
    r = wheelSteps('touchpad', -25, r.acc);
    assert.equal(r.steps, 0);
    r = wheelSteps('touchpad', -25, r.acc);
    assert.equal(r.steps, 1);
    assert.equal(r.acc, -15);
  });
});

it('a Ctrl+mouse wheel notch zooms no faster than a plain notch', () => {
  assert.ok(wheelZoomFactor('pinch', 100) >= 1 / 1.11);
  assert.ok(wheelZoomFactor('pinch', -100) <= 1.11);
});
