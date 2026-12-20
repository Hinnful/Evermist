'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spellEditionOf, spellLinkIndex, spellFind, spellSearchNames } = require('../src/spells/spellPlan.js');
const { spellcastingRead } = require('../src/combat/spellcasting.js');

const sp = (uid, name, nameEn, edition, extra) => Object.assign({ uid, name, nameEn, edition, system: 'dnd', edited: 1 }, extra);
const idxOf = spells => spellLinkIndex(spells, spellSearchNames(spells));

describe('spellFind', () => {
  const ball14 = sp('a', 'Огненный шар', 'Fireball', '2014');
  const ball24 = sp('b', 'Огненный шар', 'Fireball', '2024');
  const laugh24 = sp('c', 'Жуткий смех', 'Hideous Laughter', '2024', { aliases: ['Жуткий смех Таши'] });

  it('opens the version of the creature\'s edition, else the newest', () => {
    const idx = idxOf([ball14, ball24]);
    assert.equal(spellFind(idx, { name: 'fireball' }, 'dnd', '2014'), ball14);
    assert.equal(spellFind(idx, { name: 'Fireball' }, 'dnd', '2024'), ball24);
    assert.equal(spellFind(idx, { name: 'fireball' }, 'dnd', ''), ball24);
  });

  it('matches the bracketed English name before the Russian one, then the old names', () => {
    const other = sp('d', 'Огненный шар', 'Flame orb', '2014');
    const idx = idxOf([other, ball14, laugh24]);
    assert.equal(spellFind(idx, { name: 'огненный шар', en: 'fireball' }, 'dnd', '2014'), ball14);
    assert.equal(spellFind(idx, { name: 'Огненный шар' }, 'dnd', '2014'), other);
    assert.equal(spellFind(idx, { name: 'жуткий смех Таши*' }, 'dnd', '2014'), laugh24);
  });

  it('finds nothing in another system, and nothing for a name the Book lacks', () => {
    const pf = sp('e', 'fireball', 'fireball', 'remaster', { system: 'pf2' });
    const idx = idxOf([ball14, pf]);
    assert.equal(spellFind(idx, { name: 'fireball' }, 'pf2', 'legacy'), pf);
    assert.equal(spellFind(idx, { name: 'wish' }, 'dnd', '2014'), null);
    assert.equal(spellFind(idxOf([pf]), { name: 'fireball' }, 'dnd', ''), null);
  });
});

describe('spellcastingRead keeps the English name on the read only', () => {
  it('reads [fireball] beside the Russian label', () => {
    const r = spellcastingRead('Использование заклинаний', '1-й уровень (4 ячейки): огненный шар [fireball], щит');
    assert.deepEqual(r.groups[0].spells.map(s => [s.name, s.en || '']), [['огненный шар', 'fireball'], ['щит', '']]);
  });
});

describe('spellEditionOf', () => {
  const cast = { n: 'Spellcasting', t: 'The mage casts one of the following spells: At will: light 1/day each: fireball' };
  it('reads a D&D creature\'s edition from its book, else where its spellcasting sits', () => {
    assert.equal(spellEditionOf({ source: 'next.dnd.su', secs: {} }), '2024');
    assert.equal(spellEditionOf({ source: 'dnd.su', secs: {} }), '2014');
    assert.equal(spellEditionOf({ source: 'My book', secs: { Actions: [cast] } }), '2024');
    assert.equal(spellEditionOf({ source: 'My book', secs: { Traits: [cast] } }), '2014');
    assert.equal(spellEditionOf({ source: 'My book', secs: {} }), '');
  });

  it('reads a Pathfinder creature\'s edition from its book, else what its reader saw', () => {
    assert.equal(spellEditionOf({ system: 'pf2', source: 'Monster Core', edition: 'legacy' }), 'remaster');
    assert.equal(spellEditionOf({ system: 'pf2', source: 'Bestiary 2', edition: 'remaster' }), 'legacy');
    assert.equal(spellEditionOf({ system: 'pf2', source: 'aonprd.com', edition: 'legacy' }), 'legacy');
  });
});
