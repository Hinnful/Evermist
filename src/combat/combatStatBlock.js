// combatStatBlock.js — the stat blocks the fight table and the Bestiary keep: an empty one, a new entry, a row's own copy.
// Their pages and the typing on them are src/pages/; combatTracker.js owns saving.

const CB_SECTIONS = ['Traits', 'Actions', 'Bonus actions', 'Reactions', 'Legendary actions', 'Mythic actions', 'Lair actions'];
const CB_ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];

// An empty creature of `system`: a Pathfinder one in the reader's shape, with what the D&D blank adds round it.
function _cbBlank(id, name, system) {
  return gsClean(system) === GS_PF2 ? Object.assign(pf2Blank(), { id, name, source: '', notes: '' }) : gsStamp(combatBlankBlock(id, name), system);
}

// A new monster belongs to the game system picked in Settings.
function cbNewBlock(name) {
  const id = combatNextBlockId(cbState.blocks);
  cbState.blocks[id] = Object.assign(_cbBlank(id, name, gameSystemNow()), { uid: combatMintUid() });
  return cbState.blocks[id];
}

// A row typed by hand gets an empty copy of its own, for this fight only, in the open fight's system.
function cbRowBlock(row) {
  if (!row.sb) row.sb = combatSnapshot(_cbBlank('', combatBaseName(row.name), gameSystemOfOpenFight()));
  return row.sb;
}
