'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { combatBlankBlock } = require('../src/combat/combatPlan.js');
const { mcpBlockLeft, mcpBlocksChanged, mcpFightLeft, mcpAddedRowsRefusal, mcpFightRowRead, mcpRowsRefusal, mcpRowEdits, mcpFindMonster, mcpReplacedEntry, mcpCopiedEntry, mcpCombatUndoImport, mcpCombatChangedSince } = require('../src/mcp/mcpCombatPlan.js');

const rows = () => [
  { id: 1, init: '', name: 'Goblin', hp: '', ac: '15', conds: [], side: 'enemy', sb: { name: 'Goblin', ac: '15 (leather)' } },
  { id: 2, init: '', name: 'Goblin 2', hp: '', ac: '15', conds: [], side: 'enemy', sb: { name: 'Goblin', ac: '15 (leather)' } },
];

describe('a cleaned row through Claude', () => {
  const gone = () => [{ id: 1, name: 'Goblin', hp: '-7', conds: [], side: 'enemy', sb: { name: 'Goblin', hp: '7' }, cleaned: true }];
  it('drops the flag when an edit puts it back above 0 HP', () => {
    assert.equal(mcpRowEdits(gone(), [{ row: 'Goblin', hp: '-3' }]).rows[0].cleaned, undefined);
    assert.equal(mcpRowEdits(gone(), [{ row: 'Goblin', ac: '12' }]).rows[0].cleaned, true);
  });
});

describe('mcpRowsRefusal', () => {
  it('refuses row details on the open fight', () => {
    assert.ok(mcpRowsRefusal({ rows: [{ row: 'Goblin', hp: '7' }] }));
  });
});

describe('mcpRowEdits: HP', () => {
  const withMax = () => rows().map(r => Object.assign(r, { sb: Object.assign(r.sb, { hp: '22 (5d8)' }) }));
  it('refuses a bare number in hp and says to send damage or maxHp instead', () => {
    const r = mcpRowEdits(withMax(), [{ row: 'Goblin', hp: '37' }]);
    assert.equal(r.changed, false);
    assert.equal(r.rows[0].hp, '');
    assert.match(r.errors[0], /not max HP/);
    assert.match(r.errors[0], /"-37"/);
    assert.match(r.errors[0], /maxHp: 37/);
  });
  it('refuses hp that is no sum, and takes damage, healing and empty', () => {
    assert.match(mcpRowEdits(withMax(), [{ row: 'Goblin', hp: 'half' }]).errors[0], /"-12", "\+5"/);
    assert.equal(mcpRowEdits(withMax(), [{ row: 'Goblin', hp: '- 9 - 12' }]).rows[0].hp, '- 9 - 12');
    assert.equal(mcpRowEdits(withMax(), [{ row: 'Goblin', hp: '+5' }]).rows[0].hp, '+5');
  });
  it('puts maxHp into the row\'s own stat block and leaves current HP full', () => {
    const src = withMax(), r = mcpRowEdits(src, [{ row: 'Goblin 2', maxHp: 37 }]);
    assert.equal(r.changed, true);
    assert.equal(r.rows[1].sb.hp, '37 (5d8)');
    assert.equal(r.rows[1].sbChanged, true);
    assert.equal(r.rows[1].hp, '');
    assert.deepEqual([mcpFightRowRead(r.rows[1]).maxHp, mcpFightRowRead(r.rows[1]).hp], [37, 37]);
    assert.equal(src[1].sb.hp, '22 (5d8)');
    assert.equal(r.rows[0].sb.hp, '22 (5d8)');
  });
  it('gives a row without a stat block one for its max', () => {
    const r = mcpRowEdits([{ id: 1, name: 'Bandit 2', hp: '', conds: [] }], [{ row: 'Bandit 2', maxHp: '11' }]);
    assert.equal(r.rows[0].sb.hp, '11');
    assert.equal(r.rows[0].sb.name, 'Bandit');
  });
  it('refuses a max that is not a whole number above 0', () => {
    assert.match(mcpRowEdits(withMax(), [{ row: 'Goblin', maxHp: 0 }]).errors[0], /maxHp/);
    assert.match(mcpRowEdits(withMax(), [{ row: 'Goblin', maxHp: '3d6' }]).errors[0], /maxHp/);
  });
});

describe('mcpFightRowRead', () => {
  it('reports max HP and current HP apart, with the damage line', () => {
    const r = { name: 'Ogre', side: 'enemy', ac: '', hp: '-9 -12', sb: { hp: '59 (7d10+21)', ac: '11 (hide)' } };
    assert.deepEqual(mcpFightRowRead(r), { name: 'Ogre', side: 'enemy', ac: '11', maxHp: 59, hp: 38, damage: '-9 -12', cleanedUp: false });
  });
  it('reads full HP when nothing is typed and null when there is no max', () => {
    assert.equal(mcpFightRowRead({ name: 'Ogre', hp: '', sb: { hp: '59' } }).hp, 59);
    const bare = mcpFightRowRead({ name: 'Rat', hp: '' });
    assert.deepEqual([bare.maxHp, bare.hp, bare.damage], [null, null, null]);
  });
  it('reads a Pathfinder elite row with its version numbers and condition values', () => {
    const sb = { system: 'pf2', name: 'Ogre', level: 3, ac: '17', hp: '50', perception: '+5', saves: 'Fort +11, Ref +6, Will +5', secs: { Top: [], Defense: [], Offense: [] } };
    const r = { name: 'Elite Ogre', hp: '-5', ac: '17', adj: 'elite', conds: ['Frightened', 'Prone'], condVals: { Frightened: 2 }, sb };
    assert.deepEqual(mcpFightRowRead(r), { name: 'Elite Ogre', side: 'enemy', ac: '19', maxHp: 65, hp: 60, damage: '-5', cleanedUp: false,
      conditions: ['Frightened 2', 'Prone'], version: 'elite' });
  });
});

describe('mcpRowEdits', () => {
  it('keeps an elite row\'s AC as the DM\'s own and its max HP as the table shows it', () => {
    const sb = { system: 'pf2', name: 'Ogre', level: 3, ac: '17', hp: '50', perception: '+5', saves: '', secs: { Top: [], Defense: [], Offense: [] } };
    const r = mcpRowEdits([{ id: 1, name: 'Elite Ogre', side: 'enemy', hp: '', ac: '', conds: [], adj: 'elite', sb }], [{ row: 'Elite Ogre', ac: '22', maxHp: '100' }]);
    assert.deepEqual([r.rows[0].ac, r.rows[0].acOwn, r.rows[0].sb.ac, r.rows[0].sb.hp], ['22', true, '17', '85']);
  });
  it('sets a row picked by its shown name and leaves the input alone', () => {
    const src = rows(), r = mcpRowEdits(src, [{ row: 'goblin 2', hp: '-12', init: '-1' }]);
    assert.equal(r.rows[1].hp, '-12');
    assert.equal(r.rows[1].init, '-1');
    assert.equal(src[1].hp, '');
    assert.equal(r.changed, true);
  });
  it('carries AC and name into the row\'s stat block', () => {
    const r = mcpRowEdits(rows(), [{ row: 'Goblin', ac: '17', name: 'Sneak' }]);
    assert.equal(r.rows[0].sb.ac, '17 (leather)');
    assert.equal(r.rows[0].sb.name, 'Sneak');
    assert.equal(r.rows[0].sbChanged, true);
  });
  it('names a row that does not exist and changes nothing', () => {
    const r = mcpRowEdits(rows(), [{ row: 'Orc', hp: '5' }]);
    assert.equal(r.changed, false);
    assert.match(r.errors[0], /No row is called "Orc"/);
  });
  it('refuses bad values, an empty name, a clashing name and an edit with no detail', () => {
    const r = mcpRowEdits(rows(), [{ row: 'Goblin', ac: 'high' }, { row: 'Goblin', init: 'x' }, { row: 'Goblin', name: ' ' },
      { row: 'Goblin', name: 'Goblin 2' }, { row: 'Goblin' }]);
    assert.equal(r.changed, false);
    assert.equal(r.errors.length, 5);
  });
});

describe('bestiary monsters', () => {
  const b = (id, name, source) => Object.assign(combatBlankBlock(id, name), { source });
  const blocks = () => ({ b1: b('b1', 'Wolf', 'A'), b2: b('b2', 'Wolf', 'B'), b3: b('b3', 'Owlbear', 'A') });
  it('finds by name and asks for the source when two share one', () => {
    assert.equal(mcpFindMonster(blocks(), 'owlbear').entry.id, 'b3');
    assert.match(mcpFindMonster(blocks(), 'Wolf').error, /source/);
    assert.equal(mcpFindMonster(blocks(), 'Wolf', 'b').entry.id, 'b2');
    assert.ok(mcpFindMonster(blocks(), 'Troll').error);
  });
  it('replaces under the old id and source and keeps the DM\'s notes', () => {
    const bl = blocks(); bl.b3.notes = 'mine';
    const made = mcpReplacedEntry(bl, bl.b3, combatBlankBlock('', 'Owlbear Alpha'));
    assert.equal(made.entry.id, 'b3');
    assert.equal(made.entry.source, 'A');
    assert.equal(made.entry.notes, 'mine');
  });
  it('keeps a Pathfinder creature Pathfinder, with no field the reader does not write', () => {
    const bl = blocks(); Object.assign(bl.b3, { system: 'pf2', uid: 'keep', notes: 'mine' });
    const parsed = { system: 'pf2', name: 'Owlbear', level: 4, traits: [], secs: { Top: [], Defense: [], Offense: [] } };
    const e = mcpReplacedEntry(bl, bl.b3, parsed).entry;
    assert.deepEqual([e.id, e.uid, e.notes, e.system, e.source], ['b3', 'keep', 'mine', 'pf2', 'A']);
    assert.equal(e.lore, bl.b3.lore);
    delete bl.b3.lore;
    assert.equal('lore' in mcpReplacedEntry(bl, bl.b3, parsed).entry, false);
  });
  it('keeps the DM\'s own lore on a Pathfinder creature, which its text never carries', () => {
    const bl = blocks(); Object.assign(bl.b3, { system: 'pf2', lore: 'Lives in the bog.' });
    const parsed = { system: 'pf2', name: 'Owlbear', level: 4, traits: [], secs: { Top: [], Defense: [], Offense: [] } };
    assert.equal(mcpReplacedEntry(bl, bl.b3, parsed).entry.lore, 'Lives in the bog.');
  });
  it('refuses a replacement that takes another entry\'s name', () => {
    const bl = blocks();
    assert.ok(mcpReplacedEntry(bl, bl.b3, combatBlankBlock('', 'Wolf')).error);
  });
  it('copies under a new name and refuses a taken or empty one', () => {
    const bl = blocks();
    const c = mcpCopiedEntry(bl, Object.assign(bl.b3, { uid: 'keep' }), 'Cave Owlbear');
    assert.ok(c.entry.uid && c.entry.uid !== 'keep');
    assert.equal(mcpReplacedEntry(bl, bl.b3, combatBlankBlock('', 'Owlbear Alpha')).entry.uid, 'keep');
    assert.equal(c.entry.name, 'Cave Owlbear');
    assert.notEqual(c.entry.id, 'b3');
    assert.ok(mcpCopiedEntry(bl, bl.b3, 'Owlbear').error);
    assert.ok(mcpCopiedEntry(bl, bl.b3, '').error);
  });
});

describe('mcpCombatUndoImport', () => {
  const snap = { rows: [], blocks: { b1: { id: 'b1' } }, nextId: 1, openId: 'f0', fights: [{ id: 'f0', name: 'Fight' }] };
  it('removes the fights and monsters the import added, and brings back the empty fight it displaced', () => {
    const now = { rows: [{ id: 1 }], blocks: { b1: { id: 'b1' }, b2: { id: 'b2' } }, nextId: 2, openId: 'f1', fights: [{ id: 'f1', name: 'Ambush' }, { id: 'f2', name: 'Boss', rows: [{ id: 2 }] }] };
    const out = mcpCombatUndoImport(now, JSON.parse(JSON.stringify(snap)));
    assert.deepEqual(out.state.fights, [{ id: 'f0', name: 'Fight' }]);
    assert.equal(out.state.openId, 'f0');
    assert.deepEqual(out.state.rows, []);
    assert.deepEqual(Object.keys(out.state.blocks), ['b1']);
    assert.equal(out.state.nextId, 1);
  });
  it('keeps a fight the DM opened that the import did not add', () => {
    const before = { rows: [{ id: 1 }], blocks: {}, nextId: 2, openId: 'f0', fights: [{ id: 'f0', name: 'Fight' }, { id: 'f9', name: 'Old', rows: [] }] };
    const now = { ...before, fights: before.fights.concat({ id: 'f3', name: 'New', rows: [{ id: 2 }] }), nextId: 3 };
    const out = mcpCombatUndoImport(now, JSON.parse(JSON.stringify(before)));
    assert.deepEqual(out.state.fights.map(f => f.id), ['f0', 'f9']);
    assert.equal(out.state.openId, 'f0');
    assert.equal(out.state.nextId, 2);
  });
  it('refuses while a fight the import added is open and nothing was displaced', () => {
    const before = { rows: [], blocks: {}, nextId: 1, openId: 'f0', fights: [{ id: 'f0', name: 'A' }, { id: 'f9', name: 'B', rows: [] }] };
    const now = { rows: [], blocks: {}, nextId: 1, openId: 'f3', fights: [{ id: 'f0', name: 'A', rows: [] }, { id: 'f9', name: 'B', rows: [] }, { id: 'f3', name: 'C' }] };
    assert.match(mcpCombatUndoImport(now, before).error, /open at the table/);
  });
});

describe('mcpCombatChangedSince', () => {
  const snap = { rows: [{ id: 1 }], blocks: { b1: { id: 'b1' } }, nextId: 2, openId: 'f0', fights: [{ id: 'f0', name: 'Fight' }] };
  const left = () => ({ rows: [{ id: 1 }], blocks: { b1: { id: 'b1' }, b2: { id: 'b2' } }, nextId: 3, openId: 'f0',
    fights: [{ id: 'f0', name: 'Fight' }, { id: 'f2', name: 'Ambush', rows: [{ id: 2 }] }] });
  it('finds nothing when the table is as the import left it', () => {
    assert.deepEqual(mcpCombatChangedSince(left(), left(), snap), []);
  });
  it('names a fight the DM made since', () => {
    const now = left(); now.fights.push({ id: 'f3', name: 'Mine', rows: [] });
    assert.deepEqual(mcpCombatChangedSince(now, left(), snap), ['the fights']);
  });
  it('names a monster the DM added or changed since', () => {
    const now = left(); now.blocks.b3 = { id: 'b3' };
    assert.deepEqual(mcpCombatChangedSince(now, left(), snap), ['the bestiary']);
    const typed = left(); typed.blocks.b1.notes = 'mine';
    assert.deepEqual(mcpCombatChangedSince(typed, left(), snap), ['the bestiary']);
  });
  it('ignores the open fight\'s rows when the undo leaves them, and names them when it would put them back', () => {
    const now = left(); now.rows = [{ id: 1, hp: '-5' }];
    assert.deepEqual(mcpCombatChangedSince(now, left(), snap), []);
    const opened = { ...left(), openId: 'f2', rows: [{ id: 2 }] }, played = { ...opened, rows: [{ id: 2, hp: '-3' }] };
    assert.deepEqual(mcpCombatChangedSince(played, opened, snap), ['the fight open at the table']);
    assert.deepEqual(mcpCombatChangedSince(opened, opened, snap), []);
  });
});

describe('the undo of a monster or fight Claude made', () => {
  const blocks = () => ({ b1: { id: 'b1', name: 'Goblin', hp: '7' } });
  const left = { b1: mcpBlockLeft(blocks().b1) };
  it('goes ahead when the monster is untouched, gone, or only took a uid from a mention', () => {
    assert.deepEqual(mcpBlocksChanged(blocks(), left), []);
    assert.deepEqual(mcpBlocksChanged({}, left), []);
    const mentioned = blocks(); mentioned.b1.uid = 'u1';
    assert.deepEqual(mcpBlocksChanged(mentioned, left), []);
  });
  it('is refused, naming the monster, when the DM changed its stat block', () => {
    const typed = blocks(); typed.b1.hp = '12';
    assert.deepEqual(mcpBlocksChanged(typed, left), ['Goblin']);
  });
  it('tells a fight the DM changed from one left as Claude made it', () => {
    const was = mcpFightLeft('Ambush', rows());
    assert.equal(mcpFightLeft('Ambush', rows()), was);
    const hit = rows(); hit[0].hp = '-3';
    assert.notEqual(mcpFightLeft('Ambush', hit), was);
  });
});

describe('the undo of rows Claude added to the open fight', () => {
  const left = Object.fromEntries(rows().map(r => [r.id, JSON.stringify(r)]));
  it('goes ahead when the rows are untouched', () => {
    assert.equal(mcpAddedRowsRefusal('Ambush', rows(), left, false), null);
  });
  it('is refused while the fight runs on the TV', () => {
    assert.match(mcpAddedRowsRefusal('Ambush', rows(), left, true), /running on the TV/);
  });
  it('is refused, naming the row, when the DM typed initiative, damage or a condition into it', () => {
    for (const edit of [r => { r.init = '14'; }, r => { r.hp = '-3'; }, r => { r.conds = ['Prone']; }]) {
      const now = rows(); edit(now[1]);
      assert.match(mcpAddedRowsRefusal('Ambush', now, left, false), /changed Goblin 2 in "Ambush"/);
    }
  });
});

describe("Claude's fight group (mcpFightGroup, mcpFightToGroup)", () => {
  const { mcpFightGroup, mcpFightToGroup } = require('../src/mcp/mcpCombatPlan.js');
  const L = () => ({ order: ['fA'], groups: { g1: { name: 'Глава 1', members: ['f1', 'f2'] } }, groupOrder: ['g1'] });
  it('reads a fight\'s group by name, null in Ungrouped or when the layout does not list it', () => {
    assert.equal(mcpFightGroup(L(), 'f2'), 'Глава 1');
    assert.equal(mcpFightGroup(L(), 'fA'), null);
    assert.equal(mcpFightGroup(L(), 'fX'), null);
  });
  it('moves a fight to the end of a group named in any case, makes a missing one at the top, and "" takes it out', () => {
    const into = mcpFightToGroup(L(), 'fA', '  глава 1 ', 'gNew');
    assert.equal(into.made, false);
    assert.deepEqual(into.L.groups.g1.members, ['f1', 'f2', 'fA']);
    assert.deepEqual(into.L.order, []);
    const made = mcpFightToGroup(L(), 'f1', 'Склеп', 'gNew');
    assert.equal(made.made, true);
    assert.deepEqual(made.L.groupOrder, ['gNew', 'g1']);
    assert.deepEqual(made.L.groups.gNew, { name: 'Склеп', members: ['f1'] });
    assert.equal(mcpFightGroup(made.L, 'f1'), 'Склеп');
    const out = mcpFightToGroup(L(), 'f2', '', 'gNew');
    assert.deepEqual(out.L.order, ['fA', 'f2']);
    assert.deepEqual(out.L.groups.g1.members, ['f1']);
  });
  it('leaves the layout alone with no group, and refuses a group that is not a name', () => {
    const l = L();
    assert.equal(mcpFightToGroup(l, 'fA', undefined, 'g').L, l);
    assert.ok(mcpFightToGroup(l, 'fA', 7, 'g').error);
  });
});
