'use strict';

// difficultyPlan.js — pure kernel for a fight's difficulty: the 2024 rules' XP budget per character, the enemies' XP
// from a fight's rows, the word for that total against the party, and the party record's cleaner. No DOM.
// Unit-tested; see test/difficultyPlan.test.js.

// One party for every fight, this computer's and synced; the previous release never reads it.
const PARTY_KEY = 'evermist.party';

// Low, Moderate and High per character, for levels 1 to 20 (2024 rules, SRD 5.2.1).
const DIFF_BUDGETS = [[50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000]];
const DIFF_WORDS = ['Low', 'Moderate', 'High', 'Deadly'];

function _dpBestiary() {
  return typeof bsCr === 'function' ? { bsCr, bsCrTable } : require('./bestiaryPlan.js');
}

// A row's XP from its copy's challenge rating; a row with no stat block or no rating gives none.
function diffRowXp(row) {
  if (!row || !row.sb) return 0;
  const bp = _dpBestiary(), cr = bp.bsCrTable(bp.bsCr(row.sb));
  return cr ? cr.xp : 0;
}

// Every enemy counts, defeated and cleaned ones included; allies never do.
function diffFightXp(rows) {
  return (rows || []).reduce((sum, r) => sum + (r && r.side !== 'ally' ? diffRowXp(r) : 0), 0);
}

// The party's three budgets, or null while either number is missing.
function diffBudgets(party) {
  if (!party || !party.count || !party.level) return null;
  const [low, moderate, high] = DIFF_BUDGETS[party.level - 1].map(x => x * party.count);
  return { low, moderate, high };
}

// The word for a total: the smallest budget it fits in, as the rules spend a budget without going over; past the
// High budget, Deadly. Null with no party.
function diffWord(xp, party) {
  const b = diffBudgets(party);
  if (!b) return null;
  return DIFF_WORDS[xp <= b.low ? 0 : xp <= b.moderate ? 1 : xp <= b.high ? 2 : 3];
}

// A whole number in range, or null for an empty or unreadable one; past either end it stops there.
function _dpNum(v, max) {
  const n = parseInt(String(v == null ? '' : v).trim(), 10);
  return Number.isNaN(n) || n < 1 ? null : Math.min(max, n);
}

// The stored party: how many characters (1-99) and their level (1-20), each may be empty; `at` is the edit's time.
function cleanParty(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const at = Number(raw.at);
  return { at: Number.isFinite(at) && at > 0 ? at : 0, count: _dpNum(raw.count, 99), level: _dpNum(raw.level, 20) };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PARTY_KEY, DIFF_BUDGETS, DIFF_WORDS, diffRowXp, diffFightXp, diffBudgets, diffWord, cleanParty };
}
