// combatFights.js — the fight list: a column on the left of the fight window, a `kit.list` with libraryPane.js's order: its head
// (the title, New group, + New fight), Find a fight, the groups and fights, ⋯ and right-click, rename, duplicate, delete to the
// Trash and switch. The order and groups are evermist.fightsLayout (libraryPlan.js), the fights fightPlan.js's.
// A fight or monster another computer deleted goes to this Trash.

const CF_SHUT_KEY = 'evermist.fightsShut';
let _cfL = null;        // evermist.fightsLayout, null until the DM first orders, groups or adds a fight
let _cfQuery = '';

function _cfOpen() { return _cfById(cbState.openId); }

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
  shutKey: CF_SHUT_KEY, nameGroup: gk => _cfList.nameGroup(gk), lib: () => _cfLib(), nameOf: gk => _cfGroupName(gk),
  get: () => _cfL, put: L => { _cfL = L; }, seed: () => Object.assign({ v: LIB_V, at: 0 }, _cfLib()),
  save: edited => _cfSave(edited), render: () => _cfDraw(),
  present: () => _cfIds(), query: () => _cfQuery, label: id => _cfName(_cfById(id)),
  // A folded group holding the fight on the TV says so.
  status: ids => ids.includes(initiativeTvFight()) && _cfTv(),
});

// ─── The column ──────────────────────────────────────────────────────────────

function _cfRow(id) {
  const f = _cfById(id), name = _cfName(f);
  // A fight of the system not picked in Settings names its own, as the row's meta.
  return { key: id, name, on: id === cbState.openId, status: id === initiativeTvFight() && _cfTv(), meta: gsOf(f) !== gameSystemNow() ? gsLabel(gsOf(f)) : undefined };
}

const _cfTv = () => ({ kind: 'live', label: t('On TV') });

const _cfList = kit.list('cf-list', { show: () => _cfLp.show(_cfRow), acts: { ..._cfLp.acts,
  // A double click's second press renames, and never opens.
  press(id, { count }) { if (count < 2 && id !== cbState.openId) _cfSwitch(id); },
  rename(id, text) {
    if (text) { combatRenameFight(cbState, id, text, t); cbSave(); }
    cbFightsTitle();
  },
  duplicate(id) { _cfLp.mark(); cbDuplicateFight(id); },
  del: ids => _cfDelete(ids),
} });
const _cfDraw = () => _cfList.draw();

const _cfSide = () => kit.sideList({ title: 'Your fights', group: { act: 'newGroup', title: 'New group' }, add: { name: 'cf-new', act: 'newFight', label: 'New fight' },
  find: { name: 'cf-find', act: 'findFight', ph: 'Find a fight', value: _cfQuery }, list: { name: 'cf-list' } });

const cbFightsActs = {
  newFight: () => _cfNew(),
  newGroup() { _cfSetQuery(''); _cfLp.newGroup(null); },
  findFight(at, { value }) { _cfSetQuery(value); _cfDraw(); },
};

// The open fight's name in the header, and the list.
function cbFightsTitle() {
  if (!_cbWin) return;
  cbHeadRefresh();
  _cfDraw();
}

function _cfSwitch(id) {
  searchRecentAdd('fight:' + id);
  bcClose();
  kit.menuShut();
  combatOpenFight(cbState, id);
  cbSave();
  cbRender();
  _cfDraw();
}

// The search's pick and a note's mention: the window on that fight, the column shown, the fight's group open and the
// search cleared, the row scrolled to.
function cbShowFight(id) {
  if (!cbState.fights.some(f => f.id === id)) return;
  if (_cbWin.listHidden()) _cbWin.turnList();
  _cfSetQuery('');
  const at = libWhere(_cfLib(), id);
  if (at && at.group != null && _cfLp.shut(at.group)) _cfLp.fold(at.group);
  _cfSwitch(id);
  _cfList.reveal(id, true);
}

function _cfSetQuery(q) {
  _cfQuery = q;
  if (_cbWin) _cbWin.list();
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
  _cfList.name(cbState.openId);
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

// The blank group goes as the column is hidden or the window shuts.
function cbDropBlank() { _cfLp.dropBlank(); }

function _cfLoad() { _cfL = libParse(localStorage.getItem(LIB_FIGHTS_KEY), cleanFightsLayout); }
