'use strict';

// The Defeated line (BACKLOG 296): which rows count as defeated, Clean up's mark, the
// flag cleared again, Sort over the live rows, and where an add lands.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const cp = require('../src/combat/combatPlan.js');
const { initiativeSlots } = require('../src/combat/initiativePlan.js');

const sb = max => ({ name: 'Zombie', hp: String(max), ac: '8' });
const row = (id, o) => Object.assign({ id, init: '', name: 'Zombie ' + id, hp: '', ac: '', conds: [], side: 'enemy', sb: sb(22) }, o);

describe('a defeated row', () => {
  it('is an enemy at 0 HP or below', () => {
    assert.equal(cp.combatIsDefeated(row(1, { hp: '-22' })), true);
    assert.equal(cp.combatIsDefeated(row(1, { hp: '-30' })), true);
    assert.equal(cp.combatIsDefeated(row(1, { hp: '-21' })), false);
    assert.equal(cp.combatIsDefeated(row(1, { hp: '' })), false);
  });
  it('is never an ally, which keeps rolling death saves', () => {
    assert.equal(cp.combatIsDefeated(row(1, { hp: '-22', side: 'ally' })), false);
  });
  it('counts a row with no side as an enemy', () => {
    assert.equal(cp.combatIsDefeated(row(1, { hp: '-22', side: undefined })), true);
  });
  it('needs a max HP: a hand-typed line with none is never down', () => {
    assert.equal(cp.combatIsDefeated({ id: 1, name: 'Rat', hp: '-5', side: 'enemy' }), false);
    assert.equal(cp.combatIsDefeated({ id: 1, name: 'Rat', hp: '7 - 7', side: 'enemy' }), false);
    assert.equal(cp.combatIsDefeated({ id: 1, name: 'Rat', hp: '- 7', side: 'enemy', sb: { hp: '7' } }), true);
  });
  it('stays on the TV and out of red with damage and no max: "+ New creature" hit for "-5"', () => {
    const bandit = { id: 1, init: '12', name: 'Bandit', hp: '-5', side: 'enemy', sb: { hp: '' } };
    assert.deepEqual(initiativeSlots([bandit]), [{ n: 1, count: 1 }]);
    assert.equal(cp.combatIsDown(bandit), false);
    assert.deepEqual(cp.combatRowHpState('', '-5'), { value: -5, share: null, bloodied: false, down: false });
    assert.deepEqual(initiativeSlots([Object.assign({}, bandit, { hp: '7 - 7' })]), [{ n: 1, count: 1 }]);
  });
  it('leaves an ally down but never defeated', () => {
    const ally = row(1, { hp: '-22', side: 'ally' });
    assert.equal(cp.combatIsDown(ally), true);
    assert.equal(cp.combatIsDefeated(ally), false);
  });
});

describe('a cleaned row', () => {
  it('carries the flag and is still defeated', () => {
    assert.equal(cp.combatIsCleaned(row(1, { hp: '-22', cleaned: true })), true);
    assert.equal(cp.combatIsCleaned(row(1, { hp: '-22' })), false);
    assert.equal(cp.combatIsCleaned(row(1, { hp: '-5', cleaned: true })), false);
    assert.equal(cp.combatIsCleaned(row(1, { hp: '-22', cleaned: true, side: 'ally' })), false);
  });
});

describe('Clean up', () => {
  it('marks every defeated enemy and nothing else', () => {
    const rows = [row(1, { hp: '-22' }), row(2, { hp: '-3' }), row(3, { hp: '-22', side: 'ally' }), row(4, { hp: '-40' })];
    assert.equal(cp.combatToClean(rows), 2);
    assert.equal(cp.combatCleanUp(rows), 2);
    assert.deepEqual(rows.map(r => !!r.cleaned), [true, false, false, true]);
    assert.equal(cp.combatToClean(rows), 0);
  });
});

describe('the cleaned flag cleared', () => {
  it('on a row back above 0 HP', () => {
    const rows = [row(1, { hp: '-22 + 5', cleaned: true }), row(2, { hp: '-22', cleaned: true })];
    assert.equal(cp.combatReviveRows(rows), 1);
    assert.equal(rows[0].cleaned, undefined);
    assert.equal(rows[1].cleaned, true);
  });
  it('on a row made an ally', () => {
    const rows = [row(1, { hp: '-22', cleaned: true, side: 'ally' })];
    assert.equal(cp.combatReviveRows(rows), 1);
    assert.equal('cleaned' in rows[0], false);
  });
  it('on a duplicate', () => {
    const r = row(1, { hp: '-22', cleaned: true });
    const c = cp.combatDuplicateRow(r, [r], 2);
    assert.equal('cleaned' in c, false);
    assert.equal(r.cleaned, true);
  });
  it('on a suggestion pick that replaces the row', () => {
    const r = row(1, { hp: '-22', cleaned: true, conds: ['Prone'] });
    cp.combatPickInto(r, { id: 'b1', name: 'Ghoul', hp: '22', ac: '12' }, []);
    assert.equal('cleaned' in r, false);
    assert.equal(r.name, 'Ghoul');
    assert.equal(r.hp, '');
    assert.equal(r.sbChanged, false);
  });
});

describe('Sort over the live rows', () => {
  it('reads as sorted when only a cleaned row is out of order', () => {
    const rows = [row(1, { init: '5', hp: '-22', cleaned: true }), row(2, { init: '20' }), row(3, { init: '10' })];
    assert.equal(cp.combatIsSortedByInit(rows), false);
    assert.equal(cp.combatLiveSorted(rows), true);
  });
  it('sorts the live rows into their own places and leaves each cleaned row where it is', () => {
    const rows = [row(1, { init: '5' }), row(2, { init: '1', hp: '-22', cleaned: true }), row(3, { init: '20' }), row(4, { init: '10' })];
    assert.equal(cp.combatLiveSorted(rows), false);
    assert.deepEqual(cp.combatSortLive(rows).map(r => r.id), [3, 2, 4, 1]);
    assert.equal(cp.combatLiveSorted(cp.combatSortLive(rows)), true);
  });
});

describe('where an add lands', () => {
  it('right after the last live row, above the Defeated line', () => {
    assert.equal(cp.combatAddIndex([row(1), row(2, { hp: '-22', cleaned: true }), row(3, { hp: '-22', cleaned: true })]), 1);
    assert.equal(cp.combatAddIndex([row(1, { hp: '-22', cleaned: true }), row(2)]), 2);
    assert.equal(cp.combatAddIndex([row(1, { hp: '-22', cleaned: true })]), 0);
    assert.equal(cp.combatAddIndex([]), 0);
  });
});

describe('the TV turn order with cleaned rows', () => {
  it('is what it was: allies always, enemies with an initiative and above 0 HP', () => {
    const rows = [row(1, { init: '15' }), row(2, { init: '12', hp: '-22', cleaned: true }), row(3, { init: '9', side: 'ally', name: 'Lira', hp: '-22', cleaned: true })];
    assert.deepEqual(initiativeSlots(rows), [{ n: 1, count: 1 }, { n: 2, name: 'Lira' }]);
  });
});

describe('the column widths after the update', () => {
  it('survive a broken or missing store', () => {
    assert.deepEqual(cp.combatReadCols('{', '['), {});
    assert.deepEqual(cp.combatReadCols(null, null), {});
  });
});
