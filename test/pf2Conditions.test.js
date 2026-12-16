'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/combat/pf2Conditions.js');
const { combatCleanRow, combatDuplicateRow } = require('../src/combat/combatPlan.js');
const { combatBackupData, combatMerge } = require('../src/combat/fightPlan.js');

describe('Pathfinder conditions on a fight row', () => {
  it('lists eleven with a value and twenty-two without, and no Concentrating', () => {
    assert.equal(C.PF2_COND_VALUED.length, 11);
    assert.equal(C.PF2_COND_PLAIN.length, 22);
    assert.ok(![...C.PF2_COND_VALUED, ...C.PF2_COND_PLAIN].includes('Concentrating'));
  });

  it('cleans a value to 1-4', () => {
    assert.equal(C.pf2CondValue('3'), 3);
    assert.equal(C.pf2CondValue(9), 4);
    assert.equal(C.pf2CondValue(0), null);
    assert.equal(C.pf2CondValue('x'), null);
  });

  it('starts a valued tick at 1, sets a value, and drops both on untick', () => {
    const r = { conds: [] };
    C.pf2ToggleCond(r, 'Frightened');
    assert.deepEqual(r, { conds: ['Frightened'], condVals: { Frightened: 1 } });
    C.pf2SetCondValue(r, 'Frightened', 3);
    C.pf2ToggleCond(r, 'Prone');
    assert.deepEqual(r, { conds: ['Frightened', 'Prone'], condVals: { Frightened: 3 } });
    C.pf2SetCondValue(r, 'Prone', 2);
    assert.deepEqual(r.condVals, { Frightened: 3 }, 'a plain condition takes no value');
    C.pf2ToggleCond(r, 'Frightened');
    assert.deepEqual(r, { conds: ['Prone'] });
  });

  it('writes a chip as the name and its value', () => {
    const name = k => ({ 'PF2 condition: Frightened': 'Напуган' }[k] || k);
    assert.equal(C.pf2CondText('Frightened', { Frightened: 3 }, name), 'Напуган 3');
    assert.equal(C.pf2CondText('Prone', {}, name), 'Prone');
  });

  it('saves as a map beside the conditions, cleaned on load, gone on duplicate', () => {
    const row = combatCleanRow({ name: 'Ogre', conds: ['Frightened', 'Prone'], condVals: { Frightened: '3', Prone: 2, Slowed: 1, Drained: 'x' }, adj: 'elite' });
    assert.deepEqual(row.conds, ['Frightened', 'Prone']);
    assert.deepEqual(row.condVals, { Frightened: 3, Prone: 2 }, 'only ticked conditions keep a value');
    assert.equal(row.adj, 'elite');
    assert.equal(combatCleanRow({ name: 'X', conds: [], condVals: 5, adj: 'huge' }).condVals, undefined);
    assert.equal(combatCleanRow({ name: 'X', conds: [], adj: 'huge' }).adj, undefined);
    const copy = combatDuplicateRow(row, [row], 9);
    assert.deepEqual(copy.conds, []);
    assert.equal(copy.condVals, undefined);
  });

  it('rides a backup with its row and comes back whole', () => {
    const row = { id: 1, name: 'Ogre', init: '', hp: '', ac: '', side: 'enemy', conds: ['Frightened'], condVals: { Frightened: 2 }, adj: 'weak' };
    const st = () => ({ rows: [], blocks: {}, nextId: 1, openId: 'fA', fights: [{ id: 'fA', name: 'Ambush' }] });
    const theirs = Object.assign(st(), { rows: [row], openId: 'fB', fights: [{ id: 'fB', name: 'Bridge' }] });
    const json = JSON.parse(JSON.stringify(combatBackupData(theirs, null, null)));
    const back = combatMerge(st(), json, () => 'id').fights.find(f => f.id === 'fB').rows[0];
    assert.deepEqual(back.condVals, { Frightened: 2 });
    assert.equal(back.adj, 'weak');
  });
});
