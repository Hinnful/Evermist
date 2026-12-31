'use strict';
// notesMapDrop.js — a map dropped in the Notes tree: its place among its group's rows, and when the drop names another
// group, its card moved on the Campaign so the outlines file it there (a group is geometry, never a field set by hand).
// A map dropped on a loose map makes a group of the two, as the Campaign's own drop does. Works with the Campaign shut.

// Which drops a map takes: a road holds its map in place, so that one only reorders and is never grouped with.
function nmAim(a, b, zone) {
  const held = !!worldRoadOfScene(a.id), from = _ndParent(a);
  if (b.kind === 'place' && zone === 'middle') return held ? null : 'in';
  if (b.kind === 'map' && zone === 'middle') return !held && !worldRoadOfScene(b.id) && _ndParent(b).kind === 'campaign' ? 'hold' : null;
  if (!_ndCampaign(b)) return null;
  return held && _ndParent(b) !== from ? null : 'line';
}

// What opening the Campaign makes sure of: every map has a spot and every group an outline.
function _nmReady() {
  worldEnsurePositions();
  worldEnsureShapes();
}

const _nmOutlines = () => {
  const out = Object.create(null);
  for (const r of worldPlaceRecords()) out[r.name] = wmOutline(r);
  return out;
};

// The card into a clear spot inside `name`'s outline. ⚠ A GROUP NESTED INSIDE IS TAKEN SPACE: a card set down in it
// would be filed under that group instead. False when no spot is left that the outline alone holds.
function _nmJoin(id, name) {
  const outlines = _nmOutlines(), outline = outlines[name];
  if (!outline) return false;
  const inner = Object.keys(outlines).filter(n => n !== name && outlines[n].every(v => wmPointInPoly(v, outline))).map(n => wmPolyBounds(outlines[n]));
  const cards = allScenes.filter(s => s.id !== id && wmCleanPos(s.worldPos)).map(s => wmCardRect(s.worldPos));
  const at = wmSlotInPoly(outline, cards.concat(inner)) || wmSpotInOutline(outline, cards);
  if (!at || wmPlaceOf(wmCardRect(at), outlines) !== name) return false;
  worldSceneSet(id, { worldPos: at });
  worldAssignAll();
  return true;
}

// The card out of every outline, by the free-spot rule Claude's scene tools use.
function _nmLeave(id) {
  worldSceneSet(id, { worldPos: _mcpSpot('', new Set([id])) });
  worldAssignAll();
}

// Before or after a row, or into a group: the map's place there, and its card moved when its group changes.
// ⚠ THE TREE IS READ BEFORE THE CAMPAIGN CHANGES: a Campaign refresh rebuilds it, and these nodes would be stale.
// ⚠ THE CAMPAIGN'S OPEN STEP CLOSES FIRST: a drop is the tree's to undo, never part of the Campaign's last step.
function nmDrop(a, b, zone) {
  worldUndoSeal();
  if (zone === 'hold') { _nmPair(a, b); return; }
  const to = zone === 'in' ? b : _ndParent(b), from = _ndParent(a);
  let card = null;
  const lk = _ndListKey(to);
  const next = notesOrderMove(_ndFilled(to, lk), a.id, null, zone === 'in' ? null : _ndBefore(b, zone, a.id), Date.now());
  if (to !== from) {
    _nmReady();
    card = _nmCardWas(a.id);
    const group = to.kind === 'place' ? to.id : '';
    if (group && !_nmJoin(a.id, group)) {
      kit.say({ title: 'Nothing changed', message: t('“{name}” has no room for another map outside the groups inside it. Make it bigger on the Campaign.', { name: group }) });
      return;
    }
    if (!group) _nmLeave(a.id);
    if (worldMapOpen) worldMapRefresh();
  }
  _ndWriteList(lk, next, card);
}

// Held on a loose map: the two make a new group where the target stood, and its name opens in the tree.
function _nmPair(a, b) {
  _nmReady();
  const mate = allScenes.find(s => s.id === b.id);
  if (mate && wmCleanPos(mate.worldPos)) _nmMake(a, mate, _ndParent(b));
}

// A new group holding the map, from Move to group's "New group…": drawn around its card, taken out of its group first.
function _nmAlone(a) {
  _nmReady();
  _nmMake(a, null, _ntRoot);
}

// The group a hold or "New group…" makes: around the map and its mate, or the map alone, named in the tree.
function _nmMake(a, mate, top) {
  const card = _nmCardWas(a.id), campaign = _ndFilled(top, 'campaign'), from = _ndParent(a);
  worldUndoPush();   // the Campaign's own Ctrl+Z takes the pair back too, as one step
  worldRoadsDetach(a.id);
  let shape;
  if (mate) {
    const pair = wmPairPlace(mate.worldPos);
    worldSceneSet(a.id, { worldPos: pair.pos });
    shape = pair.shape;
  } else {
    if (from && from.kind === 'place') _nmLeave(a.id);
    const at = (allScenes.find(s => s.id === a.id) || {}).worldPos;
    if (!wmCleanPos(at)) return;
    const r = wmHullRect([at]);
    shape = wmRectShape(r.x, r.y, r.x + r.w, r.y + r.h);
  }
  const name = worldPlaceCreate(shape);
  worldUndoDropLast();
  worldUndoSeal();
  card.made = worldPlaceByName(name).id;
  if (worldMapOpen) worldMapRefresh();
  const uid = mxGroupUidFor(name), now = Date.now(), inner = 'place:' + uid;
  const top2 = notesOrderMove(campaign, uid, null, mate ? mate.id : from === _ntRoot ? a.id : null, now);
  ntUndoPush({ lists: [{ key: 'campaign', was: notesOrderGet('campaign') }, { key: inner, was: notesOrderGet(inner) }], card });
  notesOrderPut('campaign', top2);
  notesOrderPut(inner, notesOrderMove(notesOrderFill(null, mate ? [mate.id, a.id] : [a.id]), a.id, null, null, now));
  ntRefresh();
  ntRenameStartKey('place:' + name);   // it opens once it is named
  ntOpenKey('place:' + name);
}

// ─── The tree's undo of a drop ───────────────────────────────────────────────
// ⚠ ONLY WHAT THE DROP CHANGED goes back, never a Campaign snapshot: groups, notes, roads and cards edited since stay.

function _nmCardWas(id) {
  const s = allScenes.find(x => x.id === id);
  return { id, pos: s && wmCleanPos(s.worldPos) ? { ...s.worldPos } : null };
}

// The card back where it stood, the group a pair made gone (followed by its id, so a rename since still finds it),
// and every map refiled by the outlines.
function nmUndoCard(card) {
  worldUndoSeal();
  if (card.made) {
    const name = worldPlaceNameOfId(card.made);
    if (name) {
      notesPanelSettle();
      forgetGroup(name);
      worldShapeDelete(name);
      notesPlaceSet(name, '');
    }
  }
  if (card.pos && allScenes.some(x => x.id === card.id)) worldSceneSet(card.id, { worldPos: card.pos });
  worldAssignAll();
  sceneListChanged();
  if (worldMapOpen) worldMapRefresh();
}

// Move to group for maps: every group of the Campaign, and No group while one is in one. A new group takes one map: its
// outline is drawn around that card.
function nmMoveRows(ns) {
  const here = ns.length === 1 ? _ndParent(ns[0]) : null, places = [], keys = ns.map(n => n.key);
  const walk = x => { for (const c of x.children) if (c.kind === 'place') { if (c !== here) places.push(c); walk(c); } };
  walk(_ntRoot);
  const into = key => () => ndEach(keys, n => { const to = key ? _ntNode(key) : _ntRoot; if (_ndParent(n) !== to) nmDrop(n, to, 'in'); });
  const rows = places.map(p => ({ label: p.name, raw: true, run: into(p.key) }));
  if (ns.some(n => _ndParent(n).kind === 'place')) rows.push({ sep: true }, { label: 'No group', run: into(null) });
  if (ns.length > 1) return rows;
  return (rows.length ? rows.concat({ sep: true }) : rows).concat({ label: 'New group…', run: () => { worldUndoSeal(); notesPanelFlush(); _nmAlone(ns[0]); } });
}
