'use strict';

// pf2Conditions.js — pure kernel: Pathfinder 2e's conditions for a fight row, the eleven that carry a value and the
// rest, a chip's text and the value cleaner. A row keeps its keys in `row.conds` as D&D's do and the values beside them
// in `row.condVals`, so the previous release shows the bare condition. No DOM. Unit-tested; see
// test/pf2Conditions.test.js.

// Each under its interface key: D&D's keys share the English words and take other Russian forms. A row stores the
// English name after the colon.
const PF2_COND_KEYS_VALUED = [
  'PF2 condition: Clumsy', 'PF2 condition: Doomed', 'PF2 condition: Drained', 'PF2 condition: Dying',
  'PF2 condition: Enfeebled', 'PF2 condition: Frightened', 'PF2 condition: Sickened', 'PF2 condition: Slowed',
  'PF2 condition: Stunned', 'PF2 condition: Stupefied', 'PF2 condition: Wounded',
];
const PF2_COND_KEYS_PLAIN = [
  'PF2 condition: Blinded', 'PF2 condition: Concealed', 'PF2 condition: Confused', 'PF2 condition: Controlled',
  'PF2 condition: Dazzled', 'PF2 condition: Deafened', 'PF2 condition: Fascinated', 'PF2 condition: Fatigued',
  'PF2 condition: Fleeing', 'PF2 condition: Grabbed', 'PF2 condition: Hidden', 'PF2 condition: Immobilized',
  'PF2 condition: Invisible', 'PF2 condition: Off-Guard', 'PF2 condition: Paralyzed',
  'PF2 condition: Persistent Damage', 'PF2 condition: Petrified', 'PF2 condition: Prone', 'PF2 condition: Quickened',
  'PF2 condition: Restrained', 'PF2 condition: Unconscious', 'PF2 condition: Undetected',
];
const _pf2Bare = k => k.replace(/^PF2 condition: /, '');
const PF2_COND_VALUED = PF2_COND_KEYS_VALUED.map(_pf2Bare);
const PF2_COND_PLAIN = PF2_COND_KEYS_PLAIN.map(_pf2Bare);
const PF2_COND_KEY = Object.fromEntries(PF2_COND_KEYS_VALUED.concat(PF2_COND_KEYS_PLAIN).map(k => [_pf2Bare(k), k]));
const PF2_COND_MAX = 4;

function pf2IsValued(c) { return PF2_COND_VALUED.includes(c); }

// A value from 1 to 4, or null for none.
function pf2CondValue(v) {
  const n = parseInt(v, 10);
  return Number.isNaN(n) || n < 1 ? null : Math.min(PF2_COND_MAX, n);
}

// A row's values kept only for its valued conditions that are ticked.
function pf2CleanCondVals(conds, vals) {
  const out = {};
  if (!vals || typeof vals !== 'object') return out;
  for (const c of conds || []) if (pf2IsValued(c) && pf2CondValue(vals[c]) !== null) out[c] = pf2CondValue(vals[c]);
  return out;
}

// A tick: a valued condition starts at 1; an untick drops the condition and its value.
function pf2ToggleCond(row, c) {
  const vals = Object.assign({}, row.condVals);
  if (row.conds.includes(c)) { row.conds = row.conds.filter(x => x !== c); delete vals[c]; } else {
    row.conds = row.conds.concat(c);
    if (pf2IsValued(c)) vals[c] = 1;
  }
  _pf2SetVals(row, vals);
}

function pf2SetCondValue(row, c, v) {
  if (!row.conds.includes(c) || !pf2IsValued(c) || pf2CondValue(v) === null) return;
  _pf2SetVals(row, Object.assign({}, row.condVals, { [c]: pf2CondValue(v) }));
}

function _pf2SetVals(row, vals) {
  const clean = pf2CleanCondVals(row.conds, vals);
  if (Object.keys(clean).length) row.condVals = clean; else delete row.condVals;
}

// A chip's words: the name in the interface language (`name` maps a key to it), and the value after it.
function pf2CondText(c, vals, name) {
  // A valued condition ticked without a number (from D&D's list) counts as 1.
  const v = pf2IsValued(c) && vals ? pf2CondValue(vals[c]) || 1 : null;
  return _pf2Bare(name(PF2_COND_KEY[c] || c)) + (v ? ' ' + v : '');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PF2_COND_VALUED, PF2_COND_PLAIN, PF2_COND_MAX, pf2IsValued, pf2CondValue, pf2CleanCondVals,
    pf2ToggleCond, pf2SetCondValue, pf2CondText };
}
