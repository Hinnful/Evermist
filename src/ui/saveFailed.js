'use strict';
// saveFailed.js — a write of the DM's data that failed, told once a launch a kind.

const _SF_KINDS = {
  campaignNotes: 'The campaign notes could not be saved', placeNotes: 'The place notes could not be saved',
  roadNotes: 'The road notes could not be saved', places: 'The places could not be saved', roads: 'The roads could not be saved',
  party: 'The party marker could not be saved', entries: 'The factions and lore could not be saved',
  groupUids: 'The links to groups could not be saved', maps: 'Your maps could not be saved', notesOrder: 'The order in Notes could not be saved',
  groups: 'The order of the groups could not be saved', music: 'Music could not be saved', sounds: 'Sounds could not be saved',
  fights: 'The order of the fights could not be saved', pictures: 'Pictures could not be saved', backdrop: 'The background picture could not be saved',
  fight: 'The fight and the Bestiary could not be saved', partySize: 'The party\'s size and level could not be saved',
  gameSystem: 'The game system could not be saved', spells: 'The spells could not be saved', articles: 'The articles could not be saved',
  trash: 'The Trash could not be saved', spellsGone: 'The deleted spells could not be saved', spent: 'The spent spell slots could not be saved',
};
const _sfTold = new Set();

// Every write of the DM's data that fails ends here, told once per launch per kind: a full disk fails on every
// keystroke. What was typed stays on screen, and the next save writes it. A viewing setting (a window's place) fails
// quietly. Always false, for `return`.
function uiSaveFailed(kind, err) {
  console.warn('Saving ' + kind + ' failed:', err);
  if (!_sfTold.has(kind)) {
    kit.failed(_SF_KINDS[kind], err, 'Evermist could not write to disk, so your last changes will be gone after a restart. Freeing disk space usually clears it.');
  }
  _sfTold.add(kind);
  return false;
}
