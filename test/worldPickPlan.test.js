'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/world/worldPickPlan.js');

const scenes = [
  { id: 'a', group: 'Nanlet' }, { id: 'b', group: 'Nanlet' }, { id: 'c', group: 'Marsh' }, { id: 'd', group: '' },
];
const shapes = { Nanlet: { v: 1 }, Marsh: { v: 2 }, Empty: { v: 3 } };
const roads = { r1: { scenes: [{ id: 'c' }] }, r2: { scenes: [] }, r3: { scenes: [{ id: 'd' }, { id: 'a' }] } };

describe('wpSubset', () => {
  it('keeps the places that hold a picked scene, and their notes', () => {
    const s = P.wpSubset(['a'], scenes, shapes, roads, { Nanlet: 'n', Marsh: 'm' }, {});
    assert.deepEqual(Object.keys(s.shapes), ['Nanlet']);
    assert.deepEqual(Object.keys(s.placeNotes), ['Nanlet']);
  });
  it('keeps a road only when it holds a picked scene, with its note', () => {
    const s = P.wpSubset(['a'], scenes, shapes, roads, {}, { r1: 'x', r3: 'y' });
    assert.deepEqual(Object.keys(s.roads), ['r3']);
    assert.deepEqual(Object.keys(s.roadNotes), ['r3']);
  });
  it('carries no place for a scene that has none', () => {
    const s = P.wpSubset(['d'], scenes, shapes, roads, {}, {});
    assert.deepEqual(Object.keys(s.shapes), []);
    assert.deepEqual(Object.keys(s.roads), ['r3']);
  });
  it('is safe with a place named __proto__', () => {
    const s = P.wpSubset(['x'], [{ id: 'x', group: '__proto__' }], JSON.parse('{"__proto__":{"v":1}}'), {}, {}, {});
    assert.deepEqual(Object.keys(s.shapes), ['__proto__']);
    assert.equal(Object.getPrototypeOf(s.shapes), null);
  });
});

