'use strict';

// A Pathfinder creature's lines typed on its page, written into the record in the shape its reader writes.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { pf2EditSet, _pfeStrikeT, _pfeSpellsT } = require('../src/combat/pf2EditPlan.js');
const { pfStrike, pfSpells } = require('../src/combat/pf2Parse.js');

const creature = () => ({ system: 'pf2', rarity: 'rare', size: 'large', traits: ['Dragon', 'Fire'], ac: '25 (27 with shield raised)', saves: 'Fort +17, Ref +13, Will +15; +1 status to all saves vs. magic', hp: '120, regeneration 10' });

describe('pf2EditPlan', () => {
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

  it('puts a Strike\'s and a caster\'s own text together as the book prints it', () => {
    const s = pfStrike('Melee', '[one-action] jaws +18 (magical, reach 10 feet), Damage 2d10+9 piercing');
    assert.equal(_pfeStrikeT(s), 'jaws +18 (magical, reach 10 feet), Damage 2d10+9 piercing');
    const text = 'DC 24; 3rd (3 slots) haste, slow; 1st (4 slots) magic missile', sp = pfSpells('Arcane Spontaneous Spells', text);
    assert.equal(_pfeSpellsT(sp), text);
  });
});
