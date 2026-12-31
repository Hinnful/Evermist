'use strict';
// combatFooter.js — the bar under the fight table. At rest it shows the open fight's difficulty for the party, or a
// Pathfinder fight's threat (difficultyPlan.js), and the party's two fields, kept in `evermist.party` for every fight;
// with a row picked it shows that creature's name and its actions. A click in a row picks it; a click outside the
// rows or Esc in the table puts it back.

let _cbPick = null;    // the picked row's id
let _cbParty = null;   // evermist.party, cleaned
let _cbPartyTyped = null;   // { key, text } of the party's field being typed in

function cbPickedId() { return _cbPick; }
function _cbPickedRow() { return _cbPick === null ? null : cbState.rows.find(r => r.id === _cbPick) || null; }

// ── The party ────────────────────────────────────────────────────────────────

function _cbPartyLoad() {
  try { _cbParty = cleanParty(JSON.parse(localStorage.getItem(PARTY_KEY) || 'null')); } catch (_) { _cbParty = null; }
}

function _cbPartySave(count, level) {
  _cbPartyStore(cleanParty({ count, level, at: Date.now() }));
  syncNoteLocal(PARTY_KEY);
}

function _cbPartyStore(party) {
  _cbParty = party;
  try { localStorage.setItem(PARTY_KEY, JSON.stringify(party)); } catch (err) { uiSaveFailed('partySize', err); }
}

// What a backup carries, null before the DM typed a party.
function cbPartyBackup() { return _cbParty && (_cbParty.count || _cbParty.level) ? _cbParty : null; }

// A backup's or another computer's party, taken when its edit is the later one.
function cbPartyAdopt(raw) {
  const theirs = cleanParty(raw);
  if (!theirs || (_cbParty && theirs.at <= _cbParty.at)) return;
  _cbPartyStore(theirs);
  _cbPartyTyped = null;
  cbFootRefresh();
}

// «Party [5] characters, level [6]» in the interface language's own order. A field shows the stored number, unless the DM is typing in it.
function _cbPartyAsks() {
  const tip = { count: t('How many characters are in the party'), level: t('The characters\' level') };
  const value = k => (_cbPartyTyped && _cbPartyTyped.key === k ? _cbPartyTyped.text : _cbParty && _cbParty[k] ? String(_cbParty[k]) : '');
  return t('Party {count} characters, level {level}').split(/(\{count\}|\{level\})/).map(p => {
    const k = p.slice(1, -1);
    return tip[k] ? kit.type({ number: true, title: tip[k], at: k, value: value(k), does: { type: 'partyTyped' }, act: 'partyLeft' }) : p.trim();
  }).filter(Boolean);
}

// ── The bar ──────────────────────────────────────────────────────────────────

function _cbFootShow() {
  const r = _cbPickedRow(), ally = r && r.side === 'ally';
  return { rest: { name: 'cb-fxp', words: _cbXpWords(), asks: _cbPartyAsks() }, pickedName: 'cb-fpick',
    picked: r && { side: ally ? 'ally' : 'enemy', label: r.name || t('Name'),
      wells: [{ act: 'side', value: ally ? 'ally' : 'enemy', items: ['enemy', 'ally'].map(s => ({ value: s, side: s, label: t(s === 'ally' ? 'Ally' : 'Enemy') })) }].concat(_cbAdjWell(r)),
      acts: [{ icon: 'beast', label: t('Stats'), act: 'stats' }, { icon: 'dup', label: t('Clone'), act: 'clone' }, { danger: true, icon: 'trash', label: t('Delete'), act: 'remove' }] } };
}

// A Pathfinder enemy with a stat block: Weak, Normal or Elite (pf2Adjust.js). Weak is greyed below level 1. A hazard
// has no versions.
const CB_ADJ = [['weak', 'PF2 version: Weak'], ['normal', 'PF2 version: Normal'], ['elite', 'PF2 version: Elite']];
function _cbAdjWell(r) {
  if (r.side === 'ally' || !r.sb || gsOf(r.sb) !== GS_PF2 || !Number.isInteger(r.sb.level) || r.sb.kind === 'hazard') return [];
  const weak = pf2CanWeaken(r.sb);
  return [{ act: 'version', value: r.adj || 'normal', items: CB_ADJ.map(([k, key]) => ({ value: k, label: t(key).replace(/^PF2 version: /, ''),
    disabled: k === 'weak' && !weak && 'A creature of level 0 or lower has no weak version' })) }];
}

// The row's version, its name's prefix with it; the stored copy keeps the creature's own numbers.
function _cbSetAdj(r, to) {
  const from = r.adj || null, next = to === 'normal' ? null : to;
  if (from === next || (next === 'weak' && !pf2CanWeaken(r.sb))) return;
  const fmt = (a, name) => t(a === 'elite' ? 'Elite {name}' : 'Weak {name}', { name });
  r.name = pf2AdjName(r.name, from, next, fmt);
  if (next) r.adj = next; else delete r.adj;
  cbSave();
  cbRender();
  bcRefresh(r);
}

// The bar at rest: D&D's difficulty, or Pathfinder's threat against the party's level.
function _cbXpWords() {
  const pf2 = gameSystemOfOpenFight() === GS_PF2, level = _cbParty && _cbParty.level;
  if (pf2 && !level) return [];
  const xp = pf2 ? pf2FightXp(cbState.rows, level) : diffFightXp(cbState.rows);
  const word = pf2 ? pf2ThreatWord(xp, _cbParty) : diffWord(xp, _cbParty);
  return [word && t(word), t('{xp} XP', { xp: xp.toLocaleString(I18N_LANG) })];
}

// Called on every redraw of the rows and on a fight switch: the open fight's XP, or the picked row's actions.
function cbFootRefresh() {
  if (!_cbWin) return;
  if (!_cbPickedRow()) _cbPick = null;
  _cbWin.foot();
}

function cbPickRow(id) {
  const was = _cbPick;
  _cbPick = id;
  for (const key of [was, id]) if (key !== null) _cbTable.row(key);
  cbFootRefresh();
}

const _cbOnPicked = act => at => { const r = _cbPickedRow(); if (r) act(r, at); };
const cbFootActs = {
  side: _cbOnPicked((r, side) => { if (side !== (r.side === 'ally' ? 'ally' : 'enemy')) _cbSwitchSide(r); }),
  version: _cbOnPicked((r, to) => _cbSetAdj(r, to)),
  stats: _cbOnPicked(r => bcOpen(r)),
  clone: _cbOnPicked(r => _cbDuplicateRow(r)),
  remove: _cbOnPicked(r => { cbPickRow(null); _cbRemoveRow(r); }),
  partyTyped(key, { value }) {
    _cbPartyTyped = { key, text: value };
    const now = k => (k === key ? value : _cbParty && _cbParty[k] ? String(_cbParty[k]) : '');
    _cbPartySave(now('count'), now('level'));
    cbFootRefresh();
  },
  partyLeft() { _cbPartyTyped = null; cbFootRefresh(); },
};
