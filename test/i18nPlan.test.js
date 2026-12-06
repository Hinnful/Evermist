'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { i18nLookup, i18nFill, i18nPluralForm } = require('../src/i18n/i18nPlan');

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

