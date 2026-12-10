'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { copyShapeRings } = require('../src/fog/fogGeometry.js');
const { esAssignUids } = require('../src/scenes/editStamps.js');
Object.assign(global, { copyShapeRings, esAssignUids });
const { evictUndoStack, evictUndoPair, undoShapesCopy } = require('../src/undo.js');

function entry(w, h) { return { baseFog: { width: w, height: h } }; }

describe('evictUndoStack', () => {

  it('over budget → shifts oldest until under', () => {
    // each entry = 100×100×4 = 40000 bytes; budget = 50000
    const stack = [entry(100, 100), entry(100, 100), entry(100, 100)];
    evictUndoStack(stack, 50000);
    assert.equal(stack.length, 1);
  });

  it('length > 1 floor: single entry larger than budget is never evicted', () => {
    const stack = [entry(1000, 1000)]; // 4MB >> budget
    evictUndoStack(stack, 1);
    assert.equal(stack.length, 1);
  });



});

describe('evictUndoPair — one budget across both stacks', () => {
  // each entry = 100×100×4 = 40000 bytes
  const E = () => entry(100, 100);


  it('the pair is capped together, not each stack separately', () => {
    // Capping each at 120000 would allow 6 entries / 240000 bytes total.
    const undo = [E(), E(), E()], redo = [E(), E(), E()];
    evictUndoPair(undo, redo, 120000);
    const total = [...undo, ...redo]
      .reduce((s, e) => s + e.baseFog.width * e.baseFog.height * 4, 0);
    assert.ok(total <= 120000, `pair total ${total} exceeded budget`);
  });

  it('redo is trimmed before undo depth is touched', () => {
    const undo = [E(), E()], redo = [E(), E()];
    evictUndoPair(undo, redo, 120000);
    assert.equal(undo.length, 2);  // undo depth preserved
    assert.equal(redo.length, 1);  // redo gave up the space
  });

  it('redo keeps one entry so redo() can never pop undefined', () => {
    const undo = [E(), E(), E()], redo = [E()];
    evictUndoPair(undo, redo, 1);
    assert.equal(redo.length, 1);
  });

  it('undo keeps one entry even when the pair is far over budget', () => {
    const undo = [E()], redo = [E()];
    evictUndoPair(undo, redo, 1);
    assert.equal(undo.length, 1);
  });

  it('trims from the oldest end of redo', () => {
    const oldest = entry(100, 100); oldest.tag = 'oldest';
    const newest = entry(100, 100); newest.tag = 'newest';
    const undo = [E(), E()], redo = [oldest, newest];
    evictUndoPair(undo, redo, 120000);
    assert.equal(redo[0].tag, 'newest');
  });

});

describe('a settings entry', () => {
  it('carries no fog image, so it costs nothing against the budget', () => {
    const s = [entry(100, 100), { settings: {} }, { settings: {} }];
    evictUndoStack(s, 100 * 100 * 4);
    assert.equal(s.length, 3);
  });
});

describe('undoShapesCopy - a room keeps its uid across undo', () => {
  it('a step taken before the first save brings the room back with the uid a mention holds', () => {
    let polygons = [{ id: 1, mode: 'hidden', vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }] }];
    const snap = undoShapesCopy(polygons);
    polygons[0].mode = 'revealed';
    esAssignUids(polygons);
    const mentioned = polygons[0].uid;
    polygons = snap.map(copyShapeRings);
    esAssignUids(polygons);
    assert.equal(polygons[0].uid, mentioned);
  });
});
