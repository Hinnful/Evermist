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

function _cfOpen() { return _cfById(cbState.openId); }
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

const _cfById = id => cbState.fights.find(f => f.id === id);
const _cfIds = () => cbState.fights.map(f => f.id);
// A fight the layout does not list yet (one made on the previous release, by Claude or by an import) stands at the
// top of Ungrouped; one it lists that is gone (in the Trash) keeps its place for a restore and is not drawn.
const _cfLib = () => libNormalize(_cfL || libEmpty(), _cfIds());
const _cfGroupName = gk => (_cfL && _cfL.groups[gk] ? _cfL.groups[gk].name : gk);

function _cfSave(edited) {
  if (!_cfL) return;
  if (edited) _cfL.at = Date.now();
  try { localStorage.setItem(LIB_FIGHTS_KEY, JSON.stringify(Object.assign({}, _cfL, libStored(_cfL)))); } catch (err) { uiSaveFailed('fights', err); }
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
  present: () => _cfIds(), query: () => _cfQuery, label: id => _cfName(_cfById(id)), rows: ids => ids.map(_cfRow),
  // A folded group holding the fight on the TV says so.
  head: (gh, ids) => { if (ids.includes(initiativeTvFight())) gh.querySelector('.lib-name').after(_uiNode(uiStatusHtml(_cfTv()))); },
});

// ─── The column ──────────────────────────────────────────────────────────────

function _cfRow(id) {
  const f = _cfById(id);
  // A fight of the system not picked in Settings names its own, as the row's meta.
  const row = uiRow({ edge: true, on: f.id === cbState.openId, cls: 'mu-row cf-row', label: _cfName(f), nmCls: 'lib-name', status: id === initiativeTvFight() && _cfTv(),
    meta: gsOf(f) !== gameSystemNow() ? gsLabel(gsOf(f)) : undefined, attrs: { 'data-lib-key': f.id } });
  row.append(libMoreBtn());
  return row;
}

const _cfTv = () => ({ kind: 'live', label: t('On TV') });

const _cfDraw = () => _cfLp.draw();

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
  uiMenuClose();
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
  const f = _cfById(id), row = document.querySelector('#cf-list .cf-row[data-lib-key="' + CSS.escape(id) + '"]');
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
  const L = _cfLib(), fights = ids.map(_cfById).filter(Boolean);
  const items = fights.map(f => {
    const at = libWhere(L, f.id), layout = at && { group: at.group, name: at.group != null ? L.groups[at.group].name : null, index: at.index };
    return { kind: 'fight', key: f.id, name: _cfName(f), rec: Object.assign({ id: f.id, name: f.name, rows: combatFightRows(cbState, f) }, gsOf(f) === GS_PF2 ? { system: GS_PF2 } : {}, layout ? { layout } : {}),
      place: cbState.fights.indexOf(f) };
  });
  if (!items.length) return;
  const back = await trashItems(items);
  if (!back) return;
  for (const f of fights) {
    if (!cbState.fights.some(x => x.id === f.id)) continue;
    if (f.id === cbState.openId) bcClose();
    combatDeleteFight(cbState, f.id, combatFightId, gameSystemNow());
  }
  cbSave();
  cbRender();
  cbFightsTitle();
  _cfLp.trashed(uiTrashed('fight', items.map(x => x.name), back));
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
  sceneTrash.moves(items, back);
}

// ─── What Claude's fight tools read and change (mcpFights.js) ────────────────

function cbFightsLayout() { return _cfLib(); }
function cbFightsCommit(L) { _cfPut(L); _cfDraw(); }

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

// The window after the column changed width: kept left of the rail, the table's columns giving way only when it must and
// taking their own widths back with the room, or the window would open wider after a restart and off its place.
function _cfRefit() {
  const el = _cfEl('cb-fight');
  _cbApplyCols(el);
  _cbFitWidth(el);
  _cbClampFight(el, parseFloat(el.style.left), parseFloat(el.style.top));
}

// The table keeps its width: hiding the column takes its width off the window, showing it gives it back.
function _cfToggleList() {
  _cfGeo.listHidden = !_cfGeo.listHidden;
  if (_cfGeo.listHidden) { uiMenuClose(); _cfLp.dropBlank(); }
  _cfApplyGeo();
  _cfSaveGeo();
  if (cbIsOpen()) _cfRefit();
}

function _cfEdge(e) {
  const z = uiZoom(), w0 = _cfGeo.listW;
  const set = w => { _cfGeo.listW = Math.round(Math.max(CF_LIST_MIN, w)); _cfApplyGeo(); _cfRefit(); };
  fwEdge(e.currentTarget, e, dx => {
    set(w0 + dx / z);
    // The table gives way first (combatTracker.js _cbFitWidth), as far as its columns go; the list stops there.
    const over = _cbOver(_cfEl('cb-fight'));
    if (over > 0) set(Math.floor(_cfGeo.listW - over / z));
  }, _cfSaveGeo);
}

// The header's start: the column's button, then the open fight's name as the window title and `after` beside it.
function cbFightsHeadHtml(after) {
  return uiButtonHtml({ kind: 'icon', icon: 'sidebar', attrs: { id: 'cf-list-btn' } }) +
    `<span class="cb-hl">${uiTitleHtml({ id: 'cf-title', cls: 'cf-title', attrs: { 'data-no-i18n': true } })}${after}</span>`;
}

const cbFightsCol = () => ({ id: 'cf-col', cls: 'cf-col', edge: { id: 'cf-edge', attrs: { title: 'Drag to resize' } },
  head: { title: 'Your fights', end: uiButtonHtml({ icon: 'plus', label: 'New fight', cls: 'dk-addb', attrs: { id: 'cf-new' } }) },
  find: uiSearchHtml({ id: 'cf-find', ph: 'Find a fight', cls: 'mu-filterfield' }),
  rows: '<div class="mu-list cf-list" id="cf-list" data-no-i18n></div>' });

// As the window shuts: the blank group goes and a menu or name field closes with it.
function cbCloseFights() {
  uiMenuClose();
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
  uiSearchWire(find, q => { _cfQuery = q; _cfDraw(); });
  list.addEventListener('click', e => {
    const row = e.target.closest('.cf-row');
    if (!row || e.detail > 1 || e.target.closest('.lib-more, input') || row.dataset.libKey === cbState.openId) return;
    _cfSwitch(row.dataset.libKey);
  });
  libraryList(list, {
    scroller: list,
    rename: _cfRename,
    duplicate: id => cbDuplicateFight(id),
    del: ids => _cfDelete(ids),
    pane: _cfLp,
  });
  cbFightsTitle();
}
