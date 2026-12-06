'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/notes/notesTreePlan.js');

const sq = (x, y, s) => [{ x, y }, { x: x + s, y }, { x: x + s, y: y + s }, { x, y: y + s }];
const keys = n => n.children.map(c => c.key);

describe('notesTreeBuild', () => {
  const src = {
    scenes: [{ id: 's1', name: 'Mansion', group: 'Vallaki' }, { id: 's2', name: 'Inn', group: 'Vallaki' }, { id: 's3', name: 'Loose', group: '' }],
    groups: [{ name: 'Vallaki', outline: sq(10, 10, 100) }, { name: 'Barovia', outline: sq(0, 0, 500) }, { name: 'Elsewhere', outline: sq(900, 900, 50) }],
    roads: [{ uid: 'r1', name: 'Old road' }],
    entries: [{ id: 'f1', kind: 'faction', name: 'Vistani', parent: 'faction', order: 0 }, { id: 'l2', kind: 'lore', name: 'B', parent: 'l1', order: 0 },
      { id: 'l1', kind: 'lore', name: 'A', parent: 'lore', order: 0 }],
    rooms: { s1: [{ id: 4, name: 'Hall' }, { id: 9, name: '' }] },
  };
  const root = T.notesTreeBuild({ ...src, roomLabel: n => 'Room ' + n });

  it('nests a group in the smallest group that holds its outline, and files maps in their group', () => {
    assert.deepEqual(keys(root).slice(0, 4), ['place:Barovia', 'place:Elsewhere', 'map:s3', 'sec:roads']);
    const bar = root.children[0];
    assert.deepEqual(keys(bar), ['place:Vallaki']);
    assert.deepEqual(keys(bar.children[0]), ['map:s1', 'map:s2']);
  });
});

