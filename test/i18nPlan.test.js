'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { i18nLookup, i18nFill, i18nPluralForm, i18nPlural } = require('../src/i18n/i18nPlan');

describe('i18nLookup', () => {
  const dict = { 'Reveal': 'Открыть' };
  it('never answers from the prototype', () => assert.equal(i18nLookup(dict, 'toString'), 'toString'));
});

describe('i18nFill', () => {
  it('never fills a value a second time', () => {
    assert.equal(i18nFill('File {name}', { name: '{name}.png' }), 'File {name}.png');
  });
});

describe('i18nPluralForm', () => {
  const ru = n => i18nPluralForm('ru', n);
  it('reads Russian counts', () => {
    assert.deepEqual([0, 1, 2, 5, 11, 21, 22, 25].map(ru),
      ['many', 'one', 'few', 'many', 'many', 'one', 'few', 'many']);
  });
});


// A third language is a dictionary, never another "is it Russian" branch.
describe('i18nPlural', () => {
  const de = { '{n} map': { one: '{n} Karte', other: '{n} Karten' } };
  it('takes the plural forms of any language with a dictionary', () => {
    assert.deepEqual([1, 3].map(n => i18nPlural('de', de, n, '{n} map', '{n} maps')), ['1 Karte', '3 Karten']);
  });
  it('keeps English with no dictionary, Russian with its own', () => {
    assert.equal(i18nPlural('en', null, 3, '{n} map', '{n} maps'), '3 maps');
    const ru = { '{n} map': { one: '{n} карта', few: '{n} карты', many: '{n} карт' } };
    assert.deepEqual([1, 3, 5, 1.5].map(n => i18nPlural('ru', ru, n, '{n} map', '{n} maps')), ['1 карта', '3 карты', '5 карт', '1.5 карты']);
  });
});
