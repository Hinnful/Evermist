'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/scenes/trashPlan.js');
const { wrOpenEnds } = require('../src/world/worldRoadPlan.js');

const DAY = P.TRASH_DAY_MS;
const NOW = 1000 * DAY;

describe('trashDue', () => {
  it('is due at 30 days to the millisecond, not before', () => {
    assert.equal(P.trashIsDue(NOW - 30 * DAY, NOW), true);
    assert.equal(P.trashIsDue(NOW - 30 * DAY + 1, NOW), false);
  });
  it('lists only the entries past 30 days', () => {
    const e = [{ id: 'a', at: NOW - 31 * DAY }, { id: 'b', at: NOW - 2 * DAY }, { id: 'c', at: NOW - 30 * DAY }];
    assert.deepEqual(P.trashDue(e, NOW), ['a', 'c']);
    assert.deepEqual(P.trashDue([], NOW), []);
  });
  it('counts a track the same as a map', () => {
    const e = [{ id: 'track:t1.mp3', at: NOW - 30 * DAY }, { id: 'm', at: NOW - 31 * DAY }, { id: 'track:t2.mp3', at: NOW - DAY }];
    assert.deepEqual(P.trashDue(e, NOW), ['track:t1.mp3', 'm']);
  });
  it('lets a fight and a monster go at 30 days like the rest, and knows them by their ids', () => {
    const e = [{ id: 'fight:f1', at: NOW - 30 * DAY }, { id: 'monster:u1', at: NOW - 29 * DAY }, { id: 'monster:u2', at: NOW - 40 * DAY }];
    assert.deepEqual(P.trashDue(e, NOW), ['fight:f1', 'monster:u2']);
    assert.deepEqual(e.map(x => P.trashKindOf(x.id)), ['fight', 'monster', 'monster']);
  });
});

describe('trashRows', () => {
  const H = 'a'.repeat(64);
  it('lists this computer\'s maps and tracks with the Drive\'s rows not held here, newest first', () => {
    const local = [{ id: 'm1', at: 3, name: 'Склеп' }, { id: 'track:t1.mp3', at: 5, name: 'Тема', hash: H }];
    const drive = [{ id: 'm1', at: 3, name: 'Склеп' }, { id: 'm2', at: 4, name: 'Мост' }, { id: 'music:' + H, at: 5, name: 'Тема' }, { id: 'music:' + 'b'.repeat(64), at: 1, name: 'Бой' }];
    assert.deepEqual(P.trashRows(local, drive).map(r => [r.id, r.local, r.drive]), [
      ['track:t1.mp3', true, false], ['m2', false, true], ['m1', true, true], ['music:' + 'b'.repeat(64), false, true],
    ]);
  });
  it('matches a sound held here to its own Drive row, never to a music row of the same file', () => {
    const local = [{ id: 'track:t2.wav', at: 5, name: 'Колокол', hash: H, kind: 'sounds' }];
    const drive = [{ id: 'sounds:' + H, at: 5, name: 'Колокол' }, { id: 'music:' + H, at: 4, name: 'Колокол' }];
    assert.deepEqual(P.trashRows(local, drive).map(r => r.id), ['track:t2.wav', 'music:' + H]);
  });
});

const road = (uid, ends, scenes) => ({ uid, ends, scenes, vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }] });

describe('trashRoadEnds', () => {
  it('records the ends a map holds and its place on a road, and skips roads that do not touch it', () => {
    const roads = [
      road('r1', [{ kind: 'scene', ref: 'm' }, { kind: 'place', ref: 'Town', dx: 0, dy: 0 }], []),
      road('r2', [{ kind: null }, { kind: null }], [{ id: 'm', t: 0.4 }, { id: 'n', t: 0.6 }]),
      road('r3', [{ kind: 'scene', ref: 'n' }, { kind: null }], []),
    ];
    assert.deepEqual(P.trashRoadEnds(roads, 'm'), [
      { uid: 'r1', ends: [0], at: { 0: { kind: 'scene', ref: 'm' } }, scene: null },
      { uid: 'r2', ends: [], at: {}, scene: { id: 'm', t: 0.4 } },
    ]);
  });
  it('records both ends of a road that starts and ends at the map', () => {
    assert.deepEqual(P.trashRoadEnds([road('r', [{ kind: 'scene', ref: 'm' }, { kind: 'scene', ref: 'm' }], [])], 'm')[0].ends, [0, 1]);
  });
});

describe('trashReattach', () => {
  it('undoes what wrOpenEnds did to a road nobody touched since', () => {
    const before = road('r', [{ kind: 'scene', ref: 'm' }, { kind: 'scene', ref: 'x' }], [{ id: 'm', t: 0.5 }]);
    const held = P.trashRoadEnds([before], 'm')[0];
    const opened = wrOpenEnds(before, 'scene', ['m']);
    assert.deepEqual(opened.ends[0], { kind: null });
    const back = P.trashReattach(opened, 'm', held);
    assert.deepEqual(back.ends, before.ends);
    assert.deepEqual(back.scenes, before.scenes);
  });
  it('leaves an end attached elsewhere since where it is', () => {
    const held = { uid: 'r', ends: [0, 1], scene: null };
    const now = road('r', [{ kind: 'scene', ref: 'other' }, { kind: null }], []);
    assert.deepEqual(P.trashReattach(now, 'm', held).ends, [{ kind: 'scene', ref: 'other' }, { kind: 'scene', ref: 'm' }]);
  });
  it('does not put the map on the road\'s list twice', () => {
    const held = { uid: 'r', ends: [], scene: { id: 'm', t: 0.2 } };
    const now = road('r', [{ kind: null }, { kind: null }], [{ id: 'm', t: 0.3 }]);
    assert.deepEqual(P.trashReattach(now, 'm', held).scenes, [{ id: 'm', t: 0.3 }]);
  });
  it('touches no end the map did not hold', () => {
    const held = { uid: 'r', ends: [1], scene: null };
    const now = road('r', [{ kind: null }, { kind: null }], []);
    assert.deepEqual(P.trashReattach(now, 'm', held).ends, [{ kind: null }, { kind: 'scene', ref: 'm' }]);
  });
});

describe('trashKindOf', () => it('names what an entry holds by its id', () => {
  assert.deepEqual(['track:abc.mp3', 'pic:a1', 'builtin:bell.mp3', 'k3x9'].map(P.trashKindOf), ['track', 'picture', 'builtin', 'map']);
}));

describe('a group or road back from the Trash', () => {
  it('gives a group back the road ends it held, under the name it comes back as', () => {
    const before = road('r', [{ kind: 'place', ref: 'Town', dx: 12, dy: -4 }, { kind: 'scene', ref: 'm' }], [{ id: 'Town', t: 0.1 }]);
    const held = P.trashRoadEnds([before], 'Town', 'place')[0];
    const back = P.trashReattach(wrOpenEnds(before, 'place', ['Town']), 'Town 2', held, 'place');
    // A group's end keeps its offset: without it the road's cleaner drops the end as open.
    assert.deepEqual(back.ends, [{ kind: 'place', ref: 'Town 2', dx: 12, dy: -4 }, { kind: 'scene', ref: 'm' }]);
  });
  it('opens a road\'s end on a map or group gone since, and drops a map that is no longer free', () => {
    const r = road('r', [{ kind: 'place', ref: 'Gone' }, { kind: 'scene', ref: 'm' }], [{ id: 'a', t: 0.2 }, { id: 'b', t: 0.6 }]);
    const back = P.trashRoadBack(r, { scene: id => id === 'm', place: () => false, free: id => id === 'a' });
    assert.deepEqual(back.ends, [{ kind: null }, { kind: 'scene', ref: 'm' }]);
    assert.deepEqual(back.scenes, [{ id: 'a', t: 0.2 }]);
    assert.deepEqual(['entry:e1', 'group:pl1', 'road:r1'].map(P.trashKindOf), ['entry', 'group', 'road']);
  });
});

describe('trashSections', () => it('puts a track only the Drive holds under its own kind, the sections ordered by their newest row', () => {
  const rows = [{ id: 'monster:m1' }, { id: 'music:h1' }, { id: 'k3x9' }, { id: 'sounds:h2' }, { id: 'track:a.mp3', kind: 'sounds' }, { id: 'road:r1' }, { id: 'monster:m2' }];
  assert.deepEqual(P.trashSections(rows).map(s => [s.id, s.rows.map(r => r.id)]), [
    ['monster', ['monster:m1', 'monster:m2']], ['music', ['music:h1']], ['map', ['k3x9']], ['sound', ['sounds:h2', 'track:a.mp3']], ['campaign', ['road:r1']],
  ]);
}));
