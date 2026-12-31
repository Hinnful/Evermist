'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/fog/themes/fogThemes.js');
require('../src/fog/themes/default.js');
require('../src/fog/themes/blood.js');
require('../src/fog/themes/toxic.js');
require('../src/fog/themes/ice.js');
require('../src/fog/themes/fire.js');
const L = require('../src/kit/tv/looks.js');
for (const t of T.FOG_THEMES) require('../src/kit/tv/looks/' + t.id + '.js');
global.esWithUids = require('../src/scenes/editStamps.js').esWithUids;
const E = require('../src/scenes/editStamps.js');
const TP = require('../src/scenes/transferPlan.js');
const { sceneBackupMeta } = require('../src/scenes/backup.js');

describe('the fog theme records', () => {
  it('keep their shader source ASCII, which a driver may otherwise reject', () => {
    for (const { id } of T.FOG_THEMES) assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(L.FOG_LOOKS[id].shaderFns + L.FOG_LOOKS[id].shader + L.FOG_LOOKS[id].trans.glsl), id);
  });
});

describe('fogThemeNormalize', () => {
  it('reads an unknown, missing or non-string id as Default', () => {
    for (const bad of ['lava', '', 'ICE', undefined, null, 3, {}, ['ice'], true]) assert.equal(T.fogThemeNormalize(bad), 'default');
  });
});

describe('a saved map\'s fog theme', () => {
  // The previous release reads its custom colour from fogSettings, so the record carries it untouched.
  const rec = { id: 'a', fogTheme: 'ice', fogSettings: { pickedHex: '#c02020', tintAlpha: 0.6, anim: { enabled: true, speed: 0.4 } } };
  it('leaves the old settings on the record untouched, so /rollback keeps a custom colour', () => {
    assert.deepEqual(sceneBackupMeta(rec, '.jpg', 'image/jpeg', []).fogSettings, rec.fogSettings);
  });
  it('goes into a backup', () => {
    assert.equal(sceneBackupMeta({ id: 'a', fogTheme: 'ice' }, '.jpg', 'image/jpeg', []).fogTheme, 'ice');
    assert.equal(sceneBackupMeta({ id: 'b' }, '.jpg', 'image/jpeg', []).fogTheme, undefined);
  });
  it('is stamped when it changes, and Default reads as absent', () => {
    const scene = x => ({ id: 's', name: 'Cave', polygons: [], effects: [], notes: '', ...x });
    const snap = E.esSnapshot(scene({}));
    assert.deepEqual(E.esStamp(snap, scene({ fogTheme: 'ice' }), 80, false).scene, { fogSettings: 80 });
    assert.deepEqual(E.esStamp(snap, scene({ fogTheme: 'default' }), 81, false).scene, {});
  });
  it('comes across a zip import with the fog settings, and a newer local one stays', () => {
    const scene = (edits, extra) => ({ id: 's', name: 'Cave', polygons: [], effects: [], notes: '', edits, ...extra });
    const take = TP.tpMergeScene(scene({ scene: { fogSettings: 100 } }), scene({ scene: { fogSettings: 300 } }, { fogTheme: 'ice' }), 10000);
    assert.equal(take.record.fogTheme, 'ice');
    const keep = TP.tpMergeScene(scene({ scene: { fogSettings: 500 } }, { fogTheme: 'ice' }), scene({ scene: { fogSettings: 300 } }, { fogTheme: 'default' }), 10000);
    assert.equal(keep.record.fogTheme, undefined);
  });
});

describe('Claude\'s fog theme tool', () => {
  // Evermist's own main process loads the shim for its tool list; that is the one case it stays off stdio.
  const type = process.type; process.type = 'browser';
  process.type = type;
});
