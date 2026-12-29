'use strict';
// The one search by name (src/ui/find.js), and that no list keeps a search of its own.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { uiFold, uiFind, uiFindFirst } = require('../src/ui/find.js');
const { bsMatches, bsNoFilter } = require('../src/combat/bestiaryPlan.js');
const { notesTreeRows } = require('../src/notes/notesTreePlan.js');
const { fxPickerSearch } = require('../src/ui/effectPickerPlan.js');
const { spSearch, wfHits, spSnippet } = require('../src/search/searchPlan.js');

describe('uiFind', () => {
  it('takes ё for е, accents and case for nothing, and the words in any order', () => {
    for (const [typed, name] of [['елка', 'Ёлка'], ['ёлка', 'Елка'], ['дракон черный', 'Чёрный  дракон'], ['  ', 'Any'], ['', 'Any'], ['cafe', 'Café']]) assert.ok(uiFind(typed)(name), typed + ' / ' + name);
    assert.ok(!uiFind('дракон белый')('Чёрный дракон'));
    assert.ok(!uiFind('x')(undefined));
  });
  // A blanket mark strip makes one word of two.
  it('keeps й apart from и', () => {
    assert.equal(uiFold('Главный'), 'главный');
    assert.ok(!uiFind('мои')('мой'));
  });
  it('puts the names that start with it first, each half in its order', () => {
    const list = ['Old troll', 'Troll king', 'Ice troll', 'Troll'].map(name => ({ name }));
    assert.deepEqual(uiFindFirst(list, 'troll').map(e => e.name), ['Troll king', 'Troll', 'Old troll', 'Ice troll']);
  });
});

describe('every search answers alike', () => {
  const black = { id: 'a', name: 'Чёрный дракон', cr: '1' }, q = 'дракон черный';
  it('the Bestiary, the tree of Notes, the effects and Ctrl+F', () => {
    assert.ok(bsMatches(black, Object.assign(bsNoFilter('dnd'), { q })));
    const node = { key: 'map:1', kind: 'map', name: black.name, children: [] }, root = { key: 'campaign', kind: 'campaign', name: '', children: [node] };
    assert.deepEqual(notesTreeRows(root, new Set(), q).map(r => r.node.key), ['campaign', 'map:1']);
    assert.deepEqual(notesTreeRows(root, new Set(), 'нет такого'), []);
    assert.equal(fxPickerSearch('облако кисл', e => (/^Acid cloud/.test(e.name) ? 'Кислотное облако' : e.name))[0].tab, 'clouds');
    assert.equal(spSearch(q, [{ key: 'map:1', kind: 'map', name: black.name, text: '' }]).total, 1);
  });
  it('marks what Ctrl+F found where it stands in the name and in a note', () => {
    assert.deepEqual(wfHits('Чёрный дракон', q), [{ at: 0, len: 6 }, { at: 7, len: 6 }]);
    assert.deepEqual(spSnippet('В пещере чёрный дракон спит', 'черный'), { pre: 'В пещере ', hit: 'чёрный', post: ' дракон спит' });
  });
  it('no list compares names by hand', () => {
    const src = path.join(__dirname, '../src'), found = [];
    for (const rel of fs.readdirSync(src, { recursive: true })) {
      if (!rel.endsWith('.js') || /^(mcp|i18n)\b/.test(rel) || rel.endsWith('changelogData.js')) continue;
      fs.readFileSync(path.join(src, rel), 'utf8').split('\n').forEach((l, i) => { if (/to(?:Locale)?LowerCase\([^)]*\)\.(?:includes|indexOf|startsWith)\((?:q|w|s|query|word|text)\b/i.test(l)) found.push(rel + ':' + (i + 1)); });
    }
    assert.deepEqual(found, [], 'use uiFind (src/ui/find.js) at the lines named');
  });
});
