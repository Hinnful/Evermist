'use strict';
// The Spell Book's search: a renamed spell found by its old name when the source linked the two versions
// (spellPlan.js spellSearchNames), which only shows with both versions in the book.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const P = require('../src/spells/spellPlan.js');

describe('searching the Spell Book', () => {
  const legacy = { uid: 'a', name: 'Волшебная стрела', nameEn: 'Magic Missile', system: 'pf2', url: 'pf2.ru/spells/magic missile?legacy',
    aliases: ['pf2.ru/spells/force barrage'] };
  const remaster = { uid: 'b', name: 'Силовой залп', nameEn: 'Force Barrage', system: 'pf2', url: 'pf2.ru/spells/force barrage', aliases: [] };
  const other = { uid: 'c', name: 'Сон', nameEn: 'Sleep', system: 'pf2', aliases: [] };
  const names = P.spellSearchNames([legacy, remaster, other]);
  const find = q => [legacy, remaster, other].filter(r => P.spellMatches(r, Object.assign(P.spellNoFilter('pf2'), { q }), names)).map(r => r.uid);

  it('finds both versions by the old name, the new name or either English name', () => {
    assert.deepEqual(find('волшебная стрела'), ['a', 'b']);
    assert.deepEqual(find('force barrage'), ['a', 'b']);
    assert.deepEqual(find('MAGIC'), ['a', 'b']);
    assert.deepEqual(find('сон'), ['c']);
  });
});
