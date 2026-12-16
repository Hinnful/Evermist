'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  combatHpSum, combatHpState, combatBaseName, combatSortByInit, combatIsSortedByInit, combatAbilityMod,
} = require('../src/combat/combatPlan.js');

describe('combatHpSum', () => {
  it('adds up what the DM typed', () => {
    assert.equal(combatHpSum('45 - 9 - 12'), 24);
    assert.equal(combatHpSum('45-9+5'), 41);
    assert.equal(combatHpSum(' 13 '), 13);
  });
});

describe('combatHpState', () => {
  it('takes the first number as the maximum', () => {
    const s = combatHpState('45 - 9 - 12');
    assert.equal(s.value, 24);
    assert.ok(Math.abs(s.share - 24 / 45) < 1e-9);
    assert.equal(s.bloodied, false);
    assert.equal(s.down, false);
  });
  it('is bloodied below half, not at exactly half', () => {
    assert.equal(combatHpState('40 - 21').bloodied, true);
    assert.equal(combatHpState('40 - 20').bloodied, false);
  });
});

describe('combatBaseName', () => {
  it('drops a trailing copy number', () => {
    assert.equal(combatBaseName('Skeleton 3'), 'Skeleton');
    assert.equal(combatBaseName('Skeleton  12 '), 'Skeleton');
  });
  it('keeps a number that is part of the name', () => {
    assert.equal(combatBaseName('Wight'), 'Wight');
    assert.equal(combatBaseName('Guard2'), 'Guard2');
  });
});

describe('combatSortByInit', () => {
  it('puts the highest first and ties in their old order', () => {
    const rows = [{ n: 'a', init: '12' }, { n: 'b', init: '18' }, { n: 'c', init: '12' }, { n: 'd', init: '3' }];
    assert.deepEqual(combatSortByInit(rows).map(r => r.n), ['b', 'a', 'c', 'd']);
  });
  it('sinks a row with no initiative', () => {
    const rows = [{ n: 'a', init: '' }, { n: 'b', init: '-1' }, { n: 'c', init: 'x' }];
    assert.deepEqual(combatSortByInit(rows).map(r => r.n), ['b', 'a', 'c']);
  });
});

describe('combatIsSortedByInit', () => {
  const rows = (...inits) => inits.map(init => ({ init: String(init) }));
  it('says no when a row with no initiative stands above one with it', () => {
    assert.equal(combatIsSortedByInit(rows(18, '', 3)), false);
  });
});

describe('combatAbilityMod', () => {
  it('rounds down', () => {
    assert.equal(combatAbilityMod('15'), '+2');
    assert.equal(combatAbilityMod('10'), '+0');
    assert.equal(combatAbilityMod('9'), '-1');
    assert.equal(combatAbilityMod('1'), '-5');
  });
});

const {
  combatUniqueName, combatBlankBlock, combatFirstNum, combatSetFirstNum,
  combatSnapshot, combatAddEntry, combatRowFromEntry, combatRowHpState, combatSourceName, combatNewBlocks,
  combatDuplicateRow,
} = require('../src/combat/combatPlan.js');

describe('the bestiary', () => {
  const goblin = Object.assign(combatBlankBlock('b1', 'Goblin'), { source: 'dnd.su', ac: '15 (leather armor)', hp: '7 (2d6)' });
  it('lets a name repeat under another source, and numbers it under the same one', () => {
    const blocks = { b1: goblin };
    assert.equal(combatUniqueName(blocks, 'Goblin', 'dndbeyond.com'), 'Goblin');
    assert.equal(combatUniqueName(blocks, 'Goblin', 'dnd.su'), 'Goblin (1)');
    blocks.b2 = Object.assign(combatBlankBlock('b2', 'Goblin (1)'), { source: 'dnd.su' });
    assert.equal(combatUniqueName(blocks, 'Goblin', 'dnd.su'), 'Goblin (2)');
  });
  it('lets a name repeat in the other game system, and numbers it in its own', () => {
    const blocks = { b1: goblin, b2: Object.assign(combatBlankBlock('b2', 'Goblin'), { source: 'dnd.su', system: 'pf2' }) };
    assert.equal(combatUniqueName({ b1: goblin }, 'Goblin', 'dnd.su', 'pf2'), 'Goblin');
    assert.equal(combatUniqueName(blocks, 'Goblin', 'dnd.su', 'pf2'), 'Goblin (1)');
    assert.equal(combatAddEntry({ b1: goblin }, Object.assign({}, goblin, { system: 'pf2' })).name, 'Goblin');
  });
  it('adds an entry under a fresh id and a name that does not clash', () => {
    const blocks = { b1: goblin };
    const e = combatAddEntry(blocks, goblin);
    assert.equal(e.id, 'b2');
    assert.equal(e.name, 'Goblin (1)');
    assert.equal(blocks.b1.name, 'Goblin');
  });
  it('gives every copy a fresh uid, so a mention never lands on another monster (Ctrl+C/V, Ctrl+D, Save to Bestiary, the backup merge)', () => {
    const mine = Object.assign(combatBlankBlock('b1', 'Wolf'), { uid: 'u-wolf' });
    const blocks = { b1: mine };
    const a = combatAddEntry(blocks, mine), b = combatAddEntry(blocks, combatSnapshot(mine));
    assert.equal(combatSnapshot(mine).uid, 'u-wolf');
    assert.ok(a.uid && b.uid && a.uid !== 'u-wolf' && b.uid !== 'u-wolf' && a.uid !== b.uid);
    assert.equal(combatAddEntry({}, combatBlankBlock('b1', 'Bat')).uid.length > 0, true);
  });
  it('copies an entry so that no edit on either side reaches the other', () => {
    const c = combatSnapshot(goblin);
    c.secs.Actions = [{ n: 'Scimitar.', t: '' }];
    c.abil[0] = '18';
    assert.deepEqual(goblin.secs, {});
    assert.equal(goblin.abil[0], '10');
    assert.equal(c.id, undefined);
  });
});

describe('a row picked from the bestiary', () => {
  const skeleton = Object.assign(combatBlankBlock('b4', 'Skeleton'), { ac: '13 (armor scraps)', hp: '13 (2d8+4)' });
  it('takes the name, AC and a copy of the stat block, at full HP with no conditions', () => {
    const r = combatRowFromEntry(skeleton, []);
    assert.equal(r.name, 'Skeleton');
    assert.equal(r.ac, '13');
    assert.equal(r.hp, '');
    assert.deepEqual(r.conds, []);
    assert.equal(r.sbChanged, false);
    r.sb.ac = '17';
    assert.equal(skeleton.ac, '13 (armor scraps)');
  });
  it('numbers the second copy of a monster already in the fight', () => {
    assert.equal(combatRowFromEntry(skeleton, [{ name: 'Skeleton' }]).name, 'Skeleton 2');
    assert.equal(combatRowFromEntry(skeleton, [{ name: 'Skeleton' }, { name: 'Skeleton 2' }]).name, 'Skeleton 3');
    assert.equal(combatRowFromEntry(skeleton, [{ name: 'Ghoul' }]).name, 'Skeleton');
  });
  it('duplicates a row at full HP, with no conditions, under the next number', () => {
    const row = { id: 3, name: 'Skeleton', init: '12', hp: '- 5', conds: ['Prone'], sb: combatSnapshot(skeleton), side: 'enemy' };
    const c = combatDuplicateRow(row, [row], 9);
    assert.equal(c.id, 9);
    assert.equal(c.name, 'Skeleton 2');
    assert.equal(c.hp, '');
    assert.deepEqual(c.conds, []);
    assert.equal(c.init, '12');
    c.sb.ac = '1';
    assert.equal(row.sb.ac, '13 (armor scraps)');
  });
});

describe('the numbers a row shares with its stat block', () => {
  it('reads the first number of a line', () => {
    assert.equal(combatFirstNum('15 (leather armor)'), '15');
    assert.equal(combatFirstNum('Hit Points 45 (6d8+18)'), '45');
    assert.equal(combatFirstNum(''), '');
  });
  it('writes a row number back and keeps the rest of the line', () => {
    assert.equal(combatSetFirstNum('15 (leather armor)', '17'), '17 (leather armor)');
    assert.equal(combatSetFirstNum('', '12'), '12');
    assert.equal(combatSetFirstNum('natural armor', '12'), '12');
    assert.equal(combatSetFirstNum('15 (leather armor)', ''), '(leather armor)');
  });
  it('counts damage and healing from the stat block max', () => {
    assert.equal(combatRowHpState('45', '').value, 45);
    assert.equal(combatRowHpState('45', '- 9 - 12').value, 24);
    assert.equal(combatRowHpState('45', '-30').bloodied, true);
    assert.equal(combatRowHpState('45', '+ 5').share, 1);
    assert.equal(combatRowHpState('45', '-45').down, true);
  });
});

describe('importing a book or a module', () => {
  it('adds nothing a module import of the same file already added, and each name once', () => {
    const source = combatSourceName('Curse of Strahd.pdf');
    const found = [combatBlankBlock(null, 'Rahadin'), combatBlankBlock(null, 'Strahd'), combatBlankBlock(null, 'Strahd')];
    const blocks = {};
    for (const b of combatNewBlocks(found, blocks, source)) combatAddEntry(blocks, Object.assign(b, { source }));
    assert.deepEqual(Object.values(blocks).map(b => b.name), ['Rahadin', 'Strahd']);
    assert.deepEqual(combatNewBlocks(found, blocks, combatSourceName('Curse of Strahd.pdf')), []);
    assert.equal(combatNewBlocks(found, blocks, 'Other book').length, 2);
  });
  it('keeps the later of two blocks a book prints under one name', () => {
    const sample = Object.assign(combatBlankBlock(null, 'Фамильяр вампира'), { hp: '21 (6d4 + 6)' });
    const own = Object.assign(combatBlankBlock(null, 'Фамильяр вампира'), { hp: '65 (10d8 + 20)' });
    assert.deepEqual(combatNewBlocks([sample, combatBlankBlock(null, 'Бес'), own], {}, 'MM').map(b => b.hp || b.name), ['Бес', '65 (10d8 + 20)']);
  });
});

describe('a pick replacing a row', () => {
  const { combatRowIsFresh } = require('../src/combat/combatPlan.js');
  it('counts a row as fresh only while it holds no damage, conditions or stat edits', () => {
    assert.equal(combatRowIsFresh({ name: 'Ork', hp: '', conds: [] }), true);
    assert.equal(combatRowIsFresh({ name: 'Ork', hp: '-12 -7', conds: [] }), false);
    assert.equal(combatRowIsFresh({ name: 'Ork', hp: '', conds: ['Poisoned'] }), false);
    assert.equal(combatRowIsFresh({ name: 'Ork', hp: '', conds: [], sbChanged: true }), false);
  });
  it('counts a blank row whose only edit is its typed name as fresh', () => {
    const { combatBlankBlock: blank, combatSnapshot: snap } = require('../src/combat/combatPlan.js');
    const named = { name: 'Gob', hp: '', conds: [], sbChanged: true, sb: snap(blank('', 'Gob')) };
    assert.equal(combatRowIsFresh(named), true);
    assert.equal(combatRowIsFresh({ ...named, hp: '7' }), false);
    assert.equal(combatRowIsFresh({ ...named, sb: { ...named.sb, ac: '15' } }), false);
    assert.equal(combatRowIsFresh({ ...named, sb: { ...named.sb, quick: 'Bite +4' } }), false);
    assert.equal(combatRowIsFresh({ ...named, sb: { ...named.sb, meta: 'Small humanoid' } }), false);
  });
});

describe('a monster or row from a file or backup', () => {
  const { combatCleanBlock, combatCleanRow, combatBlankBlock: blank } = require('../src/combat/combatPlan.js');
  it('lays a malformed monster over the blank shape, keeping what it carries', () => {
    const c = combatCleanBlock({ name: 'Ogre', source: 7, abil: ['19', 8], secs: { Actions: 'Club', Traits: [null, { n: 'Big', t: 3 }] }, uid: 'u1' });
    assert.equal(c.source, '7');
    assert.deepEqual(c.abil, ['19', '8', '10', '10', '10', '10']);
    assert.deepEqual(c.secs, { Traits: [{ n: 'Big', t: '3' }] });
    assert.equal(c.uid, 'u1');
    assert.equal(c.lore, '');
    assert.equal('id' in c, false);
  });
  it('changes nothing in a whole monster', () => {
    const b = Object.assign(blank('b2', 'Wolf'), { secs: { Actions: [{ n: 'Bite', t: '+4 to hit' }] }, quick: 'Bite +4' });
    assert.deepEqual(combatCleanBlock(b), b);
  });
  it('gives a row a list of conditions and drops a broken copy of its stat block', () => {
    const r = combatCleanRow({ id: 3, name: 'Ogre', hp: 12, conds: 'Prone', sb: 'x' });
    assert.deepEqual(r, { id: 3, init: '', name: 'Ogre', hp: '12', ac: '', conds: [] });
    assert.equal(combatCleanRow(null), null);
  });
});

describe('a fight copy and its entry', () => {
  const { combatEntryOf, combatBackfillUids } = require('../src/combat/combatPlan.js');
  const blocks = { b1: { id: 'b1', uid: 'u1', name: 'Zombie', source: 'SRD', ac: '8', hp: '22 (3d8+9)' },
    b2: { id: 'b2', name: 'Goblin', source: 'SRD', ac: '15', hp: '7' } };
  it('finds the entry by uid, and by base name and source for a copy with none', () => {
    assert.equal(combatEntryOf(blocks, { uid: 'u1', name: 'Other' }).id, 'b1');
    assert.equal(combatEntryOf(blocks, { name: 'Goblin 2', source: 'SRD' }).id, 'b2');
    assert.equal(combatEntryOf(blocks, { name: 'Goblin', source: 'MM' }), null);
    assert.equal(combatEntryOf(blocks, { uid: 'gone', name: 'Zombie', source: 'SRD' }), null);
    assert.equal(combatEntryOf(blocks, null), null);
    // A row typed by hand has a blank copy with no source: it never lands on a hand-made entry of its name.
    assert.equal(combatEntryOf({ b9: { id: 'b9', name: 'Bandit', source: '', uid: 'u9' } }, { name: 'Bandit', source: '' }), null);
  });
  it('gives every entry without a uid a fresh one and leaves the rest', () => {
    const b = { a: { uid: 'x' }, b: {}, c: {} };
    let n = 0;
    const mint = () => ['x', 'y', 'y', 'z'][n++];
    assert.equal(combatBackfillUids(b, mint), 2);
    assert.deepEqual([b.a.uid, b.b.uid, b.c.uid], ['x', 'y', 'z']);
  });
});

describe('combatRestoreEntry', () => {
  const { combatRestoreEntry } = require('../src/combat/combatPlan.js');
  it('puts a monster back from the Trash under its id, or the next free one when a new monster took it', () => {
    const owl = { id: 'b2', uid: 'u-owl', name: 'Owlbear' };
    const bl = { b1: { id: 'b1', uid: 'u1', name: 'Wolf' } };
    assert.equal(combatRestoreEntry(bl, owl).id, 'b2');
    const taken = { b1: { id: 'b1', uid: 'u1', name: 'Wolf' }, b2: { id: 'b2', uid: 'u-new', name: 'Bat' } };
    const back = combatRestoreEntry(taken, owl);
    assert.equal(back.id, 'b3');
    assert.equal(back.uid, 'u-owl');
    assert.equal(taken.b2.name, 'Bat');
    assert.equal(taken.b3.name, 'Owlbear');
  });
  it('adds nothing when the monster came back another way', () => {
    const bl = { b5: { id: 'b5', uid: 'u-owl', name: 'Owlbear' } };
    assert.equal(combatRestoreEntry(bl, { id: 'b2', uid: 'u-owl', name: 'Owlbear' }), null);
    assert.deepEqual(Object.keys(bl), ['b5']);
  });
});
