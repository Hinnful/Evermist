'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { docUnits, docText, docCut, docParts, docLine, docLineRead, docLineDigit, docAsk } = require('../src/kit/docText.js');

test('a text as units and back: every mark is one step, a style stays with its letters', () => {
  const t = 'Бьёт {@b сильно} @[Сон](spell:s1){@counter 2 k} и {@spell щит|shield}{@val 3}.';
  const u = docUnits(t);
  assert.equal(docText(u), t);
  assert.equal(u.length, 'Бьёт сильно '.length + 2 + ' и '.length + 2 + 1);
  assert.equal(docText(docCut(u, 5, 8)), 'Бьёт {@b ьно} @[Сон](spell:s1){@counter 2 k} и {@spell щит|shield}{@val 3}.');
});

test('a link wears the counter and the number right after it; plain words do when they name a page', () => {
  const named = s => { const at = s.indexOf('Огненный шар'); return at < 0 ? [] : [{ start: at, end: at + 12, item: { kind: 'spell', name: 'Огненный шар' } }]; };
  const list = docParts(docUnits('Кидает Огненный шар {@counter 2 k}, @[Сон](spell:s1){@counter 1 m}{@val 2} {@counter 3 n}'), named).filter(p => p.k !== 'text');
  assert.deepEqual(list.map(p => [p.k, p.words, p.n, p.val, p.b - p.a]), [['link', 'Огненный шар', 2, undefined, 14], ['link', 'Сон', 1, 2, 3], ['ctr', undefined, 3, undefined, 1]]);
});

test('an open link\'s line: a digit of the name stays the name\'s', () => {
  const v = docLine('Форма 2', 3, 1);
  assert.deepEqual(docLineRead(v), { name: 'Форма 2', n: 3, val: 1 });
  assert.equal(docLineDigit(v, 7, '5'), null);
  assert.deepEqual(docLineRead(docLineDigit(v, 9, '5')[0]), { name: 'Форма 2', n: 5, val: 1 });
  assert.deepEqual(docLineRead(docLineDigit(v, v.length, '4')[0]), { name: 'Форма 2', n: 3, val: 4 });
  assert.deepEqual(docLineRead(docLineDigit(v, 9, '0')[0]), { name: 'Форма 2', n: 0, val: 1 });
});

test('«/» asks after a space or at the start, never inside a fraction or an address', () => {
  const ask = s => docAsk(docUnits(s), s.length);
  assert.deepEqual(ask('Бьёт /счётчик 5'), { sign: '/', at: 5, q: 'счётчик 5' });
  assert.deepEqual(ask('/'), { sign: '/', at: 0, q: '' });
  assert.equal(ask('1/2'), null);
  assert.equal(ask('a@b'), null);
  assert.equal(ask('/ x'), null);
  assert.deepEqual(ask('и @огненный ш'), { sign: '@', at: 2, q: 'огненный ш' });
});
