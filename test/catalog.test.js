'use strict';

// The design system's catalog (tools/catalog.html): every name in it still names a real thing, and the edits saved from it read as a list.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const N = require('../tools/catalog/names.js');
const { CAT_BEHAVIOUR } = require('../tools/catalog/behaviour.js');
const { catEditsText } = require('../tools/catalog/edits.js');

const KIT = fs.readdirSync(path.join(ROOT, 'src/kit'), { recursive: true }).map((f) => 'src/kit/' + f.replace(/\\/g, '/'));
const LIBRARY = KIT.filter((f) => f.endsWith('.js')).map(read).join('\n'), SHEETS = KIT.filter((f) => f.endsWith('.css')).map(read).join('\n');
// A part is a function of the library or a part of `kit`, or, drawn by no function, a heading of a sheet.
const isPart = (key) => { const name = key.split(' ')[0]; return new RegExp('^(?:(?:function|const) |  |kit\\.)' + name.replace('.', '\\.') + '\\b', 'm').test(LIBRARY) || SHEETS.includes('/* ===== ' + name.toUpperCase() + ' ===== */'); };
const gone = (names, real) => names.filter((n) => !real(n));

describe('the catalog', () => {
  it('names only what is there', () => {
    const keys = N.catItems().map((it) => it.key), shared = read('src/kit/values.css').split(':root {')[1].split('\n  }\n')[0], groups = N.CAT_GROUPS.flatMap(([, , g]) => g.map(([k]) => k));
    assert.deepEqual(gone(keys, isPart), [], 'a part the library no longer has: CAT_SECTIONS of tools/catalog/names.js');
    assert.deepEqual(gone(Object.keys(CAT_BEHAVIOUR), (k) => keys.includes(k)), [], 'rules of behaviour of a part with no page: tools/catalog/behaviour.js');
    assert.deepEqual(gone(Object.keys(N.CAT_TOKENS), (t) => shared.includes('\n    ' + t + ':')), [], 'a value the first block of values.css no longer has');
    assert.deepEqual(gone(Object.keys(N.CAT_TOKENS), (t) => groups.includes(N.CAT_TOKENS[t][2])), [], 'a value whose group no section shows');
    assert.deepEqual(gone(Object.keys(N.CAT_ICONS), (k) => new RegExp("^ +'?" + k + "'?:", 'm').test(read('src/kit/icons.js'))), [], 'an icon icons.js no longer has');
    assert.deepEqual(gone(Object.keys(N.CAT_LOOPS), (k) => SHEETS.includes('@keyframes ' + k)), [], 'a loop no sheet plays');
    assert.deepEqual(gone(Object.keys(N.CAT_MOTION), (k) => k === 'still' || shared.includes('--m-' + k)), [], 'a kind of motion with no time in values.css');
  });

  it('writes the edits as a list: the Russian name, the code name, old and new, and each note under its part', () => {
    const text = catEditsText([{ tok: '--b-solid-h', from: '#0868ad', to: 'var(--b-solid)' }, { tok: '--sp-m', from: '8px', to: '10px' },
      { item: 'press primary', note: 'Сделать ниже' }], N.CAT_TOKENS, { 'press primary': 'Основная кнопка' });
    assert.equal(text, '# Правки из каталога\n\nЗначения (пишутся в `src/kit/values.css`):\n- Синяя заливка, наведение (`--b-solid-h`): #0868ad → «Синяя заливка» (`var(--b-solid)`)\n' +
      '- Отступ 8 (`--sp-m`): 8px → 10px\n\nКомпоненты:\n- Основная кнопка (press primary): Сделать ниже\n');
  });
});
