'use strict';
// combatHead.js — the fight table's header: the fight column's button and the open fight's name (combatFights.js),
// the field that adds a bestiary monster as an enemy, Clean up N and close (initiativeTv.js puts Start fight before
// close); and the bestiary suggestions the field and a row's Name field share.

function cbHeadHtml() {
  return uiHeadHtml({ cls: 'cb-head', attrs: { 'data-drag': true }, html: cbFightsHeadHtml(
    uiFieldHtml({ icon: 'plus', id: 'cb-search', ph: 'Add creature', cls: 'sm-field' })) +
    uiButtonHtml({ kind: 'primary', icon: 'broom', label: '', title: 'Clean up: move the defeated to the end', attrs: { id: 'cb-clean', hidden: true } }) +
    uiButtonHtml({ kind: 'icon', icon: 'x', title: 'Close (Esc)', attrs: { id: 'cb-close' } }) });
}

function initCombatHead() {
  const input = document.getElementById('cb-search');
  // With the list shut (Esc), Enter adds what the open list's first row would have.
  uiSearchWire(input, () => _cbSearch(input), { enter: () => _cbSearch(input, true) });
  input.addEventListener('blur', _cbSuggestClose);
  document.getElementById('cb-clean').addEventListener('click', cbCleanUp);
  cbHeadRefresh();
}

// «Clean up N» shows only while defeated enemies are still in the list. ⚠ Written through t(): the i18n pass runs once
// over static text.
function cbHeadRefresh() {
  const b = document.getElementById('cb-clean');
  if (!b) return;
  const n = combatToClean(cbState.rows);
  b.hidden = !n;
  b.querySelector('span').textContent = t('Clean up {n}', { n });
  cbHeadFit();
}

// A button or a name that widens the header widens the window: it is put back at its saved place, pulled left of the
// rail when it must be. ⚠ Never while the mouse is down: leaving the HP field brings Clean up in mid-press, and the
// window would move from under the DM's click.
let _cbHeadW = 0;
function cbHeadFit() {
  const el = document.getElementById('cb-fight');
  if (!el || !cbIsOpen() || el.offsetWidth === _cbHeadW) return;
  if (_uiPressed) uiAfterPress(cbHeadFit); else _cbPlaceFight(el);
}

function cbCleanUp() {
  if (!combatCleanUp(cbState.rows)) return;
  cbSave();
  cbRender();
}

// ── The search: a bestiary monster, or a new creature by the typed name, added as an enemy above the Defeated line ──

// The open fight's own system's monsters only: a creature of the other system never joins it.
function _cbSearchHits(q) {
  return combatSearchBlocks(gsBlocksOf(cbState.blocks, gameSystemOfOpenFight()), q).slice(0, 8).map(b => ({ label: b.name, src: b.source || '', entry: b }));
}

function _cbSearch(input, addFirst) {
  const q = input.value.trim();
  if (!q) { _cbSuggestClose(); return; }
  const items = _cbSearchHits(q);
  items.push({ label: t('New creature'), src: q, isNew: true });
  const pick = i => {
    const it = items[i], r = { id: cbState.nextId++, init: '', name: '', hp: '', ac: '', conds: [], side: 'enemy', sbChanged: false };
    if (it.isNew) { r.name = q; cbRowBlock(r); } else combatPickInto(r, it.entry, cbState.rows);
    const before = cbState.rows.length;
    cbState.rows.splice(combatAddIndex(cbState.rows), 0, r);
    input.value = '';
    cbSave();
    cbRender();
    cbFightsTitle(); hintsFightRowAdded(before, r.id);
    const el = document.querySelector(`#cb-list .cb-row[data-id="${r.id}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' });
    input.focus();
  };
  if (addFirst) pick(0); else _cbSuggestOpen(input, items, 0, pick);
}

// ── The suggestion list ──────────────────────────────────────────────────────

let _cbSug = null;   // { items, at, el, pick }

function _cbSuggestOpen(input, items, at, pick) {
  _cbSuggestClose();
  if (!items.length) return;
  const el = uiMenu({ cls: 'ui-menu-pop', id: 'cb-suggest', attrs: { 'data-no-i18n': true, 'data-keeps-focus': true }, rows: items.map((b, i) => uiMenuRowHtml({ tag: 'div', check: false, cls: [i === at ? 'hot' : '', b.isNew ? 'new' : ''].join(' ').trim(),
    icon: b.isNew ? uiIcon('plus') : '', label: b.label, key: b.src, attrs: { 'data-i': i } })).join('') });
  // mousedown, not click: the field's blur would close the list first.
  el.addEventListener('mousedown', e => {
    e.preventDefault(); e.stopPropagation();
    const d = e.target.closest('[data-i]');
    if (d) _cbSuggestPick(+d.dataset.i);
  });
  uiMenuPoint(el, _cbSuggestAt);
  document.body.appendChild(el);
  placeSurface(el, input, { side: 'below', gap: 4 });
  _cbSug = { input, items, at, el, pick };
  uiTypeListOpen(input, _cbSuggestClose, _cbSuggestKey);
}

// A row's Name field: a pick replaces the row with a fresh copy of the entry, dropping whatever the row held.
function _cbSuggest(input, row) {
  const q = input.value.trim();
  const items = q ? _cbSearchHits(q) : [];
  if (!items.length) { _cbSuggestClose(); return; }
  // Enter picks only once the DM moves onto one, unless a pick wipes nothing.
  _cbSuggestOpen(input, items, combatRowIsFresh(row) ? 0 : -1, i => {
    combatPickInto(row, items[i].entry, cbState.rows.filter(r => r !== row));
    cbSave();
    bcRefresh(row);
    document.activeElement.blur();
    cbRender();
  });
}

function _cbSuggestClose() {
  if (!_cbSug) return;
  uiTypeListShut(_cbSug.input);
  _cbSug.el.remove();
  _cbSug = null;
}

function _cbSuggestAt(at) {
  if (!_cbSug) return;
  _cbSug.at = at;
  _cbSug.el.querySelectorAll('[data-i]').forEach((d, i) => d.classList.toggle('hot', i === at));
}

function _cbSuggestKey(e) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    _cbSuggestAt(((_cbSug.at < 0 && e.key === 'ArrowUp' ? 0 : _cbSug.at) + (e.key === 'ArrowDown' ? 1 : -1) + _cbSug.items.length) % _cbSug.items.length);
    return true;
  }
  if (e.key !== 'Enter' || _cbSug.at < 0) return false;
  _cbSuggestPick(_cbSug.at);
  return true;
}

function _cbSuggestPick(i) {
  const { pick } = _cbSug;
  _cbSuggestClose();
  pick(i);
}
