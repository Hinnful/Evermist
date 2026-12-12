'use strict';
// notesTree.js — the Notes window's tree: its rows, clicks, keys, menus, the undo of its drops, and what New, Rename,
// Delete and Show on map do for each kind. The tree's shape is notesTreePlan.js; its drag is notesTreeDrag.js.
//
// ⚠ EVERY NAME REACHES THE DOM THROUGH textContent: map and room names come from imported files.

const NT_ICONS = {
  campaign: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18"/>',
  place: '<path d="M12 21s-6-5.5-6-10a6 6 0 0112 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  room: '<rect x="4" y="4" width="16" height="16" rx="1"/>',
  road: '<path d="M5 21C8 14 9 9 7 3M19 21c-3-7-4-12-2-18"/>',
  ...Object.fromEntries(NE_KINDS.map(k => [k.id, k.icon])),
  ngroup: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
};

let _ntRoot = null;
let _ntOpen = new Set();
let _ntSig = '';
let _ntSel = null;            // the shown node's key
let _ntCur = null;            // the key the keyboard is on
let _ntRows = [];
let _ntRenaming = null;
let _ntMenu = null;
let _ntUndoSteps = [];       // the tree's drops, newest last: { lists: [{ key, was }], world, entry }
let _ntReadStarted = false;

const _ntList = () => document.getElementById('nw-tl');
const _ntQuery = () => document.getElementById('nw-find').value;

function _ntGroupNames() {
  const known = knownGroupNames();
  return known.concat(worldPlaceRecords().map(r => r.name).filter(n => !known.includes(n)));
}

// Names only: the tree shows no note, and a note commit must not cost a rebuild of every map's text.
function _ntInput() {
  const rooms = {};
  for (const s of allScenes) { const r = searchRoomsOf(s.id); if (r) rooms[s.id] = r.map(x => ({ id: x.id, uid: x.uid, name: x.name })); }
  return {
    scenes: allScenes.map(s => ({ id: s.id, name: s.name, group: sanitizeGroupName(s.group) })),
    groups: _ntGroupNames().map(name => { const rec = worldPlaceByName(name); return { name, uid: mxGroupUidPeek(name), outline: rec ? wmOutline(rec) : [] }; }),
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
    _ntGroupNames().map(n => { const r = worldPlaceByName(n); return [n, mxGroupUidPeek(n), r && [r.vertices, r.handles, r.cornerRadius, r.cornerRadii]]; }),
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

function _ntIcon(kind) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('fill', 'none');
  s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '1.8');
  s.setAttribute('stroke-linecap', 'round');
  s.setAttribute('stroke-linejoin', 'round');
  s.innerHTML = NT_ICONS[kind] || '';
  return s;
}

function _ntRow(r) {
  const n = r.node, sec = n.kind === 'section';
  const row = document.createElement('div');
  // A section's title and a Notes group's name are headings (.head), 14 over the rows' 12.
  row.className = 'ui-row tree nw-row' + (sec ? ' still sec head' : n.kind === 'ngroup' ? ' head' : '') + (n.key === _ntSel ? ' on' : '') + (n.key === _ntCur && n.key !== _ntSel ? ' lit' : '');
  row.dataset.key = n.key;
  row.dataset.libKey = n.key;
  row.style.setProperty('--depth', sec ? 0 : r.depth);
  const tw = document.createElement('span');
  tw.className = 'nw-tw';
  if (!sec && r.hasKids && n.key !== 'campaign') {
    tw.innerHTML = uiIcon('chev', 14, 2);
    tw.dataset.tog = n.key;
    if (!r.open) tw.classList.add('shut');
  }
  row.appendChild(tw);
  if (!sec) { const ic = document.createElement('span'); ic.className = 'ic nw-ti'; ic.appendChild(_ntIcon(n.kind)); row.appendChild(ic); }
  const nm = document.createElement('span');
  nm.className = sec ? 'nm nw-tn ui-stitle' : 'nm nw-tn';
  nm.textContent = sec ? t(n.name) : n.kind === 'campaign' ? t('Campaign') : n.name;
  nm.dataset.noI18n = '';
  row.appendChild(nm);
  const addable = sec ? (neKind(n.sec) || {}).make : neIsEntryKind(n.kind) ? 'New inside' : '';
  if (addable) {
    const a = document.createElement('span');
    a.className = 'nw-ta';
    a.textContent = '+';
    a.dataset.add = n.key;
    a.title = t(addable);
    row.appendChild(a);
  }
  if (!sec) row.appendChild(libMoreBtn());
  return row;
}

function _ntDraw() {
  const list = _ntList(), top = list.scrollTop;
  _ntRows = notesTreeRows(_ntRoot, _ntOpen, _ntQuery());
  list.textContent = '';
  for (const r of _ntRows) list.appendChild(_ntRow(r));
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
  const nm = row.querySelector('.nw-tn'), input = document.createElement('input');
  input.type = 'text';
  input.value = n.unnamed ? '' : n.name;
  input.maxLength = 60;
  input.spellcheck = false;
  _ntRenaming = n.key;
  nm.textContent = '';
  nm.appendChild(input);
  const done = commit => {
    if (_ntRenaming !== n.key) return;
    _ntRenaming = null;
    if (commit) ntRenameKey(n.key, input.value);
    _ntSig = '';
    refreshRoomPanel();
  };
  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); done(true); }
    else if (e.key === 'Escape') { e.preventDefault(); done(false); }
  });
  input.addEventListener('blur', () => done(true));
  input.addEventListener('mousedown', e => e.stopPropagation());
  input.addEventListener('click', e => e.stopPropagation());
  input.focus();
  input.select();
}

function _ntLeaves(n) { return [n.key].concat(...n.children.map(_ntLeaves)); }

// After a delete, the window moves to the nearest thing still there: what the deleted entry sat under, else the campaign.
function _ntAfterDelete(n, to) {
  const shown = _ntSel && _ntLeaves(n).includes(_ntSel);
  if (shown || (notesLevelPick && notesLevelPick.kind === n.kind && notesLevelPick.id === n.id)) notesLevelPick = to || { kind: 'campaign' };
  _ntSig = '';
  refreshRoomPanel();
}

async function _ntDoDelete(n) {
  if (n.kind === 'map') {
    if (worldMapOpen) worldMapSelect({ sceneId: null, place: '' });
    deleteScenesWithUndo([n.id]);
  } else if (n.kind === 'place') {
    const rec = worldPlaceByName(n.id);
    await (rec ? worldPlaceUngroup(rec.id) : deleteGroup({ name: n.id, scenes: allScenes.filter(s => sanitizeGroupName(s.group) === n.id) }));
  } else if (n.kind === 'road') await worldMapRoadDelete(n.id);
  else if (n.kind === 'room') {
    if (panesActive) {
      const col = paneColumnOf(n.scene);
      sendToPane({ type: 'pane-room-select', id: n.id }, col);
      sendToPane({ type: 'pane-room-edit', op: 'delete', id: n.id }, col);
    } else deleteRoomById(n.id);
  } else return _ntTrashEntry(n);
  _ntAfterDelete(n, null);
}

async function _ntTrashEntry(n) {
  notesPanelSettle();
  let r;
  try { r = await notesEntryTrash(n.id); } catch (err) { console.error('[trash]', err); return; }
  if (!r) return;
  _ntAfterDelete(n, r.to ? { kind: 'entry', id: r.to } : null);
  showItemsUndo(r.ids, t('"{name}" moved to Trash', { name: r.name }));
}

// A room's delete is the one left that asks; a map, group, road, faction or lore goes to the Trash with the undo toast.
function ntDelete(n) {
  if (n.kind === 'campaign' || n.kind === 'section' || n.kind === 'ngroup' || (n.kind === 'room' && (!_ntHeld(n.scene) || worldMapOpen))) return;
  if (n.kind !== 'room') { _ntDoDelete(n); return; }
  const name = n.unnamed || !n.name ? t('Room') : n.name;
  confirmDialog({ title: t('Delete “{name}”?', { name }), message: t('The room and its notes go from the map.'), confirmLabel: 'Delete', danger: true, onConfirm: () => _ntDoDelete(n) });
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
  const b = document.getElementById('nw-new').getBoundingClientRect();
  ntMenuAt(b, [{ label: 'Monster or NPC', run: () => _ntMake('monster') }, ...NE_KINDS.map(k => ({ label: k.label, run: () => _ntMake(k.id) }))]);
}

function _ntNewFromRow(key) {
  const n = _ntNode(key);
  if (!n) return;
  if (n.kind === 'section') _ntMake(n.sec);
  else _ntMake(n.kind, n.id);
}

// ─── Menu ────────────────────────────────────────────────────────────────────

function ntCloseMenu() {
  if (_ntMenu) { const m = _ntMenu; motionHide(m, 'menu', { done: () => m.remove() }); _ntMenu = null; }
}

// `at` is a rect or a point; rows are { label, run, off, danger, raw, hint, sep }.
function ntMenuAt(at, rows) {
  ntCloseMenu();
  if (!rows.length) return;
  const menu = document.createElement('div');
  menu.className = 'ui-menu sm-menu nw-menu';
  menu.dataset.noI18n = '';
  for (const r of rows) {
    // A row left out can leave two lines together, or one at an end: a menu draws one line between groups only.
    if (r.sep) { if (menu.lastElementChild && !menu.lastElementChild.matches('.sm-msep')) menu.insertAdjacentHTML('beforeend', '<div class="sm-msep"></div>'); continue; }
    // A greyed row says why in the row itself: a disabled button shows no tooltip.
    const b = uiMenuRow({ label: r.raw ? r.label : t(r.label), kind: r.danger ? 'danger' : '', cls: 'sm-mi' + (r.off && r.hint ? ' why' : ''),
      hint: r.off ? r.hint : undefined, disabled: !!r.off });
    b.addEventListener('click', () => { ntCloseMenu(); r.run(); });
    menu.appendChild(b);
  }
  if (menu.lastElementChild && menu.lastElementChild.matches('.sm-msep')) menu.lastElementChild.remove();
  menu.addEventListener('mousedown', e => e.stopPropagation());
  menu.addEventListener('contextmenu', e => e.preventDefault());
  menu.addEventListener('keydown', e => e.stopPropagation());
  document.body.appendChild(menu);
  menu.style.zIndex = 400;
  // Under a row's box, or at a point.
  placeSurface(menu, at, { side: 'below', gap: at.bottom !== undefined ? 2 : 0 });
  _ntMenu = menu;
  motionShow(menu, 'menu', { from: at });
}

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
  rows.push({ sep: true }, { label: 'Delete', danger: true, off: far, hint: far ? t('Open the map to delete') : '', run: () => ntDelete(n) });
  return rows;
}

// ─── Keys, drag and wiring ───────────────────────────────────────────────────

function _ntMoveCursor(d) {
  const i = Math.max(0, _ntRows.findIndex(r => r.node.key === _ntCur));
  const next = _ntRows[Math.max(0, Math.min(_ntRows.length - 1, i + d))];
  if (next) { _ntCur = next.node.key; _ntSig = ''; ntSync(_ntSel); }
}

const _ntTyping = el => el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;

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
  else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) _ntUndo();
  else if ((e.key === 'Delete' || e.key === 'Backspace') && !_ntTyping(e.target)) {
    // ⚠ STOPPED HERE: input.js would otherwise delete the map's selected room as well.
    e.stopPropagation();
    const del = n && ntMenuRows(n).find(r => r.label === 'Delete');
    if (del && !del.off) ntDelete(n);
  } else return;
  e.preventDefault();
}

// ─── The undo of the tree's drops ────────────────────────────────────────────
// Ctrl+Z with the tree focused takes back the last drop: the lists it wrote, a faction's or lore's old place, and for a
// map whose group changed, its card and a group the drop made (`nmUndoCard`). No toast: those are the Trash's.

function ntUndoPush(step) {
  _ntUndoSteps.push(step);
  if (_ntUndoSteps.length > 30) _ntUndoSteps.shift();
}

function _ntUndo() {
  const s = _ntUndoSteps.pop();
  if (!s) return;
  notesPanelFlush();
  const now = Date.now();
  for (const l of (s.lists || []).slice().reverse()) notesOrderPut(l.key, notesOrderUndone(l.was, now));
  if (s.entry && notesEntryGet(s.entry.id)) notesEntryMove(s.entry.id, s.entry.parent, s.entry.before);
  if (s.card) nmUndoCard(s.card);
  ntRefresh();
}

function ntRefresh() { _ntSig = ''; refreshRoomPanel(); }
function ntOpenKey(key) { _ntOpen.add(key); }
function ntRenameStartKey(key) { const n = _ntNode(key); if (n) ntRenameStart(n); }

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
    if (n) libMenuAtPoint(e.clientX, e.clientY, ntMenuRows(n));
  });
  list.addEventListener('keydown', _ntKey);
  libraryList(list, {
    scroller: list, filtering: () => false, redraw: () => { _ntSig = ''; ntSync(_ntSel); },
    menu: key => { const n = _ntNode(key); return n ? ntMenuRows(n) : []; },
    rename: key => ntRenameStartKey(key), canDrag: ntCanDrag, aim: ntDragAim, drop: ntDragDrop,
  });
  document.getElementById('nw-new').addEventListener('click', ntNewHere);
  libNewGroupBtn(document.getElementById('nw-new'), ntBlankGroupMake);
  document.getElementById('nw-find').addEventListener('input', () => { _ntSig = ''; ntSync(_ntSel); });
  window.addEventListener('mousedown', e => { if (_ntMenu && !_ntMenu.contains(e.target)) ntCloseMenu(); }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && _ntMenu) { ntCloseMenu(); e.stopImmediatePropagation(); } }, true);
}
