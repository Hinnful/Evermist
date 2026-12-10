'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { mcpSeeArea, mcpSeePixels, mcpSeeLines, mcpSeeRing, mcpSeeDoorAt, mcpSeeRead } = require('../src/mcp/mcpSeePlan.js');

const rect = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

describe('mcpSeeArea', () => {
  it('clips an area that runs off the map', () => {
    assert.deepEqual(mcpSeeArea({ x: -10, y: 80, w: 30, h: 50 }).area, { x: 0, y: 80, w: 20, h: 20 });
  });
});

describe('mcpSeePixels', () => {
  it('rounds outward and never leaves the map', () => {
    const p = mcpSeePixels({ x: 33.3, y: 90, w: 66.7, h: 10 }, 1000, 999);
    assert.ok(p.sx <= 333 && p.sx >= 332);
    assert.equal(p.sx + p.sw, 1000);
    assert.equal(p.sy + p.sh, 999);
  });
});

describe('mcpSeeStep and mcpSeeLines', () => {
  it('lines are exact multiples inside the area', () => {
    assert.deepEqual(mcpSeeLines(12.5, 10, 2.5), [12.5, 15, 17.5, 20, 22.5]);
    assert.deepEqual(mcpSeeLines(0.05, 0.9, 0.1), [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]);
  });
});

describe('outlines', () => {
  it('turns a ring into percent points to 0.1', () => {
    assert.deepEqual(mcpSeeRing(rect(160, 100, 320, 200), 1600, 1000), [[10, 10], [30, 10], [30, 30], [10, 30]]);
    assert.deepEqual(mcpSeeRing([{ x: 1, y: 1 }], 1600, 1000), [[0.1, 0.1]]);
  });
  it('places a door along its wall, counting edges across the rings', () => {
    const poly = { vertices: rect(0, 0, 100, 100), holes: [rect(20, 20, 10, 10)] };
    assert.deepEqual(mcpSeeDoorAt(poly, { edge: 0, t: 0.5 }), { x: 50, y: 0 });
    assert.deepEqual(mcpSeeDoorAt(poly, { edge: 4, t: 0.5 }), { x: 25, y: 20 });
    assert.equal(mcpSeeDoorAt(poly, { edge: 8, t: 0.5 }), null);
  });
});

describe('mcpSeeRead', () => {
  const polygons = [
    { id: 1, name: 'Vestry', desc: 'Two acolytes.', mode: 'shroud', vertices: rect(160, 100, 320, 200), doors: [{ edge: 1, t: 0.5 }] },
    { id: 2, mode: 'half', vertices: rect(800, 500, 160, 100) },
    { id: 3, name: 'Hall', mode: 'reveal', vertices: rect(0, 0, 160, 100), holes: [rect(40, 25, 20, 20)] },
  ];
  const read = mcpSeeRead({ name: 'Crypt', group: '', mapW: 1600, mapH: 1000, mapType: 'video', onTv: true, gridConfig: { enabled: true, cellSize: 80, mode: 'square' },
    polygons, effects: [{ name: 'Fire 4', material: 'acid', vertices: rect(0, 0, 160, 100) }], floorPlan: '' });

  it('names an effect by its material, never by an old save\'s stale name', () => {
    assert.equal(read.effects[0].name, 'Acid');
    assert.equal(read.effects[0].material, 'acid');
  });
  it('keeps polygons order with fog, notes and outlines in percent', () => {
    assert.deepEqual(read.rooms.map(r => [r.name, r.fog]), [['Vestry', 'hidden'], [null, 'half'], ['Hall', 'revealed']]);
    assert.deepEqual(read.rooms.map(r => r.index), [1, 2, 3]);
    assert.equal(read.rooms[0].notes, 'Two acolytes.');
    assert.deepEqual(read.rooms[0].outline, [[10, 10], [30, 10], [30, 30], [10, 30]]);
    assert.deepEqual(read.rooms[0].doors, [[30, 20]]);
    assert.equal(read.rooms[1].notes, '');
    assert.equal(read.rooms[1].holes, undefined);
    assert.equal(read.rooms[2].holes.length, 1);
  });
  it('lists the lights with an index, and whether they are on', () => {
    const lit = mcpSeeRead({ name: 'Crypt', mapW: 1600, mapH: 1000, lightsHidden: true,
      lightShapes: [{ id: 7, vertices: rect(0, 0, 160, 100), light: true }, { id: 8, vertices: rect(800, 500, 160, 100), holes: [rect(840, 525, 20, 20)] }] });
    assert.equal(lit.lightsOn, false);
    assert.deepEqual(lit.lights.map(l => l.index), [1, 2]);
    assert.deepEqual(lit.lights[0], { index: 1, outline: [[0, 0], [10, 0], [10, 10], [0, 10]] });
    assert.equal(lit.lights[1].holes.length, 1);
    assert.equal(read.lightsOn, true);
    assert.deepEqual(read.lights, []);
  });
});

