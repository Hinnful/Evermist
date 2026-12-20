'use strict';
// gameSystem.js — the game system the DM picked in Settings › Campaign (`evermist.gameSystem`, gameSystemPlan.js): the
// well, the pick kept, carried by a backup and sync like the party, and what a pick redraws at once: the Bestiary, the
// fight column and table, the effect names. Maps, fog, weather, time of day, music and pictures never follow it.

let _gsPick = null;   // evermist.gameSystem, cleaned; null until the DM picks
let _gsLoaded = false;   // read on first use: the effect row asks before the fight table's init

function gameSystemNow() {
  if (!_gsLoaded) _gsRead();
  return _gsPick ? _gsPick.system : GS_DND;
}

// The open fight's system, which its Add creature field and its rows' suggestions follow.
function gameSystemOfOpenFight() {
  const f = cbState.fights.find(x => x.id === cbState.openId);
  return gsOf(f);
}

function _gsRead() {
  _gsLoaded = true;
  try { _gsPick = gsCleanSetting(JSON.parse(localStorage.getItem(GAME_SYSTEM_KEY) || 'null')); } catch (_) { _gsPick = null; }
}

function _gsStore() {
  try { localStorage.setItem(GAME_SYSTEM_KEY, JSON.stringify(_gsPick)); } catch (err) { console.error('Saving the game system failed:', err); }
}

function _gsPaint() {
  const well = document.getElementById('sm-system');
  if (!well) return;
  const now = gameSystemNow();
  well.querySelectorAll('.cp-segtab').forEach(b => b.classList.toggle('active', b.dataset.system === now));
}

// Everything that shows the system takes the new one: the untouched lone fight of a fresh install too.
function _gsApplied() {
  _gsPaint();
  if (typeof cbState !== 'undefined' && cbState && combatLoneSystem(cbState, gameSystemNow())) cbSave();
  if (typeof bestiaryGameSystem === 'function') bestiaryGameSystem();
  if (typeof spellBookGameSystem === 'function') spellBookGameSystem();
  if (typeof cbFightsTitle === 'function' && document.getElementById('cf-list')) cbFightsTitle();
  if (typeof cbFootRefresh === 'function') cbFootRefresh();
  if (typeof refreshMaterialButton === 'function') refreshMaterialButton();
  if (typeof drawCursor === 'function') drawCursor();
}

function gameSystemSet(system) {
  const s = gsClean(system);
  if (s === gameSystemNow() && _gsPick) return;
  _gsPick = { at: Date.now(), system: s };
  _gsStore();
  syncNoteLocal(GAME_SYSTEM_KEY);
  _gsApplied();
}

// What a backup carries: the pick once the DM made one.
function gameSystemBackup() { gameSystemNow(); return _gsPick; }

// A backup's or another computer's pick, taken when its edit is the later one.
function gameSystemAdopt(raw) {
  const theirs = gsCleanSetting(raw);
  gameSystemNow();
  if (!gsSettingTakes(_gsPick, theirs)) return;
  _gsPick = theirs;
  _gsStore();
  _gsApplied();
}

function initGameSystem() {
  _gsRead();
  const well = document.getElementById('sm-system');
  if (well) {
    well.addEventListener('click', e => {
      const b = e.target.closest('.cp-segtab');
      if (b) gameSystemSet(b.dataset.system);
    });
  }
  _gsPaint();
}
