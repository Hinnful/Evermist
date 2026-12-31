'use strict';
// combatRows.js — what the fight table's rows say: each row's cells, conditions in the Name cell, the row's menu and the folded
// Defeated line. combatTracker.js owns saving and what typing does; a picked row's actions are combatFooter.js's.

let _cbFoldOpen = false;   // the Defeated line, folded at every start
const CB_CONDITIONS = ['Blinded', 'Charmed', 'Deafened', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible',
  'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious', 'Concentrating'];

const _cbRow = key => cbState.rows.find(x => x.id === Number(key));

// The first condition as a chip, the rest as "+N"; hovering either lists them all. A Pathfinder fight names its own
// conditions with their values (pf2Conditions.js).
function _cbCondChips(r) {
  if (!r.conds.length) return [];
  const pf2 = gameSystemOfOpenFight() === GS_PF2, name = c => pf2 ? pf2CondText(c, r.condVals || {}, t) : t(c), at = r.id;
  const title = r.conds.map(name).join(', '), first = r.conds[0];
  return [{ act: 'cond', at, title, label: pf2 ? name(first) : first, own: pf2, means: [pf2 ? pf2CondText(first, null, t) : t(first), first] },
    ...(r.conds.length > 1 ? [{ act: 'conds', at, title, more: true, label: '+' + (r.conds.length - 1), own: true }] : [])];
}

// The DM's own line once written, else what the stat block's actions or a Pathfinder creature's strikes read as.
// `view` is the copy as the row shows it, elite or weak.
const _cbAtkCell = (sb, view) => ({ key: 'atk', title: 'Double-click to write your own line',
  ...(sb.quick !== undefined ? { line: sb.quick } : { pills: (gsOf(sb) === GS_PF2 ? pf2Strikes(view) : combatAttacks(sb)).map(cbAttackPill) }) });

// A hazard's hardness (pf2Hazard.js) as a shield at the Name cell's right edge. Hardness is shown, never subtracted.
function _cbHardness(sb) {
  const n = sb && sb.kind === 'hazard' && combatFirstNum(sb.hardness);
  return n ? { icon: 'shield', label: String(n), title: t('Hardness {n}: each hit loses {n} damage', { n }) } : null;
}

// The two enemies with no damage yet whose HP cells show what to type there.
const _cbSamples = () => cbState.rows.filter(r => r.side !== 'ally' && !String(r.hp || '').trim() && combatFirstNum(cbRowBlock(r).hp)).slice(0, 2);

function _cbRowFacts(r, samples) {
  const sb = cbRowBlock(r), view = combatRowView(r), max = combatFirstNum(view.hp), ac = combatFirstNum(view.ac), sample = samples.includes(r), hits = combatHpHits(r.hp);
  // A complex hazard rolls its Stealth with no AC or HP to show.
  const hp = combatRowHpState(max, r.hp), hint = max || ac || (sb && sb.kind === 'hazard') ? combatInitMod(view) : '';
  return { key: r.id, side: r.side === 'ally' ? 'ally' : 'enemy', level: combatIsDown(r) ? 'dead' : hp.bloodied ? 'low' : null, open: r.id === bcRowId(), picked: r.id === cbPickedId(),
    struck: _cbHpHeld && _cbHpHeld.id === r.id ? _cbHpHeld.struck : combatIsDefeated(r), away: !!r.cleaned, cells: [
      { key: 'init', kind: 'raised', centre: true, number: true, value: r.init, ph: hint },
      { key: 'name', value: r.name, ph: 'Name', things: _cbCondChips(r), add: { act: 'addCond', at: r.id, title: 'Add condition' }, mark: _cbHardness(sb) },
      { key: 'hp', value: r.hp, sample, ph: sample ? t(samples[0] === r ? '-12 damage' : '+5 healing') : undefined, shorter: hits.slice(1).map((_, i) => combatHpTail(r.hp, hits.length - 1 - i)),
        calc: { from: max ? [max, 'Max HP, from the stat block'] : null, total: hp.value === null ? '' : Number.isNaN(hp.value) ? '?' : String(hp.value) } },
      { key: 'ac', centre: true, number: true, strong: !!ac, value: r.adj && !r.acOwn ? ac : r.ac || ac || '' },
      _cbAtkCell(sb, view)] };
}

// Live rows in their order, then the Defeated line with the cleaned rows, folded until the DM opens it.
function _cbRowsShow() {
  const samples = _cbSamples(), { live, gone } = combatRenderOrder(cbState.rows), facts = r => _cbRowFacts(r, samples);
  return { none: !cbState.rows.length && kit.empty({ kind: 'lined', say: 'No creatures yet.' }), rows: live.map(facts),
    away: gone.length ? { label: t('Defeated'), count: gone.length, open: _cbFoldOpen, rows: _cbFoldOpen ? gone.map(facts) : [] } : null };
}

// A cell being typed in is saved and left before the rows are drawn anew.
function cbRender() {
  if (!_cbWin) return;
  if (_cbTable.typing()) kit.keysTo('cb-fight');
  _cbDraw();
}

function _cbDraw() {
  if (combatReviveRows(cbState.rows)) cbSaveSoon();
  _cbTable.draw();
  cbSortRefresh(); cbHeadRefresh(); cbFootRefresh();
}

function cbToggleFold() {
  _cbFoldOpen = !_cbFoldOpen;
  cbRender();
}

// ── Menus ────────────────────────────────────────────────────────────────────

function _cbRowItems(r) {
  return [
    { label: 'Open stat block', run: () => bcOpen(r) },
    { label: 'Duplicate', key: 'Ctrl+D', run: () => _cbDuplicateRow(r) },
    { label: r.side === 'ally' ? 'Make enemy' : 'Make ally', run: () => _cbSwitchSide(r) },
    { label: 'Conditions', sub: true, run: at => _cbCondMenu(r, at) },
    ...(combatIsCleaned(r) ? [{ label: 'Return to fight', run: () => { combatReturnRow(r); cbSave(); cbRender(); } }] : []),
    { sep: true },
    ..._cbTableItems(),
    { sep: true },
    { label: 'Delete', key: 'Del', danger: true, run: () => _cbRemoveRow(r) },
  ];
}

// What the header does, and the two adds, from anywhere in the table.
function _cbTableItems() {
  return [
    ...(combatToClean(cbState.rows) ? [{ label: 'Clean up', run: cbCleanUp }] : []),
    { label: 'Sort', run: cbSortRows },
    { label: initiativeTvOn() ? 'End fight' : 'Start fight', run: () => initiativeTvSet(!initiativeTvOn()) },
    { sep: true },
    { label: 'Add enemy', run: () => _cbAddRow('enemy') }, { label: 'Add ally', run: () => _cbAddRow('ally') },
  ];
}

// Where a creature's row stands on the screen, or null while it is not drawn.
function cbRowBox(id) { return _cbTable.box(id); }

// Today's checklist, from a chip, the add-condition + or the row's menu; the chips follow each tick in place.
function _cbCondMenu(r, at) {
  const changed = () => { _cbTable.row(r.id); cbSave(); };
  if (gameSystemOfOpenFight() === GS_PF2) { _cbPf2CondMenu(r, at, changed); return; }
  kit.editMenu(CB_CONDITIONS.map(c => ({
    label: c,
    checked: () => r.conds.includes(c),
    run() {
      r.conds = r.conds.includes(c) ? r.conds.filter(x => x !== c) : r.conds.concat(c);
      changed();
    },
  })), at);
}

// Pathfinder's checklist: a search on top, the conditions with a value then those without, a ticked valued row with
// its 1-4 well. It stays open for several picks, as the D&D one does.
function _cbPf2CondMenu(r, at, changed) {
  const name = c => pf2CondText(c, null, t), byName = list => list.slice().sort((a, b) => name(a).localeCompare(name(b), I18N_LANG));
  const row = c => { const on = r.conds.includes(c); return { value: c, label: name(c), on, grade: on && pf2IsValued(c) ? pf2CondValue((r.condVals || {})[c]) || 1 : null }; };
  const group = (title, conds) => ({ title: t(title), rows: byName(conds).map(row) });
  // A condition ticked from D&D's list before this fight was Pathfinder's keeps a row of its own, so it can be unticked.
  const other = () => r.conds.filter(c => !PF2_COND_VALUED.includes(c) && !PF2_COND_PLAIN.includes(c));
  kit.gradesMenu(at, { find: t('Find a condition'), grades: PF2_COND_MAX,
    groups: () => [group('With a value', PF2_COND_VALUED), group('Without a value', PF2_COND_PLAIN), group('Other', other())],
    toggle: c => { pf2ToggleCond(r, c); changed(); }, grade: (c, n) => { pf2SetCondValue(r, c, n); changed(); } });
}
