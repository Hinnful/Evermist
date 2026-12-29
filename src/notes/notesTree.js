'use strict';
// notesTree.js — the Notes window's tree: its rows, clicks, keys, menus, the undo of its drops, and what New, Rename,
// Delete and Show on map do for each kind. The tree's shape is notesTreePlan.js; its drag is notesTreeDrag.js.
//
// ⚠ EVERY NAME REACHES THE DOM THROUGH textContent: map and room names come from imported files.

// A kind's icon from icons.js: a group is the pin, a Notes group the folder.
const NT_ICON_KEY = { place: 'pin', ngroup: 'folder' };

let _ntRoot = null;
let _ntOpen = new Set();
let _ntSig = '';
let _ntSel = null;            // the shown node's key
let _ntCur = null;            // the key the keyboard is on
let _ntRows = [];
let _ntRenaming = null;
let _ntUndoSteps = [];       // the tree's drops, newest last: { lists: [{ key, was }], world, entry }
let _ntReadStarted = false;

const _ntList = () => document.getElementById('nw-tl');
const _ntQuery = () => document.getElementById('nw-find').value;

// Names only: the tree shows no note, and a note commit must not cost a rebuild of every map's text.
function _ntInput() {
  const rooms = {};
  for (const s of allScenes) { const r = searchRoomsOf(s.id); if (r) rooms[s.id] = r.map(x => ({ id: x.id, uid: x.uid, name: x.name })); }
  return {
    scenes: allScenes.map(s => ({ id: s.id, name: s.name, group: sanitizeGroupName(s.group) })),
    groups: _mxGroupNames().map(name => { const rec = worldPlaceByName(name); return { name, uid: mxGroupUidPeek(name), outline: rec ? wmOutline(rec) : [] }; }),
    roads: worldRoadRecords().map(r => ({ uid: r.uid, name: r.name })),
    entries: notesEntriesAll().map(e => ({ id: e.id, kind: e.kind, name: e.name, parent: e.parent, order: e.order })), rooms, order: notesOrderAll(),
  };
}

// What the tree is built from, cheap enough for every pointer move: the counters of the entries, the order, the notes
// and the read maps' rooms (mxRev, searchRoomsRev), and the small parts no counter covers: the maps' names and groups,
// the groups' uids and shapes, the roads, and the open map's rooms, which change live as the DM draws.
function _ntStamp() {
  const here = !panesActive && currentScene ? currentScene.id : null;
  return mxRev() + '|' + searchRoomsRev() + '|' + JSON.stringify([
    allScenes.map(s => [s.id, s.name, s.group]),
    _mxGroupNames().map(n => { const r = worldPlaceByName(n); return [n, mxGroupUidPeek(n), r && [r.vertices, r.handles, r.cornerRadius, r.cornerRadii]]; }),
    worldRoadRecords().map(r => [r.uid, r.name]),
    here ? (searchRoomsOf(here) || []).map(r => [r.id, r.uid, r.name]) : 0,
  ]);
}

// The tree as the window would show it now, built fresh: what Claude reads and orders.
function ntBuild() { return notesTreeBuild({ ..._ntInput(), roomLabel: n => t('Room {n}', { n }) }); }

function _ntNode(key) { return _ntRoot ? notesTreeFind(_ntRoot, key) : null; }

// The shown node's path for the crumbs; a node the tree does not hold yet reads as the campaign and its own name.
function ntPathOf(m) {
  const path = _ntRoot ? notesTreePath(_ntRoot, m.key) : [];
  if (path.length) return path.map(n => ({ key: n.key, name: n.kind === 'section' ? t(n.name) : n.kind === 'campaign' ? t('Campaign') : n.name, go: n.kind !== 'section' }));
  return [{ key: 'campaign', name: t('Campaign'), go: true }, { key: m.key, name: m.name || t('Room'), go: false }];
}

function ntNameOf(key) { const n = _ntNode(key); return n ? n.name : ''; }

// The rows are rebuilt only when what they show changed; a pointer move repaints the page a lot.
function ntSync(selKey) {
  if (!_ntReadStarted) {
    _ntReadStarted = true;
    searchReadScenes().then(() => { _ntSig = ''; if (nwIsOpen()) refreshRoomPanel(); });
  }
  let input = null;
  const inputNow = () => input || (input = _ntInput());
  if (selKey !== _ntSel) {
    _ntSel = selKey;
    _ntCur = selKey;
    const root = notesTreeBuild({ ...inputNow(), roomLabel: n => t('Room {n}', { n }) });
    for (const n of notesTreePath(root, selKey)) if (n.kind !== 'section') _ntOpen.add(n.key);
  }
  const sig = _ntStamp() + '|' + [..._ntOpen].join('\u0001') + '|' + _ntSel + '|' + _ntCur + '|' + t('Room {n}', { n: 0 }) + '|' + _ntQuery() + '|' + ntBlankSig();
  // ⚠ NEVER REDRAWN UNDER A DRAG: the dragged row would go; the redraw it skipped runs at the drop.
  if (sig === _ntSig || _ntRenaming || libHold(_ntList())) return;
  _ntSig = sig;
  _ntRoot = notesTreeBuild({ ...inputNow(), roomLabel: n => t('Room {n}', { n }) });
  ntBlankInto(_ntRoot);
  _ntDraw();
  _ntNewLabel();
}

function _ntRow(r) {
  const n = r.node, sec = n.kind === 'section';
  const k = NT_ICON_KEY[n.kind] || n.kind, addable = sec ? (neKind(n.sec) || {}).make : neIsEntryKind(n.kind) ? 'New inside' : '';
  // A section's title and a Notes group's name are headings (.head), 14 over the rows' 12.
  const row = uiRow({ tree: true, still: sec, sec, head: sec || n.kind === 'ngroup', on: n.key === _ntSel, cls: 'nw-row' + (n.key === _ntCur && n.key !== _ntSel ? ' lit' : ''),
    tog: !sec && r.hasKids && n.key !== 'campaign' ? n.key : '', open: r.open, icon: sec ? '' : UI_ICON_PATHS[k] ? k : '<i></i>', icCls: 'nw-ti',
    label: sec ? t(n.name) : n.kind === 'campaign' ? t('Campaign') : n.name, nmCls: sec ? '' : 'nw-tn', noI18n: true,
    end: addable ? uiButtonHtml({ kind: 'icon', dense: true, icon: 'plus', title: t(addable), cls: 'peek', attrs: { 'data-add': n.key, tabindex: '-1' } }) : '',
    attrs: { 'data-key': n.key, 'data-lib-key': n.key, style: '--depth:' + (sec ? 0 : r.depth) } });
  if (!sec) row.appendChild(libMoreBtn());
  return row;
}

function _ntDraw() {
  const list = _ntList(), top = list.scrollTop;
  _ntRows = notesTreeRows(_ntRoot, _ntOpen, _ntQuery());
  list.textContent = '';
  for (const r of _ntRows) list.appendChild(_ntRow(r));
  if (!_ntRows.length) list.append(uiNoMatch());
  list.scrollTop = top;
  const sel = list.querySelector('.nw-row.on');
  if (sel) sel.scrollIntoView({ block: 'nearest' });
}

function _ntNewLabel() {
  const n = _ntNode(_ntSel);
  document.querySelector('#nw-new > span').textContent = n && neIsEntryKind(n.kind) ? t(neKind(n.kind).make) : t('+ New').replace(/^\+\s*/, '');
  ntGroupBtnSync();
}

// ─── Where a click goes ──────────────────────────────────────────────────────

function _ntTarget(n) {
  if (n.kind === 'campaign') return { kind: 'campaign' };
  if (neIsEntryKind(n.kind)) return { kind: 'entry', id: n.id };
  if (n.kind === 'room') return { kind: 'room', id: n.id, scene: n.scene };
  return { kind: n.kind, id: n.id };
}

// "Open" means held: the map on screen, or either column's map in two-map mode.
function _ntHeld(sceneId) {
  return panesActive ? !!paneColumnOf(sceneId) : !!(currentScene && currentScene.id === sceneId);
}

// A room of a held map is picked on that map, as Figma's layers pick; any other only shows its note.
function _ntGoRoom(n) {
  if (!_ntHeld(n.scene) || worldMapOpen) { notesLevelPick = _ntTarget(n); refreshRoomPanel(); return; }
  if (panesActive) {
    const col = paneColumnOf(n.scene);
    selectPane(col);
    sendToPane({ type: 'pane-room-select', id: n.id }, col);
    notesLevelPick = null;
    return;
  }
  // ⚠ Ids are numbered per list: picked in Effects mode, the room's id selects an effect.
  if (placeMode !== 'rooms') setPlaceMode('rooms');
  selectedPolygonId = n.id; extraPickedIds = [];
  leaveShapeEditMode();
  notesLevelPick = null;
  refreshRoomPanel();
  drawCursor(lastScreenX, lastScreenY);
  scheduleRender();
}

function ntGo(n) {
  if (n.kind === 'section') return;
  if (n.kind === 'ngroup') { if (_ntOpen.has(n.key)) _ntOpen.delete(n.key); else _ntOpen.add(n.key); ntRefresh(); return; }
  notesPanelFlush();
  if (n.kind === 'room') _ntGoRoom(n);
  else { notesLevelPick = _ntTarget(n); refreshRoomPanel(); }
}

function ntGoKey(key) {
  const n = _ntNode(key);
  if (n) ntGo(n);
  return !!n;
}

// Changes whenever the tree's rows would: what the labels in a note repaint on.
function ntSig() { return _ntSig; }

// ─── Rename, delete, new ─────────────────────────────────────────────────────

function _ntRenamePlace(from, to) {
  const next = sanitizeGroupName(to);
  if (!next || next === from) return;
  const shown = _ntSel === 'place:' + from;   // the rename repaints the window before it can be pointed at the new name
  renameGroupAsking(from, next);
  if (shown && knownGroupNames().includes(next)) notesLevelPick = { kind: 'place', id: next };
}

function ntRenameKey(key, name) {
  const n = _ntNode(key), v = String(name).trim();
  if (!n || !v || n.kind === 'campaign' || n.kind === 'section') return;
  if (n.kind === 'ngroup') { ntGroupRename(n, v); return; }
  if (n.kind === 'place') _ntRenamePlace(n.id, v);
  else if (n.kind === 'map') renameScene(n.id, v);
  else if (n.kind === 'road') worldRoadRename(n.id, v);
  else if (n.kind === 'room') notesRoomPatch(n.scene, n.id, { name: v });
  else notesEntryRename(n.id, v);
  if (worldMapOpen) worldMapRefresh();
  _ntSig = '';
  refreshRoomPanel();
}

function ntRenameStart(n) {
  if (n.kind === 'campaign' || n.kind === 'section') return;
  const row = _ntList().querySelector('.nw-row[data-key="' + CSS.escape(n.key) + '"]');
  if (!row) return;
  const nm = row.querySelector('.nw-tn'), word = document.createElement('span');
  word.textContent = n.name;
  nm.replaceChildren(word);
  _ntRenaming = n.key;
  libEditName(word, n.unnamed ? '' : n.name, text => {
    _ntRenaming = null;
    if (text) ntRenameKey(n.key, text);
    _ntSig = '';
    refreshRoomPanel();
  }, { max: 60 });
}

function _ntLeaves(n) { return [n.key].concat(...n.children.map(_ntLeaves)); }

// After a delete, the window moves to the nearest thing still there: what the deleted entry sat under, else the campaign.
function _ntAfterDelete(n, to) {
  const shown = _ntSel && _ntLeaves(n).includes(_ntSel);
  if (shown || (notesLevelPick && notesLevelPick.kind === n.kind && notesLevelPick.id === n.id)) notesLevelPick = to || { kind: 'campaign' };
  _ntSig = '';
  refreshRoomPanel();
}

const _ntDeletable = n => !['campaign', 'section', 'ngroup'].includes(n.kind) && (n.kind !== 'room' || (_ntHeld(n.scene) && !worldMapOpen));

// No question: a room comes back with Ctrl+Z, on the map or in the tree, and anything else goes to the Trash with the undo
// toast. What sits under another one deleted goes with it.
async function ntDelete(ns) {
  ns = ns.filter(n => _ntDeletable(n) && !ns.some(a => a !== n && notesTreePath(_ntRoot, n.key).includes(a)));
  const of = kind => ns.filter(n => n.kind === kind), maps = of('map'), rooms = of('room');
  if (maps.length) {
    if (worldMapOpen) worldMapSelect({ sceneId: null, place: '' });
    const back = deleteScenesWithUndo(maps.map(n => n.id));
    if (back) ntUndoPush({ back });
  }
  for (const n of of('place')) {
    const rec = worldPlaceByName(n.id);
    await (rec ? worldPlaceUngroup(rec.id) : deleteGroup({ name: n.id, scenes: allScenes.filter(s => sanitizeGroupName(s.group) === n.id) }));
    if (rec) ntUndoPush({ back: worldUndoTop() });
  }
  for (const n of of('road')) { await worldMapRoadDelete(n.id); ntUndoPush({ back: worldUndoTop() }); }
  if (rooms.length) _ntDeleteRooms(rooms);
  for (const n of ns) if (!neIsEntryKind(n.kind)) _ntAfterDelete(n, null);
  await _ntTrashEntries(ns.filter(n => neIsEntryKind(n.kind)));
}

// One step of the map's own undo, which the tree's Ctrl+Z also takes back.
function _ntDeleteRooms(rooms) {
  if (panesActive) {
    for (const n of rooms) {
      const col = paneColumnOf(n.scene);
      sendToPane({ type: 'pane-room-select', id: n.id }, col);
      sendToPane({ type: 'pane-room-edit', op: 'delete', id: n.id }, col);
      ntUndoPush({ col });
    }
    return;
  }
  deleteRoomsById(rooms.map(n => n.id));
  ntUndoPush({ room: undoStack[undoStack.length - 1] });
}

async function _ntTrashEntries(ns) {
  if (!ns.length) return;
  notesPanelSettle();
  const names = [], ids = [];
  for (const n of ns) {
    let r;
    try { r = await notesEntryTrash(n.id); } catch (err) { uiTrashRefused([notesEntryGet(n.id).name], err); continue; }
    if (!r) continue;
    names.push(r.name);
    ids.push(...r.ids);
    _ntAfterDelete(n, r.to ? { kind: 'entry', id: r.to } : null);
  }
  if (names.length) ntUndoPush({ back: uiTrashed('entry', names, () => sceneTrash.restoreItems(ids)) });
}

// A new blank one of `kind` under `parent` (a section's kind or an entry id), named and ready to type. A creature's
// page is the Bestiary's, so a new one opens there and the Notes window stays as it is.
function _ntMake(kind, parent) {
  if (kind === 'monster') { _bsNew(true); return; }
  const e = notesEntryAdd(kind, t(neKind(kind).make), parent || kind);
  if (parent && parent !== kind) _ntOpen.add('entry:' + parent);
  notesLevelPick = { kind: 'entry', id: e.id };
  _ntSig = '';
  refreshRoomPanel();
  const title = document.getElementById('nw-title');
  title.focus();
  title.select();
}

function ntNewHere() {
  const n = _ntNode(_ntSel);
  if (n && neIsEntryKind(n.kind)) { _ntMake(n.kind, notesEntryGet(n.id).parent); return; }
  uiMenuOpen(() => document.getElementById('nw-new'), [{ label: 'Monster or NPC', run: () => _ntMake('monster') }, ...NE_KINDS.map(k => ({ label: k.label, run: () => _ntMake(k.id) }))], { gap: 2 });
}

function _ntNewFromRow(key) {
  const n = _ntNode(key);
  if (!n) return;
  if (n.kind === 'section') _ntMake(n.sec);
  else _ntMake(n.kind, n.id);
}

// ─── Menu ────────────────────────────────────────────────────────────────────

function ntRowsFor(n) {
  if (n.kind === 'campaign') {
    return [{ label: 'Expand all', run: () => { for (const k of notesTreeFoldable(_ntRoot)) _ntOpen.add(k); _ntSig = ''; ntSync(_ntSel); } },
      { label: 'Collapse all', run: () => { _ntOpen.clear(); _ntSig = ''; ntSync(_ntSel); } }];
  }
  if (n.kind === 'section') return [];
  const far = n.kind === 'room' && !_ntHeld(n.scene), show = ['place', 'map', 'room', 'road'].includes(n.kind);
  const rows = [{ label: 'Rename', run: () => ntRenameStart(n) }];
  if (neIsEntryKind(n.kind)) rows.push({ label: 'New inside', run: () => _ntMake(n.kind, n.id) });
  if (show) rows.push({ label: 'Show on map', run: () => searchShowOnMap({ ...n, sceneName: (allScenes.find(s => s.id === n.scene) || {}).name }) });
  rows.push({ sep: true }, { label: 'Delete', key: 'Del', danger: true, off: far, hint: far && 'Open the map to delete', run: () => ntDelete([n]) });
  return rows;
}

// ─── Keys, drag and wiring ───────────────────────────────────────────────────

function _ntMoveCursor(d) {
  const i = Math.max(0, _ntRows.findIndex(r => r.node.key === _ntCur));
  const next = _ntRows[Math.max(0, Math.min(_ntRows.length - 1, i + d))];
  if (next) { _ntCur = next.node.key; _ntSig = ''; ntSync(_ntSel); }
}

function _ntKey(e) {
  const n = _ntNode(_ntCur);
  const open = n && _ntOpen.has(n.key);
  if (e.key === 'ArrowDown') _ntMoveCursor(1);
  else if (e.key === 'ArrowUp') _ntMoveCursor(-1);
  else if (e.key === 'ArrowRight' && n && n.children.length && n.kind !== 'section' && !open) { _ntOpen.add(n.key); _ntSig = ''; ntSync(_ntSel); }
  else if (e.key === 'ArrowLeft' && n) {
    if (open) _ntOpen.delete(n.key);
    else { const p = notesTreePath(_ntRoot, n.key).slice(-2, -1)[0]; if (p && p.key !== 'campaign') _ntCur = p.key; }
    _ntSig = '';
    ntSync(_ntSel);
  } else if (e.key === 'Enter' && n) ntGo(n);
  else if (e.ctrlKey && e.code === 'KeyR' && n) ntRenameStart(n);
  else if ((e.key === 'Delete' || e.key === 'Backspace') && !uiTyping(e.target)) {
    // ⚠ STOPPED HERE: input.js would otherwise delete the map's selected room as well.
    e.stopPropagation();
    const del = n && ntMenuRows(n).find(r => r.label === 'Delete');
    if (del && !del.off) ntDelete([n]);
  } else return;
  e.preventDefault();
}

// ─── The undo of the tree's drops ────────────────────────────────────────────
// Ctrl+Z with the tree in use takes back the last drop: the lists it wrote, a faction's or lore's old place, and for a
// map whose group changed, its card and a group the drop made (`nmUndoCard`). No toast: those are the Trash's.

function ntUndoPush(step) {
  _ntUndoSteps.push(step);
  if (_ntUndoSteps.length > 30) _ntUndoSteps.shift();
}

function _ntUndo() {
  const s = _ntUndoSteps.pop();
  if (!s) return;
  if (s.back) { if (s.back.used()) _ntUndo(); else s.back(); return; }
  if (s.many) { _ntUndoSteps.push(...s.many); s.many.forEach(_ntUndo); return; }
  if (s.col) { sendToPane({ type: 'pane-undo' }, s.col); return; }
  if (s.room) { _ntUndoRooms(s); return; }
  notesPanelFlush();
  const now = Date.now();
  for (const l of (s.lists || []).slice().reverse()) notesOrderPut(l.key, notesOrderUndone(l.was, now));
  if (s.entry && notesEntryGet(s.entry.id)) notesEntryMove(s.entry.id, s.entry.parent, s.entry.before);
  if (s.card) nmUndoCard(s.card);
  ntRefresh();
}

// Rooms deleted here are a step of the map's history: gone from it (taken back on the map), the tree's step before goes
// back instead; under later changes to the map, those go back first, one a press.
function _ntUndoRooms(s) {
  if (!undoStack.includes(s.room)) { _ntUndo(); return; }
  if (undoStack[undoStack.length - 1] !== s.room) ntUndoPush(s);
  undo();
}

// What `change` pushes becomes one step.
function ntUndoOne(change) {
  const was = _ntUndoSteps.splice(0);
  change();
  const many = _ntUndoSteps.splice(0);
  _ntUndoSteps.push(...was);
  if (many.length) ntUndoPush(many.length > 1 ? { many } : many[0]);
}

// The tree read again where a redraw waits (a drop's glide, an open name).
function ntReread() {
  _ntRoot = notesTreeBuild({ ..._ntInput(), roomLabel: n => t('Room {n}', { n }) });
  ntBlankInto(_ntRoot);
}

function ntRefresh() { _ntSig = ''; refreshRoomPanel(); }
function ntOpenKey(key) { _ntOpen.add(key); }
function ntRenameStartKey(key) { const n = _ntNode(key); if (n) ntRenameStart(n); }

let _ntLl = null;   // the tree as a shared list, which holds its picks
function _ntMenuFor(key) {
  const n = _ntNode(key), ns = _llTargets(_ntLl, key).map(_ntNode).filter(Boolean);
  return !n ? [] : ns.length > 1 ? ntMenuRowsMany(ns) : ntMenuRows(n);
}

function ntInit() {
  const list = _ntList();
  if (!list) return;
  list.addEventListener('click', e => {
    const row = e.target.closest('.nw-row');
    if (!row) return;
    const key = row.dataset.key;
    if (e.target.closest('[data-add]')) { _ntNewFromRow(key); return; }
    if (e.target.closest('[data-tog]')) { if (_ntOpen.has(key)) _ntOpen.delete(key); else _ntOpen.add(key); _ntSig = ''; ntSync(_ntSel); return; }
    // A double-click on a name renames, as Ctrl+R: the first click has opened the row already, and a group's fold
    // from it is taken back.
    if (e.detail >= 2 && e.target.closest('.nw-tn')) {
      const n = _ntNode(key);
      if (e.detail > 2 || !n) return;
      if (n.kind === 'ngroup') { if (_ntOpen.has(key)) _ntOpen.delete(key); else _ntOpen.add(key); }
      ntRenameStart(n);
      return;
    }
    ntGoKey(key);
  });
  list.addEventListener('contextmenu', e => {
    e.preventDefault();
    const row = e.target.closest('.nw-row'), n = row && _ntNode(row.dataset.key);
    if (n) uiMenuOpen({ x: e.clientX, y: e.clientY }, _ntMenuFor(n.key), { cls: 'lib-menu' });
  });
  list.addEventListener('keydown', _ntKey);
  _ntLl = libraryList(list, {
    scroller: list, filtering: () => false, redraw: () => { _ntSig = ''; ntSync(_ntSel); },
    menu: _ntMenuFor, canPick: key => { const n = _ntNode(key); return !!n && !['campaign', 'section', 'ngroup'].includes(n.kind); },
    canUndo: () => _ntUndoSteps.length > 0, undo: _ntUndo,
    del: keys => ntDelete(keys.map(_ntNode).filter(Boolean)),
    rename: key => ntRenameStartKey(key), canDrag: ntCanDrag, aim: ntDragAim, drop: ntDragDrop,
  });
  document.getElementById('nw-new').addEventListener('click', ntNewHere);
  libNewGroupBtn(document.getElementById('nw-new'), ntBlankGroupMake);
  uiSearchWire(document.getElementById('nw-find'), () => { _ntSig = ''; ntSync(_ntSel); });
}
