'use strict';

// gameSystemPlan.js — pure kernel for the game system a creature, a fight and the DM's pick belong to: D&D 5e or
// Pathfinder 2e. A Pathfinder record carries `system: 'pf2'`; a D&D one carries no key, so a record saved before
// systems existed, and one the previous release re-saved, reads as D&D. No DOM. Unit-tested; see
// test/gameSystemPlan.test.js.

// The DM's pick, this computer's and synced; the previous release never reads it.
const GAME_SYSTEM_KEY = 'evermist.gameSystem';
const GS_DND = 'dnd';
const GS_PF2 = 'pf2';
// The names stay as written in every language.
const GS_LABELS = { dnd: 'D&D 5e', pf2: 'Pathfinder 2e' };

// Any value but Pathfinder's reads as D&D.
function gsClean(system) { return system === GS_PF2 ? GS_PF2 : GS_DND; }
function gsOf(rec) { return gsClean(rec && typeof rec === 'object' ? rec.system : null); }
function gsLabel(system) { return GS_LABELS[gsClean(system)]; }

// The record itself, stamped: the key added for Pathfinder, taken off for D&D.
function gsStamp(rec, system) {
  if (gsClean(system) === GS_PF2) rec.system = GS_PF2; else delete rec.system;
  return rec;
}

// A fight's system: its own key, else Pathfinder when its creature rows are all Pathfinder. A fight the previous
// release re-saved lost its key; its creatures kept theirs.
function gsFightOf(fight, rows) {
  if (fight && Object.prototype.hasOwnProperty.call(fight, 'system')) return gsOf(fight);
  const copies = (rows || []).map(r => r && r.sb).filter(Boolean);
  return copies.length && copies.every(b => gsOf(b) === GS_PF2) ? GS_PF2 : GS_DND;
}

// The bestiary entries of one system, keyed as the bestiary keys them.
function gsBlocksOf(blocks, system) {
  const want = gsClean(system), out = {};
  for (const [id, b] of Object.entries(blocks || {})) if (b && gsOf(b) === want) out[id] = b;
  return out;
}

// The stored pick: `system` and `at`, the edit's time. Null for what is not a record.
function gsCleanSetting(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const at = Number(raw.at);
  return { at: Number.isFinite(at) && at > 0 ? at : 0, system: gsClean(raw.system) };
}

// Another computer's or a backup's pick wins only when its edit came later.
function gsSettingTakes(mine, theirs) {
  return !!theirs && (theirs.at || 0) > ((mine && mine.at) || 0);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { GAME_SYSTEM_KEY, GS_DND, GS_PF2, GS_LABELS, gsClean, gsOf, gsLabel, gsStamp, gsFightOf, gsBlocksOf,
    gsCleanSetting, gsSettingTakes };
}
