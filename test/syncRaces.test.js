'use strict';
// Sync against what else writes the library meanwhile: an Import, a rename while a file downloads, the first sync's
// keep step against a deletion made after it started.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/scenes/syncPlan.js');

const T = 1_800_000_000_000;

describe('an Import holds every pulled record', () => {
  it('holds maps, the Campaign and the notes while an Import or its Stop runs, and lets them in after', () => {
    for (const key of ['scene:m', 'campaign', 'local:evermist.notesEntries', 'pic:p']) {
      assert.equal(S.syHeld(key, { importing: true }), 'import', key);
      assert.equal(S.syHeld(key, { importing: false }), null, key);
    }
  });
});

describe('a pulled map merges onto the record as stored when it is written', () => {
  const local = { id: 'm', name: 'Crypt', group: 'Old', polygons: [], effects: [], edits: { scene: { name: T - 100, place: T - 100, fog: T - 100, map: T - 100 } } };
  const remote = { id: 'm', name: 'Crypt', group: 'Old', polygons: [], effects: [], mapType: 'video', edits: { scene: { name: T - 100, place: T - 100, fog: T - 50, map: T - 100 } } };
  it('keeps a rename and a group move made here while the fog downloaded, and takes the newer fog', () => {
    const cur = { ...local, name: 'Crypt of bones', group: 'Barovia', edits: { scene: { ...local.edits.scene, name: T - 10, place: T - 10 } } };
    const m = S.sySceneMerge(cur, remote, T, {});
    assert.equal(m.rec.name, 'Crypt of bones');
    assert.equal(m.rec.group, 'Barovia');
    assert.equal(m.rec.edits.scene.name, T - 10);
    assert.equal(m.take.fog, true);
    assert.equal(m.rec.edits.scene.fog, T - 50);
  });
  it('takes a newer remote rename over an older local one', () => {
    const m = S.sySceneMerge(local, { ...remote, name: 'Tomb', edits: { scene: { ...remote.edits.scene, name: T - 5 } } }, T, {});
    assert.equal(m.rec.name, 'Tomb');
  });
  it('keeps the local map file and its time on a first sync, unless there is none here', () => {
    const newer = { ...remote, edits: { scene: { ...remote.edits.scene, map: T - 5 } } };
    const first = S.sySceneMerge(local, newer, T, { firstSync: true });
    assert.equal(first.take.map, false);
    assert.equal(first.rec.edits.scene.map, T - 100);
    assert.equal(S.sySceneMerge(local, newer, T, { firstSync: true, missing: true }).take.map, true);
  });
});

describe('the first sync', () => {
  it('keeps every map held only on the tick that starts it', () => {
    assert.equal(S.syFirstTick({ first: true, kept: false }).keep, true);
    assert.equal(S.syFirstTick({ first: true, kept: true }).keep, false);
    assert.equal(S.syFirstTick({ first: false, kept: false }).keep, false);
  });
  it('ends with records the screen holds still pending, and not while a send failed or another record waits', () => {
    assert.equal(S.syFirstTick({ first: true, kept: true, failed: 0, waiting: 0 }).done, true);
    assert.equal(S.syFirstTick({ first: true, kept: true, failed: 1, waiting: 0 }).done, false);
    assert.equal(S.syFirstTick({ first: true, kept: true, failed: 0, waiting: 2 }).done, false);
    assert.equal(S.syFirstTick({ first: false, failed: 0, waiting: 0 }).done, false);
  });
  it('lets a deletion made on the other computer after the first sync started stand', () => {
    let gone = {}, kept = false;
    const tick = (now, ids) => {
      const step = S.syFirstTick({ first: true, kept });
      if (step.keep) { gone = S.syGoneFirstKept(gone, ids, now); kept = true; }
    };
    tick(T, ['N']);
    gone = S.syGoneMerge(gone, { N: { at: T + 60_000 } });
    tick(T + 90_000, ['N']);
    assert.equal(S.syGoneWins(gone.N, 0, T + 90_000), true);
    assert.deepEqual(S.syRestoreFrom(gone, [], ['N']).trash, []);
  });
});
