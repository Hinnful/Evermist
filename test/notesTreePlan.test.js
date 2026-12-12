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


describe('notesTreeRows with a search', () => {
  const root = T.notesTreeBuild({
    scenes: [{ id: 's1', name: 'Mansion', group: 'Vallaki' }, { id: 's2', name: 'Inn', group: 'Vallaki' }, { id: 's3', name: 'Loose', group: '' }],
    groups: [{ name: 'Vallaki', outline: sq(10, 10, 100) }],
    roads: [{ uid: 'r1', name: 'Old road' }],
    entries: [{ id: 'f1', kind: 'faction', name: 'Vistani', parent: 'faction', order: 0 },
      { id: 'l1', kind: 'lore', name: 'Mansion lore', parent: 'lore', order: 0 }, { id: 'l2', kind: 'lore', name: 'Deep', parent: 'l1', order: 0 }],
    rooms: { s1: [{ id: 4, name: 'Hall' }, { id: 9, name: 'Cellar' }] },
    roomLabel: n => 'Room ' + n,
  });
  const shown = (q, open) => T.notesTreeRows(root, new Set(open || []), q).map(r => r.node.key);

  it('keeps only the matching entries with the groups and sections above them, opened, whatever was folded', () => {
    assert.deepEqual(shown('cell'), ['campaign', 'place:Vallaki', 'map:s1', 'room:s1:9']);
    assert.deepEqual(shown('MANSION'), ['campaign', 'place:Vallaki', 'map:s1', 'sec:lore', 'entry:l1']);
    assert.deepEqual(shown('deep'), ['campaign', 'sec:lore', 'entry:l1', 'entry:l2']);
  });

  it('matches no section title and shows nothing when nothing matches', () => {
    assert.deepEqual(shown('Factions'), []);
    assert.deepEqual(shown('zzz'), []);
  });

  it('a blank search is the tree as folded', () => {
    assert.deepEqual(shown('  '), shown(''));
    assert.deepEqual(shown(''), T.notesTreeRows(root, new Set()).map(r => r.node.key));
  });
});
