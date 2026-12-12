'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { combatBlankBlock } = require('../src/combat/combatPlan.js');
const {
  combatFightId,
  combatFightsFrom,
  combatFightRows,
  combatOpenFight,
  combatTakeFight,
  combatDuplicateFight,
  combatDeleteFight, combatRestoreFight,
  combatMerge,
  combatSavedParts,
  combatBackupData,
  combatStampEdits,
  combatFightKey,
  combatSaveTexts,
  combatEditsFrom,
} = require('../src/combat/fightPlan.js');

const ids = () => { let n = 0; return () => 'id' + (++n); };
const goblin = Object.assign(combatBlankBlock('b1', 'Goblin'), { source: 'dnd.su', ac: '15 (leather armor)', hp: '7 (2d6)' });

// Two fights, the first open: its rows live at the top, the second carries its own.
function twoFights() {
  return { rows: [{ id: 1, name: 'Goblin', hp: '- 4' }], blocks: { b1: goblin }, nextId: 3, openId: 'fA',
    fights: [{ id: 'fA', name: 'Ambush' }, { id: 'fB', name: 'Strahd', rows: [{ id: 2, name: 'Strahd' }] }] };
}

// The load and merge of the build before the list, copied as it shipped, so a pulled release is tested.
function oldLoad(raw) {
  const d = JSON.parse(raw);
  return { rows: Array.isArray(d.rows) ? d.rows : [], blocks: d.blocks || {}, nextId: d.nextId || 1 };
}
function oldMerge(cur, incoming) {
  const blocks = Object.assign({}, cur.blocks);
  for (const b of Object.values(incoming.blocks || {})) if (!Object.values(blocks).some(x => x.name === b.name)) blocks[b.id] = b;
  let rows = cur.rows, nextId = cur.nextId;
  if (!rows.length) rows = (incoming.rows || []).map(r => Object.assign({}, r, { id: nextId++ }));
  return { rows, blocks, nextId };
}

describe('the list of fights', () => {
  it('makes one fight named "Fight" from a save that has no list', () => {
    const l = combatFightsFrom(null, ids());
    assert.deepEqual(l, { openId: 'id1', fights: [{ id: 'id1', name: 'Fight' }] });
  });
  it('keeps a saved list, and the open fight carries no rows of its own', () => {
    const l = combatFightsFrom({ openId: 'fB', fights: [{ id: 'fA', name: 'A', rows: [] }, { id: 'fB', name: 'B', rows: [{ id: 9 }] }] }, ids());
    assert.equal(l.openId, 'fB');
    assert.equal(l.fights[1].rows, undefined);
  });
  it('switches fights without losing either one\'s rows', () => {
    const st = combatOpenFight(twoFights(), 'fB');
    assert.deepEqual(st.rows.map(r => r.name), ['Strahd']);
    assert.deepEqual(combatFightRows(st, st.fights[0]).map(r => r.hp), ['- 4']);
    combatOpenFight(st, 'fA');
    assert.deepEqual(st.rows.map(r => r.name), ['Goblin']);
  });
  it('duplicates a fight with fresh row ids, beside the original, without opening it', () => {
    const st = combatDuplicateFight(twoFights(), 'fA', ids());
    assert.deepEqual(st.fights.map(f => f.name), ['Ambush', 'Ambush copy', 'Strahd']);
    assert.deepEqual(st.fights[1].rows.map(r => r.id), [3]);
    assert.equal(st.openId, 'fA');
    st.fights[1].rows[0].hp = '';
    assert.equal(st.rows[0].hp, '- 4');
  });
  it('opens the neighbour when the open fight is deleted, and never leaves the list empty', () => {
    const st = combatDeleteFight(twoFights(), 'fA', ids());
    assert.equal(st.openId, 'fB');
    assert.deepEqual(st.rows.map(r => r.name), ['Strahd']);
    combatDeleteFight(st, 'fB', ids());
    assert.deepEqual(st.fights.map(f => f.name), ['Fight']);
    assert.deepEqual(st.rows, []);
  });
  it('takes a ready-made fight open, in place of a fresh install\'s empty "Fight"', () => {
    const fresh = combatFightsFrom(null, ids());
    const st = combatTakeFight(Object.assign({ rows: [], blocks: {}, nextId: 1 }, fresh), { id: 'fX', name: 'Spider Hall', rows: [{ id: 1, name: 'Fighter' }] });
    assert.deepEqual(st.fights.map(f => f.name), ['Spider Hall']);
    assert.equal(st.openId, 'fX');
    assert.deepEqual(st.rows.map(r => r.name), ['Fighter']);
  });
  it('keeps every fight of the DM\'s own beside a ready-made one: filled, named or more than one', () => {
    const own = [
      { rows: [{ id: 1, name: 'Goblin' }], openId: 'f1', fights: [{ id: 'f1', name: 'Fight' }] },
      { rows: [], openId: 'f1', fights: [{ id: 'f1', name: 'Ambush' }] },
      { rows: [], openId: 'f1', fights: [{ id: 'f1', name: 'Fight' }, { id: 'f2', name: 'Fight', rows: [] }] },
      twoFights(),
    ];
    for (const st of own) {
      const before = JSON.parse(JSON.stringify(st.fights.map(f => Object.assign({}, f, { rows: combatFightRows(st, f) }))));
      combatTakeFight(st, { id: 'fX', name: 'Spider Hall', rows: [] });
      assert.equal(st.openId, 'fX');
      assert.deepEqual(st.fights.slice(0, -1).map(f => Object.assign({}, f, { rows: combatFightRows(st, f) })), before);
    }
  });
  it('gives every fight an id no other install will share', () => {
    const seen = new Set(Array.from({ length: 200 }, combatFightId));
    assert.equal(seen.size, 200);
  });
});

describe('what goes to disk', () => {
  it('keeps the open fight and the bestiary in the shape saved before the list', () => {
    const p = combatSavedParts(twoFights());
    assert.deepEqual(Object.keys(p.combat), ['rows', 'blocks', 'nextId', 'openId']);
    assert.equal(p.fights.fights[0].rows, undefined);
    assert.deepEqual(p.fights.fights[1].rows.map(r => r.name), ['Strahd']);
  });
  // The two keys as cbSave writes them after a switch: the list with every fight's rows, then the open fight, then the list.
  const load = disk => {
    const d = JSON.parse(disk.combat);
    return Object.assign({ rows: d.rows }, combatFightsFrom(JSON.parse(disk.fights), ids(), d.openId));
  };
  const rowsOf = st => Object.fromEntries(st.fights.map(f => [f.id, combatFightRows(st, f).map(r => r.name)]));
  for (const [failing, at] of [['the open fight', 1], ['the list after it', 2]]) {
    it('keeps each fight\'s rows when ' + failing + ' fails to write after a switch', () => {
      const before = combatSavedParts(twoFights());
      const disk = { combat: JSON.stringify(before.combat), fights: JSON.stringify(before.fights) };
      const p = combatSavedParts(combatOpenFight(twoFights(), 'fB'));
      const writes = [['fights', p.moving], ['combat', p.combat], ['fights', p.fights]];
      for (const [k, v] of writes.slice(0, at)) disk[k] = JSON.stringify(v);
      const st = load(disk);
      assert.equal(st.openId, 'fB');
      assert.deepEqual(rowsOf(st), { fA: ['Goblin'], fB: ['Strahd'] });
    });
  }
  it('lets the build before the list open the open fight and the whole bestiary', () => {
    const old = oldLoad(JSON.stringify(combatSavedParts(twoFights()).combat));
    assert.deepEqual(old.rows.map(r => r.name), ['Goblin']);
    assert.deepEqual(Object.keys(old.blocks), ['b1']);
  });
  it('lets the build before the list restore a new backup\'s open fight and bestiary', () => {
    const old = oldMerge({ rows: [], blocks: {}, nextId: 1 }, JSON.parse(JSON.stringify(combatBackupData(twoFights()))));
    assert.deepEqual(old.rows.map(r => r.name), ['Goblin']);
    assert.deepEqual(Object.values(old.blocks).map(b => b.name), ['Goblin']);
  });
});

describe('a save writes what changed', () => {
  const wolf = () => Object.assign(combatBlankBlock('b1', 'Wolf'), { uid: 'uw', ac: '13' });
  const st = () => ({ rows: [{ id: 1, name: 'Wolf', hp: '' }], blocks: { b1: wolf() }, nextId: 3, openId: 'fA',
    fights: [{ id: 'fA', name: 'Ambush' }, { id: 'fB', name: 'Strahd', rows: [{ id: 2, name: 'Strahd' }] }] });
  // A save as cbSave makes it: the list first, the bestiary key only when there is one.
  const save = (s, now, mem, disk, rowsOnly) => {
    const w = combatSaveTexts(s, now, mem, rowsOnly);
    disk.fights = w.list;
    if (w.combat !== null) { disk.combat = w.combat; mem.sig = w.sig; }
    return w;
  };
  const load = disk => {
    const d = JSON.parse(disk.combat), list = JSON.parse(disk.fights);
    return Object.assign({ rows: d.rows, blocks: d.blocks, nextId: d.nextId, edits: combatEditsFrom(d.edits, list.edits) }, combatFightsFrom(list, ids(), d.openId));
  };
  // The previous release's _cbLoad, as it shipped.
  const prevLoad = disk => {
    const d = JSON.parse(disk.combat);
    return Object.assign({ rows: Array.isArray(d.rows) ? d.rows : [], blocks: d.blocks || {}, nextId: d.nextId || 1, edits: d.edits },
      combatFightsFrom(JSON.parse(disk.fights), ids(), d.openId));
  };
  it('leaves the bestiary unwritten when only a fight row changed, and every load still finds the HP', () => {
    const s = st(), mem = { seen: new Map(), sig: null }, disk = {};
    assert.notEqual(save(s, 1, mem, disk).combat, null, 'the first save of a session writes both');
    s.rows[0].hp = '- 4';
    assert.equal(save(s, 2, mem, disk).combat, null);
    for (const l of [load(disk), prevLoad(disk)]) {
      assert.equal(l.openId, 'fA');
      assert.deepEqual(l.rows.map(r => r.hp), ['- 4']);
      assert.deepEqual(combatFightRows(l, l.fights[1]).map(r => r.name), ['Strahd']);
    }
    assert.equal(load(disk).edits.fights.fA.t, 2, 'the fight edit keeps its time across a restart');
  });
  it('writes the bestiary when an entry changes in place, and stamps only that entry with the save\'s time', () => {
    const s = st(), mem = { seen: new Map(), sig: null }, disk = {};
    s.blocks.b2 = Object.assign(combatBlankBlock('b2', 'Bat'), { uid: 'ub' });
    save(s, 1, mem, disk);
    s.blocks.b1.ac = '15';
    assert.notEqual(save(s, 7, mem, disk).combat, null);
    const l = load(disk);
    assert.equal(l.blocks.b1.ac, '15');
    assert.deepEqual([l.edits.blocks.uw.t, l.edits.blocks.ub.t], [7, 0], 'the sync stamp names the edited entry alone');
    assert.equal(prevLoad(disk).blocks.b1.ac, '15');
  });
  it('writes the bestiary when a row is added or a fight deleted, so the previous release keeps its ids and deletions', () => {
    const s = st(), mem = { seen: new Map(), sig: null }, disk = {};
    save(s, 1, mem, disk);
    s.rows.push({ id: s.nextId++, name: 'Bat' });
    assert.notEqual(save(s, 2, mem, disk).combat, null);
    assert.equal(prevLoad(disk).nextId, 4);
    combatDeleteFight(s, 'fB', ids());
    assert.notEqual(save(s, 3, mem, disk).combat, null);
    assert.ok(prevLoad(disk).edits.goneFights.fB);
    assert.ok(load(disk).edits.goneFights.fB);
  });
  it('looks at no entry on a rows-only save once one full save is on disk', () => {
    const s = st(), mem = { seen: new Map(), sig: null }, disk = {};
    assert.notEqual(save(s, 1, mem, disk, true).combat, null, 'the first save of a session looks at every entry');
    s.rows[0].hp = '- 2';
    assert.equal(save(s, 2, mem, disk, true).combat, null);
    assert.equal(load(disk).edits.blocks.uw.t, 0);
  });
  it('writes the bestiary again after a failed write, though no entry changed since', () => {
    const s = st(), mem = { seen: new Map(), sig: null };
    combatSaveTexts(s, 1, mem);   // the bestiary write failed: mem.sig stays unset
    assert.notEqual(combatSaveTexts(s, 2, mem).combat, null);
  });
  it('takes the bestiary key\'s fight times from a list the previous release wrote', () => {
    const e = { blocks: { uw: { k: 'a', t: 1 } }, fights: { fA: { k: 'b', t: 5 } } };
    assert.equal(combatEditsFrom(e, undefined), e);
    assert.deepEqual(combatEditsFrom(e, { fights: { fA: { k: 'c', t: 9 } } }), { blocks: e.blocks, fights: { fA: { k: 'c', t: 9 } } });
  });
});

describe('a backup merged in', () => {
  const here = () => ({ rows: [{ id: 1, name: 'Goblin' }], blocks: { b1: goblin }, nextId: 2, openId: 'fX',
    fights: [{ id: 'fX', name: 'Here' }] });
  it('adds the fights this install lacks, renumbered, and never replaces one it has', () => {
    const inc = combatBackupData(twoFights());
    const m = combatMerge(here(), inc, ids());
    assert.deepEqual(m.fights.map(f => f.name), ['Here', 'Ambush', 'Strahd']);
    assert.deepEqual(m.fights[1].rows.map(r => r.id), [2]);
    assert.deepEqual(m.fights[2].rows.map(r => r.id), [3]);
    assert.equal(m.nextId, 4);
    assert.equal(m.openId, 'fX');
    const again = combatMerge(m, inc, ids());
    assert.equal(again.fights.length, 3);
  });
  it('carries the fight list\'s groups and order, which place the fights it adds and leave the ones here alone', () => {
    const L = require('../src/ui/libraryPlan.js');
    const file = Object.assign(twoFights(), { fights: [{ id: 'fA', name: 'Ambush' }, { id: 'fB', name: 'Strahd', rows: [] }, { id: 'fX', name: 'Here' }, { id: 'fC', name: 'Cave', rows: [] }] });
    const theirs = { order: ['fC', 'fGone'], groups: { g1: { name: 'Баровия', members: ['fB', 'fX', 'fA'] } }, groupOrder: ['g1'] };
    const json = JSON.parse(JSON.stringify(combatBackupData(file, L.libLayoutFor(theirs, file.fights.map(f => f.id)))));
    assert.deepEqual(json.fightsLayout.order, ['fC'], 'a fight the file does not hold leaves the layout');
    const m = combatMerge(here(), json, ids());
    const added = m.fights.map(f => f.id).filter(id => id !== 'fX');
    const mine = { order: ['fX'], groups: Object.create(null), groupOrder: [] };
    const out = L.libLayoutMerge(mine, L.cleanFightsLayout(json.fightsLayout), added);
    assert.deepEqual(out.order, ['fX', 'fC'], 'the fight here keeps its place; the file\'s loose fight joins after it');
    assert.deepEqual(out.groups.g1.members, ['fB', 'fA'], 'the added fights take the file\'s group in its order');
    assert.deepEqual(L.libLayoutMerge(L.cleanFightsLayout({}), L.cleanFightsLayout(json.fightsLayout), ['fA', 'fB', 'fC']).groups.g1.members,
      ['fB', 'fA'], 'a library that never ordered its fights takes the file\'s layout');
  });
  it('matches an incoming entry by uid first and leaves the uid out of the comparison', () => {
    const wolf = Object.assign(combatBlankBlock('b1', 'Wolf'), { uid: 'uw' });
    const cur = { rows: [], blocks: { b1: wolf }, nextId: 1, fights: [{ id: 'fX', name: 'Here' }], openId: 'fX' };
    const noUid = JSON.parse(JSON.stringify(wolf)); delete noUid.uid;
    assert.equal(Object.keys(combatMerge(cur, { rows: [], blocks: { b1: noUid } }, ids()).blocks).length, 1);
    assert.equal(Object.keys(combatMerge(cur, { rows: [], blocks: { b1: wolf } }, ids()).blocks).length, 1);
    const edited = Object.assign({}, wolf, { ac: '99' });
    const m = combatMerge(cur, { rows: [], blocks: { b1: edited } }, ids());
    assert.equal(Object.keys(m.blocks).length, 2);
    assert.notEqual(m.blocks.b2.uid, 'uw');
  });
  it('keeps the uid of an entry nothing here shares one with, so its mentions still find it', () => {
    const bat = Object.assign(combatBlankBlock('b4', 'Bat'), { uid: 'ub' });
    const cur = { rows: [], blocks: {}, nextId: 1, fights: [{ id: 'fX', name: 'Here' }], openId: 'fX' };
    const m = combatMerge(cur, { rows: [], blocks: { b4: bat } }, ids());
    assert.equal(Object.values(m.blocks)[0].uid, 'ub');
  });
  it('restores a backup from before the list as one fight, even onto a migrated install', () => {
    const migrated = Object.assign(here(), combatFightsFrom(null, () => 'fM'));
    const m = combatMerge(migrated, { rows: [{ id: 7, name: 'Skeleton' }], blocks: {} }, () => 'fOld');
    assert.deepEqual(m.fights.map(f => f.id), ['fM', 'fOld']);
    assert.deepEqual(combatFightRows(m, m.fights[1]).map(r => r.name), ['Skeleton']);
  });
  it('opens the restored fight on a fresh install, in place of its empty one', () => {
    const fresh = Object.assign({ rows: [], blocks: {}, nextId: 1 }, combatFightsFrom(null, () => 'fNew'));
    const m = combatMerge(fresh, combatBackupData(twoFights()), ids());
    assert.deepEqual(m.fights.map(f => f.name), ['Ambush', 'Strahd']);
    assert.equal(m.openId, 'fA');
    assert.deepEqual(m.rows.map(r => r.name), ['Goblin']);
  });
  it('leaves the fights it was given untouched', () => {
    const cur = here();
    combatMerge(cur, combatBackupData(twoFights()), ids());
    assert.deepEqual(cur.fights, [{ id: 'fX', name: 'Here' }]);
  });
  it('does not double a bestiary entry it already has, and still adds one carrying edits', () => {
    const edited = Object.assign({}, goblin, { id: 'b7', hp: '12 (3d6)' });
    const m = combatMerge(here(), { rows: [], blocks: { b7: edited, b8: Object.assign({}, goblin, { id: 'b8' }) } }, ids());
    assert.deepEqual(Object.values(m.blocks).map(b => b.name + ' ' + b.hp).sort(), ['Goblin (1) 12 (3d6)', 'Goblin 7 (2d6)']);
  });
  it('adds an entry whose only difference is its Table line', () => {
    const m = combatMerge(here(), { rows: [], blocks: { b9: Object.assign({}, goblin, { id: 'b9', quick: 'Scimitar +4 5' }) } }, ids());
    assert.equal(Object.keys(m.blocks).length, 2);
  });
});

describe('edit times', () => {
  const wolf = (ac) => Object.assign(combatBlankBlock('b1', 'Wolf'), { uid: 'uw', ac });
  const lib = (ac, t, rows, ft) => {
    const st = { rows: rows || [], blocks: { b1: wolf(ac) }, nextId: 5, openId: 'fX', fights: [{ id: 'fX', name: 'Here' }] };
    combatStampEdits(st, 1);
    if (t) st.edits.blocks.uw.t = t;
    if (ft) st.edits.fights.fX.t = ft;
    return st;
  };
  it('times a monster or fight only when it changes, and starts one first seen at 0', () => {
    const st = lib('13');
    assert.deepEqual([st.edits.blocks.uw.t, st.edits.fights.fX.t], [0, 0]);
    combatStampEdits(st, 50);
    assert.equal(st.edits.blocks.uw.t, 0);
    st.blocks.b1.ac = '15';
    st.rows.push({ id: 1, name: 'Wolf', hp: '- 3' });
    combatStampEdits(st, 60);
    assert.deepEqual([st.edits.blocks.uw.t, st.edits.fights.fX.t], [60, 60]);
  });
  it('replaces a monster with the copy edited later, in place, with no second one', () => {
    const m = combatMerge(lib('13', 100), combatBackupData(lib('15', 200)), ids(), 1000);
    assert.deepEqual(Object.values(m.blocks).map(b => [b.id, b.uid, b.ac]), [['b1', 'uw', '15']]);
    assert.equal(m.edits.blocks.uw.t, 200);
    assert.equal(combatStampEdits(m, 2000).edits.blocks.uw.t, 200, 'the copy taken is not an edit here');
  });
  it('keeps a monster edited later here, and adds a copy only when neither side has a time', () => {
    const kept = combatMerge(lib('13', 300), combatBackupData(lib('15', 200)), ids(), 1000);
    assert.deepEqual(Object.values(kept.blocks).map(b => b.ac), ['13']);
    const untimed = combatMerge(lib('13'), combatBackupData(lib('15')), ids(), 1000);
    assert.equal(Object.keys(untimed.blocks).length, 2);
    const timedHere = combatMerge(lib('13', 300), combatBackupData(lib('15')), ids(), 1000);
    assert.equal(Object.keys(timedHere.blocks).length, 1);
  });
  it('takes the HP and rows of a fight edited later at the table, and keeps one edited later here', () => {
    const table = lib('13', 0, [{ id: 1, name: 'Wolf', hp: '- 5', conds: [] }], 400);
    const m = combatMerge(lib('13', 0, [{ id: 1, name: 'Wolf', hp: '', conds: [] }], 100), combatBackupData(table), ids(), 1000);
    assert.equal(m.fights.length, 1);
    assert.deepEqual(m.rows.map(r => [r.name, r.hp]), [['Wolf', '- 5']]);
    assert.equal(m.edits.fights.fX.t, 400);
    const keep = combatMerge(lib('13', 0, [{ id: 1, name: 'Wolf', hp: '', conds: [] }], 500), combatBackupData(table), ids(), 1000);
    assert.equal(keep.rows[0].hp, '');
    const untimed = combatMerge(lib('13', 0, [{ id: 1, name: 'Wolf', hp: '', conds: [] }]), combatBackupData(lib('13', 0, [{ id: 1, name: 'Wolf', hp: '- 5', conds: [] }])), ids(), 1000);
    assert.equal(untimed.rows[0].hp, '');
  });
  it('counts a time past the import moment as that moment', () => {
    const m = combatMerge(lib('13', 900), combatBackupData(lib('15', 5000)), ids(), 1000);
    assert.equal(m.edits.blocks.uw.t, 1000);
  });
  it('lets the build before times open the save and keep the rest of it', () => {
    const p = combatSavedParts(lib('13', 100));
    const old = oldLoad(JSON.stringify(p.combat));
    assert.deepEqual(Object.keys(old.blocks), ['b1']);
  });
});

describe('a malformed backup merged in', () => {
  it('skips a null block and row, and cleans the rest instead of throwing', () => {
    const cur = { rows: [], blocks: {}, nextId: 1, openId: 'fX', fights: [{ id: 'fX', name: 'Here' }] };
    const inc = { rows: [], blocks: { b1: null, b2: { name: 'Ogre', abil: 'x' } }, openId: 'fA',
      fights: [null, { id: 'fA', name: 'A' }, { id: 'fB', name: 'B', rows: [null, { name: 'Ogre', conds: 3 }] }] };
    const m = combatMerge(cur, inc, ids());
    assert.deepEqual(Object.values(m.blocks).map(b => b.abil.length), [6]);
    assert.deepEqual(m.fights.map(f => f.name), ['Here', 'A', 'B']);
    assert.deepEqual(m.fights[2].rows.map(r => r.conds), [[]]);
  });
});

describe('a backup merged in twice', () => {
  // The table attaches a stat block copy (`sb`) to a row once it draws it; the file's rows have none.
  const sb = { name: 'Wolf' };
  const cur = () => ({ rows: [{ id: 4, init: '', name: 'Wolf', hp: '', ac: '', conds: [], sb }], blocks: {}, nextId: 6, openId: 'fA', fights: [{ id: 'fA', name: 'Ambush' }] });
  const file = rows => ({ rows, blocks: {}, nextId: 2, openId: 'fA', fights: [{ id: 'fA', name: 'Ambush' }],
    edits: { fights: { fA: { k: 'x', t: 5000 } } } });
  it('leaves the rows of a fight that differs only by that copy, so its row numbers do not move', () => {
    const m = combatMerge(cur(), file([{ id: 1, name: 'Wolf', hp: '' }]), ids(), 9000);
    assert.equal(m.nextId, 6);
    assert.deepEqual(m.rows.map(r => r.id), [4]);
  });
  it('does not time a row for the copy alone, and does for a copy the DM changed', () => {
    const k = r => combatFightKey('Ambush', [r]);
    assert.equal(k({ id: 1, name: 'Wolf', sb }), k({ id: 2, name: 'Wolf' }));
    assert.notEqual(k({ id: 1, name: 'Wolf', sb, sbChanged: true }), k({ id: 2, name: 'Wolf', sbChanged: true }));
  });
  it('still takes a fight whose rows differ and are newer', () => {
    const m = combatMerge(cur(), file([{ id: 1, name: 'Orc', hp: '' }]), ids(), 9000);
    assert.deepEqual(m.rows.map(r => r.name), ['Orc']);
    assert.equal(m.nextId, 7);
  });
});

describe('a cleaned row in a save and a backup', () => {
  const st = () => ({ rows: [{ id: 1, name: 'Goblin', hp: '-7', conds: [], side: 'enemy', sb: { name: 'Goblin', hp: '7' }, cleaned: true }],
    blocks: {}, nextId: 2, openId: 'f1', fights: [{ id: 'f1', name: 'Fight' }] });
  it('keeps the flag on disk, where the previous release reads the row as an ordinary row', () => {
    const p = combatSavedParts(st());
    assert.equal(p.combat.rows[0].cleaned, true);
    assert.equal(p.combat.rows[0].name, 'Goblin');
  });
  it('carries the flag through a backup into a fresh library', () => {
    const fresh = { rows: [], blocks: {}, nextId: 1, openId: 'e', fights: [{ id: 'e', name: 'Fight' }] };
    const got = combatMerge(fresh, JSON.parse(JSON.stringify(combatBackupData(st()))), ids(), 1000);
    assert.equal(got.rows[0].cleaned, true);
  });
});

describe('combatRestoreFight', () => {
  it('puts a fight from the Trash back at its place with its rows, not opened, and moves nextId past its rows', () => {
    const st = { openId: 'fA', rows: [{ id: 1 }], nextId: 5, fights: [{ id: 'fA', name: 'A' }, { id: 'fC', name: 'C', rows: [] }] };
    const back = combatRestoreFight(st, { id: 'fB', name: 'B', rows: [{ id: 7, name: 'Wolf', spent: { x: 1 } }] }, 1);
    assert.deepEqual(st.fights.map(f => f.id), ['fA', 'fB', 'fC']);
    assert.equal(st.openId, 'fA');
    assert.deepEqual(back.rows, [{ id: 7, name: 'Wolf', spent: { x: 1 } }]);
    assert.equal(st.nextId, 8);
  });
  it('adds nothing when the fight came back another way', () => {
    const st = { openId: 'fA', rows: [], nextId: 1, fights: [{ id: 'fA', name: 'A' }] };
    assert.equal(combatRestoreFight(st, { id: 'fA', name: 'A', rows: [] }, 0), null);
    assert.equal(st.fights.length, 1);
  });
});
