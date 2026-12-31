'use strict';
// fightCopyPage.js — a fight row's copy of its stat block, shown as a page in the Bestiary window. It reads as an
// entry's page, says it is the fight's copy and how it differs from its entry, saves to the Bestiary as a new entry,
// and its book opens the entry. The stat fields are the row's own copy; "Your notes" are the entry's.

let _bcSavedRow = null;   // the row whose copy was just saved, until its next edit

function bcRowId() { return bs.copy; }
function bcRow() { return bs.copy === null ? null : cbState.rows.find(r => r.id === bs.copy) || null; }
// The copy as the window's page, null while an entry's shows; a row gone from the fight takes its page with it.
function bcPage() {
  const row = bcRow();
  if (!row) { bs.copy = null; return null; }
  const e = _bcEntry(row);
  return { key: 'c' + row.id, part: _bcSheet(row, e), drawn: () => { if (e) creatureNotes(_bsCat.place, e); slkMark(); }, names: _bcCrumbs(row) };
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
  const page = _bsCat.place, big = field === 'ac' || field === 'hp';
  // A Pathfinder page types AC and HP through its own paths (pf2Page.js).
  if (big && gsOf(row.sb) === GS_PF2) for (const s of ['n', 'note']) kit.setValue(page, `=${field}.${s}`, pf2Value(row.sb, `${field}.${s}`));
  else if (big) { const v = combatSplitBig(row.sb[field]); kit.setValue(page, field + '.n', v.n); kit.setValue(page, field + '.note', v.note); } else kit.setValue(page, field, row.sb[field]);
  _bcHeadSync(row);
}

function bcRefresh(row) { if (bs.copy === row.id) _bsRenderPage(); }

function _bcStrip(row, e) {
  const d = combatCopyDiffs(row.sb, e), saved = _bcSavedRow === row.id && !row.sbChanged;
  const say = (word, x) => x && [' ', kit.bold(`${t(word)} ${x[0] || '—'}`), ', ', t('the entry has {n}.', { n: x[1] || '—' })];
  return kit.strip([t('The fight\'s copy.'), say('AC', d.ac), say('HP', d.hp)],
    kit.press({ layer: true, own: true, label: t(saved ? 'Saved' : 'Save to Bestiary'), disabled: !row.sbChanged && 'No changes to save', act: 'save' }));
}

// Editing types into the creature's own numbers; reading shows an elite or weak row's version (pf2Adjust.js).
function _bcSheet(row, e) {
  const icon = (act, name, title) => kit.press({ kind: 'icon', own: true, icon: name, title, act });
  return kit.sheet({
    head: bs.editing ? kit.editHead(cbRowBlock(row), 'edit')
      : kit.head({ name: row.name, restore: kit.restore('restore'), tools: [icon('edit', 'edit', 'Edit'), e && icon('book', 'beast', 'Open the Bestiary entry')] }),
    strip: _bcStrip(row, e), page: creaturePage(bs.editing ? cbRowBlock(row) : combatRowView(row), bs.editing, !e, row.spent),
  });
}

function _bcCrumbs(row) { const f = _cfOpen(); return [f ? _cfName(f) : '', row.name]; }

function _bcHeadSync(row) {
  kit.headSync(_bsCat.place, row.name, _bcStrip(row, _bcEntry(row)));
  bswCrumbs(_bcCrumbs(row));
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
  if (['name', 'ac', 'hp', 'quick', 'secs', 'abil'].includes(field)) cbRender();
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
  creatureWire(page, {
    block: () => { const r = bcRow(); return r && cbRowBlock(r); },
    edited: f => { const r = bcRow(); if (r) _bcCopyEdited(r, f); },
    redraw: _bsRenderPage,
  }, {
    entry: () => _bcEntry(bcRow()), spent: () => bcRow().spent,
    spend: s => { const r = bcRow(); if (Object.keys(s).length) r.spent = s; else delete r.spent; cbSave(); },
    acts: {
      edit: () => _bsCat.setEditing(!bs.editing), save: () => _bcSave(bcRow()), book: () => _bsCat.show(_bcEntry(bcRow()).id),
      restore: () => { delete bcRow().spent; cbSave(); _bsRenderPage(); },
    },
  });
}
