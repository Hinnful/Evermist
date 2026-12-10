'use strict';
// worldTrash.js — a Campaign group or road in the Trash (sceneTrash.js): what each held when it went, read before it
// goes, and Restore putting it back; and the groups and roads a sync or an import took out, moved into this Trash.
// The Campaign's Ctrl+Z on a delete drops its row (worldUndoTrash).

// A group as the Trash keeps it: its outline, notes, the maps it held and the road ends on it. A group with no
// outline is keyed by its name.
function worldGroupTrashItem(name, maps) {
  const rec = worldPlaceByName(name), notes = notesPlacesAll();
  return { kind: 'group', key: rec ? rec.uid : 'name:' + name, name, rec: {
    name, place: rec ? worldPlaceUndoEntry(rec, notes).rec : null, notes: notesPlaceGet(name),
    maps: maps.map(s => s.id), roads: trashRoadEnds(worldRoadRecords(), name, 'place') } };
}

// A road whole, with its notes.
function worldRoadTrashItem(uid) {
  const r = worldRoadByUid(uid);
  return r ? { kind: 'road', key: uid, name: r.name, rec: { uid, road: worldRoadUndoEntry(r, notesRoadsAll()).rec, notes: notesRoadGet(uid) } } : null;
}

function _wtShown() {
  sceneListChanged();
  if (worldMapOpen) worldMapRefresh();
  if (typeof ntRefresh === 'function') ntRefresh();
}

// ⚠ SAVED AS AN EDIT NOW (worldPlacesSave stamps a place it did not hold), so a deletion record lets it back in. Under
// its own name, or the next free one when a group took it since. Its maps come back into it only where they still
// exist and sit in no group and on no road.
sceneTrash.itemKind('group', rec => {
  const uid = rec.place && rec.place.uid;
  if (uid ? worldPlaceRecords().some(r => r.uid === uid) : knownGroupNames().includes(rec.name)) return false;
  worldUndoSeal();
  notesPanelSettle();
  const name = worldPlaceByName(rec.name) ? uniqueGroupName(rec.name, knownGroupNames().concat(worldPlaceRecords().map(r => r.name))) : rec.name;
  if (rec.place) worldPlaceSet(name, rec.place);
  restoreGroupName(name);
  if (rec.notes && !notesPlaceGet(name)) notesPlaceSet(name, rec.notes);
  for (const id of rec.maps || []) {
    const s = allScenes.find(x => x.id === id);
    if (s && !sanitizeGroupName(s.group) && !worldRoadOfScene(id)) worldSceneSet(id, { group: name });
  }
  for (const held of rec.roads || []) {
    const r = worldRoadByUid(held.uid);
    if (r) r.ends = trashReattach(r, name, held, 'place').ends;
  }
  worldRoadsSave();
  if (rec.place) { worldPullIn(); worldAssignAll(); }
  _wtShown();
  return true;
});

sceneTrash.itemKind('road', rec => {
  const clean = wrCleanRoad(rec.road);
  if (!clean || worldRoadByUid(rec.uid)) return false;
  worldUndoSeal();
  const places = new Set(worldPlaceRecords().map(r => r.name)), scene = id => allScenes.some(s => s.id === id);
  const free = id => { const s = allScenes.find(x => x.id === id); return !!s && !sanitizeGroupName(s.group) && !worldRoadOfScene(id); };
  const road = trashRoadBack(clean, { scene, place: n => places.has(n), free });
  worldRoadsUndoApply({ roadsGone: [], roadsBack: [{ uid: rec.uid, rec: road, notes: rec.notes }], roadNames: [], roadGeos: [] });
  _wtShown();
  return true;
});

// The Campaign as the Trash would keep it, read before a sync or an import changes it.
function worldTrashTake() {
  const groups = worldPlaceRecords().map(r => worldGroupTrashItem(r.name, allScenes.filter(s => sanitizeGroupName(s.group) === r.name)));
  return { groups, roads: worldRoadRecords().map(r => worldRoadTrashItem(r.uid)) };
}

// What the change took out with a deletion record goes to the Trash at the deletion's time; what came back leaves it.
function worldTrashMoves(was) {
  const pg = worldPlacesGone(), rg = worldRoadsGone();
  const places = new Set(worldPlaceRecords().map(r => r.uid)), roads = new Set(worldRoadRecords().map(r => r.uid));
  const items = was.groups.filter(g => !places.has(g.key) && pg[g.key]).map(g => ({ ...g, at: pg[g.key] }))
    .concat(was.roads.filter(r => !roads.has(r.key) && rg[r.key]).map(r => ({ ...r, at: rg[r.key] })));
  const had = new Set(was.groups.map(g => g.key).concat(was.roads.map(r => r.key)));
  const back = [...places].filter(u => !had.has(u)).map(u => 'group:' + u).concat([...roads].filter(u => !had.has(u)).map(u => 'road:' + u));
  sceneTrash.putItems(items, Date.now()).then(() => sceneTrash.dropItems(back)).catch(err => console.error('[trash]', err));
}
