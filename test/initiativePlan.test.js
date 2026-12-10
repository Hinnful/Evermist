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

  it('leaves off an enemy at 0 HP or below its max', () => {
    const s = initiativeSlots([foe('a', 20, '- 7', 7), ally('X', 19), foe('c', 17, '- 3', 7)]);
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

  it('leaves off an ally until it has a name, and closes the gap it would leave', () => {
    const s = initiativeSlots([foe('a', 20), ally('  ', 15), foe('b', 10)]);
    assert.deepEqual(s, [{ n: 1, count: 2 }]);
  });

  it('shows the name an ally had on focus while its Name field is being typed in', () => {
    const rows = [Object.assign(ally('Gan', 15), { id: 7 }), Object.assign(ally('Lira', 9), { id: 8 })];
    assert.deepEqual(initiativeSlots(rows, { id: 7, name: '' }), [{ n: 1, name: 'Lira' }]);
    assert.deepEqual(initiativeSlots(rows, { id: 7, name: 'Gandalf' }), [{ n: 1, name: 'Gandalf' }, { n: 2, name: 'Lira' }]);
    assert.deepEqual(initiativeSlots(rows), [{ n: 1, name: 'Gan' }, { n: 2, name: 'Lira' }]);
  });

  it('does not change the rows it reads', () => {
    const rows = [foe('a', 1), ally('X', 9)];
    const before = JSON.stringify(rows);
    initiativeSlots(rows);
    assert.equal(JSON.stringify(rows), before);
  });
});


describe('initiativeChain', () => {
  const { initiativeChain, initiativeEdges } = require('../src/combat/initiativePlan.js');
  const names = ['Arya', 'Borin', 'Velena', 'Garret', 'Deira', 'Elvin', 'Freya', 'Grimm', 'Halvard', 'Ilse'];
  const slotsOf = n => Array.from({ length: n }, (_, i) => (i % 3 === 1 ? { n: i + 1, count: 2 } : { n: i + 1, name: names[i % names.length] }));
  const measure = s => (s.name != null ? s.name.length : 9) * 15;
  const W = 1920, H = 1080;
  const apart = (a, b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];

  it('stands at every edge but the DM\'s own', () => {
    assert.deepEqual(initiativeEdges(0), ['t', 'l', 'r']);
    assert.deepEqual(initiativeEdges(270), ['b', 't', 'r']);
    assert.deepEqual(initiativeChain(slotsOf(7), 90, W, H, measure).map(c => c.edge), ['b', 't', 'l']);
  });

  for (const n of [7, 15]) {
    for (const seat of [0, 180, 270, 90]) {
      it(n + ' slots, seat ' + seat + ': every slot once in order, no line past its edge\'s limit, copies apart', () => {
        const copies = initiativeChain(slotsOf(n), seat, W, H, measure);
        assert.equal(copies.length, 3);
        for (const c of copies) {
          const limit = c.len * (c.len === W ? 2 / 3 : 3 / 4);
          const slots = c.lines.flatMap(l => l.items.filter(it => !it.sep).map(it => it.slot.n));
          assert.deepEqual(slots, slotsOf(n).map(s => s.n));
          let s = -1;
          for (const l of c.lines) {
            assert.ok(l.x1 - l.x0 <= limit + 1e-9, c.edge + ' line ' + l.li + ' is ' + (l.x1 - l.x0) + ' past ' + limit);
            for (const it of l.items) { assert.ok(it.s >= s && it.s < 1); s = it.s; }
          }
          if (n === 15) assert.ok(c.lines.length > 1, c.edge + ' did not wrap 15 slots');
          for (const l of c.lines.slice(0, -1)) assert.ok(l.items[l.items.length - 1].sep, 'a wrapped line does not end with a diamond');
        }
        for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
          assert.ok(apart(copies[i].box, copies[j].box), copies[i].edge + ' and ' + copies[j].edge + ' overlap');
        }
      });
    }
  }
});
