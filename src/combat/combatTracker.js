// combatTracker.js — the fight table on the DM's screen, saved to localStorage as it changes and
// carried in backups (backup.js), and its window. combatFights.js owns the list of fights. Nothing here reaches the Player.

const CB_KEY = 'evermist.combat';
const CB_FIGHTS_KEY = 'evermist.combatFights';
const CB_POS_KEY = 'evermist.combatPos';
// The widths moved to a new key when Conditions joined the Name column; the old key stays as the previous release left it.
const CB_COLS_KEY = 'evermist.fightCols';
const CB_COLS_OLD_KEY = 'evermist.combatCols';

let _cbSaveTimer = null;
let _cbFullDue = false;   // a pending save may carry a bestiary edit
let _cbDisk = { seen: new Map(), sig: null };   // what the last save left on disk (combatSaveTexts)

// ── Saving ───────────────────────────────────────────────────────────────────

// `quiet`: the caller reports a failure itself, and later saves still get their own dialog. `rowsOnly`: the caller
// changed fight rows and nothing in the bestiary, so the save neither looks at nor rewrites it.
function cbSave(quiet, rowsOnly) {
  clearTimeout(_cbSaveTimer);
  _cbSaveTimer = null;
  const rows = rowsOnly && !_cbFullDue;
  _cbFullDue = false;
  try {
    const w = combatSaveTexts(cbState, Date.now(), _cbDisk, rows);
    // The list goes first: it holds the open fight's rows, so a failed bestiary write after it loses no row.
    if (w.combat === null) { localStorage.setItem(CB_FIGHTS_KEY, w.list); syncNoteLocal(CB_FIGHTS_KEY); return true; }
    _cbDisk.sig = null;   // `seen` already counts the blocks as saved: a failed write must force the next one
    localStorage.setItem(CB_FIGHTS_KEY, w.list);
    localStorage.setItem(CB_KEY, w.combat);
    _cbDisk.sig = w.sig;
    syncNoteLocal(CB_KEY); syncNoteLocal(CB_FIGHTS_KEY);
    return true;
  } catch (err) {
    return quiet ? false : uiSaveFailed('fight', err);
  }
}
function cbSaveSoon(rowsOnly) {
  clearTimeout(_cbSaveTimer);
  if (!rowsOnly) _cbFullDue = true;
  _cbSaveTimer = setTimeout(() => cbSave(false, true), 400);
}
for (const e of ['leaving', 'gone']) kit.when(e, () => { if (_cbSaveTimer) cbSave(true); });   // no timer fires while closing

function _cbRead(key) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (err) {
    console.error('The saved fight could not be read:', err);
    return null;
  }
}

function _cbLoad() {
  const read = _cbRead(CB_KEY), d = read || {}, list = _cbRead(CB_FIGHTS_KEY);
  cbState = Object.assign({ rows: Array.isArray(d.rows) ? d.rows : [], blocks: d.blocks || {}, nextId: d.nextId || 1, edits: combatEditsFrom(d.edits, list && list.edits) },
    combatFightsFrom(list, combatFightId, d.openId, gameSystemNow()));
  _cbDisk = { seen: new Map(), sig: null }; combatFightSystems(cbState);
  // Entries imported before statBlockJoinHp read a split HP as its first half.
  const copies = cbState.fights.flatMap(f => combatFightRows(cbState, f)).map(r => r.sb).filter(Boolean);
  for (const b of Object.values(cbState.blocks).concat(copies)) b.hp = statBlockJoinHp(b.hp);
  if (combatBackfillUids(cbState.blocks, combatMintUid)) cbSaveSoon();
  if (read) bpPruneEntrySpent(cbState.blocks);   // never on a save that failed to read
}

// Null when there is nothing to carry, and the zip then looks as it always did. Only a backup passes the last three.
function cbBackupPayload(layout, party, system) {
  const empty = cbState.fights.every(f => !combatFightRows(cbState, f).length);
  // A deletion is something to carry too, or deleting the last fight never leaves this computer.
  const gone = cbState.edits && (cbState.edits.goneFights || cbState.edits.goneBlocks);
  if (empty && cbState.fights.length < 2 && !Object.keys(cbState.blocks).length && !gone && !party && !system) return null;
  return JSON.stringify(combatBackupData(cbState, layout, party, system));
}

function cbMergePayload(json) {
  let d;
  try { d = JSON.parse(json); if (!d || typeof d !== 'object') throw d; } catch (err) { return { ok: false, error: t('The fight in this file could not be read.') }; }
  const was = cbState;
  cbState = combatMerge(was, { rows: Array.isArray(d.rows) ? d.rows : [], blocks: d.blocks || {},
    fights: Array.isArray(d.fights) ? d.fights : [], openId: d.openId, edits: d.edits }, combatFightId, Date.now(), gameSystemNow());
  cbTrashMoves(combatMergeMoves(was, cbState));
  cbSave();
  cbRender();
  bestiaryChanged();
  cbFightsTitle();
  return { ok: true, added: cbState.fights.map(f => f.id).filter(id => !was.fights.some(f => f.id === id)) };
}
// ── Row edits ────────────────────────────────────────────────────────────────

function _cbAddRow(side) {
  const r = { id: cbState.nextId++, init: '', name: '', hp: '', ac: '', conds: [], side, sbChanged: false };
  const before = cbState.rows.length;
  cbState.rows.splice(combatAddIndex(cbState.rows), 0, r);
  cbSave();
  cbRender();
  cbFightsTitle(); hintsFightRowAdded(before, r.id);
  _cbTable.typeIn(r.id, 'name');
  _cbTable.reveal(r.id);
}

function _cbDuplicateRow(r) {
  const c = combatDuplicateRow(r, cbState.rows, cbState.nextId++);
  cbState.rows.splice(cbState.rows.indexOf(r) + 1, 0, c);
  cbSave();
  cbRender();
  cbFightsTitle();
  return c;
}

function _cbSwitchSide(r) {
  r.side = r.side === 'ally' ? 'enemy' : 'ally';
  cbSave();
  cbRender();
}

// A row edit is an edit to its copy, and the copy's page in the Bestiary follows it.
function _cbRowEdited(r, field) {
  r.sbChanged = true;
  bcRowEdited(r, field);
}

// Initiative and AC take no letters: what is typed with one is not saved, and the cell goes back to its number.
const _cbNotNumber = (f, text) => ['init', 'ac'].includes(f) && /\p{L}/u.test(text);

// A row with no max HP yet gives its first typed number to the stat block, which then holds it.
function _cbTakeMax(r) {
  const sb = cbRowBlock(r);
  if (combatFirstNum(sb.hp)) return;
  const m = String(r.hp).trim().match(/^(\d+)\s*(.*)$/);
  if (!m) return;
  sb.hp = m[1];
  r.hp = m[2];
  _cbRowEdited(r, 'hp');
}

// Ctrl+Z in the table puts a deleted row back where it was, while its fight is still the open one.
let _cbDeleted = [];   // [{ fightId, row, at }]

function _cbRemoveRow(r) {
  _cbDeleted.push({ fightId: cbState.openId, row: r, at: cbState.rows.indexOf(r) });
  cbState.rows = cbState.rows.filter(x => x !== r);
  kit.keysTo('cb-fight');
  bcClose(r.id);
  cbSave();
  cbRender();
  cbFightsTitle();
}

function _cbUndoDelete() {
  const d = _cbDeleted.pop();
  if (!d) return false;
  if (d.fightId !== cbState.openId) { _cbDeleted = []; return false; }
  cbState.rows.splice(Math.min(d.at, cbState.rows.length), 0, d.row);
  cbSave();
  cbRender();
  cbFightsTitle();
  return true;
}

// ── Typing in a cell ─────────────────────────────────────────────────────────

// Grey-out waits until the HP field is left, so a row never changes under the caret.
let _cbHpHeld = null;   // { id, struck }: the row whose HP is typed, as it stood

// `false` for a text the cell does not take: it goes back to its number.
function _cbTyped(key, f, text, { from }) {
  const r = _cbRow(key);
  if (!r || _cbNotNumber(f, text)) return r ? false : undefined;
  r[f] = text;
  const sb = cbRowBlock(r);
  if (f === 'hp') _cbTable.row(key);
  // An elite or weak row's typed AC is the DM's own and stays over its version's; its copy keeps the creature's.
  if (f === 'ac') { if (r.adj) r.acOwn = true; else { sb.ac = combatSetFirstNum(sb.ac, r.ac.trim()); _cbRowEdited(r, 'ac'); } }
  if (f === 'name') {
    sb.name = combatBaseName(r.name);
    _cbRowEdited(r, 'name');
    _cbSuggest(from, r);
    // The picked row's name follows what is typed into it.
    if (r === _cbPickedRow()) cbFootRefresh();
  }
  cbSaveSoon(true); cbSortRefresh();
  return true;
}

function _cbEntered(key, f) {
  const r = _cbRow(key);
  if (f === 'hp') _cbHpHeld = r ? { id: r.id, struck: combatIsDefeated(r) } : null;
  if (f === 'name' && r) initiativeTvTyping(r);
}

function _cbLeft(key, f, to) {
  const r = _cbRow(key);
  if (f === 'hp') _cbHpHeld = null;
  if (r && f === 'hp') {
    _cbTakeMax(r);
    const revived = combatReviveRows([r]);
    // A row that leaves the Defeated line moves at once, and the field the DM moved to keeps the focus.
    if (revived) {
      cbSave(false, true);
      _cbDraw();
      if (to) _cbTable.typeIn(to.key, to.cell, true);
      return;
    }
    _cbTable.row(key);
    cbHeadRefresh();
  }
  cbSave(false, true);
  kit.afterPress(() => { if (!_cbTable.typing()) cbRender(); });
}

// The neighbours slide apart and the dropped row settles into its place; let go nowhere, it goes back.
function _cbMoved(key, over, below) {
  const moving = _cbRow(key), dest = over !== null && _cbRow(over);
  if (dest) {
    cbState.rows = cbState.rows.filter(x => x !== moving);
    cbState.rows.splice(cbState.rows.indexOf(dest) + (below ? 1 : 0), 0, moving);
    cbSave(false, true);
  }
  cbRender();
}

// The Attacks cell: a double-click writes the DM's own line into the row's copy.
function _cbOwnLine(key) {
  const r = _cbRow(key), sb = cbRowBlock(r), before = sb.quick !== undefined ? sb.quick : gsOf(sb) === GS_PF2 ? pf2StrikeLine(combatRowView(r)) : combatAttackLine(sb);
  return { value: before, ph: t('Attacks, spells, save DCs'), save(text) {
    const line = text.trim();
    if (line !== before) {
      if (line) sb.quick = line; else delete sb.quick;
      r.sbChanged = true;
      cbSave();
      bcRefresh(r);
    }
    cbRender();
  } };
}

// ── What is kept of the window ───────────────────────────────────────────────

// A column's width is a viewing preference, so it is kept apart from the fight and out of backups.
function cbCols() {
  let raw = null, old = null;
  try { raw = localStorage.getItem(CB_COLS_KEY); old = localStorage.getItem(CB_COLS_OLD_KEY); } catch (_) {}
  return combatReadCols(raw, old);
}

function _cbSaveCols(set) {
  const cols = cbCols();
  try { localStorage.setItem(CB_COLS_KEY, JSON.stringify(Object.assign(cols, set))); } catch (_) {}
}

// The window's place, and the fight column's width and whether it is hidden. The previous release reads only left and top.
function cbPos() {
  try { const pos = JSON.parse(localStorage.getItem(CB_POS_KEY) || 'null'); return pos && typeof pos === 'object' ? pos : {}; } catch (_) { return {}; }
}

function cbSavePos(set) {
  try { localStorage.setItem(CB_POS_KEY, JSON.stringify(Object.assign(cbPos(), set))); } catch (_) {}
}

// ── The window ───────────────────────────────────────────────────────────────

const _cbTable = kit.cellTable('cb-list', {
  cols: [{ key: 'init', label: 'Init', width: 64, least: 36, centre: true, sort: true }, { key: 'name', label: 'Name', width: 180, least: 90 },
    { key: 'hp', label: 'HP', width: 130, least: 80 }, { key: 'ac', label: 'AC', width: 52, least: 36, centre: true }, { key: 'atk', label: 'Attacks', width: 250, least: 110, fixed: true }],
  show: () => _cbRowsShow(), row: key => { const r = _cbRow(key); return r && _cbRowFacts(r, _cbSamples()); }, sort: () => _cbSortTitle(),
  acts: { type: _cbTyped, enter: _cbEntered, left: _cbLeft, line: _cbOwnLine, move: _cbMoved,
    copy(key, f) { const r = _cbRow(key); if (r) _cbTable.typeIn(_cbDuplicateRow(r).id, f); },
    pick: key => { if (+key !== cbPickedId()) cbPickRow(+key); }, fold: () => cbToggleFold(), sort: () => cbSortRows(),
    ...Object.fromEntries(['cond', 'conds', 'addCond'].map(a => [a, (key, { from }) => _cbCondMenu(_cbRow(key), from)])) },
});

// Ctrl+Z puts a deleted row back; Delete takes the picked one.
function _cbKey({ code, ctrl, shift }) {
  if (ctrl && code === 'KeyZ' && !shift && _cbUndoDelete()) return true;
  const r = (code === 'Delete' || code === 'Backspace') && _cbPickedRow();
  if (r) _cbRemoveRow(r);
  return !!r;
}

let _cbWin = null;   // made at the start, once the files its parts are in have loaded

const _cbWindow = () => kit.float('cb', {
  names: { win: 'cb-fight', head: 'cb-head', listBtn: 'cf-list-btn', title: 'cf-title', close: 'cb-close', list: 'cf-col', edge: 'cf-edge', foot: 'cb-foot' },
  rail: 'btn-combat', table: _cbTable, gives: ['atk', 'name', 'hp', 'ac', 'init'], listMin: 240, words: ['Show the fight list', 'Hide the fight list'],
  head: () => _cbHeadShow(), list: () => _cfSide(), foot: () => _cbFootShow(), draw() { cbRender(); cbFightsTitle(); },
  acts: { ...cbHeadActs, ...cbFightsActs, ...cbFootActs },
  place: { read: cbPos, write: cbSavePos }, widths: { read: cbCols, write: _cbSaveCols },
  setOpen: on => cbSetOpen(on), press: _cbKey, off: () => { if (cbPickedId() !== null) cbPickRow(null); }, listGone: () => cbDropBlank(),
  // One thing a press: the picked row, then the table.
  esc: () => { if (cbPickedId() !== null) cbPickRow(null); else cbSetOpen(false); },
  menu(key, { x, y }) { const r = key !== null && _cbRow(key); kit.editMenu(r ? _cbRowItems(r) : _cbTableItems(), { left: x, top: y, bottom: y }); },
});

function cbIsOpen() { return !!_cbWin && _cbWin.isOpen(); }

function cbSetOpen(open) {
  if (open) _cbWin.open(); else _cbWin.shut();
  dockRefreshRail();
  if (open) { hintsFightOpened(cbState.rows.length); return; }
  cbDropBlank();
  hintsFightClosed();
  bcClose();
}

function initCombatTracker() {
  _cbLoad();
  _cbPartyLoad();
  _cfLoad();
  _cbWin = _cbWindow();
  _cbWin.make();
  initBestiary();
  cbFightsTitle();
}
