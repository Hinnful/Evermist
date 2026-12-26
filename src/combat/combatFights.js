// combatFights.js — the fight list: a column on the left of the fight window, on the shared list parts
// (libraryList.js, libraryPane.js): its head (the title, New group, + New fight), Find a fight, the groups and fights,
// ⋯ and right-click, rename, duplicate, delete to the Trash and switch; the column's button and edge; the open fight's
// name as the window title. The order and groups are evermist.fightsLayout (libraryPlan.js), the fights fightPlan.js's.
// A fight or monster another computer deleted goes to this Trash.

const CF_SHUT_KEY = 'evermist.fightsShut';
const CF_LIST_MIN = 240;
let _cfL = null;        // evermist.fightsLayout, null until the DM first orders, groups or adds a fight
let _cfQuery = '';
// The column's width and whether it is hidden, kept with the window's place (evermist.combatPos).
const _cfGeo = { listW: CF_LIST_MIN, listHidden: false };

function _cfOpen() { return cbState.fights.find(f => f.id === cbState.openId); }
const _cfEl = id => document.getElementById(id);

// The names fightPlan.js gives a fight nobody has named yet are the app's words, not the DM's.
const _cfName = f => combatFightLabel(f.name, t);

// What a fight holds, for a mention's preview and a search row.
function _cfCount(f) {
  const rows = combatFightRows(cbState, f), en = rows.filter(r => r.side === 'enemy').length, al = rows.length - en;
  if (!rows.length) return t('empty');
  return [en ? t.plural(en, '{n} enemy', '{n} enemies') : '', al ? t.plural(al, '{n} ally', '{n} allies') : ''].filter(Boolean).join(', ');
}

// ─── Order and groups ────────────────────────────────────────────────────────

const _cfIds = () => cbState.fights.map(f => f.id);
// A fight the layout does not list yet (one made on the previous release, by Claude or by an import) stands at the
// top of Ungrouped; one it lists that is gone (in the Trash) keeps its place for a restore and is not drawn.
const _cfLib = () => libNormalize(_cfL || libEmpty(), _cfIds());
const _cfGroupName = gk => (_cfL && _cfL.groups[gk] ? _cfL.groups[gk].name : gk);

function _cfSave(edited) {
  if (!_cfL) return;
  if (edited) _cfL.at = Date.now();
  try { localStorage.setItem(LIB_FIGHTS_KEY, JSON.stringify(Object.assign({}, _cfL, libStored(_cfL)))); } catch (err) { notesSaveFailed('fights', err); }
  syncNoteLocal(LIB_FIGHTS_KEY);
}

// A layout written whole: a fight placed by the app (a new one, a copy, a restore, Claude's group).
function _cfPut(L) {
  if (!_cfL) _cfL = { v: LIB_V, at: 0, order: [], groups: Object.create(null), groupOrder: [] };
  Object.assign(_cfL, { order: L.order, groups: L.groups, groupOrder: L.groupOrder });
  _cfSave(true);
}

// What a backup carries of the order and groups: the live fights' places, null before the DM ordered anything.
function cbFightsBackupLayout() { return _cfL ? libLayoutFor(_cfLib(), _cfIds()) : null; }

// The fights a backup added take the file's group and place; the ones already here keep this library's.
function cbFightsAdoptBackup(raw, added) {
  const theirs = cleanFightsLayout(raw);
  if (!theirs || !added || !added.length) return;
  _cfPut(libLayoutMerge(_cfL || libEmpty(), theirs, added));
  _cfDraw();
}

// Another computer's layout, taken whole (syncLayoutAdopt).
function fightsLayoutAdopt(theirs) { _cfLp.adopt(theirs); }

const _cfLp = libraryPane({
  shutKey: CF_SHUT_KEY, root: () => _cfEl('cf-list'), lib: () => _cfLib(), nameOf: gk => _cfGroupName(gk),
  get: () => _cfL, put: L => { _cfL = L; }, seed: () => Object.assign({ v: LIB_V, at: 0 }, _cfLib()),
  save: edited => _cfSave(edited), render: () => _cfDraw(),
});

// ─── The column ──────────────────────────────────────────────────────────────

function _cfRow(f, tv) {
  const row = document.createElement('div');
  row.className = 'ui-row edge mu-row cf-row' + (f.id === cbState.openId ? ' on' : '');
  row.dataset.libKey = f.id;
  row.innerHTML = '<span class="nm lib-name"></span>';
  row.firstChild.textContent = _cfName(f);
  if (f.id === tv) row.appendChild(_cfTvMark());
  // A fight of the system not picked in Settings names its own, as the row's meta.
  if (gsOf(f) !== gameSystemNow()) {
    const mt = document.createElement('span');
    mt.className = 'mt cf-sys';
    mt.textContent = gsLabel(gsOf(f));
    row.appendChild(mt);
  }
  row.append(libMoreBtn());
  return row;
}

function _cfTvMark() {
  const s = document.createElement('span');
  s.className = 'ui-status live cf-tv';
  s.textContent = t('On TV');
  return s;
}

// Ungrouped first, with no heading while there are no groups. A search opens every group and leaves out the ones
// with no match; a folded group holding the fight on the TV says so on its heading.
function _cfDraw() {
  const list = _cfEl('cf-list');
  if (!list || libHold(list)) return;
  const words = _cfQuery.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const byId = new Map(cbState.fights.map(f => [f.id, f]));
  const match = id => words.every(w => _cfName(byId.get(id)).toLocaleLowerCase().includes(w));
  const sections = libSections(_cfLib(), _cfIds()), tv = initiativeTvFight();
  list.textContent = '';
  for (const sec of sections) {
    const items = sec.items.filter(match);
    if (words.length && !items.length) continue;
    if (sections.length === 1) { items.forEach(id => list.appendChild(_cfRow(byId.get(id), tv))); continue; }
    const shut = !words.length && _cfLp.shut(sec.key);
    const el = libSection(sec.key, sec.key ? sec.name : t('Ungrouped'), shut);
    if (shut && items.includes(tv)) el.querySelector('.lib-gh .sp').before(_cfTvMark());
    const body = el.querySelector('.lib-body');
    if (sec.blank && !items.length) body.appendChild(libBlankRow());
    else if (!items.length) el.classList.add('lib-empty');
    for (const id of items) body.appendChild(_cfRow(byId.get(id), tv));
    list.appendChild(el);
  }
  if (words.length && !list.children.length) {
    const none = document.createElement('div');
    none.className = 'ui-empty cf-none';
    none.textContent = t('No fight has that name.');
    list.appendChild(none);
  }
}

// The open fight lit in place, so a switch never rebuilds the row a double-click's second click lands on.
function _cfLit() {
  for (const row of document.querySelectorAll('#cf-list .cf-row')) row.classList.toggle('on', row.dataset.libKey === cbState.openId);
}

function cbFightsTitle() {
  const title = _cfEl('cf-title'), f = _cfOpen();
  if (title && f) title.textContent = _cfName(f);
  _cfDraw();
  initiativeTvButton();
}

function _cfSwitch(id) {
  searchRecentAdd('fight:' + id);
  bcClose();
  cbCloseMenu();
  combatOpenFight(cbState, id);
  cbSave();
  cbRender();
  const title = _cfEl('cf-title');
  if (title) title.textContent = _cfName(_cfOpen());
  _cfLit();
  initiativeTvButton();
}

// The search's pick and a note's mention: the window on that fight, the column shown, the fight's group open and the
// search cleared, the row scrolled to.
function cbShowFight(id) {
  if (!cbState.fights.some(f => f.id === id)) return;
  if (_cfGeo.listHidden) _cfToggleList();
  _cfSetQuery('');
  const at = libWhere(_cfLib(), id);
  if (at && at.group != null && _cfLp.shut(at.group)) _cfLp.fold(at.group);
  _cfSwitch(id);
  _cfDraw();
  const row = document.querySelector('#cf-list .cf-row[data-lib-key="' + CSS.escape(id) + '"]');
  if (row) row.scrollIntoView({ block: 'nearest' });
}

function _cfSetQuery(q) {
  _cfQuery = q;
  const f = _cfEl('cf-find');
  if (f && f.value !== q) f.value = q;
}

function _cfRename(id) {
  const f = cbState.fights.find(x => x.id === id), row = document.querySelector('#cf-list .cf-row[data-lib-key="' + CSS.escape(id) + '"]');
  if (!f || !row) return;
  libEditName(row.querySelector('.lib-name'), _cfName(f), text => {
    if (text) { combatRenameFight(cbState, id, text, t); cbSave(); }
    cbFightsTitle();
  });
}

// New fight: under the open one, in its group, its name open for typing.
function _cfNew() {
  const was = cbState.openId;
  bcClose();
  _cfSetQuery('');
  combatAddFight(cbState, combatFightId, gameSystemNow());
  _cfPut(libPlaceAfter(_cfLib(), was, cbState.openId));
  cbSave();
  cbRender();
  cbFightsTitle();
  _cfRename(cbState.openId);
}

// The copy stands right under its original, in its group, and is not opened. Claude's duplicate_fight comes here too.
function cbDuplicateFight(id) {
  const before = new Set(_cfIds());
  combatDuplicateFight(cbState, id, combatFightId);
  const copy = cbState.fights.find(f => !before.has(f.id));
  _cfPut(libPlaceAfter(_cfLib(), id, copy.id));
  cbSave();
  cbFightsTitle();
  return copy;
}

// No question: each fight goes whole to the Trash first, with its group and place in the layout, then leaves the list.
// A started fight leaves the TV with it (initiativeTv.js), and the last one gives way to an empty "Fight".
async function _cfDelete(ids) {
  const L = _cfLib(), fights = ids.map(id => cbState.fights.find(f => f.id === id)).filter(Boolean);
  const items = fights.map(f => {
    const at = libWhere(L, f.id), layout = at && { group: at.group, name: at.group != null ? L.groups[at.group].name : null, index: at.index };
    return { kind: 'fight', key: f.id, name: _cfName(f), rec: Object.assign({ id: f.id, name: f.name, rows: combatFightRows(cbState, f) }, gsOf(f) === GS_PF2 ? { system: GS_PF2 } : {}, layout ? { layout } : {}),
      place: cbState.fights.indexOf(f) };
  });
  if (!items.length) return;
  let trashed;
  try { trashed = await sceneTrash.putItems(items, Date.now()); }
  catch (err) { console.error('[trash]', err); return; }
  for (const f of fights) {
    if (!cbState.fights.some(x => x.id === f.id)) continue;
    if (f.id === cbState.openId) bcClose();
    combatDeleteFight(cbState, f.id, combatFightId, gameSystemNow());
  }
  cbSave();
  cbRender();
  cbFightsTitle();
  showItemsUndo(trashed, items.length === 1 ? t('"{name}" moved to Trash', { name: items[0].name }) : t.plural(items.length, '{n} fight moved to Trash', '{n} fights moved to Trash'));
}

// Back from the Trash at its old place, not opened and not started; the save stamps it an edit now. The layout puts it
// where it still lists it, else where the record says it stood; a fight another computer deleted carries no place and
// stands where the layout lists it, else at the top of Ungrouped.
sceneTrash.itemKind('fight', (rec, place) => {
  if (!combatRestoreFight(cbState, rec, place)) return false;
  const L = libPutBack(_cfL || libEmpty(), rec.id, rec.layout);
  if (libWhere(L, rec.id) && !(_cfL && libWhere(_cfL, rec.id))) _cfPut(L);
  cbSave();
  cbRender();
  cbFightsTitle();
  return true;
});

// What another computer deleted goes to this Trash at its deletion time (just after the merge), and what came back leaves.
function cbTrashMoves(m) {
  const items = m.fights.map(f => ({ kind: 'fight', key: f.rec.id, name: combatFightLabel(f.rec.name, t), rec: f.rec, place: f.place, at: f.at }))
    .concat(m.blocks.map(b => ({ kind: 'monster', key: b.rec.uid, name: b.rec.name, rec: b.rec, at: b.at })));
  const back = m.back.fights.map(id => 'fight:' + id).concat(m.back.uids.map(u => 'monster:' + u));
  sceneTrash.putItems(items, Date.now()).then(() => sceneTrash.dropItems(back)).catch(err => console.error('[trash]', err));
}

// ─── What Claude's fight tools read and change (mcpFights.js) ────────────────

function cbFightsLayout() { return _cfLib(); }
function cbFightsCommit(L) { _cfPut(L); _cfDraw(); }
function cbFightsGroupKey() { return libGroupKey(Date.now(), Math.random()); }

// ─── The column's button and edge ────────────────────────────────────────────

function _cfSaveGeo() { cbSavePos({ listW: _cfGeo.listW, listHidden: _cfGeo.listHidden }); }

function _cfApplyGeo() {
  const col = _cfEl('cf-col'), btn = _cfEl('cf-list-btn');
  col.hidden = _cfGeo.listHidden;
  col.style.width = _cfGeo.listW + 'px';
  _cfEl('cb-fight').classList.toggle('cf-on', !_cfGeo.listHidden);
  btn.classList.toggle('on', !_cfGeo.listHidden);
  btn.title = t(_cfGeo.listHidden ? 'Show the fight list' : 'Hide the fight list');
}

// The window after the column changed width: kept left of the rail, the table's columns giving way only when it must.
function _cfRefit() {
  const el = _cfEl('cb-fight');
  _cbFitWidth(el);
  _cbClampFight(el, parseFloat(el.style.left), parseFloat(el.style.top));
}

// The table keeps its width: hiding the column takes its width off the window, showing it gives it back.
function _cfToggleList() {
  _cfGeo.listHidden = !_cfGeo.listHidden;
  if (_cfGeo.listHidden) { libCloseMenu(); _cfLp.dropBlank(); }
  _cfApplyGeo();
  _cfSaveGeo();
  if (cbIsOpen()) _cfRefit();
}

function _cfEdge(e) {
  e.preventDefault();
  e.stopPropagation();
  const edge = e.currentTarget, z = cbZoom(), x0 = e.clientX, w0 = _cfGeo.listW;
  // The table gives way as far as its columns' least widths (combatTracker.js _cbFitWidth), never past the rail.
  const table = Object.values(CB_COL_MIN).reduce((a, b) => a + b, 0);
  edge.classList.add('drag');
  const move = m => {
    const most = Math.max(CF_LIST_MIN, Math.floor((dockFreeRight() - 2 * CB_EDGE) / z - table - 2));
    _cfGeo.listW = Math.round(Math.max(CF_LIST_MIN, Math.min(most, w0 + (m.clientX - x0) / z)));
    _cfApplyGeo();
    _cfRefit();
  };
  const up = () => { window.removeEventListener('mousemove', move); edge.classList.remove('drag'); _cfSaveGeo(); };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up, { once: true });
}

// The header's start: the column's button, then the open fight's name as the window title and `after` beside it.
function cbFightsHeadHtml(after) {
  return `<button class="ui-btn icon" id="cf-list-btn">${uiIcon('sidebar')}</button>
    <span class="cb-hl"><span class="ui-wtitle cf-title" id="cf-title" data-no-i18n></span>${after}</span>`;
}

function cbFightsColHtml() {
  return `<div class="cf-col" id="cf-col">
      <div class="ui-whead list cf-head"><span class="ui-wtitle">Your fights</span>
        <button class="ui-btn dk-addb" id="cf-new">${uiIcon('plus', 14)}<span>New fight</span></button></div>
      <div class="cf-findrow"><div class="ui-field cp-field mu-filterfield">${uiIcon('search')}
        <input id="cf-find" type="text" spellcheck="false" placeholder="Find a fight"></div></div>
      <div class="mu-list cf-list" id="cf-list" data-no-i18n></div>
      <div class="cf-edge" id="cf-edge" title="Drag to resize"></div>
    </div>`;
}

// As the window shuts: the blank group goes and a menu or name field closes with it.
function cbCloseFights() {
  libCloseMenu();
  _cfLp.dropBlank();
}

function initCombatFights() {
  _cfL = libParse(localStorage.getItem(LIB_FIGHTS_KEY), cleanFightsLayout);
  const pos = cbPos(), list = _cfEl('cf-list'), find = _cfEl('cf-find');
  if (Number.isFinite(pos.listW)) _cfGeo.listW = Math.max(CF_LIST_MIN, Math.round(pos.listW));
  _cfGeo.listHidden = pos.listHidden === true;
  _cfApplyGeo();
  _cfEl('cf-list-btn').addEventListener('click', _cfToggleList);
  _cfEl('cf-edge').addEventListener('mousedown', _cfEdge);
  _cfEl('cf-new').addEventListener('click', _cfNew);
  libNewGroupBtn(_cfEl('cf-new'), () => { _cfSetQuery(''); _cfLp.newGroup(null); });
  find.addEventListener('input', () => { _cfQuery = find.value; _cfDraw(); });
  find.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !find.value) return;
    e.stopPropagation();
    _cfSetQuery('');
    _cfDraw();
  });
  list.addEventListener('click', e => {
    const row = e.target.closest('.cf-row');
    if (!row || e.detail > 1 || e.target.closest('.lib-more, input') || row.dataset.libKey === cbState.openId) return;
    _cfSwitch(row.dataset.libKey);
  });
  libraryList(list, {
    redraw: _cfDraw,
    scroller: list,
    filtering: () => !!_cfQuery.trim(),
    groups: () => libSections(_cfLib(), _cfIds()).filter(s => s.key).map(s => ({ key: s.key, name: s.name })),
    rename: _cfRename,
    duplicate: id => cbDuplicateFight(id),
    del: ids => _cfDelete(ids),
    moveTo: (ids, g) => _cfLp.commit(libMove(_cfLib(), ids, g, null)),
    move: (ids, g, before) => _cfLp.commit(libMove(_cfLib(), ids, g, before)),
    hold: _cfLp.hold,
    newGroup: _cfLp.newGroup,
    groupRename: _cfLp.renameGroup,
    ungroup: g => _cfLp.commit(libUngroup(_cfLib(), g)),
    fold: _cfLp.fold,
    pane: _cfLp,
  });
  cbFightsTitle();
}
