'use strict';

// A Pathfinder creature typed back unchanged must come back byte for byte: an edit rebuilds the record from text.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { pf2EditValue, pf2EditSet, pf2EditPaths, pf2SecAdd, pf2SecRemove, pf2SecPaths, PF2_EDIT_WORDS } = require('../src/combat/pf2EditPlan.js');
const { pf2FromLines, pfSpells } = require('../src/combat/pf2Parse.js');

// A made-up creature with every kind of entry the reader writes.
function creature() {
  const b = pf2FromLines([
    'Glass Wyrm Creature 7',
    'Rare Large Dragon Fire',
    'Perception +15; darkvision, scent (imprecise) 30 feet',
    'Languages Common, Draconic',
    'Skills Arcana +14, Athletics +16',
    'Str +5, Dex +2, Con +4, Int +1, Wis +3, Cha +2',
    'Items +1 striking glass fang',
    'AC 25 (27 with shield raised); Fort +17, Ref +13, Will +15; +1 status to all saves vs. magic',
    'HP 120, regeneration 10; Immunities fire, paralyzed; Weaknesses cold 10; Resistances piercing 5',
    'Frightful Presence (aura, emotion, fear, mental) 90 feet, DC 23',
    'Speed 30 feet, fly 120 feet',
    'Melee [one-action] jaws +18 (magical, reach 10 feet), Damage 2d10+9 piercing plus 1d6 fire',
    'Melee [one-action] claw +18 (agile, magical), Damage 2d8+9 slashing',
    'Ranged [one-action] glass shard +14 (range 60 feet), Effect dazzled for 1 round',
    'Arcane Innate Spells DC 25, attack +17; 4th fireball (×2), light (at will); 2nd invisibility (at will); Cantrips (4th) detect magic, light; Constant (5th) see the unseen',
    'Arcane Spontaneous Spells DC 24; 3rd (3 slots) haste, slow; 1st (4 slots) magic missile',
    'Bard Composition Spells 2 Focus Points, DC 25; 4th counter performance; Cantrips (4th) courageous anthem',
    'Breath Weapon [two-actions] (arcane, fire) The wyrm breathes glass in a 40-foot cone.',
    'Tail Lash [reaction] Trigger A creature moves adjacent. Effect The wyrm makes a tail Strike.',
  ]);
  b.id = 'b1'; b.uid = 'u1'; b.source = 'Test'; b.notes = 'mine';
  return b;
}

describe('pf2EditPlan', () => {
  it('reads every kind of entry the test needs', () => {
    const b = creature(), off = b.secs.Offense;
    assert.equal(b.rarity, 'rare');
    assert.equal(b.size, 'large');
    assert.ok(off.some(e => e.kind === 'melee' && e.damage) && off.some(e => e.effect));
    const sp = off.filter(e => e.kind === 'spells');
    assert.equal(sp.length, 3);
    assert.ok(sp[1].ranks.some(r => r.slots) && sp[2].focus && sp[0].ranks.some(r => /Constant/.test(r.rank)));
    assert.ok(off.some(e => !e.kind && e.cost === '2' && e.traits.length));
  });

  it('gives the record back identical when every value is typed back unchanged', () => {
    for (const W of [PF2_EDIT_WORDS, Object.assign({}, PF2_EDIT_WORDS, { rarity: { rare: 'Редкий' }, size: { large: 'Крупный' }, melee: 'ближний бой', ranged: 'дальний бой', cantrips: 'Заговоры', constant: 'Всегда', rank: n => n + ' круг', slots: n => `(ячейки: ${n})` })]) {
      const b = creature(), before = JSON.stringify(b);
      for (const p of pf2EditPaths(b)) assert.equal(pf2EditSet(b, p, pf2EditValue(b, p, W)), null, p);
      assert.equal(JSON.stringify(b), before);
    }
  });

  it('puts size and rarity into their own fields from the traits line', () => {
    const b = creature();
    pf2EditSet(b, 'traits', 'Редкий, Крупный, Дракон, Огонь');
    assert.deepEqual([b.rarity, b.size, b.traits], ['rare', 'large', ['Дракон', 'Огонь']]);
    pf2EditSet(b, 'traits', 'Huge, Beast');
    assert.deepEqual([b.rarity, b.size, b.traits], ['common', 'huge', ['Beast']]);
  });

  it('writes saves, AC and HP in the reader\'s one-line form', () => {
    const b = creature();
    pf2EditSet(b, 'saves.ref', '+20');
    pf2EditSet(b, 'saves.note', '');
    assert.equal(b.saves, 'Fort +17, Ref +20, Will +15');
    pf2EditSet(b, 'hp.n', '130');
    assert.equal(b.hp, '130, regeneration 10');
    pf2EditSet(b, 'ac.note', '');
    assert.equal(b.ac, '25');
    const n = { saves: '', hp: '', ac: '', secs: {} };
    pf2EditSet(n, 'saves.will', '+3');
    pf2EditSet(n, 'saves.fort', '+5');
    assert.equal(n.saves, 'Fort +5, Will +3');
  });

  it('sets a Strike\'s kind from its traits and rebuilds its text', () => {
    const b = creature(), p = pf2SecPaths(b, 'str')[0];
    pf2EditSet(b, p + '.traits', 'дальний бой, deadly d8');
    pf2EditSet(b, p + '.bonus', '+14');
    const e = b.secs.Offense[+p.split('.')[2]];
    assert.equal(e.kind, 'ranged');
    assert.deepEqual(e.traits, ['deadly d8']);
    assert.equal(e.t, 'jaws +14 (deadly d8), Damage 2d10+9 piercing plus 1d6 fire');
    const fx = pf2SecPaths(b, 'str')[2];
    pf2EditSet(b, fx + '.damage', 'blinded');
    assert.equal(b.secs.Offense[+fx.split('.')[2]].effect, 'blinded');
  });

  it('writes a rank row the previous release reads', () => {
    const b = creature(), p = pf2SecAdd(b, 'sp');
    pf2EditSet(b, p + '.n', 'Innate Spells');
    pf2EditSet(b, p + '.ranks.0.rank', '3 круг');
    pf2EditSet(b, p + '.ranks.0.spells', 'огненный шар (×2), свет (неограниченно)');
    const e = b.secs.Offense[+p.split('.')[2]];
    assert.deepEqual(e.ranks[0], { rank: '3rd', slots: '', spells: ['огненный шар (×2)', 'свет (неограниченно)'] });
    assert.deepEqual(pfSpells(e.n, e.t).ranks, e.ranks);
    pf2EditSet(b, p + '.ranks.0.rank', 'Заговоры');
    assert.equal(e.ranks[0].rank, 'Cantrips');
  });

  it('adds no key the reader does not write', () => {
    const b = creature(), keys = o => Object.keys(o).sort().join();
    const shapes = new Map(Object.values(b.secs).flat().map(e => [e.kind || '', keys(e)]));
    for (const k of ['top', 'def', 'str', 'sp', 'act']) pf2SecAdd(b, k);
    for (const p of pf2EditPaths(b)) if (!/cost$/.test(p)) pf2EditSet(b, p, '7');
    for (const e of Object.values(b.secs).flat()) assert.equal(keys(e), shapes.get(e.kind || ''));
    assert.equal(keys(b), keys(creature()));
    pf2SecRemove(b, 'str');
    assert.equal(pf2SecPaths(b, 'str').length, 0);
  });
});
