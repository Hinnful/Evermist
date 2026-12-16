'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/combat/difficultyPlan.js');
const { combatBackupData, combatMerge } = require('../src/combat/fightPlan.js');

// The 2024 rules' XP budget per character (SRD 5.2.1, p. 201), Low / Moderate / High, levels 1 to 20.
const TABLE = `50 75 100|100 150 200|150 225 400|250 375 500|500 750 1100|600 1000 1400|750 1300 1700|1000 1700 2100|
  1300 2000 2600|1600 2300 3100|1900 2900 4100|2200 3700 4700|2600 4200 5400|2900 4900 6200|3300 5400 7800|
  3800 6100 9800|4500 7200 11700|5000 8700 14200|5500 10700 17200|6400 13200 22000`.split('|').map(l => l.trim().split(' ').map(Number));

const row = (side, cr, extra) => Object.assign({ side, sb: cr === undefined ? undefined : { name: 'X', cr } }, extra);

describe('the fight difficulty kernel', () => {
  it('holds the 2024 budgets for every level', () => {
    for (let lv = 1; lv <= 20; lv++) {
      const [low, moderate, high] = TABLE[lv - 1];
      assert.deepEqual(D.diffBudgets({ count: 1, level: lv }), { low, moderate, high }, 'level ' + lv);
      assert.deepEqual(D.diffBudgets({ count: 4, level: lv }), { low: low * 4, moderate: moderate * 4, high: high * 4 });
    }
  });

  it('names a total by the smallest budget it fits in, Deadly past High', () => {
    const p = { count: 5, level: 6 };   // 3 000 / 5 000 / 7 000
    assert.equal(D.diffWord(0, p), 'Low');
    assert.equal(D.diffWord(3000, p), 'Low');
    assert.equal(D.diffWord(3001, p), 'Moderate');
    assert.equal(D.diffWord(4100, p), 'Moderate');
    assert.equal(D.diffWord(5000, p), 'Moderate');
    assert.equal(D.diffWord(7000, p), 'High');
    assert.equal(D.diffWord(7001, p), 'Deadly');
  });

  it('gives no word while the party is not set', () => {
    assert.equal(D.diffWord(4100, null), null);
    assert.equal(D.diffWord(4100, { count: 5, level: null }), null);
    assert.equal(D.diffWord(4100, { count: null, level: 6 }), null);
  });

  it('counts every enemy, defeated and cleaned too, never an ally, and nothing for a row with no rating', () => {
    const rows = [row('enemy', '3'), row('enemy', '3', { hp: '-58', cleaned: true }), row('ally', '5'), row('enemy', '1/4'),
      row('enemy', '½ (100 XP)'), row('enemy', ''), row('enemy'), row(undefined, '1')];
    assert.equal(D.diffFightXp(rows), 700 + 700 + 50 + 100 + 200);
    assert.equal(D.diffFightXp([]), 0);
  });

  it('cleans the party: whole numbers in range, empty allowed', () => {
    assert.deepEqual(D.cleanParty({ count: '5', level: '6', at: 12 }), { at: 12, count: 5, level: 6 });
    assert.deepEqual(D.cleanParty({ count: '', level: ' ' }), { at: 0, count: null, level: null });
    assert.deepEqual(D.cleanParty({ count: 0, level: -2 }), { at: 0, count: null, level: null });
    assert.deepEqual(D.cleanParty({ count: 140, level: 25, at: 'x' }), { at: 0, count: 99, level: 20 });
    assert.deepEqual(D.cleanParty({ count: 'five', level: 3.7 }), { at: 0, count: null, level: 3 });
    assert.equal(D.cleanParty(null), null);
    assert.equal(D.cleanParty('5x6'), null);
  });
});

describe('the party in a backup', () => {
  const st = () => ({ rows: [], blocks: {}, nextId: 1, openId: 'fA', fights: [{ id: 'fA', name: 'Ambush' }] });
  it('rides beside the fights and reads back whole', () => {
    const party = { at: 5, count: 5, level: 6 };
    const json = JSON.parse(JSON.stringify(combatBackupData(st(), null, party)));
    assert.deepEqual(D.cleanParty(json.party), party);
    assert.equal(combatMerge(st(), json, () => 'id').fights.length, 1, 'the merge reads the fights as before');
  });
  it('is left out of a payload when there is none, and an old payload without it loads', () => {
    const json = JSON.parse(JSON.stringify(combatBackupData(st(), null, null)));
    assert.equal('party' in json, false);
    assert.equal(D.cleanParty(json.party), null);
    assert.equal(combatMerge(st(), json, () => 'id').fights.length, 1);
  });
});

describe('the Pathfinder threat', () => {
  const pf = (level, extra) => Object.assign({ side: 'enemy', sb: { system: 'pf2', level } }, extra);
  it('gives XP by level against the party, none below -4 and 160 above +4', () => {
    const xp = l => D.pf2RowXp(pf(l), 5);
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(xp), [0, 10, 15, 20, 30, 40, 60, 80, 120, 160, 160]);
    assert.equal(D.pf2RowXp(pf(5, { adj: 'elite' }), 5), 60, 'an elite row counts a level up');
    assert.equal(D.pf2RowXp(pf(5), null), 0);
    assert.equal(D.pf2RowXp({ side: 'enemy' }, 5), 0);
  });

  it('reads the fight of four level-2 characters as Severe at 120', () => {
    const rows = [pf(3), pf(-1), pf(-1), pf(1), pf(9, { side: 'ally' })];
    const party = { count: 4, level: 2 };
    assert.equal(D.pf2FightXp(rows, 2), 120);
    assert.equal(D.pf2ThreatWord(120, party), 'Severe threat');
    rows[0].adj = 'elite';
    assert.equal(D.pf2FightXp(rows, 2), 140);
    assert.equal(D.pf2ThreatWord(140, party), 'Extreme threat');
  });

  it('holds the budgets for four, three and five characters', () => {
    const words = (count, list) => list.map(x => D.pf2ThreatWord(x, { count, level: 1 }));
    assert.deepEqual(words(4, [40, 41, 60, 80, 120, 160, 400]), ['Trivial threat', 'Low threat', 'Low threat', 'Moderate threat', 'Severe threat', 'Extreme threat', 'Extreme threat']);
    assert.deepEqual(words(3, [30, 45, 60, 90, 120, 121]), ['Trivial threat', 'Low threat', 'Moderate threat', 'Severe threat', 'Extreme threat', 'Extreme threat']);
    assert.deepEqual(words(5, [50, 75, 100, 150, 200, 51]), ['Trivial threat', 'Low threat', 'Moderate threat', 'Severe threat', 'Extreme threat', 'Low threat']);
    assert.equal(D.pf2ThreatWord(100, { count: null, level: 2 }), null);
  });
});
