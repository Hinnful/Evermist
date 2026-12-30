'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { rtIndex, rtFind, rtNamed } = require('../src/reference/ruleTerms.js');

const rule = (uid, name, kind, more) => ({ uid, name, kind, system: 'dnd', text: 'x', ...more });
const RULES = [rule('a1', 'Отравленный', 'Состояние', { nameEn: 'Poisoned' }), rule('a2', 'Захват', 'Правило'), rule('a3', 'Труднопроходимая местность', 'Правило'), rule('a4', 'Укрытие', 'Правило'),
  rule('a5', 'Лежащий ничком', 'Состояние'), rule('a6', 'Недееспособный', 'Состояние'), rule('a7', 'Атака', 'Действие'), rule('a8', 'Дикая магия', 'Глава 3'),
  rule('a9', 'Рывок', 'Действие'), rule('a10', 'Испуганный', 'Состояние', { nameEn: 'Frightened' }), rule('a11', 'Ослеплённый', 'Состояние'), rule('a12', 'Топь', 'Правило', { also: 'трясина' })];
const found = (text, seen = new Set()) => rtFind(text, rtIndex(RULES), seen).map(m => [text.slice(m.start, m.end), m.uid]);

describe('rules named in a text', () => {
  it('finds a name in its other forms, in Russian and in English', () => {
    for (const [text, word, uid] of [['цель отравлена на 1 минуту', 'отравлена', 'a1'], ['пока отравленным', 'отравленным', 'a1'], ['the target is poisoned', 'poisoned', 'a1'], ['проводит захвата', 'захвата', 'a2'],
      ['по труднопроходимой местности', 'труднопроходимой местности', 'a3'], ['сбита с ног', 'сбита с ног', 'a5'], ['падает ничком', 'ничком', 'a5'], ['он недееспособен', 'недееспособен', 'a6'],
      ['рывком', 'рывком', 'a9'], ['ослеплен', 'ослеплен', 'a11'], ['в трясине', 'трясине', 'a12']]) assert.deepEqual(found(text), [[word, uid]], text);
  });
  it('leaves common words, chapters and other words alone', () => {
    assert.deepEqual(found('Атака ближнего боя. Дикая магия. Захватывающий отрава местность.'), []);
  });
  it('links a rule once a page', () => {
    const seen = new Set();
    assert.equal(found('захват', seen).length + found('снова захват', seen).length, 1);
  });
  it('reads a number after a condition as its value, and no number that counts something', () => {
    const v = t => rtFind(t, rtIndex(RULES), new Set()).map(m => m.value);
    assert.deepEqual(v('Провал: испуганный 2.'), [2]);
    assert.deepEqual(v('frightened 1 and frightened 2'), [1, 2]);
    for (const t of ['испуган 1 раунд', 'отравлен 3к6', 'poisoned 1 minute', 'захват 2', 'испуган 10']) assert.deepEqual(v(t), [undefined], t);
  });
  it('names the rule of a condition in a fight', () => {
    assert.equal(rtNamed(rtIndex(RULES), 'Испуганный'), 'a10');
    assert.equal(rtNamed(rtIndex(RULES), 'Атака'), null);
  });
});
