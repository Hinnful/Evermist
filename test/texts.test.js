'use strict';
// The words on the screen (design-method.md, "Texts"): the marks they are written with, in English and in Russian, one
// wording for what failed, and a size of a file in the interface's language.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { i18nGaps } = require('../tools/i18n-report');

const SRC = path.join(__dirname, '../src');
const code = fs.readdirSync(SRC, { recursive: true }).filter(f => f.endsWith('.js') && !/^i18n|changelogData/.test(f))
  .map(f => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]);

const MARKS = [
  [/\.\.\./, 'three dots: write …'], [/—/, 'a long dash: write " - "'], [/(?<!\d)–|–(?!\d)/, 'a – that is not between two numbers'],
  [/[‘’]/, 'a curly apostrophe: write \''], [/\d(?:KB|MB|GB|КБ|МБ|ГБ|ft|фт)(?!\p{L})/u, 'no space before the unit'],
];
const faults = (s, quote) => MARKS.concat([quote]).filter(([re]) => re.test(s)).map(([, why]) => why + ': ' + s);
const EN = [/"/, 'a straight quote: write “ ”'], RU = [/["“”]/, 'a quote that is not « »'];

describe('Texts', () => {
  const { words, RU: dict, RU_PLURAL } = i18nGaps();

  it('writes one kind of quote, apostrophe, ellipsis and dash, and a space before a unit', () => {
    assert.equal(faults('Saving... "Inn" — it’s 5MB', EN).length, 5);
    const english = new Set([...words.map(([s]) => s), ...Object.keys(dict), ...Object.keys(RU_PLURAL)]);
    const russian = [...Object.values(dict), ...Object.values(RU_PLURAL).flatMap(v => Object.values(v))];
    assert.deepEqual([...english].flatMap(s => faults(s, EN)), []);
    assert.deepEqual(russian.flatMap(s => faults(s, RU)), []);
  });

  it('titles a failure by what could not be done', () => {
    const titles = code.flatMap(([, s]) => [...s.matchAll(/\b(?:uiFailed|kit\.failed)\((?:t\.plural\([^']*)?'((?:[^'\\]|\\.)+)'/g)].map(m => m[1]));
    const saves = code.find(([f]) => f.endsWith('saveFailed.js'))[1].match(/_SF_KINDS = \{[\s\S]*?\n\};/)[0];
    for (const m of saves.matchAll(/: '((?:[^'\\]|\\.)+)'/g)) titles.push(m[1]);
    assert.ok(titles.length > 40, 'only ' + titles.length + ' titles found');
    assert.deepEqual(titles.filter(x => !/ could not be /.test(x)), []);
    const digs = code.filter(([f]) => !/^(mcp|dev)\b/.test(f)).flatMap(([f, s]) => s.split('\n').filter(l => /(?:messageDialog|kit\.say)\(\{.*(?:err|error)\b.*message/.test(l)).map(l => f + ': ' + l.trim()));
    assert.deepEqual(digs, [], 'tell a failure through kit.failed(title, err, todo)');
  });

  it('says a size in the interface\'s language', () => {
    const { formatBytes } = require('../src/ui/musicPlan.js');
    const said = { ru: { '{n} MB': '{n} МБ', '{n} GB': '{n} ГБ' }, en: {} };
    for (const [lang, bytes, want] of [['en', 1.5 * 2 ** 30, '1.5 GB'], ['ru', 1.5 * 2 ** 30, '1,5 ГБ'], ['ru', 7.4 * 2 ** 20, '7 МБ'], ['en', 2048, '2 KB'], ['en', 0, '']]) {
      globalThis.I18N_LANG = lang;
      globalThis.t = (s, v) => (said[lang][s] || s).replace('{n}', v.n);
      assert.equal(formatBytes(bytes), want);
    }
  });
});
