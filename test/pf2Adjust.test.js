'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const A = require('../src/combat/pf2Adjust.js');
const { pfStrike, pfSpells } = require('../src/combat/pf2Parse.js');

// A synthetic creature written for this test.
const ogre = () => ({ system: 'pf2', name: 'Ogre Brute', level: 3, ac: '17', hp: '50, regeneration 5', perception: '+9; darkvision',
  skills: 'Athletics +11, Intimidation +6, Lore -1', saves: 'Fort +12, Ref +6, Will +7; +1 status to all saves vs. magic',
  secs: { Top: [], Defense: [], Offense: [
    pfStrike('Melee', '[one-action] club +12 (reach 10 feet), Damage 2d8+7 bludgeoning plus Knockdown'),
    pfStrike('Ranged', '[one-action] rock +8 (range 20 feet), Damage 1d6 bludgeoning'),
    pfSpells('Occult Innate Spells', 'DC 20, attack +12; 1st fear') ] } });

describe('a Pathfinder creature made elite or weak', () => {
  it('moves the level by the rules', () => {
    assert.equal(A.pf2AdjLevel(3, 'elite'), 4);
    assert.equal(A.pf2AdjLevel(0, 'elite'), 2);
    assert.equal(A.pf2AdjLevel(-1, 'elite'), 1);
    assert.equal(A.pf2AdjLevel(3, 'weak'), 2);
    assert.equal(A.pf2AdjLevel(1, 'weak'), -1);
    assert.equal(A.pf2AdjLevel(3, null), 3);
  });

  it('holds the hit point table by the creature level', () => {
    const elite = [[-1, 10], [1, 10], [2, 15], [4, 15], [5, 20], [19, 20], [20, 30], [24, 30]];
    for (const [l, hp] of elite) assert.equal(A.pf2AdjHp(l, 'elite'), hp, 'elite at ' + l);
    const weak = [[1, -10], [2, -10], [3, -15], [5, -15], [6, -20], [20, -20], [21, -30]];
    for (const [l, hp] of weak) assert.equal(A.pf2AdjHp(l, 'weak'), hp, 'weak at ' + l);
  });

  it('moves AC, HP, Perception, skills, saves, strikes and spells, and leaves the record alone', () => {
    const b = ogre(), e = A.pf2Adjust(b, 'elite');
    assert.equal(e.level, 4);
    assert.equal(e.ac, '19');
    assert.equal(e.hp, '65, regeneration 5');
    assert.equal(e.perception, '+11; darkvision');
    assert.equal(e.skills, 'Athletics +13, Intimidation +8, Lore +1');
    assert.equal(e.saves, 'Fort +14, Ref +8, Will +9; +1 status to all saves vs. magic');
    const [club, rock, spells] = e.secs.Offense;
    assert.equal(club.bonus, '+14');
    assert.equal(club.damage, '2d8+9 bludgeoning plus Knockdown');
    assert.match(club.t, /club \+14 .*2d8\+9 bludgeoning/);
    assert.equal(rock.damage, '1d6+2 bludgeoning');
    assert.equal(spells.dc, '22');
    assert.equal(spells.attack, '+14');
    assert.equal(b.ac, '17', 'the copy is untouched');
    assert.equal(b.secs.Offense[0].bonus, '+12');
  });

  it('weakens the other way, HP never under 1', () => {
    const w = A.pf2Adjust(ogre(), 'weak');
    assert.equal(w.level, 2);
    assert.equal(w.ac, '15');
    assert.equal(w.hp, '35, regeneration 5');
    assert.equal(w.secs.Offense[0].damage, '2d8+5 bludgeoning plus Knockdown');
    assert.equal(w.secs.Offense[1].damage, '1d6-2 bludgeoning');
    assert.equal(A.pf2Adjust(Object.assign(ogre(), { hp: '8' }), 'weak').hp, '1');
    assert.equal(A.pf2Adjust(ogre(), 'normal').ac, '17');
  });

  it('allows weak only from level 1', () => {
    assert.equal(A.pf2CanWeaken({ level: 1 }), true);
    assert.equal(A.pf2CanWeaken({ level: 0 }), false);
    assert.equal(A.pf2CanWeaken({ level: -1 }), false);
  });

  it('puts the prefix on and takes it off only while the name still carries it', () => {
    const fmt = (a, name) => (a === 'elite' ? 'Элитный ' : 'Ослабленный ') + name;
    assert.equal(A.pf2AdjName('Огр-боец 2', null, 'elite', fmt), 'Элитный Огр-боец 2');
    assert.equal(A.pf2AdjName('Элитный Огр-боец 2', 'elite', null, fmt), 'Огр-боец 2');
    assert.equal(A.pf2AdjName('Элитный Огр-боец', 'elite', 'weak', fmt), 'Ослабленный Огр-боец');
    assert.equal(A.pf2AdjName('Громила', 'elite', null, fmt), 'Громила', 'a renamed row keeps its name');
  });
});
