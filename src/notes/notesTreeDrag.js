'use strict';
// notesTreeDrag.js — the Notes tree on the shared list parts (libraryList.js): the ⋯ menu, Move to group, which row may
// go where, and what a drop writes. Rooms and roads order and group in evermist.notesOrder (notesOrder.js),
// factions and lore nest in their own key, and a map's drop moves its card on the Campaign (notesMapDrop.js). Every
// drop leaves one step on the tree's undo (notesTree.js).

const _ndParent = n => { const p = notesTreePath(_ntRoot, n.key); return p.length > 1 ? p[p.length - 2] : null; };
const _ndEntry = n => neIsEntryKind(n.kind);
const _ndListed = n => n.kind === 'room' || n.kind === 'road';
const _ndCampaign = n => n.kind === 'map' || n.kind === 'place';

// The node whose children are the top of the list `n` sits in: a Notes group's own parent for one of its members.
function _ndTop(n) {
  const p = _ndParent(n);
  return p && p.kind === 'ngroup' ? _ndParent(p) : p;
}

// The list key of a node's children, a group's uid minted the first time it is ordered.
function _ndListKey(top) { return top.kind === 'place' ? 'place:' + mxGroupUidFor(top.id) : top.list; }

// A row's item in evermist.notesOrder, minting the uid it needs. Null when it cannot have one yet.
function _ndKey(n) {
  if (n.kind === 'ngroup' || n.kind === 'map' || n.kind === 'road') return n.id;
  if (n.kind === 'place') return mxGroupUidFor(n.id);
  if (n.kind === 'room') return _ndRoomKey(n);
  return null;
}

// ⚠ A ROOM IS KEYED BY ITS UID, never its numeric id: a re-imported floor plan reuses the numbers.
function _ndRoomKey(n) {
  const r = (searchRoomsOf(n.scene) || []).find(x => x.id === n.id);
  if (!r) return null;
  const col = !r.uid && panesActive ? paneColumnOf(n.scene) : null;
  if (col) {
    // A column holds the map, so the uid reaches the room through it: the one every machine reads it by.
    r.uid = esLegacyUid(r);
    sendToPane({ type: 'pane-room-uid', id: r.id, uid: r.uid }, col);
  }
  const uid = mxRoomUid(n.scene, r);
  return uid ? n.scene + ':' + uid : null;
}

// The stored list under `top` with every row shown there added, so a move lands between the rows the DM sees.
function _ndFilled(top, lk) {
  const keys = [];
  for (const c of top.children) {
    if (c.kind === 'section') continue;
    for (const m of c.kind === 'ngroup' ? c.children : [c]) keys.push(_ndKey(m));
  }
  return notesOrderFill(notesOrderGet(lk), keys.filter(Boolean));
}

// The token a drop before or after `b` goes in front of; null at the end.
function _ndBefore(b, zone, dragKey) {
  if (zone === 'before') return _ndKey(b);
  const sibs = _ndParent(b).children.filter(c => c.kind !== 'section');
  let i = sibs.indexOf(b) + 1;
  while (sibs[i] && _ndKey(sibs[i]) === dragKey) i++;
  return sibs[i] ? _ndKey(sibs[i]) : null;
}

const _ndGroupOf = b => { const p = _ndParent(b); return p && p.kind === 'ngroup' ? p.id : null; };

// One list written and its old value kept for the tree's undo.
function _ndWriteList(lk, next, card, after) {
  ntUndoPush({ lists: [{ key: lk, was: notesOrderGet(lk) }], card: card || null });
  notesOrderPut(lk, next);
  ntRefresh();
  if (after) after();
}

// ─── Which row may go where ──────────────────────────────────────────────────

const _ndUnder = (b, a) => notesTreePath(_ntRoot, b.key).includes(a);

// `keys`: the rows dragged with it. Several maps held on one make no group: its outline is drawn around two.
function ntDragAim(dragKey, overKey, zone, keys = []) {
  const a = _ntNode(dragKey), b = _ntNode(overKey);
  if (!a || !b || a === b || (keys.length > 1 && zone === 'middle' && a.kind === 'map' && b.kind === 'map')) return null;
  if (_ndEntry(a)) {
    if (b.kind === 'section') return b.sec === a.kind ? 'in' : null;
    if (b.kind !== a.kind || _ndUnder(b, a)) return null;
    return zone === 'middle' ? 'in' : 'line';
  }
  // The empty group stands first and takes a row only into it: its token is in no stored list to stand beside.
  if (a.kind === 'ngroup') return zone !== 'middle' && _ndParent(b) === _ndParent(a) && !_ndIsBlank(b) ? 'line' : null;
  if (_ndListed(a)) {
    if (_ndTop(b) !== _ndTop(a) || (b.kind !== a.kind && b.kind !== 'ngroup')) return null;
    if (b.kind === 'ngroup') return zone === 'middle' ? 'in' : _ndIsBlank(b) ? null : 'line';
    return zone === 'middle' ? 'hold' : 'line';
  }
  if (a.kind === 'place') return zone !== 'middle' && _ndCampaign(b) && _ndParent(b) === _ndParent(a) ? 'line' : null;
  if (a.kind === 'map') return nmAim(a, b, zone);
  return null;
}

function ntCanDrag(key) {
  const n = _ntNode(key);
  return !!n && n.kind !== 'campaign' && n.kind !== 'section' && !_ndIsBlank(n) && (!_ndEntry(n) || !!n.id) && _ntRenaming === null;
}

// ─── What a drop writes ──────────────────────────────────────────────────────

function _ndDropEntry(a, b, zone) {
  const e = notesEntryGet(a.id), sibs0 = neChildren(notesEntriesAll(), e.parent);
  ntUndoPush({ entry: { id: a.id, parent: e.parent, before: (sibs0[sibs0.findIndex(s => s.id === a.id) + 1] || {}).id } });
  if (b.kind === 'section') notesEntryMove(a.id, b.sec);
  else if (zone === 'in') { notesEntryMove(a.id, b.id); ntOpenKey(b.key); }
  else {
    const t0 = notesEntryGet(b.id);
    const sibs = neChildren(notesEntriesAll(), t0.parent).filter(s => s.id !== a.id);
    const at = sibs.findIndex(s => s.id === b.id);
    notesEntryMove(a.id, t0.parent, zone === 'before' ? b.id : (sibs[at + 1] || {}).id);
  }
  ntRefresh();
}

// A room or road: before or after a row, into a Notes group, or held on another to make one.
function _ndDropListed(a, b, zone) {
  const top = _ndTop(a), lk = _ndListKey(top), key = _ndKey(a), now = Date.now();
  if (!key || !lk) return;
  let l = _ndFilled(top, lk);
  if (zone === 'hold' || zone === 'new') {
    const target = zone === 'new' ? key : _ndKey(b), gid = notesOrderNewGid();
    if (!target) return;
    const made = zone === 'new' || !_ndGroupOf(b);
    if (zone === 'new') l = notesOrderNewGroup(l, key, gid, uniqueGroupName(t('New group'), Object.values(l.groups).map(g => g.name)), now);
    else l = notesOrderHold(l, key, target, gid, t('New group'), now);
    _ndWriteList(lk, l, null, () => {
      const k = 'ng:' + lk + ':' + (made ? gid : _ndGroupOf(b));
      ntOpenKey(k);
      if (made) ntRenameStartKey(k);
    });
    return;
  }
  if (zone === 'in' && _ndIsBlank(b)) {
    // The first row into the empty group makes it a stored one, at the top of its list where it stood.
    const g = _ndBlank;
    _ndBlank = null;
    l = notesOrderNewGroup(l, key, g.gid, g.name, now);
    l.order = [g.gid].concat(l.order.filter(k => k !== g.gid));
    ntOpenKey('ng:' + lk + ':' + g.gid);
    _ndWriteList(lk, l);
    return;
  }
  if (zone === 'in') l = notesOrderMove(l, key, b.id, null, now);
  else l = notesOrderMove(l, key, _ndGroupOf(b), _ndBefore(b, zone, key), now);
  _ndWriteList(lk, l);
}

function _ndDropGroup(a, b, zone) {
  const top = _ndParent(a), lk = _ndListKey(top);
  _ndWriteList(lk, notesOrderMove(_ndFilled(top, lk), a.id, null, _ndBefore(b, zone, a.id), Date.now()));
}

// A group of the Campaign keeps its outline; only its place among its parent's rows changes.
function _ndDropPlace(a, b, zone) {
  const top = _ndParent(a), lk = _ndListKey(top), key = _ndKey(a);
  _ndWriteList(lk, notesOrderMove(_ndFilled(top, lk), key, null, _ndBefore(b, zone, key), Date.now()));
}

// Every row carried that may stand there, in the order shown, as one step. After a row the last goes first, so each lands
// right behind it; held on a row, the first makes the group and the rest join it.
function ntDragDrop(keys, at) {
  notesPanelFlush();
  ntUndoOne(() => {
    for (const key of at.zone === 'after' ? keys.slice().reverse() : keys) {
      ntReread();
      const a = _ntNode(key), over = _ntNode(at.key), group = at.zone === 'hold' && key !== keys[0] && _ndParent(over);
      const b = group && group.kind === 'ngroup' ? group : over, zone = b === group ? 'in' : at.zone;
      if (!a || !b || !ntDragAim(key, b.key, zone === 'in' || zone === 'hold' ? 'middle' : zone)) continue;
      if (_ndEntry(a)) _ndDropEntry(a, b, zone);
      else if (a.kind === 'ngroup') _ndDropGroup(a, b, zone);
      else if (_ndListed(a)) _ndDropListed(a, b, zone);
      else if (a.kind === 'place') _ndDropPlace(a, b, zone);
      else if (a.kind === 'map') nmDrop(a, b, zone);
    }
  });
}

// ─── Notes groups: Move to group, Rename, Ungroup ────────────────────────────

// `drop(n)` for each of `keys` as one step, the tree read again between them.
function ndEach(keys, drop) {
  notesPanelFlush();
  ntUndoOne(() => { for (const k of keys) { ntReread(); const n = _ntNode(k); if (n) drop(n); } });
}

function _ndMoveRows(ns) {
  const n = ns[0], keys = ns.map(x => x.key), here = _ndGroupOf(n);
  const groups = _ndTop(n).children.filter(c => c.kind === 'ngroup' && c.id !== here);
  const rows = groups.map(g => ({ label: g.name, raw: true, run: () => ndEach(keys, x => _ndDropListed(x, _ntNode(g.key), 'in')) }));
  if (ns.some(_ndGroupOf)) rows.push({ sep: true }, { label: 'No group', run: () => ndEach(keys, x => { if (_ndGroupOf(x)) _ndDropListed(x, _ndParent(x), 'after'); }) });
  const made = () => ndEach(keys, x => { if (x.key === n.key) _ndDropListed(x, x, 'new'); else _ndDropListed(x, _ndParent(_ntNode(n.key)), 'in'); });
  return (rows.length ? rows.concat({ sep: true }) : rows).concat({ label: 'New group…', run: made });
}

function ntGroupRename(n, name) {
  if (_ndIsBlank(n)) { _ndBlank.name = noName(name) || _ndBlank.name; ntRefresh(); return; }
  const lk = n.list, list = notesOrderGet(lk);
  if (!list || !noName(name)) return;
  notesOrderPut(lk, notesOrderRename(list, n.id, name, Date.now()));
  ntRefresh();
}

function ntGroupUngroup(n) {
  if (_ndIsBlank(n)) { ntBlankDrop(); ntRefresh(); return; }
  const lk = n.list, list = notesOrderGet(lk);
  if (list) _ndWriteList(lk, notesOrderUngroup(list, n.id, Date.now()));
}

// Move to group's rows, null where these cannot be grouped together.
function _ndMove(ns) {
  if (ns.every(n => _ndListed(n) && n.kind === ns[0].kind && _ndTop(n) === _ndTop(ns[0]))) return () => _ndMoveRows(ns);
  return ns.every(n => n.kind === 'map' && !worldRoadOfScene(n.id)) ? () => nmMoveRows(ns) : null;
}

// Several rows picked: what can be done to them all.
function ntMenuRowsMany(ns) {
  const move = _ndMove(ns), off = !ns.some(_ntDeletable);
  return (move ? [{ label: 'Move to group', sub: move }, { sep: true }] : [])
    .concat({ label: 'Delete', key: 'Del', danger: true, off, hint: off && 'Open the map to delete', run: () => { libPickClear(_ntLl); ntDelete(ns); } });
}

// The ⋯ and right-click rows of a row: the tree's own, with Move to group where the row can be grouped.
function ntMenuRows(n) {
  if (n.kind === 'section') return [];
  if (n.kind === 'ngroup') return [{ label: 'Rename', key: 'Ctrl+R', run: () => ntRenameStart(n) }, { label: 'Ungroup', run: () => ntGroupUngroup(n) }];
  const rows = ntRowsFor(n);
  const move = _ndMove([n]);
  if (rows[0] && rows[0].label === 'Rename') rows[0].key = 'Ctrl+R';
  if (move) rows.splice(1, 0, { label: 'Move to group', sub: move });
  return rows;
}

// ─── The head's group icon: an empty Notes group ─────────────────────────────
// The Move to group > New group… of the list the shown row sits in, with no row in it yet: a map's rooms or the roads.
// It lives only while the window is open, as a library pane's does, since the key stores a group only with a member: it
// is drawn from here at the top of its list until a row is dropped or moved into it.

let _ndBlank = null;          // { list, gid, name }

const _ndIsBlank = n => !!_ndBlank && n.kind === 'ngroup' && n.id === _ndBlank.gid;

// The node whose rows the group would hold, and its list; null where groups are the Campaign's outlines or an entry's
// nesting.
function _ndBlankHome() {
  const n = _ntNode(_ntSel);
  const top = !n ? null : n.kind === 'map' ? n : _ndListed(n) || n.kind === 'ngroup' ? _ndTop(n) : null;
  return top ? { top, list: _ndListKey(top) } : null;
}

function ntBlankGroupMake() {
  const home = _ndBlankHome();
  if (!home || !home.list) return;
  notesPanelFlush();
  const l = notesOrderGet(home.list);
  _ndBlank = { list: home.list, gid: notesOrderNewGid(), name: uniqueGroupName(t('New group'), l ? Object.values(l.groups).map(g => g.name) : []) };
  ntOpenKey(home.top.key);
  ntRefresh();
  ntRenameStartKey('ng:' + home.list + ':' + _ndBlank.gid);
}

// The empty group put first among its list's rows in a tree just built; it goes with the map that held it.
function ntBlankInto(root) {
  if (!_ndBlank) return;
  const find = n => (n.kind !== 'ngroup' && n.list === _ndBlank.list ? n : n.children.reduce((f, c) => f || find(c), null));
  const home = find(root);
  if (!home) { _ndBlank = null; return; }
  home.children.unshift({ key: 'ng:' + _ndBlank.list + ':' + _ndBlank.gid, kind: 'ngroup', name: _ndBlank.name, id: _ndBlank.gid, list: _ndBlank.list, children: [] });
}

function ntBlankDrop() { _ndBlank = null; }
function ntBlankSig() { return _ndBlank ? _ndBlank.list + '\u0001' + _ndBlank.gid + '\u0001' + _ndBlank.name : ''; }

// The group icon greys, saying why, while the shown row's list takes no Notes group.
function ntGroupBtnSync() {
  const b = document.querySelector('#nw-tree .lib-newgroup');
  if (!b) return;
  const ok = !!_ndBlankHome();
  b.title = t('New group');
  uiDisable(b, !ok && 'Show a map, a room or a road first: a group holds rooms or roads');
}
