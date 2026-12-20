'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { mcpFindSpell, mcpSpellNew, mcpSpellPatch, mcpSpellsChanged, mcpSpellListMinutes, mcpSpellListAsk } = require('../src/mcp/mcpSpellsPlan.js');

const book = () => [
  { uid: 'a', name: 'Огненный шар', nameEn: 'Fireball', level: 3, system: 'dnd', source: 'PHB', edition: '2014', castTime: '1 action', text: 'Boom.' },
  { uid: 'b', name: 'Огненный шар', nameEn: 'Fireball', level: 3, system: 'dnd', source: 'PHB 2024', edition: '2024', castTime: '1 action', text: 'Boom.' },
  { uid: 'c', name: 'Ёж', nameEn: 'Hedgehog', level: 1, system: 'pf2', source: 'Player Core', text: 'Spikes.' },
];

describe('mcpFindSpell', () => {
  it('finds by either name, any case and ё as е', () => {
    assert.equal(mcpFindSpell(book(), 'еж').spell.uid, 'c');
    assert.equal(mcpFindSpell(book(), 'HEDGEHOG').spell.uid, 'c');
  });
  it('refuses two of one name, naming each source, system and edition, and a source narrows it', () => {
    const r = mcpFindSpell(book(), 'fireball');
    assert.match(r.error, /PHB \(dnd, 2014\), PHB 2024 \(dnd, 2024\)/);
    assert.equal(mcpFindSpell(book(), 'fireball', 'phb 2024').spell.uid, 'b');
    assert.match(mcpFindSpell(book(), 'Fireball', null, 'pf2').error, /No spell/);
  });
});

describe('mcpSpellNew', () => {
  it('builds a D&D spell with source Claude, lists from an array or a comma text', () => {
    const r = mcpSpellNew({ name: 'Искра', level: '0', castTime: '1 action', text: 'Zap.', classes: ['Wizard', 'Sorcerer'] }, 'dnd');
    assert.deepEqual(r.rec, { system: 'dnd', name: 'Искра', level: 0, castTime: '1 action', text: 'Zap.', classes: 'Wizard, Sorcerer', source: 'Claude' });
    const p = mcpSpellNew({ name: 'Spark', level: 1, text: 'Zap.', traits: 'Fire, Manipulate', actions: '1-3', system: 'pf2', _call: 4 }, 'pf2').rec;
    assert.deepEqual(p.traits, ['Fire', 'Manipulate']);
    assert.equal(p.actions, 'one-action to three-actions');
    assert.equal(p.kind, 'spell');
  });
  it('refuses an unknown field by name, and one with no name, level, casting time or description', () => {
    assert.match(mcpSpellNew({ name: 'X', level: 1, castTime: 'a', text: 't', damage: '8d6' }, 'dnd').error, /no field "damage"/);
    assert.match(mcpSpellNew({ name: 'X', level: 1, text: 't', castTime: 'a', notes: 'n' }, 'dnd').error, /set_notes/);
    assert.match(mcpSpellNew({ level: 1, castTime: 'a', text: 't' }, 'dnd').error, /no name/);
    assert.match(mcpSpellNew({ name: 'X', castTime: 'a', text: 't' }, 'dnd').error, /no level/);
    assert.match(mcpSpellNew({ name: 'X', level: 1, text: 't' }, 'dnd').error, /no casting time/);
    assert.match(mcpSpellNew({ name: 'X', level: 1, castTime: 'a' }, 'dnd').error, /no description/);
    assert.match(mcpSpellNew({ name: 'X', level: 0, text: 't' }, 'pf2').error, /from 1 to 10/);
    assert.match(mcpSpellNew({ name: 'X', level: 10, castTime: 'a', text: 't' }, 'dnd').error, /from 0 to 9/);
  });
});

describe('mcpSpellPatch', () => {
  it('changes only what it names, and never the uid, link, system or note', () => {
    const old = book()[0];
    const r = mcpSpellPatch(old, { range: '150 feet', level: 4 }).rec;
    assert.deepEqual(r, Object.assign({}, old, { range: '150 feet', level: 4 }));
    for (const k of ['uid', 'url', 'aliases', 'edited', 'system', 'notes']) assert.match(mcpSpellPatch(old, { [k]: 'x' }).error, /never changes/, k);
  });
  it('refuses a patch that leaves the spell unclean, or nothing to change', () => {
    assert.match(mcpSpellPatch(book()[0], { text: '' }).error, /no description/);
    assert.match(mcpSpellPatch(book()[0], {}).error, /give fields/);
  });
});

describe('the undo and the long list', () => {
  it('names only the spells saved again since', () => {
    const now = [{ uid: 'a', name: 'A', edited: 5 }, { uid: 'b', name: 'B', edited: 9 }];
    assert.deepEqual(mcpSpellsChanged(now, { a: 5, b: 7, gone: 1 }), ['B']);
  });
  it('counts minutes as the Book\'s own question does', () => {
    assert.equal(mcpSpellListMinutes(21, 1000), 1);
    assert.equal(mcpSpellListMinutes(100, 3000), 10);
    assert.match(mcpSpellListAsk(100, 3000), /^100 new spells, about 10 minutes/);
  });
});
