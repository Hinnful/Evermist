'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/combat/pf2Strikes.js');
const { pfStrike } = require('../src/combat/pf2Parse.js');

// Synthetic strikes written for this test, never a book's text.
const strike = (kind, line) => pfStrike(kind, line);

describe('a Pathfinder strike as a pill', () => {
  it('reads the three bonuses, the damage type and the effect, English', () => {
    const p = S.pf2StrikePill(strike('Melee', '[one-action] club +12 (reach 10 feet), Damage 2d8+9 bludgeoning plus Knockdown'));
    assert.equal(p.pf2, true);
    assert.equal(p.n, 'Club');
    assert.deepEqual(p.hits, ['+12', '+7', '+2']);
    assert.deepEqual(p.parts, [{ dmg: '2d8+9', type: 'bludgeoning' }]);
    assert.deepEqual(p.effects, ['Knockdown']);
  });

  it('reads a Russian strike: an agile weapon steps by 4, «и» opens the effect', () => {
    const p = S.pf2StrikePill(strike('Melee', '[one-action] челюсти +8 (быстрое), Damage 1d6+3 колющий и Хватка'));
    assert.deepEqual(p.hits, ['+8', '+4', '+0']);
    assert.deepEqual(p.parts, [{ dmg: '1d6+3', type: 'piercing' }]);
    assert.deepEqual(p.effects, ['Хватка']);
  });

  it('steps by 5 for any other weapon and writes a negative bonus with a minus', () => {
    assert.deepEqual(S.pf2StrikeBonuses('+3', ['finesse']), ['+3', '−2', '−7']);
    assert.deepEqual(S.pf2StrikeBonuses('+6', ['agile', 'finesse']), ['+6', '+2', '−2']);
    assert.deepEqual(S.pf2StrikeBonuses('', []), []);
  });

  it('splits two kinds of damage, keeps persistent in the text and maps the types onto D&D looks', () => {
    const p = S.pf2StrikePill(strike('Ranged', '[one-action] spark +10 (range 30 feet), Damage 1d8 electricity plus 1d4 persistent fire'));
    assert.deepEqual(p.parts, [{ dmg: '1d8', type: 'lightning' }, { dmg: '1d4 persistent', type: 'fire' }]);
    const ru = S.pf2DamageParts('2d6 звуковой плюс 1d6 продолжительный ментальный');
    assert.deepEqual(ru.parts, [{ dmg: '2d6', type: 'thunder' }, { dmg: '1d6 продолжительный', type: 'psychic' }]);
    assert.equal(S.pf2DamageType('vitality'), 'radiant');
    assert.equal(S.pf2DamageType('пустотой'), 'necrotic');
    assert.equal(S.pf2DamageType('spirit'), '', 'a type with no D&D pair wears no glyph');
    assert.equal(S.pf2DamageType('кровотечение'), '');
  });

  it('keeps an effect-only strike and a strike with no bonus read', () => {
    const p = S.pf2StrikePill(strike('Melee', '[one-action] tendril +9 (agile), Effect Grab'));
    assert.deepEqual(p.parts, []);
    assert.deepEqual(p.effects, ['Grab']);
    assert.equal(S.pf2StrikePill({ kind: 'melee', n: '', t: 'odd text' }).fallback, true);
  });

  it('reads only the strikes of a record, and writes the plain line', () => {
    const sb = { system: 'pf2', secs: { Offense: [strike('Melee', '[one-action] fist +5, Damage 1d4+2 bludgeoning'), { n: 'Rend', t: 'x' }] } };
    assert.equal(S.pf2Strikes(sb).length, 1);
    assert.equal(S.pf2StrikeLine(sb), 'Fist +5/+0/−5 1d4+2');
  });
});
