'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
global.esWithUids = require('../src/scenes/editStamps.js').esWithUids;
const { resolveSceneName, mapExtFromScene, sceneBackupMeta } = require('../src/scenes/backup.js');

describe('resolveSceneName', () => {

  test('one collision → appends (2)', () => {
    const used = new Set(['Crypt']);
    const result = resolveSceneName('Crypt', used);
    assert.equal(result, 'Crypt (2)');
    assert.ok(used.has('Crypt (2)'));
  });

});

describe('mapExtFromScene', () => {
  test('video + mapPath with .mp4 → .mp4', () => {
    assert.equal(mapExtFromScene({ mapType: 'video', mapPath: 'dungeon.mp4' }), '.mp4');
  });

  test('video + no extension → .webm', () => {
    assert.equal(mapExtFromScene({ mapType: 'video', mapPath: 'dungeon' }), '.webm');
  });

  test('image blob image/png → .png', () => {
    assert.equal(mapExtFromScene({ mapBlob: { type: 'image/png' } }), '.png');
  });

});

describe('sceneBackupMeta', () => {
  // Every field a saved scene record holds, but the files the zip carries beside the manifest.
  const FULL = {
    id: 'a', name: 'Crypt', group: 'g1', worldPos: { x: 10, y: 20 }, mapType: 'video', mapWidth: 4000, mapHeight: 3000,
    polygons: [{ id: 1, uid: 'r1', name: 'Hall', mode: 'shroud', vertices: [{ x: 0, y: 0 }], cornerRadii: [2] }],
    nextPolygonId: 7, notes: 'DM notes',
    effects: [{ id: 1, uid: 'e1', material: 'water', vertices: [{ x: 1, y: 1 }] }], nextEffectId: 4,
    lightsHidden: true, lightShapes: [{ id: 1, vertices: [{ x: 5, y: 5 }] }], floorPlan: { format: 0.3, walls: [] },
    floorPlanName: 'Crypt level 1.dd2vtt',
    gridConfig: { size: 70, offsetX: 3 }, fogSettings: { blur: 5 }, fogTheme: 'ice', weather: 'rain', timeOfDay: 'night',
    tvFit: { step: 1, turn: 90 }, createdAt: 123, sortOrder: 5, edits: { scene: { fog: 100 } },
  };
  const FILES = ['mapBlob', 'mapPath', 'baseFogBlob', 'thumbnail', 'pictureBlobs'];

  test('carries every persisted scene field into the zip unchanged', () => {
    const meta = sceneBackupMeta({ ...FULL, mapBlob: {}, baseFogBlob: {}, thumbnail: {}, pictureBlobs: {} }, '.webm', 'video/webm', ['p.png']);
    for (const [k, v] of Object.entries(FULL)) assert.deepEqual(meta[k], v, k);
    assert.equal(meta.mapExt, '.webm');
    assert.equal(meta.mapMimeType, 'video/webm');
    assert.deepEqual(meta.pictures, ['p.png']);
    for (const k of FILES) assert.equal(meta[k], undefined, k + ' goes in the zip as a file');
    assert.deepEqual(Object.keys(meta).filter(k => !(k in FULL)).sort(), ['mapExt', 'mapMimeType', 'pictures']);
  });

  test('a field this release does not know survives export and import', () => {
    const { tpExtraFields } = require('../src/scenes/transferPlan.js');
    const rec = { ...FULL, mapPath: 'maps/a.webm', baseFogPNG: 'data:,', future: { mark: 'x' } };
    const entry = JSON.parse(JSON.stringify(sceneBackupMeta(rec, '.webm', 'video/webm', [])));
    assert.deepEqual(entry.future, { mark: 'x' });
    assert.deepEqual(tpExtraFields(entry), { future: { mark: 'x' } });
    assert.equal(entry.mapPath, undefined);
    assert.equal(entry.baseFogPNG, undefined);
  });

});
