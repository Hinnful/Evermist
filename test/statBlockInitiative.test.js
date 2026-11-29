'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../src/combat/statBlockParse.js');
const C = require('../src/combat/combatPlan.js');

// The Example Map ships SRD 5.2.1 blocks in both languages: the Mimic's printed Initiative carries proficiency.
const sample = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'sample', 'Example Map.json'), 'utf8'));
const block = (lang, name) => P.statBlockFromLines(sample.monsters[lang].find(s => s.startsWith(name + '\n')).split('\n'));

describe('a printed Initiative', () => {
  for (const [lang, name] of [['en', 'Mimic'], ['ru', 'Мимик']]) {
    it(`${lang} Mimic: Initiative +3 over Dex +1 keeps +2 on top`, () => {
      const b = block(lang, name);
      assert.equal(C.combatAbilityMod(b.abil[1]), '+1');
      assert.equal(b.initExtra, 2);
      assert.equal(C.combatInitMod(b), '+3');
      // A Dex typed in edit mode still moves it.
      assert.equal(C.combatInitMod(Object.assign({}, b, { abil: ['17', '16', '15', '5', '13', '8'] })), '+5');
    });
  }

  for (const [lang, name] of [['en', 'Giant Spider'], ['ru', 'Гигантский паук']]) {
    it(`${lang} Giant Spider: Initiative +3 with Dex +3 adds nothing`, () => {
      const b = block(lang, name);
      assert.equal(b.initExtra, undefined);
      assert.ok(!('initExtra' in b));
      assert.equal(C.combatInitMod(b), '+3');
    });
  }

  it('on the AC line of a newer layout', () => {
    const b = P.statBlockFromLines(['Mimic', 'Medium Monstrosity, Neutral', 'Armor Class 12 Initiative +3 (13)',
      'Hit Points 58 (9d8 + 18)', 'Speed 20 ft.', 'STR 17 (+3) DEX 12 (+1) CON 15 (+2) INT 5 (-3) WIS 13 (+1) CHA 8 (-1)']);
    assert.equal(b.ac, '12');
    assert.equal(b.initExtra, 2);
  });

  it('a 2014 block that prints none adds nothing and reads as Dex', () => {
    const b = P.statBlockFromLines(['Goblin', 'Small humanoid (goblinoid), neutral evil',
      'Armor Class 15 (leather armor, shield)', 'Hit Points 7 (2d6)', 'Speed 30 ft.',
      'STR 8 (-1) DEX 14 (+2) CON 10 (+0) INT 10 (+0) WIS 8 (-1) CHA 8 (-1)']);
    assert.ok(!('initExtra' in b));
    assert.equal(C.combatInitMod(b), '+2');
  });

  it('a stored entry with no extra, or a junk one, shows the Dex modifier', () => {
    assert.equal(C.combatInitMod({ abil: ['10', '8', '10', '10', '10', '10'] }), '-1');
    assert.equal(C.combatInitMod({ abil: ['10', '8', '10', '10', '10', '10'], initExtra: 'x' }), '-1');
    assert.equal(C.combatInitMod({ abil: ['10', '', '10', '10', '10', '10'], initExtra: 2 }), '');
  });

  it('survives the load clean-up', () => {
    assert.equal(C.combatCleanBlock(Object.assign({ name: 'Mimic' }, block('en', 'Mimic'))).initExtra, 2);
  });
});
