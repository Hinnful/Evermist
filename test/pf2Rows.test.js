'use strict';
// A Pathfinder version and condition values on a fight row: what a pick, a D&D copy and a chip do with them.
const { describe, it } = require('node:test');
const assert = require('node:assert');
const { combatPickInto, combatRowView, combatRowIsFresh } = require('../src/combat/combatPlan.js');
const { pf2CondText } = require('../src/combat/pf2Conditions.js');

const pf2 = { system: 'pf2', name: 'Ogre', level: 3, ac: '17', hp: '50', perception: '+5', saves: '', secs: { Top: [], Defense: [], Offense: [] } };

describe('a Pathfinder row', () => {
  it('drops its version, own AC and values when a pick replaces it', () => {
    const row = { id: 1, name: 'Elite Ogre', hp: '', ac: '20', conds: ['Frightened'], condVals: { Frightened: 2 }, adj: 'elite', acOwn: true, sb: pf2 };
    combatPickInto(row, { name: 'Wolf', ac: '15', hp: '24', system: 'pf2', level: 1, secs: {} }, []);
    assert.deepEqual([row.adj, row.acOwn, row.condVals, row.name], [undefined, undefined, undefined, 'Wolf']);
  });
  it('is not fresh while it carries a version', () => {
    assert.equal(combatRowIsFresh({ name: 'Elite Ogre', hp: '', conds: [], adj: 'elite', sbChanged: false, sb: pf2 }), false);
  });
  it('a D&D copy ignores a version a backup carried', () => {
    const dnd = { name: 'Ogre', ac: '11', hp: '59', secs: {} };
    assert.equal(combatRowView({ adj: 'elite', sb: dnd }), dnd);
  });
  it('a valued condition ticked without a number reads 1', () => {
    assert.equal(pf2CondText('Frightened', {}, k => k.replace(/^PF2 condition: /, '')), 'Frightened 1');
  });
});
