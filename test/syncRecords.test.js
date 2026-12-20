'use strict';
// The synced record registry (syncMerge.records): a key sync hashes is a key it sends and takes, and none is half there.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const L = require('../src/ui/libraryPlan.js');
const O = require('../src/notes/notesOrderPlan.js');

// The owning modules' keys; those whose module is DOM-bound are named here as their files hold them.
const KEYS = {
  CB_KEY: 'evermist.combat', CB_FIGHTS_KEY: 'evermist.combatFights', NOTES_ENTRIES_KEY: 'evermist.notesEntries',
  NOTES_CAMPAIGN_KEY: 'evermist.campaignNotes', NOTES_CAMPAIGN_AT_KEY: 'evermist.campaignNotesAt', MT_KEY: 'evermist.moduleText',
  LIB_MUSIC_KEY: L.LIB_MUSIC_KEY, LIB_SOUNDS_KEY: L.LIB_SOUNDS_KEY, LIB_PICTURES_KEY: L.LIB_PICTURES_KEY, LIB_FIGHTS_KEY: L.LIB_FIGHTS_KEY, NOTES_ORDER_KEY: O.NOTES_ORDER_KEY, PARTY_KEY: 'evermist.party', GAME_SYSTEM_KEY: 'evermist.gameSystem',
  NOTES_PLACES_KEY: 'evermist.placeNotes', NOTES_ROADS_KEY: 'evermist.roadNotes', WM_SHAPES_KEY: 'evermist.placeShapes',
  WR_KEY: 'evermist.worldRoads', WPT_KEY: 'evermist.worldParty', MX_GROUP_UIDS_KEY: 'evermist.groupUids',
  WM_GONE_KEY: 'evermist.gonePlaces', WR_GONE_KEY: 'evermist.goneRoads', GA_GONE_KEY: 'evermist.gonePictures', SPELLS_GONE_KEY: 'evermist.spellsGone',
};

function load() {
  const src = ['src/scenes/syncIndex.js', 'src/scenes/syncMerge.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n;\n');
  const ctx = vm.createContext({ ...KEYS, console, Promise, Date, JSON, Object, Array, Set, Map, Math, Error, performance });
  return vm.runInContext(src + '\n;({ syncIndex, syncMerge });', ctx);
}

describe('the synced record registry', () => {
  const { syncMerge } = load();
  const rows = syncMerge.records(), parts = syncMerge.campaignParts();

  it('gives every registered key a text and an adopt', () => {
    assert.ok(rows.length > 0);
    for (const r of rows) {
      assert.equal(typeof r.key, 'string', 'a row with no key');
      assert.ok(r.key.startsWith('evermist.'), r.key + ' is not a stored key');
      assert.equal(typeof r.text, 'function', r.key + ' has no text');
      assert.equal(typeof r.adopt, 'function', r.key + ' has no adopt');
    }
  });

  it('registers each key once, and never both as its own record and as a part of the Campaign', () => {
    const keys = rows.map(r => r.key);
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(new Set(parts).size, parts.length);
    for (const k of parts) assert.ok(!keys.includes(k), k + ' is both its own record and a Campaign part');
  });

  it('applies every key it hashes and sends, and nothing it does not', () => {
    for (const r of rows) assert.ok(syncMerge.supported('local:' + r.key), r.key + ' is hashed but not taken');
    for (const k of parts) assert.equal(syncMerge.supported('local:' + k), false, k + ' travels in the campaign record');
    assert.equal(syncMerge.supported('local:evermist.notAKey'), false);
    for (const k of ['scene:a', 'pic:p', 'campaign', 'backdrop', 'spells']) assert.ok(syncMerge.supported(k), k);
  });
});
