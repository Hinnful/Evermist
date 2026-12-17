'use strict';

// difficultyPlan.js — pure kernel for a fight's difficulty: the 2024 rules' XP budget per character, the enemies' XP
// from a fight's rows, the word for that total against the party, Pathfinder 2e's threat the same way, and the party
// record's cleaner. No DOM.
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

// ── Pathfinder 2e: XP per enemy by its level against the party's, and the threat budget for the party's size ──

// XP for a creature from 4 levels under the party to 4 over; further under it gives none, further over stays 160.
const PF2_THREAT_XP = [10, 15, 20, 30, 40, 60, 80, 120, 160];
// Trivial, Low, Moderate, Severe and Extreme for four characters, and what each character more or fewer adds.
const PF2_THREAT_BUDGET = [40, 60, 80, 120, 160];
const PF2_THREAT_STEP = [10, 15, 20, 30, 40];
const PF2_THREAT_WORDS = ['Trivial threat', 'Low threat', 'Moderate threat', 'Severe threat', 'Extreme threat'];

function _dpAdjust() {
  return typeof pf2AdjLevel === 'function' ? { pf2AdjLevel } : require('./pf2Adjust.js');
}

// A simple hazard's XP (GM Core), by its level against the party's from 4 under to 4 over.
const PF2_SIMPLE_HAZARD_XP = [2, 3, 4, 6, 8, 12, 16, 24, 32];

// A Pathfinder row's XP from its level, elite or weak as the row is; a row with no stat block or level gives none.
// A complex hazard counts as a creature of its level, a simple one by its own row.
function pf2RowXp(row, partyLevel) {
  if (!row || !row.sb || !Number.isInteger(row.sb.level) || !partyLevel) return 0;
  const simple = row.sb.kind === 'hazard' && !row.sb.complex;
  const diff = (simple ? row.sb.level : _dpAdjust().pf2AdjLevel(row.sb.level, row.adj)) - partyLevel;
  return diff < -4 ? 0 : (simple ? PF2_SIMPLE_HAZARD_XP : PF2_THREAT_XP)[Math.min(4, diff) + 4];
}

// Every enemy counts, defeated and cleaned ones included; allies never do.
function pf2FightXp(rows, partyLevel) {
  return (rows || []).reduce((sum, r) => sum + (r && r.side !== 'ally' ? pf2RowXp(r, partyLevel) : 0), 0);
}

// The word for a total: the smallest budget it fits in, past Extreme still Extreme. Null without both numbers.
function pf2ThreatWord(xp, party) {
  if (!party || !party.count || !party.level) return null;
  const i = PF2_THREAT_BUDGET.findIndex((b, k) => xp <= b + PF2_THREAT_STEP[k] * (party.count - 4));
  return PF2_THREAT_WORDS[i < 0 ? 4 : i];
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
  module.exports = { PARTY_KEY, DIFF_BUDGETS, DIFF_WORDS, diffRowXp, diffFightXp, diffBudgets, diffWord, cleanParty,
    PF2_THREAT_XP, PF2_SIMPLE_HAZARD_XP, PF2_THREAT_BUDGET, PF2_THREAT_STEP, PF2_THREAT_WORDS, pf2RowXp, pf2FightXp, pf2ThreatWord };
}
