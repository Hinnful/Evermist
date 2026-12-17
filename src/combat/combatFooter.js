'use strict';
// combatFooter.js — the bar under the fight table. At rest it shows the open fight's difficulty for the party, or a
// Pathfinder fight's threat (difficultyPlan.js), and the party's two fields, kept in `evermist.party` for every fight;
// with a row picked it shows that creature's name and its actions. A click in a row picks it; a click outside the
// rows or Esc puts it back.

let _cbPick = null;    // the picked row's id
let _cbParty = null;   // evermist.party, cleaned

function cbPickedId() { return _cbPick; }
function _cbPickedRow() { return _cbPick === null ? null : cbState.rows.find(r => r.id === _cbPick) || null; }

// ── The party ────────────────────────────────────────────────────────────────

function _cbPartyLoad() {
  try { _cbParty = cleanParty(JSON.parse(localStorage.getItem(PARTY_KEY) || 'null')); } catch (_) { _cbParty = null; }
}

function _cbPartySave(count, level) {
  _cbParty = cleanParty({ count, level, at: Date.now() });
  try { localStorage.setItem(PARTY_KEY, JSON.stringify(_cbParty)); } catch (err) { console.error('Saving the party failed:', err); }
  syncNoteLocal(PARTY_KEY);
}

// What a backup carries, null before the DM typed a party.
function cbPartyBackup() { return _cbParty && (_cbParty.count || _cbParty.level) ? _cbParty : null; }

// A backup's or another computer's party, taken when its edit is the later one.
function cbPartyAdopt(raw) {
  const theirs = cleanParty(raw);
  if (!theirs || (_cbParty && theirs.at <= _cbParty.at)) return;
  _cbParty = theirs;
  try { localStorage.setItem(PARTY_KEY, JSON.stringify(theirs)); } catch (_) {}
  _cbPartyFields(true);
  cbFootRefresh();
}

// «Party [5] characters, level [6]» in the interface language's own order.
function _cbPartyHtml() {
  const tip = { count: t('How many characters are in the party'), level: t('The characters\' level') };
  return t('Party {count} characters, level {level}').split(/(\{count\}|\{level\})/).map((p, i) => {
    const k = p.slice(1, -1);
    if (tip[k]) return `<input class="ui-field cb-pnum" data-p="${k}" inputmode="numeric" spellcheck="false" autocomplete="off" title="${_cbEsc(tip[k])}">`;
    return p.trim() ? `<span class="t${i ? '' : ' lb'}" data-no-i18n>${_cbEsc(p.trim())}</span>` : '';
  }).join('');
}

// The fields show the stored numbers, unless the DM is typing in one; `all` rewrites even that one.
function _cbPartyFields(all) {
  document.querySelectorAll('#cb-foot .cb-pnum').forEach(i => {
    if (all || i !== document.activeElement) i.value = _cbParty && _cbParty[i.dataset.p] ? String(_cbParty[i.dataset.p]) : '';
  });
}

// ── The bar ──────────────────────────────────────────────────────────────────

function _cbFootPickHtml(r) {
  const ally = r.side === 'ally';
  return `<span class="cb-fname side-${ally ? 'ally' : 'enemy'}" data-no-i18n>${_cbEsc(r.name || t('Name'))}</span><span class="cb-fsp"></span>` +
    uiWellHtml(['enemy', 'ally'].map(s => ({ label: t(s === 'ally' ? 'Ally' : 'Enemy'), on: ally === (s === 'ally'), attrs: { 'data-a': 'side', 'data-side': s } })), { cls: 'cb-fside' }) +
    _cbAdjWellHtml(r) +
    uiButtonHtml({ kind: 'tertiary', icon: 'book', label: t('Stats'), attrs: { 'data-a': 'stat' } }) +
    uiButtonHtml({ kind: 'tertiary', icon: 'dup', label: t('Clone'), attrs: { 'data-a': 'dup' } }) +
    uiButtonHtml({ kind: 'tertiary danger', icon: 'trash', label: t('Delete'), attrs: { 'data-a': 'del' } });
}

// A Pathfinder enemy with a stat block: Weak, Normal or Elite (pf2Adjust.js). Weak is greyed below level 1. A hazard
// has no versions.
const CB_ADJ = [['weak', 'PF2 version: Weak'], ['normal', 'PF2 version: Normal'], ['elite', 'PF2 version: Elite']];
function _cbAdjWellHtml(r) {
  if (r.side === 'ally' || !r.sb || gsOf(r.sb) !== GS_PF2 || !Number.isInteger(r.sb.level) || r.sb.kind === 'hazard') return '';
  const weak = pf2CanWeaken(r.sb);
  return uiWellHtml(CB_ADJ.map(([k, key]) => ({ label: t(key).replace(/^PF2 version: /, ''), on: (r.adj || 'normal') === k,
    title: k === 'weak' && !weak ? t('A creature of level 0 or lower has no weak version') : undefined,
    attrs: Object.assign({ 'data-a': 'adj', 'data-adj': k }, k === 'weak' && !weak ? { 'aria-disabled': 'true' } : {}) })), { cls: 'cb-fadj' });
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
function _cbXpHtml() {
  const pf2 = gameSystemOfOpenFight() === GS_PF2, level = _cbParty && _cbParty.level;
  if (pf2 && !level) return '';
  const xp = pf2 ? pf2FightXp(cbState.rows, level) : diffFightXp(cbState.rows);
  const word = pf2 ? pf2ThreatWord(xp, _cbParty) : diffWord(xp, _cbParty);
  return (word ? `<span class="w">${_cbEsc(t(word))}</span>` : '') + `<span class="n">${_cbEsc(t('{xp} XP', { xp: xp.toLocaleString(I18N_LANG) }))}</span>`;
}

// Called on every redraw of the rows and on a fight switch: the open fight's XP, or the picked row's actions.
function cbFootRefresh() {
  const foot = document.getElementById('cb-foot');
  if (!foot || !foot.firstChild) return;   // before initCombatFooter
  const r = _cbPickedRow();
  if (!r) _cbPick = null;
  foot.classList.toggle('picking', !!r);
  document.getElementById('cb-fpick').innerHTML = r ? _cbFootPickHtml(r) : '';
  document.getElementById('cb-fxp').innerHTML = _cbXpHtml();
  _cbFitPick();
}

// One row while the name fits whole beside the actions, the buttons dropping to their icons first (named in a tooltip,
// as the Bestiary's Restore all does, bpFitHead). Past that the name stands alone on top and the actions go in one row
// under it, the switches on the left and the buttons on the right, with their words while that row holds them.
function _cbFitPick() {
  const bar = document.getElementById('cb-fpick'), name = bar && bar.querySelector('.cb-fname');
  if (bar) bar.classList.remove('two', 'tight');
  if (!name) return;
  const btns = [...bar.querySelectorAll('.ui-btn.tertiary')];
  const icons = on => btns.forEach(b => { b.classList.toggle('icon-only', on); if (on) b.title = b.textContent.trim(); else b.removeAttribute('title'); });
  const fits = () => name.scrollWidth <= name.clientWidth + 0.5 && bar.scrollWidth <= bar.clientWidth + 0.5;
  icons(false);
  if (fits()) return;
  bar.classList.add('tight'); icons(true);
  if (fits()) return;
  bar.classList.remove('tight'); icons(false);
  bar.classList.add('two');
  const row = [...bar.querySelectorAll('.ui-well'), ...btns], top = row[0].offsetTop;
  if (row.every(x => x.offsetTop === top)) return;
  bar.classList.add('tight'); icons(true);
}

function cbPickRow(id) {
  _cbPick = id;
  document.querySelectorAll('#cb-list .cb-row').forEach(el => el.classList.toggle('picked', Number(el.dataset.id) === id));
  cbFootRefresh();
}

function _cbFootAction(b) {
  const r = _cbPickedRow();
  if (!r) return;
  const a = b.dataset.a;
  if (a === 'side' && b.dataset.side !== (r.side === 'ally' ? 'ally' : 'enemy')) _cbSwitchSide(r);
  if (a === 'adj' && b.getAttribute('aria-disabled') !== 'true') _cbSetAdj(r, b.dataset.adj);
  if (a === 'stat') bcOpen(r);
  if (a === 'dup') _cbDuplicateRow(r);
  if (a === 'del') { cbPickRow(null); _cbRemoveRow(r); }
}

function initCombatFooter() {
  _cbPartyLoad();
  const foot = document.getElementById('cb-foot'), list = document.getElementById('cb-list');
  foot.innerHTML = `<div class="cb-frest"><span class="cb-xp" id="cb-fxp"></span><span class="cb-fsp"></span><span class="cb-party">${_cbPartyHtml()}</span></div><div class="cb-fpick" id="cb-fpick"></div>`;
  _cbPartyFields(true);
  foot.addEventListener('input', e => {
    if (!e.target.dataset.p) return;
    const v = p => (foot.querySelector(`[data-p="${p}"]`) || {}).value;
    _cbPartySave(v('count'), v('level'));
    cbFootRefresh();
  });
  foot.addEventListener('focusout', e => { if (e.target.dataset.p) _cbPartyFields(true); });
  foot.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.p) e.target.blur(); });
  foot.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) _cbFootAction(b); });
  list.addEventListener('click', e => {
    const row = e.target.closest('.cb-row');
    if (row && Number(row.dataset.id) !== _cbPick) cbPickRow(Number(row.dataset.id));
  });
  // The picked row's name follows what is typed into it.
  list.addEventListener('input', e => { if (e.target.dataset.f === 'name' && _cbRowOf(e.target) === _cbPickedRow()) cbFootRefresh(); });
  document.addEventListener('mousedown', e => {
    if (_cbPick !== null && !e.target.closest('#cb-list .cb-row, #cb-foot, .cb-menu')) cbPickRow(null);
  }, true);
  // On the document: a click on a row's plain cell leaves the focus wherever it was.
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && _cbPick !== null) cbPickRow(null); });
  // A column or window resize changes the room the actions have.
  new ResizeObserver(_cbFitPick).observe(foot);
  cbFootRefresh();
}
