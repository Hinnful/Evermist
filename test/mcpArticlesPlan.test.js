'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { mcpFindArticle, mcpArticleNew, mcpArticlePatch } = require('../src/mcp/mcpArticlesPlan.js');

const all = [
  { uid: 'a1', name: 'Захват', nameEn: 'Grapple', kind: 'Действие', source: 'Книга А', text: 'x', system: 'dnd' },
  { uid: 'a2', name: 'Захват', kind: 'Правило', source: 'Книга Б', text: 'y', system: 'pf2' },
];

describe('mcpFindArticle', () => {
  it('finds by either name and refuses two of one name, naming each', () => {
    assert.equal(mcpFindArticle(all, { name: 'grapple' }).article.uid, 'a1');
    assert.match(mcpFindArticle(all, { name: 'захват' }).error, /Книга А \(dnd\); Правило, Книга Б \(pf2\)/);
    assert.equal(mcpFindArticle(all, { name: 'Захват', system: 'pf2' }).article.uid, 'a2');
    assert.equal(mcpFindArticle(all, { name: 'Захват', kind: 'действие' }).article.uid, 'a1');
  });
});

describe('an article written by Claude', () => {
  it('is refused with a field an article lacks, and never loses its text or note', () => {
    assert.match(mcpArticleNew({ name: 'Х', text: 'т', school: 'x' }, 'dnd').error, /no field "school"/);
    assert.deepEqual(mcpArticleNew({ name: 'Х', text: 'т', system: 'dnd' }, 'dnd').rec, { system: 'dnd', kind: 'Rule', name: 'Х', text: 'т', source: 'Claude' });
    const old = { ...all[0], notes: 'мои слова', level: 3 };
    assert.match(mcpArticlePatch(old, { text: ' ' }).error, /needs text/);
    assert.match(mcpArticlePatch(old, { notes: 'z' }).error, /set_notes/);
    assert.deepEqual(mcpArticlePatch(old, { level: null, name: 'Хват' }).rec, { uid: 'a1', name: 'Хват', nameEn: 'Grapple', kind: 'Действие', source: 'Книга А', text: 'x', system: 'dnd', notes: 'мои слова' });
  });
});
