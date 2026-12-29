// combatTracker.js — the fight table on the DM's screen, saved to localStorage as it changes and
// carried in backups (backup.js). combatFights.js owns the list of fights. Nothing here reaches the Player.

const CB_KEY = 'evermist.combat';
const CB_FIGHTS_KEY = 'evermist.combatFights';
const CB_POS_KEY = 'evermist.combatPos';
// The widths moved to a new key when Conditions joined the Name column; the old key stays as the previous release left it.
const CB_COLS_KEY = 'evermist.fightCols';
const CB_COLS_OLD_KEY = 'evermist.combatCols';
const CB_COL_MIN = { init: 36, name: 90, hp: 80, ac: 36, atk: 110 };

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
for (const e of ['beforeunload', 'pagehide']) window.addEventListener(e, () => { if (_cbSaveTimer) cbSave(true); });   // no timer fires while closing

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
  const inp = document.querySelector(`#cb-list .cb-row[data-id="${r.id}"] [data-f="name"]`);
  inp.focus();
  inp.scrollIntoView({ block: 'nearest' });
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
const _cbNotNumber = el => ['init', 'ac'].includes(el.dataset.f) && /\p{L}/u.test(el.value);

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

function _cbRenderKeepFocus(to) {
  const rowEl = to && to.closest && to.closest('#cb-list .cb-row'), f = to && to.dataset && to.dataset.f;
  cbRender();
  if (!rowEl || !f) return;
  const inp = document.querySelector(`#cb-list .cb-row[data-id="${rowEl.dataset.id}"] [data-f="${f}"]`);
  if (!inp) return;
  inp.focus();
  inp.setSelectionRange(inp.value.length, inp.value.length);
}

function _cbRemoveRow(r) {
  _cbDeleted.push({ fightId: cbState.openId, row: r, at: cbState.rows.indexOf(r) });
  cbState.rows = cbState.rows.filter(x => x !== r);
  document.getElementById('cb-fight').focus({ preventScroll: true });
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

// ── Menus ────────────────────────────────────────────────────────────────────

// The fight's menus, and a stat block's: 4 under what opened them, and Enter puts one away.
const cbMenu = (rows, at) => uiMenuOpen(at, rows, { gap: 4, enter: true });

// ── Dragging a row, by a press that travels ──────────────────────────────────

// A row has no grip: a press becomes a drag once it travels, so a click still lands in the field.
function _cbDragRow(rowEl, e) {
  const list = document.getElementById('cb-list'), moving = _cbRowOf(rowEl);
  let target = null, below = false;
  const clear = () => list.querySelectorAll('.drop-above, .drop-below').forEach(x => x.classList.remove('drop-above', 'drop-below'));
  const move = (dx, dy, m) => {
    clear();
    target = null;
    const rows = [...list.querySelectorAll('.cb-row:not(.cleaned)')];   // drag never reaches into the Defeated line
    for (const el of rows) {
      const rc = el.getBoundingClientRect();
      if (m.clientY >= rc.top && m.clientY < rc.bottom) { target = el; below = m.clientY > rc.top + rc.height / 2; break; }
    }
    // Past the first or the last row by no more than one: farther out, or beside the list, is no place in it.
    const box = list.getBoundingClientRect(), slack = rowEl.offsetHeight * uiZoom();
    const out = m.clientX < box.left || m.clientX > box.right || m.clientY < box.top - slack || m.clientY > box.bottom + slack;
    if (out) target = null;
    else if (!target && rows.length) {
      const first = rows[0], last = rows[rows.length - 1];
      if (m.clientY < first.getBoundingClientRect().top) { target = first; below = false; }
      else if (m.clientY >= last.getBoundingClientRect().bottom) { target = last; below = true; }
    }
    if (target && target !== rowEl) target.classList.add(below ? 'drop-below' : 'drop-above');
  };
  const start = () => {
    if (document.activeElement) document.activeElement.blur();
    getSelection().removeAllRanges();
    rowEl.classList.add('dragging');
  };
  // The neighbours slide apart and the dropped row settles into its place.
  const up = (ev, moved, cancelled) => {
    if (!moved) return;
    if (cancelled) target = null;
    clear();
    rowEl.classList.remove('dragging');
    motionRows(list, '.cb-row', el => el.dataset.id, () => {
      if (target && target !== rowEl) {
        const dest = _cbRowOf(target);
        cbState.rows = cbState.rows.filter(x => x !== moving);
        cbState.rows.splice(cbState.rows.indexOf(dest) + (below ? 1 : 0), 0, moving);
        cbSave(false, true);
      }
      cbRender();
    });
  };
  uiPull(e, move, up, start);
}

// A column's width is a viewing preference, so it is kept apart from the fight and out of backups.
function cbCols() {
  let raw = null, old = null;
  try { raw = localStorage.getItem(CB_COLS_KEY); old = localStorage.getItem(CB_COLS_OLD_KEY); } catch (_) {}
  return combatReadCols(raw, old);
}

// A column _cbFitWidth shrank on a narrower window goes back to its saved or default width first.
function _cbApplyCols(el) {
  const cols = cbCols();
  for (const k of Object.keys(CB_COL_MIN)) {
    if (cols[k]) el.style.setProperty('--cb-' + k, cols[k] + 'px'); else el.style.removeProperty('--cb-' + k);
  }
  if (cols.listH) el.style.setProperty('--cb-list-h', cols.listH + 'px');
}

function _cbSaveCols(set) {
  const cols = cbCols();
  try { localStorage.setItem(CB_COLS_KEY, JSON.stringify(Object.assign(cols, set))); } catch (_) {}
}

// The table resizes from its right edge, bottom edge and corner. Width goes to the Attacks column,
// the one with the most to show; height is the rows' own, and they scroll inside it.
function _cbResizePanel(handle, e) {
  const fight = document.getElementById('cb-fight'), list = document.getElementById('cb-list'), z = uiZoom(), dir = handle.dataset.rs;
  const atk0 = fight.querySelector('.cb-colhdr > span:last-child').getBoundingClientRect().width / z;
  const h0 = list.getBoundingClientRect().height / z;
  let atk = atk0, h = h0;
  fwEdge(handle, e, (dx, dy) => {
    if (dir !== 'bottom') atk = _cbSetCol(fight, 'atk', atk0 + dx / z);
    if (dir !== 'right') {
      h = Math.min(Math.floor(_cbFitList(fight)), Math.round(Math.max(40, h0 + dy / z)));
      fight.style.setProperty('--cb-list-h', h + 'px');
    }
  }, () => {
    _cbSaveCols(dir === 'right' ? { atk } : dir === 'bottom' ? { listH: h } : { atk, listH: h });
    _cbPlaceFight(fight);
  });
}

// How far, in screen px, the columns run past the widest the window may be. ⚠ Its width is capped and its header gives way,
// so a button that comes into the header never takes the window over the rail.
function _cbOver(el) {
  el.style.maxWidth = (dockFreeRight() - 2 * FW_MARGIN) / uiZoom() + 'px';
  return el.querySelector('.cb-main').getBoundingClientRect().right - el.getBoundingClientRect().right;
}

// A wider column never takes the table past the rail: a right edge that would pass it pins there and the table
// moves left, and at the window's width less both margins the column stops. Returns the width written.
function _cbSetCol(fight, col, want) {
  const z = uiZoom();
  let width = Math.round(Math.max(CB_COL_MIN[col], want));
  fight.style.setProperty('--cb-' + col, width + 'px');
  const over = _cbOver(fight);
  if (over > 0) fight.style.setProperty('--cb-' + col, (width = Math.max(CB_COL_MIN[col], Math.floor(width - over / z))) + 'px');
  _cbClampFight(fight, parseFloat(fight.style.left), parseFloat(fight.style.top));
  return width;
}

// Widths saved on a wider window give way, Attacks first, without touching what is saved.
function _cbFitWidth(el) {
  const z = uiZoom(), spans = el.querySelectorAll('.cb-colhdr > span');
  for (const k of ['atk', 'name', 'hp', 'ac', 'init']) {
    const over = _cbOver(el);
    if (over <= 0) return;
    const w = spans[Object.keys(CB_COL_MIN).indexOf(k)].getBoundingClientRect().width / z;
    el.style.setProperty('--cb-' + k, Math.max(CB_COL_MIN[k], Math.floor(w - over / z)) + 'px');
  }
}

function _cbDragCol(handle, e) {
  const fight = document.getElementById('cb-fight'), col = handle.dataset.col, z = uiZoom();
  const start = handle.parentElement.getBoundingClientRect().width / z;
  let width = start;
  fwEdge(handle, e, dx => { width = _cbSetCol(fight, col, start + dx / z); }, () => {
    _cbSaveCols({ [col]: width });
    _cbPlaceFight(fight);
  });
}

// ── The Attacks cell: a double-click writes the DM's own line into the row's copy ──

function _cbEditAttacks(cell, r) {
  const sb = cbRowBlock(r), span = cell.querySelector('.cb-atk'), before = sb.quick !== undefined ? sb.quick : gsOf(sb) === GS_PF2 ? pf2StrikeLine(combatRowView(r)) : combatAttackLine(sb);
  uiEditHere(span, before, text => {
    const t = text.trim();
    if (t !== before) {
      if (t) sb.quick = t; else delete sb.quick;
      r.sbChanged = true;
      cbSave();
      bcRefresh(r);
    }
    cbRender();
  }, { ph: t('Attacks, spells, save DCs'), end: true, lines: true });
}

// ── Open, close, wiring ──────────────────────────────────────────────────────

// The list grows down to the window's bottom edge from wherever the panel sits; a taller saved height scrolls in it.
function _cbFitList(el) {
  const z = uiZoom(), list = document.getElementById('cb-list'), lr = list.getBoundingClientRect();
  const room = (innerHeight - FW_MARGIN - lr.top - (el.getBoundingClientRect().bottom - lr.bottom)) / z;
  list.style.maxHeight = Math.max(0, Math.floor(room)) + 'px';
  return room;
}

// Downwards the fight table keeps its header, column titles and one row in view, and the list gives up the rest.
function _cbClampFight(el, left, top) {
  const z = uiZoom(), list = document.getElementById('cb-list');
  const r = el.getBoundingClientRect(), lr = list.getBoundingClientRect();
  const row = list.firstElementChild ? list.firstElementChild.getBoundingClientRect().height : 40 * z;
  fwHold(el, left, top, lr.top - r.top + row + r.bottom - lr.bottom);
  _cbFitList(el); _cbHeadW = el.offsetWidth;
}

// The window's place, and the fight column's width and whether it is hidden (combatFights.js). The previous release
// reads only left and top.
function cbPos() {
  try { const pos = JSON.parse(localStorage.getItem(CB_POS_KEY) || 'null'); return pos && typeof pos === 'object' ? pos : {}; } catch (_) { return {}; }
}

function cbSavePos(set) {
  try { localStorage.setItem(CB_POS_KEY, JSON.stringify(Object.assign(cbPos(), set))); } catch (_) {}
}

function _cbPlaceFight(el) {
  const z = uiZoom(), pos = cbPos(), n = Number.isFinite;
  _cbApplyCols(el);
  _cbFitWidth(el);
  const w = el.getBoundingClientRect().width / z;
  _cbClampFight(el, n(pos.left) ? pos.left : dockFreeRight() / z - w - FW_MARGIN / z, n(pos.top) ? pos.top : 64 / z);
}

function cbIsOpen() { return motionOpen(document.getElementById('cb-fight')); }

function cbSetOpen(open) {
  const el = document.getElementById('cb-fight'), btn = document.getElementById('btn-combat');
  if (open) fwFront(el), motionShow(el, 'window', { from: btn, reveal: () => { el.hidden = false; cbRender(); cbFightsTitle(); _cbPlaceFight(el); } });
  else motionHide(el, 'window', { from: btn, glow: true, done: () => { el.hidden = true; } });
  dockRefreshRail();
  if (open) { hintsFightOpened(cbState.rows.length); return; }
  // It stays on screen until its exit ends, and a key pressed meanwhile is the map's.
  uiFieldSettle(el);
  if (el.contains(document.activeElement)) document.activeElement.blur();
  libPicksDrop(el);
  cbCloseFights(); hintsFightClosed();
  bcClose();
}

const _cbColHead = (label, col, cls, attrs) => uiCellHtml({ tag: 'span', kind: 'head', cls, attrs,
  html: `<span class="lbl">${label}</span>${col ? `${uiEdgeHtml({ kind: 'col', attrs: { 'data-col': col } })}` : ''}` });

function initCombatTracker() {
  initGameSystem(); _cbLoad();
  const rs = side => uiEdgeHtml({ kind: ['in', side], attrs: { 'data-rs': side } });
  const fight = _uiNode(uiWinHtml({ id: 'cb-fight', kind: 'free', attrs: { hidden: true }, html: uiSideHtml(cbFightsCol()) + `<div class="cb-main">
    ${cbHeadHtml()}
    ${uiTrowHtml({ kind: 'head', cls: 'cb-colhdr', html: `${_cbColHead('Init', 'init', 'sort c cb-initsort', { title: 'Sort by initiative' })}${_cbColHead('Name', 'name')}${
      _cbColHead('HP', 'hp')}${_cbColHead('AC', 'ac', 'c')}${_cbColHead('Attacks')}` })}
    <div id="cb-list"></div>${uiBarHtml({ id: 'cb-foot', kind: 'foot', cls: 'cb-foot' })}
    ${rs('right')}${rs('bottom')}${rs('corner')}</div>` }));
  document.body.append(fight);
  _cbApplyCols(fight);
  window.addEventListener('resize', () => { if (cbIsOpen()) _cbPlaceFight(fight); });

  // One thing a press: the picked row, then the table.
  fwEscape(fight, () => { if (cbPickedId() !== null) cbPickRow(null); else cbSetOpen(false); });
  fwKeepKeys(fight);
  // The map's own handlers listen on the document; nothing typed or clicked here is theirs.
  fight.addEventListener('keydown', e => {
    e.stopPropagation();
    if (uiTyping(e.target)) return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey && _cbUndoDelete()) e.preventDefault();
    const r = (e.code === 'Delete' || e.code === 'Backspace') && cbState.rows.find(x => x.id === cbPickedId());
    if (r) { e.preventDefault(); _cbRemoveRow(r); }
  });
  fight.addEventListener('mousedown', () => fwFront(fight), true);
  fight.addEventListener('mousedown', e => {
    e.stopPropagation();
    const size = e.target.closest('.ui-edge[data-col]'), side = e.target.closest('.ui-edge[data-rs]');
    if (size) { _cbDragCol(size, e); return; }
    if (side) { _cbResizePanel(side, e); return; }
    if (e.target.closest('[data-drag]')) fwDrag(fight, e, (left, top) => _cbClampFight(fight, left, top), () => cbSavePos({ left: parseFloat(fight.style.left), top: parseFloat(fight.style.top) }));
    // A press on anything but a field or a button puts the keys in the table.
    if (!e.target.closest('input, button, .cb-atk.editing')) fight.focus({ preventScroll: true });
  });

  const list = document.getElementById('cb-list');
  list.addEventListener('input', e => {
    const f = e.target.dataset.f, r = _cbRowOf(e.target);
    if (!f || !r || _cbNotNumber(e.target)) return;
    r[f] = e.target.value;
    const sb = cbRowBlock(r);
    if (f === 'hp') {
      const hp = combatRowHpState(combatFirstNum(combatRowView(r).hp), r.hp), rowEl = e.target.closest('.cb-row');
      e.target.nextElementSibling.innerHTML = _cbSumHtml(hp.value);
      rowEl.classList.remove('low', 'dead');
      if (_cbHpClass(r, hp)) rowEl.classList.add(_cbHpClass(r, hp));
      cbHpWiden(e.target);
    }
    // An elite or weak row's typed AC is the DM's own and stays over its version's; its copy keeps the creature's.
    if (f === 'ac') { if (r.adj) r.acOwn = true; else { sb.ac = combatSetFirstNum(sb.ac, r.ac.trim()); _cbRowEdited(r, 'ac'); } }
    if (f === 'name') {
      sb.name = combatBaseName(r.name);
      _cbRowEdited(r, 'name');
      _cbSuggest(e.target, r);
    }
    cbSaveSoon(true); cbSortRefresh();
  });
  list.addEventListener('focusin', e => {
    if (e.target.dataset.f !== 'hp') return;
    const i = e.target;
    cbHpFocus(i);
    setTimeout(() => i.setSelectionRange(i.value.length, i.value.length));
  });
  list.addEventListener('keydown', e => {
    if (e.ctrlKey && e.code === 'KeyD' && e.target.dataset.f) {
      const r = _cbRowOf(e.target);
      if (!r) return;
      e.preventDefault();
      const c = _cbDuplicateRow(r);
      const next = document.querySelector(`#cb-list .cb-row[data-id="${c.id}"] [data-f="${e.target.dataset.f}"]`);
      if (next) next.focus();
      return;
    }
  });
  // Grey-out waits until the field is left, so a row never changes under the caret.
  list.addEventListener('focusout', e => {
    if (!e.target.dataset.f) return;
    _cbSuggestClose();
    const r = _cbRowOf(e.target);
    if (_cbNotNumber(e.target)) e.target.value = r ? r[e.target.dataset.f] || '' : '';
    if (r && e.target.dataset.f === 'hp') {
      _cbTakeMax(r);
      const cell = e.target.closest('.cb-cell.hp');
      cell.classList.remove('wide');
      cell.style.removeProperty('--cb-over');
      const revived = combatReviveRows([r]);
      e.target.closest('.cb-row').classList.toggle('gone', combatIsDefeated(r));
      cbHeadRefresh();
      // A row that leaves the Defeated line moves at once, and the field the DM moved to keeps the focus.
      if (revived) {
        cbSave(false, true);
        _cbRenderKeepFocus(e.relatedTarget);
        return;
      }
    }
    cbSave(false, true);
    uiAfterPress(() => { if (!list.contains(document.activeElement)) cbRender(); });
  });
  list.addEventListener('mousedown', e => {
    const rowEl = e.target.closest('.cb-row:not(.cleaned)');
    // A focused add square would light the Name cell's :focus-within ring as if it were being edited.
    if (e.target.closest('.cb-addcond')) e.preventDefault();
    if (rowEl && e.button === 0 && !e.target.closest('button, .cb-atk.editing')) _cbDragRow(rowEl, e);
  });
  initCombatRows(fight, list);

  document.getElementById('cb-close').addEventListener('click', () => cbSetOpen(false));
  document.getElementById('btn-combat').addEventListener('click', () => cbSetOpen(fwWanted(fight)));

  initBestiary();
  initCombatHead(); initCombatFights(); initCombatSort(); initInitiativeTv(); initCombatFooter();
}
