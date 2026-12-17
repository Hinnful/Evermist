'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/combat/pf2Traits.js');
const B = require('../src/combat/bestiaryPlan.js');

const mk = (name, traits, extra) => Object.assign({ system: 'pf2', name, level: 1, rarity: 'common', size: 'medium', traits, speed: '25 feet', source: 'X' }, extra);

describe('the Pathfinder 2e trait vocabulary', () => {
  it('reads the English and the Russian of one trait to one key', () => {
    assert.deepEqual(['Undead', 'Нежить', 'нежить', 'UNDEAD'].map(P.pf2TraitKey), ['Undead', 'Undead', 'Undead', 'Undead']);
    assert.deepEqual(['Зверь', 'Чудовище', 'Beast', 'Исчадие', 'Бес', 'Великан'].map(P.pf2TraitKey), ['Beast', 'Beast', 'Beast', 'Fiend', 'Fiend', 'Giant']);
  });
  it('files Животное under Animal, its own type, never Beast', () => {
    assert.deepEqual(P.pf2Types(mk('Волк', ['Животное'])), ['Animal']);
  });
  it('knows a type trait from another trait, and files a creature of two types under both, of none under Other', () => {
    assert.equal(P.pf2IsType('Undead'), true);
    assert.equal(P.pf2IsType('Mindless'), false);
    const ghoul = mk('Гуль', ['Нежить', 'Гуль', 'Гуманоид']);
    assert.deepEqual(P.pf2Types(ghoul), ['Undead', 'Humanoid']);
    assert.deepEqual(P.pf2OtherTraits(ghoul), ['Ghoul']);
    assert.deepEqual(P.pf2Types(mk('x', ['Mindless'])), ['Other']);
  });
  it('keeps a word it does not know as written', () => {
    assert.equal(P.pf2TraitKey('Гоблиноид'), 'Гоблиноид');
    assert.equal(P.pf2TraitLabel('Гоблиноид'), 'Гоблиноид');
    assert.equal(P.pf2TraitLabel('Undead'), 'PF2 trait: Undead');
  });
});

describe('Pathfinder 2e filters', () => {
  const a = mk('A', ['Undead', 'Mindless', 'Zombie'], { level: 2 }), b = mk('B', ['Нежить', 'Безмозглый'], { level: 5, rarity: 'rare' });
  const c = mk('C', ['Undead', 'Fire'], { level: -1 }), d = mk('D', ['Animal'], { level: 7, size: 'large' });
  const all = [a, b, c, d];
  const f = extra => Object.assign(B.bsNoFilter('pf2'), extra);
  const names = ff => all.filter(x => B.bsMatches(x, ff)).map(x => x.name);
  it('lets through only creatures that carry every ticked trait', () => {
    assert.deepEqual(names(f({ traits: ['Mindless'] })), ['A', 'B']);
    assert.deepEqual(names(f({ traits: ['Mindless', 'Zombie'] })), ['A']);
  });
  it('counts each trait as how many would remain were it ticked too, most frequent first', () => {
    assert.deepEqual(B.bsOptions(all, f({}), 'traits'), [{ value: 'Mindless', count: 2 }, { value: 'Fire', count: 1 }, { value: 'Zombie', count: 1 }]);
    assert.deepEqual(B.bsOptions(all, f({ traits: ['Mindless'] }), 'traits'), [{ value: 'Mindless', count: 2 }, { value: 'Zombie', count: 1 }]);
  });
  it('reads the level range from −1 and the type and rarity as OR', () => {
    assert.deepEqual(names(f({ cr: ['-1', '2'] })), ['A', 'C']);
    assert.deepEqual(names(f({ type: ['Undead', 'Animal'], rarity: ['rare'] })), ['B']);
    assert.deepEqual(B.bsOptions(all, f({}), 'type'), [{ value: 'Animal', count: 1 }, { value: 'Undead', count: 3 }]);
  });
  it('starts a filter state for the system it is asked for', () => {
    assert.deepEqual(Object.keys(B.bsNoFilter('pf2')).sort(), ['cr', 'move', 'q', 'rarity', 'size', 'source', 'system', 'traits', 'type']);
    assert.equal(B.bsNoFilter().system, 'dnd');
  });
});

describe('Recall Knowledge', () => {
  const rk = (level, rarity, traits) => P.pf2RecallKnowledge({ level, rarity, traits });
  const line = r => r && [r.dc, r.types.map(x => x.type + ':' + x.skills.join('/')).join(' ')].join(' ');
  // Level, rarity and traits as pf2.ru lists each sample creature; the DC and skill it prints.
  it('matches what pf2.ru prints for the ten sample creatures', () => {
    const samples = [
      [5, 'common', ['Великан', 'Гуманоид'], '20 Humanoid:Society'],
      [1, 'common', ['Нежить', 'Нечестивый', 'Упырь'], '15 Undead:Religion'],
      [2, 'common', ['Животное'], '16 Animal:Nature'],
      [-1, 'common', ['Гоблин', 'Гуманоид'], '13 Humanoid:Society'],
      [2, 'uncommon', ['Нежить', 'Нечестивый'], '18 Undead:Religion'],
      [1, 'common', ['Гуманоид', 'Хобгоблин'], '15 Humanoid:Society'],
      [3, 'common', ['Великан', 'Гуманоид'], '18 Humanoid:Society'],
      [4, 'common', ['Животное'], '19 Animal:Nature'],
      [4, 'common', ['Гуманоид', 'Карга'], '19 Humanoid:Society'],
      [1, 'common', ['Животное'], '15 Animal:Nature'],
    ];
    for (const [level, rarity, traits, want] of samples) assert.equal(line(rk(level, rarity, traits)), want, traits.join(' '));
  });
  it('adds 2, 5 and 10 for uncommon, rare and unique, and runs the level table to 25', () => {
    assert.deepEqual([undefined, 'uncommon', 'rare', 'unique'].map(r => rk(10, r, []).dc), [27, 29, 32, 37]);
    assert.equal(rk(25, 'common', []).dc, 50);
  });
  it('names every skill of a type of two, and every type of a creature of two', () => {
    assert.equal(line(rk(1, 'common', ['Construct', 'Fiend'])), '15 Construct:Arcana/Crafting Fiend:Religion');
  });
  it('gives the DC alone to a creature of no listed type, and nothing to one with no level in the table', () => {
    assert.equal(line(rk(0, 'common', ['Giant'])), '14 ');
    assert.equal(rk(null, 'common', ['Humanoid']), null);
    assert.equal(rk(26, 'common', ['Humanoid']), null);
  });
});
