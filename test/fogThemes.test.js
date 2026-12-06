'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/fog/themes/fogThemes.js');
require('../src/fog/themes/default.js');
require('../src/fog/themes/blood.js');
require('../src/fog/themes/toxic.js');
require('../src/fog/themes/ice.js');
require('../src/fog/themes/fire.js');
const { parseSceneFogSettings } = require('../src/fog/fogColor.js');
global.esWithUids = require('../src/scenes/editStamps.js').esWithUids;
const E = require('../src/scenes/editStamps.js');
const TP = require('../src/scenes/transferPlan.js');
const { sceneBackupMeta } = require('../src/scenes/backup.js');

describe('the fog theme records', () => {
  it('keep their shader source ASCII, which a driver may otherwise reject', () => {
    for (const t of T.FOG_THEMES) assert.ok(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(t.shaderFns + t.shader + t.trans.glsl), t.id);
  });
});

describe('fogThemeNormalize', () => {
  it('reads an unknown, missing or non-string id as Default', () => {
    for (const bad of ['lava', '', 'ICE', undefined, null, 3, {}, ['ice'], true]) assert.equal(T.fogThemeNormalize(bad), 'default');
  });
});

describe('a saved map\'s fog theme', () => {
  // This release leaves fogColor.js as it was, so its reader IS the previous release's.
  const rec = { fogTheme: 'ice', fogSettings: { pickedHex: '#c02020', tintAlpha: 0.6, anim: { enabled: true, speed: 0.4, drift: 0.3, morph: 0.12, warpStr: 0.08, warpRad: 0.05, pulse: 0.1 } } };
  const DEF = { hex: '#3a3a8c', alpha: 0.18, anim: { enabled: true, speed: 1, drift: 1, morph: 0.35, warpStr: 0.15, warpRad: 0.08, pulse: 0.3 } };
  it('leaves the old settings readable by the previous release, so /rollback keeps a custom colour', () => {
    const before = parseSceneFogSettings(rec, DEF);
    assert.equal(before.hex, '#c02020');
    assert.equal(before.alpha, 0.6);
    assert.equal(before.anim.speed, 0.4);
    assert.deepEqual(parseSceneFogSettings({ ...rec, fogTheme: undefined }, DEF), before);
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
