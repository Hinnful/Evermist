'use strict';
// combatRows.js — the fight table's rows: each row's cells, conditions in the Name cell, the row's menu and the folded
// Defeated line. combatTracker.js owns saving and the table's wiring; a picked row's actions are combatFooter.js's.

let _cbFoldOpen = false;   // the Defeated line, folded at every start
const CB_CONDITIONS = ['Blinded', 'Charmed', 'Deafened', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible',
  'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious', 'Concentrating'];

function _cbRowOf(el) {
  const r = el.closest('.cb-row');
  return r && cbState.rows.find(x => x.id === Number(r.dataset.id));
}

// The total after its = sign, an icon: empty while the line holds no sum.
function _cbSumHtml(v) { return v === null ? '' : uiIcon('equals') + '<span>' + (Number.isNaN(v) ? '?' : String(v)) + '</span>'; }

// The first condition as a chip, the rest as "+N"; hovering either lists them all. A Pathfinder fight names its own
// conditions with their values (pf2Conditions.js).
function _cbCondChips(r) {
  if (!r.conds.length) return '';
  const pf2 = gameSystemOfOpenFight() === GS_PF2, name = c => pf2 ? pf2CondText(c, r.condVals || {}, t) : t(c);
  const all = r.conds.map(name).join(', ');
  return uiThingHtml({ kind: 'warn', clip: true, cls: 'cb-chip', title: all, inner: _uiEsc(pf2 ? name(r.conds[0]) : r.conds[0]),
    attrs: { 'data-cond': true, 'data-no-i18n': pf2, 'data-rule-name': (pf2 ? pf2CondText(r.conds[0], null, t) : t(r.conds[0])) + '|' + r.conds[0] } }) + (r.conds.length > 1
    ? uiThingHtml({ clip: true, cls: 'cb-chip more', title: all, inner: '+' + (r.conds.length - 1), attrs: { 'data-cond': true, 'data-no-i18n': true } }) : '');
}

function _cbHpClass(r, hp) { return combatIsDown(r) ? 'dead' : hp.bloodied ? 'low' : ''; }

// The DM's own line once written, else what the stat block's actions or a Pathfinder creature's strikes read as.
// `view` is the copy as the row shows it, elite or weak.
function _cbAtkCell(sb, view) {
  if (sb.quick !== undefined) return `<span class="cb-atk" data-no-i18n>${_uiEsc(sb.quick)}</span>`;
  return uiPillsHtml((gsOf(sb) === GS_PF2 ? pf2Strikes(view) : combatAttacks(sb)).map(cbAttackPill).join(''), { cls: 'cb-atk', attrs: { 'data-no-i18n': true } });
}

// A hazard's hardness (pf2Hazard.js) as a shield at the Name cell's right edge; the add-condition square stands left of
// it inside its box, so the two never meet. Hardness is shown, never subtracted.
function _cbAddCond(sb) {
  const add = uiThingHtml({ tag: 'button', kind: 'add', peek: true, cls: 'cb-addcond', title: 'Add condition', icon: uiIcon('plus', 12), attrs: { 'data-b': 'cond' } });
  const n = sb && sb.kind === 'hazard' && combatFirstNum(sb.hardness);
  return n ? `<span class="cb-hard">${add}${uiThingHtml({ cls: 'cb-chip', title: t('Hardness {n}: each hit loses {n} damage', { n }),
    icon: uiIcon('shield', 12), label: String(n), attrs: { 'data-no-i18n': true } })}</span>` : add;
}

function _cbRowHtml(r, shown, ex) {
  const sb = cbRowBlock(r), view = combatRowView(r), max = combatFirstNum(view.hp), ac = combatFirstNum(view.ac);
  // A complex hazard rolls its Stealth with no AC or HP to show.
  const hp = combatRowHpState(max, r.hp), hint = max || ac || (sb && sb.kind === 'hazard') ? combatInitMod(view) : '';
  const cls = ['cb-row', 'side-' + (r.side === 'ally' ? 'ally' : 'enemy'), _cbHpClass(r, hp), r.id === shown ? 'shown' : '', r.id === cbPickedId() ? 'picked' : '',
    combatIsDefeated(r) ? 'gone' : '', combatIsCleaned(r) ? 'cleaned' : ''].join(' ');
  const cell = (kind, f, input, html, before) => uiCellHtml({ kind: ['field'].concat(kind), cls: 'cb-cell ' + f, input: Object.assign({ attrs: { 'data-f': f } }, input), html, before });
  return uiTrowHtml({ cls, attrs: { 'data-id': r.id }, html: `
      ${cell(['raised', 'num'], 'init', { value: r.init, ph: hint, number: true })}
      ${cell('things', 'name', { value: r.name, ph: 'Name' }, `<span class="cb-conds">${_cbCondChips(r)}</span>${_cbAddCond(sb)}`)}
      ${cell('calc', 'hp', { value: r.hp, ph: ex.includes(r) ? t(ex[0] === r ? '-12 damage' : '+5 healing') : undefined, state: ex.includes(r) ? 'sample' : null },
    `<span class="sum">${_cbSumHtml(hp.value)}</span>`, max ? `<span class="max" title="Max HP, from the stat block">${max}</span>` : '')}
      ${cell('num', 'ac', { value: r.adj && !r.acOwn ? ac : r.ac || ac || '', number: true, state: ac ? 'strong' : null })}
      ${uiCellHtml({ kind: 'wrap', cls: 'cb-cell atk', html: _cbAtkCell(sb, view), attrs: { title: 'Double-click to write your own line' } })}` });
}

// Live rows in their order, then the Defeated line with the cleaned rows, folded until the DM opens it.
// A redraw while rows glide (a sort, a drop) turns them from where they stand instead of snapping them.
function cbRender() {
  const list = document.getElementById('cb-list');
  if (list) motionRedraw(list, '.cb-row', el => el.dataset.id, () => _cbDraw(list));
}

function _cbDraw(list) {
  if (combatReviveRows(cbState.rows)) cbSaveSoon();
  const shown = bcRowId(), ex = cbState.rows.filter(r => r.side !== 'ally' && !String(r.hp || '').trim() && combatFirstNum(cbRowBlock(r).hp)).slice(0, 2);   // the HP line's sample
  const { live, gone } = combatRenderOrder(cbState.rows);
  list.innerHTML = (cbState.rows.length ? '' : uiEmptyHtml({ kind: 'lined', label: 'No creatures yet.' })) + live.map(r => _cbRowHtml(r, shown, ex)).join('') +
    (gone.length ? uiRowHtml({ head: true, edge: true, cls: 'cb-fold', fold: _cbFoldOpen, label: t('Defeated'), meta: gone.length, attrs: { 'data-fold': true } }) +
      (_cbFoldOpen ? gone.map(r => _cbRowHtml(r, shown, ex)).join('') : '') : '');
  _cbFitHp([...list.querySelectorAll('[data-f="hp"]')]);
  _cbFitPills(list);
  cbSortRefresh(); cbHeadRefresh(); cbFootRefresh();
}

// A strike too wide for its Attacks cell wraps inside its own plate (uiPillFit), again whenever the table's width moves.
let _cbPillWatch = null;
function _cbFitPills(list) {
  if (!_cbPillWatch) (_cbPillWatch = new ResizeObserver(() => uiPillFit(list))).observe(list);
  uiPillFit(list);
}

function cbToggleFold() {
  _cbFoldOpen = !_cbFoldOpen;
  cbRender();
}

// ── The HP field: out of focus a line too long for the cell reads "… -4 -9"; focused it widens over AC and Attacks ──

// Measured on a canvas, every width read before any field is written: a field written and read back per step forced a
// layout per step per row.
let _cbMeasure = null;
function _cbFitHp(inputs) {
  if (!inputs.length) return;
  const cs = getComputedStyle(inputs[0]);
  _cbMeasure = _cbMeasure || document.createElement('canvas').getContext('2d');
  _cbMeasure.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const fits = (s, room) => Math.ceil(_cbMeasure.measureText(s).width) <= room;
  const room = inputs.map(i => { const s = getComputedStyle(i); return i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); });
  const shown = inputs.map((input, n) => {
    const full = input.value;
    if (fits(full, room[n])) return null;
    const hits = combatHpHits(full);
    let k = hits.length - 1;
    while (k > 1 && !fits(combatHpTail(full, k), room[n])) k--;
    return k >= 1 ? combatHpTail(full, k) : full;
  });
  inputs.forEach((input, n) => {
    input.dataset.full = input.value;
    if (shown[n] === null) return;
    input.value = shown[n];
    input.classList.add('short');
  });
}

function cbHpFocus(input) {
  const r = _cbRowOf(input);
  if (input.classList.contains('short')) { input.value = r ? r.hp : input.dataset.full; input.classList.remove('short'); }
  cbHpWiden(input);
}

function cbHpWiden(input) {
  const cell = input.closest('.cb-cell.hp'), row = cell.closest('.cb-row');
  cell.classList.remove('wide');
  cell.style.removeProperty('--cb-over');
  if (input.scrollWidth <= input.clientWidth) return;
  const z = uiZoom(), over = ['.ac', '.atk'].reduce((w, c) => w + row.querySelector('.cb-cell' + c).getBoundingClientRect().width / z, 0);
  cell.classList.add('wide');
  cell.style.setProperty('--cb-over', over + 'px');
}

// ── Clicks: a chip or the add-condition +, the Defeated line, the Attacks cell, right-click ──

function initCombatRows(fight, list) {
  list.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-fold]')) { cbToggleFold(); return; }
    const r = _cbRowOf(t);
    if (!r) return;
    const chip = t.closest('[data-cond], [data-b="cond"]');
    if (!chip) return;
    // A tick redraws the chips, so the button is asked for again by what it is.
    const what = ['.cb-addcond', '.cb-chip.more', '.cb-chip[data-cond]'].find(s => chip.matches(s));
    _cbCondMenu(r, () => document.querySelector(`#cb-list .cb-row[data-id="${r.id}"] ${what}`));
  });
  list.addEventListener('dblclick', e => {
    const cell = e.target.closest('.cb-cell.atk');
    if (cell) _cbEditAttacks(cell, _cbRowOf(cell));
  });
  fight.addEventListener('contextmenu', e => {
    if (e.target.closest('.cb-head') || e.target.closest('.cb-atk.editing')) return;
    e.preventDefault();
    const r = _cbRowOf(e.target);
    cbMenu(r ? _cbRowItems(r) : _cbTableItems(), { left: e.clientX, top: e.clientY, bottom: e.clientY });
  });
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

function _cbCondsChanged(r) {
  const box = document.querySelector(`#cb-list .cb-row[data-id="${r.id}"] .cb-conds`);
  if (box) box.innerHTML = _cbCondChips(r);
  cbSave();
}

// Today's checklist, from a chip, the add-condition + or the row's menu; the chips follow each tick in place.
function _cbCondMenu(r, at) {
  if (gameSystemOfOpenFight() === GS_PF2) { _cbPf2CondMenu(r, at); return; }
  cbMenu(CB_CONDITIONS.map(c => ({
    label: c,
    checked: () => r.conds.includes(c),
    run: () => {
      r.conds = r.conds.includes(c) ? r.conds.filter(x => x !== c) : r.conds.concat(c);
      _cbCondsChanged(r);
    },
  })), at);
}

// Pathfinder's checklist: a search on top, the conditions with a value then those without, a ticked valued row with
// its 1-4 well. It stays open for several picks, as the D&D one does.
function _cbPf2CondMenu(r, at) {
  const name = c => pf2CondText(c, null, t), byName = list => list.slice().sort((a, b) => name(a).localeCompare(name(b), I18N_LANG));
  const m = uiMenu({ cls: 'cb-pfmenu', rows: `<div class="cb-pffind">${uiFieldHtml({ ph: t('Find a condition') })}</div><div class="cb-pflist"></div>` });
  const find = m.querySelector('input'), list = m.querySelector('.cb-pflist');
  const row = c => {
    const on = r.conds.includes(c), v = on && pf2IsValued(c) ? pf2CondValue((r.condVals || {})[c]) || 1 : null;
    return uiMenuRowHtml({ tag: 'div', check: false, cls: 'cb-pfrow', icon: uiTickHtml({ on, mark: true }), label: name(c), attrs: { 'data-c': c },
      end: v ? uiWellHtml([1, 2, 3, 4].map(n => ({ label: String(n), on: n === v, attrs: { 'data-v': n } })), { dense: true, cls: 'cb-pfval' }) : '' });
  };
  const group = (title, conds) => uiLabelledHtml({ cls: 'cb-pfgrp', sub: { label: t(title), cls: 'cb-pfsub' }, html: '<div>' + byName(conds).map(row).join('') + '</div>' });
  // A row stays only while its name holds what is typed; a group with none left goes, and the line with it.
  const filter = () => {
    const has = uiFind(find.value);
    list.querySelectorAll('.cb-pfrow').forEach(el => el.classList.toggle('off', !has(name(el.dataset.c))));
    const shown = [...list.querySelectorAll('.cb-pfgrp')].map(g => { g.hidden = !g.querySelector('.cb-pfrow:not(.off)'); return !g.hidden; });
    list.lastChild.hidden = shown.some(Boolean);
    list.querySelectorAll('.ui-sep').forEach((hr, i) => { hr.hidden = !shown[i] || !shown.slice(i + 1).some(Boolean); });
  };
  // A condition ticked from D&D's list before this fight was Pathfinder's keeps a row of its own, so it can be unticked.
  const other = () => r.conds.filter(c => !PF2_COND_VALUED.includes(c) && !PF2_COND_PLAIN.includes(c));
  const draw = () => {
    const rest = other();
    list.innerHTML = group('With a value', PF2_COND_VALUED) + uiSepHtml() + group('Without a value', PF2_COND_PLAIN) + (rest.length ? uiSepHtml() + group('Other', rest) : '') + uiNoMatchHtml();
    filter();
  };
  draw();
  uiSearchWire(find, filter);
  m.addEventListener('click', e => {
    const el = e.target.closest('.cb-pfrow');
    if (!el) return;
    const v = e.target.closest('[data-v]');
    if (v) pf2SetCondValue(r, el.dataset.c, v.dataset.v); else pf2ToggleCond(r, el.dataset.c);
    draw();
    _cbCondsChanged(r);
  });
  uiMenuShow(m, at, { gap: 4, enter: true });
}
