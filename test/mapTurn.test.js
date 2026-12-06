'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { turnVec, containerToView, viewToContainer, turnShape, seatSideways } =
  require('../src/render/mapTurn.js');

const TURNS = [0, 90, 180, 270];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !== ${b}`);

describe('turnVec', () => {
  it('turns clockwise on a y-down screen, as CSS rotate() does', () => {
    assert.deepEqual(turnVec(1, 0, 90), { x: -0, y: 1 });    // right points down
    assert.deepEqual(turnVec(0, 1, 90), { x: -1, y: 0 });    // down points left
    assert.deepEqual(turnVec(1, 2, 180), { x: -1, y: -2 });
    assert.deepEqual(turnVec(1, 0, 270), { x: 0, y: -1 });   // right points up
  });

});

describe('containerToView / viewToContainer', () => {
  const CW = 1000, CH = 600;
  const view = d => (seatSideways(d) ? { w: CH, h: CW } : { w: CW, h: CH });

  it('are inverses at every seat', () => {
    for (const d of TURNS) {
      const { w, h } = view(d);
      for (const [px, py] of [[0, 0], [123, 456], [CW, CH], [500, 300]]) {
        const v = containerToView(px, py, d, w, h, CW, CH);
        const c = viewToContainer(v.x, v.y, d, w, h, CW, CH);
        near(c.x, px); near(c.y, py);
      }
    }
  });

});

describe('turnShape', () => {
  const room = {
    id: 7, name: 'Hall', cornerRadius: 4, cornerRadii: [1, null, 2],
    vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }],
    holes: [[{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }]],
    handles: [{ ix: 1, iy: 0, ox: 0, oy: 2 }, null, null, null, null, null],
  };

  it('turns vertices, holes and handle offsets alike', () => {
    const t = turnShape(room, 90);
    assert.deepEqual(t.vertices[1], { x: -0, y: 10 });
    assert.deepEqual(t.holes[0][2], { x: -2, y: 2 });
    assert.deepEqual(t.handles[0], { ix: -0, iy: 1, ox: -2, oy: 0 });
    assert.equal(t.handles[1], null);
  });

  it('keeps every other field and leaves the room untouched', () => {
    const t = turnShape(room, 270);
    assert.equal(t.id, 7);
    assert.equal(t.name, 'Hall');
    assert.deepEqual(t.cornerRadii, [1, null, 2]);
    assert.deepEqual(room.vertices[1], { x: 10, y: 0 });
  });
});

