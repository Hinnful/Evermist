'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const U = require('../src/world/worldUndoPlan.js');

const place = (name, shape, notes) => ({ name, shape, notes: notes || '', rec: { vertices: shape } });
const road = (name, geo) => ({ name, geo, notes: '', rec: { name, geo } });
const state = (o) => ({ places: {}, roads: {}, scenes: {}, party: 'null', ...o });

describe('wuDiff', () => {
  it('keeps only the parts the action changed', () => {
    const before = state({ places: { p1: place('Ruins', 'A') }, roads: { r1: road('Old track', 'L') },
      scenes: { s1: { pos: { x: 0, y: 0 }, group: '' }, s2: { pos: { x: 9, y: 9 }, group: 'Ruins' } } });
    const after = state({ places: { p1: place('Ruins', 'A') }, roads: { r1: road('Old track', 'L') },
      scenes: { s1: { pos: { x: 70, y: 40 }, group: '' }, s2: { pos: { x: 9, y: 9 }, group: 'Ruins' } } });
    const d = U.wuDiff(before, after);
    assert.deepEqual(Object.keys(d.a.scenes), ['s1']);
    assert.deepEqual(d.a.scenes.s1.parts, ['pos']);
    assert.deepEqual(d.a.places, {});
    assert.deepEqual(d.a.roads, {});
    assert.equal(d.a.party, undefined);
  });

  it('is null when nothing changed, notes typed since included', () => {
    const before = state({ places: { p1: place('Ruins', 'A', 'old') } });
    assert.equal(U.wuDiff(before, state({ places: { p1: place('Ruins', 'A', 'typed') } })), null);
  });

  it('leaves out a map that came or went: the library carries it', () => {
    assert.equal(U.wuDiff(state({ scenes: { s1: { pos: null, group: '' } } }), state()), null);
  });
});

describe('wuPlan', () => {
  it('takes back a rename as a rename from the name worn now, never clearing by name', () => {
    const d = U.wuDiff(state({ places: { p1: place('Ruins', 'A') } }), state({ places: { p1: place('Old Ruins', 'A') } }));
    const plan = U.wuPlan(d.a, state({ places: { p1: place('Old Ruins', 'A', 'typed after') } }));
    assert.deepEqual(plan.renames, [{ uid: 'p1', from: 'Old Ruins', to: 'Ruins' }]);
    assert.deepEqual(plan.placesGone, []);
    assert.deepEqual(plan.placesBack, []);
    assert.deepEqual(plan.shapes, []);
  });

  it('brings back only the road part the step changed', () => {
    const d = U.wuDiff(state({ roads: { r1: road('Old track', 'L') } }), state({ roads: { r1: road('Kings Road', 'L') } }));
    const plan = U.wuPlan(d.a, state({ roads: { r1: road('Kings Road', 'M') } }));
    assert.deepEqual(plan.roadNames, [{ uid: 'r1', name: 'Old track' }]);
    assert.deepEqual(plan.roadGeos, []);
  });

  it('takes away a place the step made and leaves every other place alone', () => {
    const d = U.wuDiff(state(), state({ places: { v: place('Village', 'V', 'quiet') } }));
    const now = state({ places: { v: place('Village', 'V', 'quiet'), f: place('Forest', 'F', 'DM notes') }, scenes: { s1: { pos: { x: 50, y: 0 }, group: '' } } });
    const plan = U.wuPlan(d.a, now);
    assert.deepEqual(plan.placesGone, [{ uid: 'v', name: 'Village' }]);
    assert.deepEqual(plan.scenes, []);
    assert.deepEqual(U.wuPlan(d.b, state()).placesBack, [{ uid: 'v', name: 'Village', rec: { vertices: 'V' }, notes: 'quiet' }]);
  });

  it('moves a card back and skips a map no longer in the library', () => {
    const d = U.wuDiff(state({ scenes: { s1: { pos: { x: 0, y: 0 }, group: 'A' } } }), state({ scenes: { s1: { pos: { x: 5, y: 5 }, group: '' } } }));
    assert.deepEqual(U.wuPlan(d.a, state({ scenes: { s1: { pos: { x: 5, y: 5 }, group: '' } } })).scenes, [{ id: 's1', patch: { worldPos: { x: 0, y: 0 }, group: 'A' } }]);
    assert.deepEqual(U.wuPlan(d.a, state()).scenes, []);
  });
});

describe('wuChanged', () => {
  it('holds while what the step touched stands as it left it', () => {
    const d = U.wuDiff(state(), state({ places: { v: place('Village', 'V', 'quiet') } }));
    const now = state({ places: { v: place('Village', 'V', 'quiet'), f: place('Forest', 'F') }, scenes: { s1: { pos: { x: 1, y: 1 }, group: '' } } });
    assert.equal(U.wuChanged(d.b, now), false);
  });

  it('refuses once the DM edited a touched part, notes of a made place included', () => {
    const d = U.wuDiff(state(), state({ places: { v: place('Village', 'V', 'quiet') } }));
    assert.equal(U.wuChanged(d.b, state({ places: { v: place('Village', 'V', 'quiet, and a line') } })), true);
    assert.equal(U.wuChanged(d.b, state({ places: { v: place('Hamlet', 'V', 'quiet') } })), true);
    assert.equal(U.wuChanged(d.b, state()), true);
  });

  it('ignores a part the step did not touch', () => {
    const d = U.wuDiff(state({ roads: { r1: road('A', 'L') } }), state({ roads: { r1: road('B', 'L') } }));
    assert.equal(U.wuChanged(d.b, state({ roads: { r1: road('B', 'M') } })), false);
  });
});
