'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { pmRuns, pmText, pmOld, pmNameEnd } = require('../src/combat/pageMarks.js');
const { pcBlocks, pcItems } = require('../src/combat/pageCaster.js');
const { p2StrikeRead, p2TagsRead, p2TagsText, P2_WORDS } = require('../src/combat/pagePf2.js');
const { pbGroups, pbEntry, pbText } = require('../src/combat/pageBlocks.js');
const { pfStrike } = require('../src/combat/pf2Parse.js');

describe('a block\'s text', () => {
  test('its own marks read and write back; a count past the limit stays words', () => {
    const t = 'Бьёт @[Сон](spell:s1){@counter 3 use|дети (а)} и {@spell щит|shield}{@val 2}, {@counter 2 a%7bb%7d} {@b жирно} {@as 2}';
    assert.equal(pmText(pmRuns(t)), t);
    assert.equal(pmRuns(t).filter(r => r.k === 'ctr')[1].key, 'a{b}');
    assert.equal(pmRuns('{@counter 40 x}')[0].k, 'text');
    assert.equal(pmOld('a{@val 2}b {@spell щит|shield}{@val 3}.'), 'a 2 b щит 3.');
  });

  test('a name ends at its first full stop, never inside a number or a mark', () => {
    const name = t => { const e = pmNameEnd(t); return e && [t.slice(0, e[0]), t.slice(e[1])]; };
    assert.deepEqual(name('Вонь 1.5 м {@counter 2 a. b}. Все тошнит.'), ['Вонь 1.5 м {@counter 2 a. b}', 'Все тошнит.']);
    assert.deepEqual(name('Серп'), ['Серп', '']);
    assert.equal(name('Она бьёт ' + 'очень '.repeat(20) + 'сильно.'), null);
  });
});

test('a caster\'s plain words keep a mention whole, and a list that does not read is no caster', () => {
  const list = pcBlocks({ n: 'Spellcasting', t: 'As @[Hag](monster:m1) does:\nAt will: @[Light](spell:s1), shield (self only)' }, t => [{ k: 'p', t }]);
  assert.deepEqual(list.map(x => x.t), ['Spellcasting', 'As @[Hag](monster:m1) does:', 'At will', '@[Light](spell:s1) {@spell shield} (self only)']);
  assert.equal(pcBlocks({ n: 'Spellcasting', t: 'She casts at will.' }, t => [t]), null);
  assert.deepEqual(pcItems('щит, сон (а, б) {@spell свет}{@counter 2 k} ярко').map(i => [i.link && i.link.name, i.n, i.text]), [[null, 0, 'щит'], [null, 0, 'сон (а, б)'], ['свет', 2, 'ярко']]);
});

test('a Strike typed in either language is the book\'s Strike; one that does not parse is none', () => {
  const book = pfStrike('Melee', '[one-action] fist +20 (agile, magical), Damage 2d8+8 bludgeoning');
  assert.deepEqual(p2StrikeRead('Melee {@as 1}. fist +20 (agile, magical), Damage 2d8+8 bludgeoning'), book);
  assert.equal(p2StrikeRead('Дальний бой {@as 1}. Лук +7, урон 1к8 колющий').kind, 'ranged');
  assert.equal(p2StrikeRead('Ближний бой {@as 1}. Кулак бьёт'), null);
  const b = { system: 'pf2' }, made = pbGroups([{ id: 'h', k: 'h', sec: 'Offense', t: 'Действия' }, { id: 'a', k: 'act', t: 'Ближний бой {@as 1}. Кулак бьёт' }], b);
  assert.equal(pbEntry(made[1], b).kind, undefined);
});

test('level, rarity, size and traits are one line', () => {
  const b = { level: -1, rarity: 'rare', size: 'large', traits: ['Undead', 'Unholy'] };
  assert.deepEqual(p2TagsRead(p2TagsText(b, P2_WORDS)), [-1, 'rare, large, Undead, Unholy']);
  assert.deepEqual(p2TagsRead('нежить'), [null, 'нежить']);
});

test('two boxes or tables in a row stay two, and a bar typed in a cell splits nothing', () => {
  assert.equal(pbText([{ k: 'side', t: 'а' }, { k: 'side', t: 'б' }, { k: 'tb', rows: [['1|2', '']] }]), '> а\n\n> б\n| 1/2 | |');
});
