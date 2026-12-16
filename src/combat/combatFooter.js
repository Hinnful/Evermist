'use strict';
// combatFooter.js — the bar under the fight table. At rest it shows the open fight's difficulty for the party
// (difficultyPlan.js) and the party's two fields, kept in `evermist.party` for every fight; with a row picked it shows
// that creature's name and its actions. A click in a row picks it; a click outside the rows or Esc puts it back.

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
    uiButtonHtml({ kind: 'tertiary', icon: 'book', label: t('Stats'), attrs: { 'data-a': 'stat' } }) +
    uiButtonHtml({ kind: 'tertiary', icon: 'dup', label: t('Clone'), attrs: { 'data-a': 'dup' } }) +
    uiButtonHtml({ kind: 'tertiary danger', icon: 'trash', label: t('Delete'), attrs: { 'data-a': 'del' } });
}

// Called on every redraw of the rows and on a fight switch: the open fight's XP, or the picked row's actions.
function cbFootRefresh() {
  const foot = document.getElementById('cb-foot');
  if (!foot || !foot.firstChild) return;   // before initCombatFooter
  const r = _cbPickedRow();
  if (!r) _cbPick = null;
  foot.classList.toggle('picking', !!r);
  document.getElementById('cb-fpick').innerHTML = r ? _cbFootPickHtml(r) : '';
  // D&D's difficulty only: a Pathfinder fight shows none until it has its own.
  const xp = diffFightXp(cbState.rows), word = diffWord(xp, _cbParty), dnd = gameSystemOfOpenFight() === GS_DND;
  document.getElementById('cb-fxp').innerHTML = !dnd ? '' : (word ? `<span class="w">${_cbEsc(t(word))}</span>` : '') +
    `<span class="n">${_cbEsc(t('{xp} XP', { xp: xp.toLocaleString(I18N_LANG) }))}</span>`;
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
  cbFootRefresh();
}
