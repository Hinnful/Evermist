'use strict';
// combatHead.js — the fight table's header: the open fight's name, the field that adds a bestiary monster as an enemy, Clean up N
// and Start fight (initiativeTv.js); and the bestiary suggestions the field and a row's Name field share.

// ⚠ «Clean up N» says its number, so its words go through t(). It shows only while defeated enemies are still in the list.
function _cbHeadShow() {
  const f = _cfOpen(), n = combatToClean(cbState.rows);
  return { title: f ? _cfName(f) : '',
    find: kit.type({ name: 'cb-search', icon: 'plus', ph: 'Add creature', does: { type: 'creature', enter: 'addFirst' } }),
    tools: [n > 0 && kit.press({ kind: 'primary', name: 'cb-clean', icon: 'broom', label: t('Clean up {n}', { n }), title: 'Clean up: move the defeated to the end', act: 'cleanUp' }), initiativeTvPress()] };
}

const cbHeadActs = {
  creature: (at, { value }) => _cbSearch(value),
  // With the list shut (Esc), Enter adds what the open list's first row would have.
  addFirst: (at, { value }) => _cbSearch(value, true),
  cleanUp: () => cbCleanUp(),
  tv: () => initiativeTvSet(!initiativeTvOn()),
};

function cbHeadRefresh() { if (_cbWin) _cbWin.head(); }

function cbCleanUp() {
  if (!combatCleanUp(cbState.rows)) return;
  cbSave();
  cbRender();
}

// ── The search: a bestiary monster, or a new creature by the typed name, added as an enemy above the Defeated line ──

// The open fight's own system's monsters only: a creature of the other system never joins it.
const _cbSearchHits = q => combatSearchBlocks(gsBlocksOf(cbState.blocks, gameSystemOfOpenFight()), q).slice(0, 8);
const _cbSaid = b => ({ label: b.name, key: b.source || '' });

function _cbSearch(typed, addFirst) {
  const q = typed.trim();
  if (!q) { kit.offerShut(); return; }
  const hits = _cbSearchHits(q);
  const pick = i => {
    const r = { id: cbState.nextId++, init: '', name: '', hp: '', ac: '', conds: [], side: 'enemy', sbChanged: false };
    if (hits[i]) combatPickInto(r, hits[i], cbState.rows); else { r.name = q; cbRowBlock(r); }
    const before = cbState.rows.length;
    cbState.rows.splice(combatAddIndex(cbState.rows), 0, r);
    kit.set('cb-search', { value: '' });
    cbSave();
    cbRender();
    cbFightsTitle(); hintsFightRowAdded(before, r.id);
    _cbTable.reveal(r.id);
    kit.keysTo('cb-search');
  };
  if (addFirst) pick(0); else kit.offer('cb-search', 'cb-suggest', { rows: hits.map(_cbSaid).concat({ label: t('New creature'), key: q, fresh: true }), at: 0, pick });
}

// A row's Name field: a pick replaces the row with a fresh copy of the entry, dropping whatever the row held.
function _cbSuggest(field, row) {
  const q = row.name.trim(), hits = q ? _cbSearchHits(q) : [];
  if (!hits.length) { kit.offerShut(); return; }
  // Enter picks only once the DM moves onto one, unless a pick wipes nothing.
  kit.offer(field, 'cb-suggest', { rows: hits.map(_cbSaid), at: combatRowIsFresh(row) ? 0 : -1, pick: i => {
    combatPickInto(row, hits[i], cbState.rows.filter(r => r !== row));
    cbSave();
    bcRefresh(row);
    kit.keysTo('cb-fight');
    cbRender();
  } });
}
