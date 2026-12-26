'use strict';
// bestiaryCopy.js — a fight row's copy of its stat block, shown as a page in the Bestiary window. It reads as an
// entry's page, says it is the fight's copy and how it differs from its entry, saves to the Bestiary as a new entry,
// and its book opens the entry. The stat fields are the row's own copy; "Your notes" are the entry's.

let _bcSavedRow = null;   // the row whose copy was just saved, until its next edit

function bcRowId() { return bs.copy; }
function bcRow() { return bs.copy === null ? null : cbState.rows.find(r => r.id === bs.copy) || null; }
// The copy as the window's page, null while an entry's shows; a row gone from the fight takes its page with it.
function bcPage() {
  const row = bcRow();
  if (!row) { bs.copy = null; return null; }
  return { key: 'c' + row.id, draw: page => bcMount(page, row), names: bcCrumbs(row) };
}
function _bcEntry(row) { return combatEntryOf(cbState.blocks, row && row.sb); }

// The row's book button and menu item: beside the table with the list hidden, or where the window already is.
function bcOpen(row) {
  hintClose('stat-block');
  cbRowBlock(row);
  if (!bestiarySetOpen(true, true)) return;
  bcShow(row.id);
}

function bcShow(rowId) {
  if (!cbState.rows.some(r => r.id === rowId)) return false;
  if (bs.copy !== rowId) bs.editing = false;
  bs.copy = rowId;
  bs.open = null;
  bswRecord('c:' + rowId);
  _bsRenderPage();
  cbRender();
  return true;
}

// A row deleted, a fight switched or the table closed: that copy's page goes, and so does its place in the history.
// Without an id every copy goes. A window the fight opened shuts with its page.
function bcClose(rowId) {
  const all = rowId === undefined;
  for (const r of cbState.rows) if (all || r.id === rowId) bswForget('c:' + r.id);
  if (bs.copy === null || (!all && bs.copy !== rowId)) return;
  bs.copy = null;
  bs.editing = false;
  if (bswFromFight()) bestiarySetOpen(false); else _bsRenderPage();
  cbRender();
}

// An edit in the table reaches the page: a value on a page being edited follows in place, a read page redraws.
function bcRowEdited(row, field) {
  if (bs.copy !== row.id) return;
  _bcSavedRow = null;
  if (!bs.editing) { _bsRenderPage(); return; }
  const page = _bsCat.el('page'), set = (p, v) => { const f = page.querySelector(`[data-p="${p}"]`); if (f) f.textContent = v; };
  // A Pathfinder page types AC and HP through its own paths (pf2Edit.js).
  if ((field === 'ac' || field === 'hp') && gsOf(row.sb) === GS_PF2) {
    for (const s of ['n', 'note']) set(`=${field}.${s}`, pf2EditValue(row.sb, `${field}.${s}`, _pfeWords()));
  } else if (field === 'ac' || field === 'hp') {
    const v = combatSplitBig(row.sb[field]);
    set(field + '.n', v.n);
    set(field + '.note', v.note);
  } else set(field, row.sb[field]);
  _bcHeadSync(row);
}

function bcRefresh(row) { if (bs.copy === row.id) _bsRenderPage(); }

function _bcStripHtml(row, e) {
  const d = combatCopyDiffs(row.sb, e), v = x => _cbEsc(x || '—');
  const say = [_cbEsc(t('The fight’s copy.'))];
  if (d.ac) say.push(`<b>${_cbEsc(t('AC'))} ${v(d.ac[0])}</b>, ${_cbEsc(t('the entry has {n}.', { n: d.ac[1] || '—' }))}`);
  if (d.hp) say.push(`<b>${_cbEsc(t('HP'))} ${v(d.hp[0])}</b>, ${_cbEsc(t('the entry has {n}.', { n: d.hp[1] || '—' }))}`);
  const saved = _bcSavedRow === row.id && !row.sbChanged;
  return `<span class="t" data-no-i18n>${say.join(' ')}</span>` + uiButtonHtml({ cls: 'cb-save', label: t(saved ? 'Saved' : 'Save to Bestiary'),
    noI18n: true, disabled: !row.sbChanged && 'No changes to save', attrs: { 'data-save': true } });
}

function bcHtml(row) {
  const e = _bcEntry(row), name = `<h2 data-no-i18n>${_cbEsc(row.name)}</h2>`;
  const head = bs.editing
    ? `<div class="bs-page-head editing"><div class="t">${catEditHead(cbRowBlock(row))}</div>
        <button class="ui-btn primary" data-c="edit">${uiIcon('check')}<span>Done</span></button></div>`
    : `<div class="bs-page-head"><div class="t">${name}</div>${bpRestoreHtml('data-c')}<div class="bs-tools">
        <button class="ui-btn icon" data-c="edit" title="Edit">${uiIcon('edit')}</button>${
  e ? `<button class="ui-btn icon" data-c="book" title="Open the Bestiary entry">${uiIcon('beast')}</button>` : ''}</div></div>`;
  // Editing types into the creature's own numbers; reading shows an elite or weak row's version (pf2Adjust.js).
  return `${head}<div class="ui-bar head strip bc-strip">${_bcStripHtml(row, e)}</div><div class="bs-page-body">${bpHtml(bs.editing ? cbRowBlock(row) : combatRowView(row), bs.editing, !e, row.spent)}</div>`;
}

function bcMount(page, row) {
  page.innerHTML = bcHtml(row);
  const e = _bcEntry(row);
  if (e) bpMount(page, e);
}

function bcCrumbs(row) { const f = _cfOpen(); return [f ? _cfName(f) : '', row.name]; }

function _bcHeadSync(row) {
  // Editing, the head's name is the copy's own value, and typing in it must keep it.
  const page = _bsCat.el('page'), h = !bs.editing && page.querySelector('.bs-page-head h2');
  if (h) h.textContent = row.name;
  page.querySelector('.bc-strip').innerHTML = _bcStripHtml(row, _bcEntry(row));
  bpFitHead(page);
  bswCrumbs(bcCrumbs(row));
}

// An edit to a row's copy lights Save to Bestiary, and its name, AC and max HP are the row's too.
function _bcCopyEdited(row, field) {
  const sb = row.sb;
  if (field === 'name') {
    const n = (row.name.match(/\s+\d+$/) || [''])[0];
    row.name = sb.name.trim() + n;
  }
  if (field === 'ac') row.ac = combatFirstNum(sb.ac);
  row.sbChanged = true;
  _bcSavedRow = null;
  _bcHeadSync(row);
  // An action's text and DEX feed the row's pills and Init hint.
  if (field === 'name' || field === 'ac' || field === 'hp' || field === 'quick' || field === 'secs' || field === 'abil') cbRender();
}

// Add-only, as the popup's was; the copy then points at the new entry, so the strip and the book follow it.
function _bcSave(row) {
  const e = combatAddEntry(cbState.blocks, row.sb);
  row.sb.uid = e.uid;
  row.sbChanged = false;
  _bcSavedRow = row.id;
  cbSave();
  _bsRenderPage();
}

function bcInit(page) {
  cbWireEditor(page, {
    block: () => { const r = bcRow(); return r && cbRowBlock(r); },
    edited: f => { const r = bcRow(); if (r) _bcCopyEdited(r, f); },
    redraw: _bsRenderPage,
  });
  page.addEventListener('input', e => {
    const r = bcRow(), f = e.target.dataset;
    if (!r) return;
    const en = f.notes !== undefined && _bcEntry(r);
    if (en) { en.notes = neStoredText(e.target); mxBump(); cbSaveSoon(); }
  });
  // The notes are the entry's, one field with its own page: read again on focus.
  page.addEventListener('focusin', e => {
    const r = bcRow(), en = r && e.target.dataset && e.target.dataset.notes !== undefined && _bcEntry(r);
    if (en && e.target.value !== (en.notes || '')) e.target.value = en.notes || '';
  });
  page.addEventListener('click', e => {
    const r = bcRow(), c = e.target.closest('[data-c]');
    if (!r) return;
    if (c && c.dataset.c === 'edit') { _bsCat.setEditing(!bs.editing); return; }
    if (c && c.dataset.c === 'restore') {
      if (!uiIsDisabled(c)) { delete r.spent; cbSave(); _bsRenderPage(); }
      return;
    }
    const en = c && c.dataset.c === 'book' && _bcEntry(r);
    if (en) { _bsCat.show(en.id); return; }
    if (e.target.closest('[data-save]')) _bcSave(r);
  });
}
