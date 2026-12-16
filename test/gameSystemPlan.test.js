'use strict';

// The game system on creatures, fights and the DM's pick (BACKLOG 358): what reads as which system, every path that
// builds a fight or a creature by hand keeping `system`, a backup and a merge carrying it, the pick's cleaner, the
// effect names per system, and Claude's fight tools matching only the fight's own system.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../src/combat/gameSystemPlan.js');
const C = require('../src/combat/combatPlan.js');
const F = require('../src/combat/fightPlan.js');
const B = require('../src/combat/bestiaryPlan.js');
const { fxPickerBlocks, fxPickerSearch, fxSystemName, FXP_TABS } = require('../src/ui/effectPickerPlan.js');
const { mcpFightRows, mcpEditRows } = require('../src/mcp/mcpPlan.js');
const { mcpFxMaterial } = require('../src/mcp/mcpGridPlan.js');
const { RU } = require('../src/i18n/ru.js');

const ids = () => { let n = 0; return () => 'id' + (++n); };
const pf = (id, name) => G.gsStamp(Object.assign(C.combatBlankBlock(id, name), { uid: 'u' + id }), 'pf2');
const dnd = (id, name) => Object.assign(C.combatBlankBlock(id, name), { uid: 'u' + id });
const pfRow = (id, name) => ({ id, name, hp: '', conds: [], side: 'enemy', sb: C.combatSnapshot(pf('', name)) });

describe('what reads as which system', () => {
  it('reads a record with no key, or any value but pf2, as D&D', () => {
    for (const r of [{}, { system: 'dnd' }, { system: 'PF2' }, { system: 7 }, null, undefined]) assert.equal(G.gsOf(r), 'dnd');
    assert.equal(G.gsOf({ system: 'pf2' }), 'pf2');
  });

  it('stamps a Pathfinder record with the key and takes it off a D&D one', () => {
    const r = G.gsStamp({ name: 'x' }, 'pf2');
    assert.equal(r.system, 'pf2');
    assert.ok(!('system' in G.gsStamp(r, 'dnd')), 'a D&D record carries no system key');
    assert.equal(G.gsLabel('pf2'), 'Pathfinder 2e');
    assert.equal(G.gsLabel('nonsense'), 'D&D 5e');
  });

  it('reads a fight with no key as Pathfinder only when its creatures are all Pathfinder', () => {
    assert.equal(G.gsFightOf({ id: 'f' }, [pfRow(1, 'Goblin'), pfRow(2, 'Orc')]), 'pf2');
    assert.equal(G.gsFightOf({ id: 'f' }, [pfRow(1, 'Goblin'), { id: 2, name: 'Wolf', sb: dnd('', 'Wolf') }]), 'dnd');
    assert.equal(G.gsFightOf({ id: 'f' }, []), 'dnd', 'an empty fight with no key is D&D');
    assert.equal(G.gsFightOf({ id: 'f', system: 'pf2' }, []), 'pf2');
  });

  it('keeps one system\'s entries under their own keys', () => {
    const blocks = { b1: dnd('b1', 'Goblin'), b2: pf('b2', 'Goblin') };
    assert.deepEqual(Object.keys(G.gsBlocksOf(blocks, 'pf2')), ['b2']);
    assert.deepEqual(Object.keys(G.gsBlocksOf(blocks, 'dnd')), ['b1']);
  });
});

describe('the picked system as stored', () => {
  it('cleans the stored pick; anything unreadable is no pick, a bad system reads as D&D', () => {
    assert.equal(G.gsCleanSetting(null), null);
    assert.equal(G.gsCleanSetting('pf2'), null);
    assert.deepEqual(G.gsCleanSetting({ at: 5, system: 'pf2' }), { at: 5, system: 'pf2' });
    assert.deepEqual(G.gsCleanSetting({ at: 'x', system: 'chess' }), { at: 0, system: 'dnd' });
  });

  it('takes another computer\'s or a backup\'s pick only when its edit came later', () => {
    assert.ok(G.gsSettingTakes(null, { at: 1, system: 'pf2' }));
    assert.ok(G.gsSettingTakes({ at: 1, system: 'dnd' }, { at: 2, system: 'pf2' }));
    assert.ok(!G.gsSettingTakes({ at: 3, system: 'dnd' }, { at: 2, system: 'pf2' }));
    assert.ok(!G.gsSettingTakes({ at: 2, system: 'dnd' }, null));
  });
});

describe('a creature keeps its system', () => {
  it('through a clean, a row\'s clean, a copy, an added entry and a restore', () => {
    const b = pf('b1', 'Goblin');
    assert.equal(C.combatCleanBlock(b).system, 'pf2');
    assert.equal(C.combatCleanRow({ id: 1, name: 'Goblin', sb: b }).sb.system, 'pf2');
    assert.equal(C.combatSnapshot(b).system, 'pf2');
    const blocks = {};
    assert.equal(C.combatAddEntry(blocks, b).system, 'pf2');
    assert.equal(C.combatRestoreEntry({}, b).system, 'pf2');
    assert.equal(C.combatRowFromEntry(b, []).sb.system, 'pf2');
  });

  it('through a bestiary export and its import', () => {
    const back = B.bsReadFile(B.bsExportFile([pf('b1', 'Goblin'), dnd('b2', 'Wolf')]));
    assert.equal(back[0].system, 'pf2');
    assert.ok(!('system' in back[1]));
  });

  it('a Pathfinder fight\'s blank copy edited only in its name still counts as fresh', () => {
    const sb = G.gsStamp(C.combatSnapshot(C.combatBlankBlock('', 'Imp')), 'pf2');
    assert.ok(C.combatRowIsFresh({ hp: '', conds: [], sbChanged: true, sb }));
  });
});

// Two fights, the open one Pathfinder; nothing in the D&D fight carries a key.
function twoFights() {
  return { rows: [pfRow(1, 'Goblin')], blocks: { b1: pf('b1', 'Goblin'), b2: dnd('b2', 'Wolf') }, nextId: 3, openId: 'fA',
    fights: [{ id: 'fA', name: 'Ambush', system: 'pf2' }, { id: 'fB', name: 'Wolves', rows: [{ id: 2, name: 'Wolf', sb: dnd('', 'Wolf') }] }] };
}

describe('a fight keeps its system on every path that builds one by hand', () => {
  it('in what a save writes, the open fight\'s record included', () => {
    const p = F.combatSavedParts(twoFights());
    assert.equal(p.fights.fights[0].system, 'pf2');
    assert.equal(p.moving.fights[0].system, 'pf2');
    assert.ok(!('system' in p.fights.fights[1]), 'a D&D fight saves with no system key');
    const back = F.combatFightsFrom(JSON.parse(JSON.stringify(p.moving)), ids(), 'fA');
    assert.equal(back.fights[0].system, 'pf2');
  });

  it('in a new fight, a copy, a restore from the Trash and the replacement for the last one deleted', () => {
    const st = twoFights();
    F.combatAddFight(st, ids(), 'pf2');
    assert.equal(st.fights[2].system, 'pf2');
    F.combatAddFight(st, () => 'fD', 'dnd');
    assert.ok(!('system' in st.fights[3]));
    F.combatDuplicateFight(st, 'fA', () => 'fC');
    assert.equal(st.fights.find(f => f.id === 'fC').system, 'pf2');
    const r = F.combatRestoreFight(st, { id: 'fT', name: 'Back', system: 'pf2', rows: [] }, 0);
    assert.equal(r.system, 'pf2');
    const one = { rows: [], blocks: {}, nextId: 1, openId: 'f1', fights: [{ id: 'f1', name: 'Fight' }] };
    F.combatDeleteFight(one, 'f1', () => 'f2', 'pf2');
    assert.equal(one.fights[0].system, 'pf2');
  });

  it('in a fresh install\'s first fight and its untouched empty fight, which follows a switch', () => {
    const st = Object.assign({ rows: [], blocks: {}, nextId: 1 }, F.combatFightsFrom(null, () => 'f1', null, 'pf2'));
    assert.equal(st.fights[0].system, 'pf2');
    assert.ok(F.combatLoneSystem(st, 'dnd'));
    assert.ok(!('system' in st.fights[0]));
    st.fights[0].name = 'Named';
    assert.ok(!F.combatLoneSystem(st, 'pf2'), 'a fight the DM named keeps its system');
  });

  it('in what a merge moves to the Trash', () => {
    const cur = twoFights();
    const m = F.combatMergeMoves(cur, { fights: [cur.fights[1]], blocks: {}, edits: { goneFights: { fA: 5 } } });
    assert.equal(m.fights[0].rec.system, 'pf2');
  });

  it('through a backup merged into an empty install, creatures and rows\' copies included', () => {
    const file = JSON.parse(JSON.stringify(F.combatBackupData(twoFights(), null, null, { at: 9, system: 'pf2' })));
    assert.deepEqual(file.gameSystem, { at: 9, system: 'pf2' });
    const fresh = Object.assign({ rows: [], blocks: {}, nextId: 1 }, F.combatFightsFrom(null, () => 'f0'));
    const st = F.combatMerge(fresh, { rows: file.rows, blocks: file.blocks, fights: file.fights, openId: file.openId, edits: file.edits }, ids(), 1000, 'dnd');
    const ambush = st.fights.find(f => f.id === 'fA');
    assert.equal(ambush.system, 'pf2');
    assert.ok(!('system' in st.fights.find(f => f.id === 'fB')));
    assert.equal(F.combatFightRows(st, ambush)[0].sb.system, 'pf2');
    assert.equal(Object.values(st.blocks).find(b => b.name === 'Goblin').system, 'pf2');
  });

  it('back from the previous release, which dropped the open fight\'s key: read off its creatures', () => {
    const p = F.combatSavedParts(twoFights());
    const old = JSON.parse(JSON.stringify(p.moving));
    delete old.fights[0].system;
    const st = Object.assign({ rows: [], blocks: {}, nextId: 3 }, F.combatFightsFrom(old, ids(), 'x'));
    st.rows = old.fights[0].rows;
    assert.equal(F.combatFightSystems(st), 1);
    assert.equal(st.fights[0].system, 'pf2');
    assert.ok(!('system' in st.fights[1]));
  });
});

describe('effect names per game system', () => {
  it('names six effects Pathfinder\'s way and leaves the rest, the lightning cloud included', () => {
    assert.equal(fxSystemName('lightning', 'pf2'), 'Electricity');
    assert.equal(fxSystemName('thunder', 'pf2'), 'Sonic');
    assert.equal(fxSystemName('radiant', 'pf2'), 'Vitality');
    assert.equal(fxSystemName('necrotic', 'pf2'), 'Void');
    assert.equal(fxSystemName('psychic', 'pf2'), 'Mental');
    assert.equal(fxSystemName('necroticcloud', 'pf2'), 'Void cloud');
    assert.equal(fxSystemName('lightningcloud', 'pf2'), null);
    assert.equal(fxSystemName('fire', 'pf2'), null);
    assert.equal(fxSystemName('necrotic', 'dnd'), null);
    for (const n of ['Electricity', 'Sonic', 'Vitality', 'Void', 'Mental', 'Void cloud']) assert.ok(RU[n], n + ' has no Russian name');
  });

  it('lists the picked system\'s name with the other system\'s beside it', () => {
    const byId = sys => Object.fromEntries(FXP_TABS.flatMap(([tab]) => fxPickerBlocks(tab, sys).flat()).map(e => [e.id, e]));
    const p = byId('pf2'), d = byId('dnd');
    assert.equal(p.necrotic.name, 'Void');
    assert.equal(p.necrotic.other.name, 'Necrotic');
    assert.equal(d.necrotic.name, 'Necrotic');
    assert.equal(d.necrotic.other.name, 'Void');
    assert.equal(d.fire.other, undefined);
    assert.equal(p.thunder.other.say, 'Thunder damage');
  });

  it('finds an effect by either system\'s name, in English and in Russian', () => {
    const tr = e => RU[e.say] || e.name;
    const found = (q, sys) => fxPickerSearch(q, tr, sys).flatMap(g => g.entries.map(e => e.id));
    for (const sys of ['dnd', 'pf2']) {
      assert.ok(found('void', sys).includes('necrotic'), sys + ': void');
      assert.ok(found('void', sys).includes('necroticcloud'), sys + ': void cloud');
      assert.ok(found('некро', sys).includes('necrotic'), sys + ': некро');
      assert.ok(found('пустот', sys).includes('necrotic'), sys + ': пустот');
      assert.ok(found('mental', sys).includes('psychic'), sys + ': mental');
    }
  });

  it('lets Claude name an effect by its Pathfinder name', () => {
    assert.deepEqual(mcpFxMaterial('Void'), { material: 'necrotic' });
    assert.deepEqual(mcpFxMaterial('Пустота'), { material: 'necrotic' });
    assert.deepEqual(mcpFxMaterial('Electricity'), { material: 'lightning' });
  });
});

describe('Claude\'s fight tools follow the fight\'s system', () => {
  const blocks = { b1: dnd('b1', 'Goblin'), b2: pf('b2', 'Goblin'), b3: dnd('b3', 'Wolf'), b4: pf('b4', 'Kobold') };

  it('matches a name shared across systems to the fight\'s own system', () => {
    const r = mcpFightRows(blocks, [{ name: 'Goblin' }], 1, null, 'pf2');
    assert.equal(r.rows.length, 1);
    assert.equal(r.rows[0].sb.system, 'pf2');
    const d = mcpFightRows(blocks, [{ name: 'Goblin' }], 1, null, 'dnd');
    assert.ok(!('system' in d.rows[0].sb));
  });

  it('refuses a creature only the other system has, saying why', () => {
    const r = mcpFightRows(blocks, [{ name: 'Wolf' }, { name: 'Kobold' }], 1, null, 'pf2');
    assert.deepEqual(r.rows.map(x => x.name), ['Kobold']);
    assert.deepEqual(r.refused, ['Wolf is a D&D 5e creature; this fight is Pathfinder 2e.']);
    assert.equal(r.missing.length, 0);
  });

  it('edit_fight\'s add refuses it too, and leaves the rows', () => {
    const e = mcpEditRows(blocks, [], { add: [{ name: 'Kobold' }] }, 1, 'dnd');
    assert.equal(e.rows.length, 0);
    assert.ok(!e.changed);
    assert.deepEqual(e.notes, ['Kobold is a Pathfinder 2e creature; this fight is D&D 5e.']);
  });
});
