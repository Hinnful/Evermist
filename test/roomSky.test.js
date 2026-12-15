'use strict';
// A room under the open sky (`sky: true`, absent when off): kept by every load, save, piece and transfer path, read by
// the weather mask's key, and written and read by Claude's room tools.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

global.t = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k]);
global.EFFECT_MATERIALS = {};
global.restoreGroupDetail = require('../src/shapes/shapeDetail.js').restoreGroupDetail;
const RP = require('../src/shapes/roomPieces.js');
Object.assign(global, RP);
global.esWithUids = require('../src/scenes/editStamps.js').esWithUids;
const { shapePlanApplied } = require('../src/shapes/shapeCommit.js');
const { mergeShapes } = require('../src/shapes/roomOps.js');
const { normalizeRoomFields } = require('../src/rooms/roomPanel.js');
const { encodeShapeForSave, decodeShapeFromSave, copyShapeRings } = require('../src/fog/fogGeometry.js');
const { sceneBackupMeta } = require('../src/scenes/backup.js');
const TP = require('../src/scenes/transferPlan.js');
const { weatherRoomsKey } = require('../src/render/weatherPlan.js');
const { mcpRoomSky } = require('../src/mcp/mcpRoomsPlan.js');
const { mcpSeeRead } = require('../src/mcp/mcpSeePlan.js');

const MIN = 100;
const rect = (x0, y0, x1, y1) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const room = (id, verts, extra) => ({ id, vertices: verts, mode: 'shroud', name: 'Room ' + id, ...extra });
const ids = (from = 10) => { let n = from; return () => n++; };

describe('open sky through load and save', () => {
  it('normalizeRoomFields, the save encoding (a curved room too) and its decoding keep sky', () => {
    const curved = room(2, rect(0, 0, 10, 10), { sky: true, mode: 'reveal', handles: [{ ix: 1, iy: 0, ox: -1, oy: 0 }, null, null, null] });
    const saved = [room(1, rect(0, 0, 10, 10), { sky: true }), curved].map(p => encodeShapeForSave(copyShapeRings(p)));
    const loaded = normalizeRoomFields(JSON.parse(JSON.stringify(saved)), n => 'Room ' + n).map(p => decodeShapeFromSave(copyShapeRings(p)));
    assert.deepEqual(loaded.map(p => p.sky), [true, true]);
    assert.equal(loaded[1].mode, 'reveal');
  });

  it('a roofed room saves with no sky key at all', () => {
    const saved = encodeShapeForSave(copyShapeRings(room(1, rect(0, 0, 10, 10))));
    assert.equal('sky' in saved, false);
  });

  it('a backup entry keeps sky (esWithUids)', () => {
    const meta = sceneBackupMeta({ id: 's', name: 'Yard', polygons: [room(1, rect(0, 0, 10, 10), { sky: true })], effects: [] }, '.png', 'image/png', []);
    assert.equal(JSON.parse(JSON.stringify(meta)).polygons[0].sky, true);
  });
});

describe('a room of pieces shares one sky', () => {
  it('the load reconcile gives every piece the head\'s sky, on and off', () => {
    const on = [room(1, rect(0, 0, 10, 10), { uid: 'H', sky: true }), room(2, rect(20, 0, 30, 10), { pieceOf: 'H' })];
    RP.reconcileRoomPieces(on);
    assert.equal(on[1].sky, true);
    const off = [room(1, rect(0, 0, 10, 10), { uid: 'H' }), room(2, rect(20, 0, 30, 10), { pieceOf: 'H', sky: true })];
    RP.reconcileRoomPieces(off);
    assert.equal('sky' in off[1], false);
  });

  it('a dry room apart merged into an open-sky room becomes an open-sky piece of it', () => {
    const yard = room(1, rect(0, 0, 100, 100), { uid: 'Y', sky: true });
    const shed = room(2, rect(400, 0, 500, 100), { uid: 'S' });
    const list = [yard, shed];
    const recs = RP.roomPickRecords(list, [1, 2]);
    shapePlanApplied(list, RP.pickedBooleanPlan(list, recs, 1, mergeShapes(recs[0], recs.slice(1), MIN, 2)), null, ids());
    assert.equal(shed.pieceOf, 'Y');
    assert.equal(shed.sky, true);
  });

  it('an open-sky room apart merged into a dry room comes out dry', () => {
    const hall = room(1, rect(0, 0, 100, 100), { uid: 'H' });
    const yard = room(2, rect(400, 0, 500, 100), { uid: 'Y', sky: true });
    const list = [hall, yard];
    const recs = RP.roomPickRecords(list, [1, 2]);
    shapePlanApplied(list, RP.pickedBooleanPlan(list, recs, 1, mergeShapes(recs[0], recs.slice(1), MIN, 2)), null, ids());
    assert.equal('sky' in yard, false);
  });
});

describe('open sky in sync and import (the room\'s shape part)', () => {
  const NOW = 10000;
  const sq = () => [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }];
  const r1 = extra => ({ id: 1, uid: 'u1', name: 'Yard', mode: 'shroud', vertices: sq(), ...extra });
  const scene = (polygons, edits) => ({ id: 's', name: 'Town', polygons, effects: [], notes: '', edits });
  it('an incoming flip edited later wins, and a local one edited later is kept', () => {
    const take = TP.tpMergeScene(scene([r1()], { rooms: { u1: { shape: 100 } } }), scene([r1({ sky: true })], { rooms: { u1: { shape: 900 } } }), NOW);
    assert.equal(take.record.polygons.find(r => r.uid === 'u1').sky, true);
    const keep = TP.tpMergeScene(scene([r1({ sky: true })], { rooms: { u1: { shape: 900 } } }), scene([r1()], { rooms: { u1: { shape: 100 } } }), NOW);
    assert.equal(keep.record.polygons.find(r => r.uid === 'u1').sky, true);
    const off = TP.tpMergeScene(scene([r1({ sky: true })], { rooms: { u1: { shape: 100 } } }), scene([r1()], { rooms: { u1: { shape: 900 } } }), NOW);
    assert.equal('sky' in off.record.polygons.find(r => r.uid === 'u1'), false);
  });
});

describe('the weather mask key', () => {
  it('changes when a room goes under the open sky and back', () => {
    const list = [room(1, rect(0, 0, 10, 10)), room(2, rect(20, 0, 30, 10))];
    const dry = weatherRoomsKey(list);
    list[1].sky = true;
    const wet = weatherRoomsKey(list);
    assert.notEqual(wet, dry);
    delete list[1].sky;
    assert.equal(weatherRoomsKey(list), dry);
  });
});

describe('Claude\'s room tools and open sky', () => {
  it('mcpRoomSky writes sky on every piece and clears the key for false', () => {
    const list = [room(1, rect(0, 0, 10, 10), { uid: 'H' }), room(2, rect(20, 0, 30, 10), { pieceOf: 'H' }), room(3, rect(50, 0, 60, 10))];
    mcpRoomSky(list, list[0], true);
    assert.deepEqual(list.map(p => p.sky), [true, true, undefined]);
    mcpRoomSky(list, list[1], false);
    assert.deepEqual(list.map(p => 'sky' in p), [false, false, false]);
  });

  it('read_scene reports sky: true on an open-sky room only', () => {
    const read = mcpSeeRead({ name: 'Town', mapW: 1000, mapH: 1000, polygons: [room(1, rect(0, 0, 100, 100), { sky: true }), room(2, rect(200, 0, 300, 100))], effects: [] });
    assert.equal(read.rooms[0].sky, true);
    assert.equal('sky' in read.rooms[1], false);
  });
});
