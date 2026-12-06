'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { initiativeSlots } = require('../src/combat/initiativePlan.js');

const ally = (name, init, hp) => ({ name, init: String(init), side: 'ally', hp: hp || '' });
const foe = (name, init, hp, max) => ({ name, init: String(init), side: 'enemy', hp: hp || '', sb: max ? { hp: String(max) } : undefined });

describe('initiativeSlots', () => {
  it('shows an ally by its name as typed, trimmed, and an enemy by no name', () => {
    const s = initiativeSlots([ally('  Квента ', 15), foe('Призрак 2', 9)]);
    assert.deepEqual(s, [{ n: 1, name: 'Квента' }, { n: 2, count: 1 }]);
  });

  it('merges enemies back to back into one slot with a count', () => {
    const s = initiativeSlots([foe('Призрак', 20), foe('Призрак 2', 18), foe('Призрак 3', 17), ally('Чико', 12), foe('Гуль', 3)]);
    assert.deepEqual(s, [{ n: 1, count: 3 }, { n: 2, name: 'Чико' }, { n: 3, count: 1 }]);
  });

  it('numbers slots, not rows', () => {
    const s = initiativeSlots([foe('a', 20), foe('b', 19), ally('X', 15), foe('c', 10), foe('d', 9), ally('Y', 5)]);
    assert.deepEqual(s.map(x => x.n), [1, 2, 3, 4]);
    assert.deepEqual(s.map(x => x.count || x.name), [2, 'X', 2, 'Y']);
  });

  it('leaves off an enemy with no initiative, and keeps an ally with none in its place', () => {
    const s = initiativeSlots([ally('X', ''), ally('Y', 7), foe('a', ' '), foe('b', 'abc'), foe('c', 4)]);
    assert.deepEqual(s, [{ n: 1, name: 'X' }, { n: 2, name: 'Y' }, { n: 3, count: 1 }]);
  });

  it('leaves off an enemy at 0 HP or below', () => {
    const s = initiativeSlots([foe('a', 20, '- 7', 7), ally('X', 19), foe('b', 18, '12 - 12'), foe('c', 17, '- 3', 7)]);
    assert.deepEqual(s, [{ n: 1, name: 'X' }, { n: 2, count: 1 }]);
  });

  it('merges the enemies left either side of one left off', () => {
    const s = initiativeSlots([foe('a', 20), foe('b', ''), foe('c', 18, '- 9', 9), foe('d', 15)]);
    assert.deepEqual(s, [{ n: 1, count: 2 }]);
  });

  it('keeps an ally at 0 HP', () => {
    const s = initiativeSlots([ally('X', 10, '20 - 25')]);
    assert.deepEqual(s, [{ n: 1, name: 'X' }]);
  });

  it('reads a row with no side as an enemy', () => {
    assert.deepEqual(initiativeSlots([{ name: 'Wolf', init: '4' }]), [{ n: 1, count: 1 }]);
  });

  it('does not change the rows it reads', () => {
    const rows = [foe('a', 1), ally('X', 9)];
    const before = JSON.stringify(rows);
    initiativeSlots(rows);
    assert.equal(JSON.stringify(rows), before);
  });
});

