'use strict';
// worldRoads.js — the roads of the world map. A road is an open line the room editing code edits like a
// wall (`open`), two ends that stick to a scene or a place, and the scenes that sit on it. Roads are kept
// by a stored id, so names need not be unique. A scene record gains no field: the road holds its own list.

const WR_KEY = 'evermist.worldRoads';
const WR_GONE_KEY = 'evermist.goneRoads';   // uid → when the road was deleted, for a backup (editStamps.js). An older build never reads it.
let _wrRecs = null;              // uid → record: the live truth, edited in place by the room code
const _wrIds = Object.create(null);
let _wrNextId = WR_ID0;
let _wrSeen = Object.create(null);   // uid → the parts as last saved, which a save compares against
let _wrQuiet = false;                // an import keeps the times that arrive, so its writes stamp nothing

function _wrAdopt(uid, rec) {
  if (!_wrOwn(_wrIds, uid)) _wrIds[uid] = _wrNextId++;
  rec.uid = uid;
  rec.id = _wrIds[uid];
  rec.mode = 'road';
  rec.open = true;
  _wrRecs[uid] = rec;
}

function _wrLoad() {
  if (_wrRecs) return _wrRecs;
  _wrRecs = Object.create(null);
  try {
    const raw = JSON.parse(localStorage.getItem(WR_KEY) || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const k of Object.keys(raw)) { const c = wrCleanRoad(raw[k]); if (c) _wrAdopt(k, c); }
    }
  } catch (_) { /* a corrupt entry is no roads */ }
  _wrMarkSeen();
  return _wrRecs;
}

function _wrParts(rec, notes) {
  const shape = { ..._wrShape(rec) };
  delete shape.name;
  return { shape: esCanon(shape), text: esCanon([rec.name, _wrOwn(notes, rec.uid) ? notes[rec.uid] : '']) };
}

function _wrMarkSeen() {
  const notes = notesRoadsAll();
  _wrSeen = esSeen(Object.keys(_wrRecs).map(k => _wrRecs[k]), r => _wrParts(r, notes));
}

// Only what a road needs to come back, never the runtime id and look.
function _wrStrip(rec) {
  const out = { ...rec.unknown, ..._wrShape(rec) };   // a later release's fields ride along (wmUnknownFields)
  if (rec.edits && Object.keys(rec.edits).length) out.edits = rec.edits;
  return out;
}

function _wrShape(rec) {
  const r1 = n => Math.round(n * 10) / 10;
  const out = {
    name: rec.name,
    vertices: rec.vertices.map(v => ({ x: r1(v.x), y: r1(v.y) })),
    ends: rec.ends.map(e => ({ ...e })),
    scenes: rec.scenes.map(s => ({ ...s, t: Math.round(s.t * 10000) / 10000 })),
  };
  if (rec.handles && rec.handles.some(Boolean)) out.handles = rec.handles;
  if (rec.cornerRadius > 0) out.cornerRadius = rec.cornerRadius;
  if (rec.cornerRadii && rec.cornerRadii.some(r => r != null)) out.cornerRadii = rec.cornerRadii;
  return out;
}

function worldRoadRecords() { const m = _wrLoad(); return Object.keys(m).map(k => m[k]); }
function worldRoadByUid(uid) { const m = _wrLoad(); return _wrOwn(m, uid) ? m[uid] : null; }
function worldRoadById(id) { return worldRoadRecords().find(r => r.id === id) || null; }

function worldRoadsExport() {
  const out = Object.create(null);
  for (const r of worldRoadRecords()) out[r.uid] = _wrStrip(r);
  return out;
}

// The notes writer calls this too: a road's notes live apart from its record.
function worldRoadsGone() {
  try { return esGoneClean(JSON.parse(localStorage.getItem(WR_GONE_KEY) || 'null')); } catch (_) { return esGoneClean(null); }
}

function _wrGoneWrite(gone) {
  try {
    if (Object.keys(gone).length) localStorage.setItem(WR_GONE_KEY, JSON.stringify(gone)); else localStorage.removeItem(WR_GONE_KEY);
  } catch (err) { notesSaveFailed('roads', err); }
  syncNoteLocal(WR_GONE_KEY);
}

function worldRoadsSave() {
  if (!_wrQuiet && _wrRecs) {
    const notes = notesRoadsAll(), recs = worldRoadRecords(), now = Date.now();
    // A road the last save held and this one does not was deleted (or an undo took it away); one back is an edit now.
    _wrGoneWrite(esGoneNote(worldRoadsGone(), Object.keys(_wrSeen), recs.map(r => r.uid), now));
    esStampRecords(recs, _wrSeen, r => _wrParts(r, notes), now);
  }
  try { localStorage.setItem(WR_KEY, JSON.stringify(worldRoadsExport())); } catch (err) { notesSaveFailed('roads', err); }
  syncNoteLocal(WR_KEY);
}

// A new road from drawn points, with the curve each was dragged out to. Its ends stick to what they were drawn on.
function worldRoadCreate(vertices, ends, handles, cornerRadii) {
  const m = _wrLoad(), uid = wrNewUid(m);
  _wrAdopt(uid, wrCleanRoad({ name: t('New road'), vertices, ends, handles, cornerRadii }));
  worldRoadsFollow();
  worldRoadsSave();
  return uid;
}

function worldRoadDelete(uid) {
  const m = _wrLoad();
  if (!_wrOwn(m, uid)) return;
  delete m[uid];
  worldRoadsSave();
}

const _wrName = name => (typeof name === 'string' ? name.trim().slice(0, WR_NAME_MAX) : '');

function _wrRename(uid, name) {
  const r = worldRoadByUid(uid);
  if (!r || !_wrName(name)) return;
  r.name = _wrName(name);
  worldRoadsSave();
}

// A rename outside the Campaign's own steps (the Notes tree, Claude): the step still open closes first, so its
// Ctrl+Z never takes this rename along.
function worldRoadRename(uid, name) {
  worldUndoSeal();
  _wrRename(uid, name);
}

// The Campaign's rename by hand: a step of its own.
function worldRoadRenameStep(uid, name) {
  const r = worldRoadByUid(uid);
  if (!r || !_wrName(name) || _wrName(name) === r.name) return;
  worldUndoPush();
  _wrRename(uid, name);
  worldUndoSeal();
}

// ─── Undo ────────────────────────────────────────────────────────────────────

function worldRoadsSnapshot() {
  return JSON.stringify(worldRoadRecords().map(r => [r.uid, _wrStrip(r)]));
}

// ⚠ AN END ON A MAP DELETED SINCE COMES BACK OPEN, as the delete left it: no drag can move an end off a map that is gone.
// A map still under its undo toast is not gone.
function _wrHeld(road) {
  const held = new Set(allScenes.map(s => s.id).concat(smPending ? smPending.ids : []));
  const gone = road.ends.filter(e => e.kind === 'scene' && !held.has(e.ref)).map(e => e.ref)
    .concat(road.scenes.filter(s => !held.has(s.id)).map(s => s.id));
  return gone.length ? wrOpenEnds(road, 'scene', gone) : road;
}

// The ids stay with their roads, so a pick survives an undo.
function worldRoadsRestore(snap) {
  _wrRecs = Object.create(null);
  for (const [uid, rec] of JSON.parse(snap)) _wrAdopt(uid, _wrHeld(wrCleanRoad(rec)));
  worldRoadsSave();
}

// A road as a Campaign step holds it (worldUndo.js): its name apart from its line, ends and maps.
function worldRoadUndoEntry(rec, notes) {
  const geo = { ..._wrShape(rec) };
  delete geo.name;
  return { name: rec.name, geo: esCanon(geo), notes: _wrOwn(notes, rec.uid) ? notes[rec.uid] : '', rec: _wrStrip(rec) };
}

// A step's plan for the roads (worldUndoPlan.js). A road's notes stay under its uid when it goes, as a delete leaves them.
function worldRoadsUndoApply(plan) {
  const m = _wrLoad();
  for (const uid of plan.roadsGone) delete m[uid];
  for (const b of plan.roadsBack) {
    const c = wrCleanRoad(b.rec);
    if (!c || _wrOwn(m, b.uid)) continue;
    _wrAdopt(b.uid, _wrHeld(c));
    if (b.notes && !notesRoadGet(b.uid)) notesRoadSet(b.uid, b.notes);
  }
  for (const n of plan.roadNames) if (_wrOwn(m, n.uid)) m[n.uid].name = n.name;
  for (const g of plan.roadGeos) {
    const r = _wrOwn(m, g.uid) ? m[g.uid] : null, c = wrCleanRoad(g.rec);
    if (!r || !c) continue;
    const back = _wrHeld(c);
    for (const k of ['vertices', 'ends', 'scenes', 'handles', 'cornerRadius', 'cornerRadii']) { if (back[k] === undefined) delete r[k]; else r[k] = back[k]; }
  }
  worldRoadsSave();
}

// ─── What the roads read of the world ────────────────────────────────────────

function _wrWorldCtx() {
  return {
    scene: id => {
      const s = allScenes.find(x => x.id === id);
      return s ? wmCleanPos(_wmLive[id] || s.worldPos) : null;
    },
    place: name => { const r = worldPlaceByName(name); return r ? wmOutline(r) : null; },
  };
}

// The world as a click sees it at zoom z: a scene with no place (its diamond far out, its card close
// in) and the smallest place holding the point.
function _wrHitCtx(z) {
  const far = z < WM_SPLIT;
  return {
    sceneAt: p => {
      for (const s of allScenes) {
        const pos = wmCleanPos(_wmLive[s.id] || s.worldPos);
        if (!pos || sanitizeGroupName(s.group)) continue;
        if (far ? Math.hypot(p.x - pos.x, p.y - pos.y) < 14 / z
                : Math.abs(p.x - pos.x) <= WM_CARD_W / 2 && Math.abs(p.y - pos.y) <= WM_CARD_H / 2) return s.id;
      }
      return '';
    },
    placeAt: p => {
      let best = null, area = Infinity;
      for (const rec of worldPlaceRecords()) {
        const outline = wmOutline(rec);
        if (!wmPointInPoly(p, outline)) continue;
        const a = wmPolyArea(outline);
        if (a <= area) { best = { name: rec.name, outline }; area = a; }
      }
      return best;
    },
  };
}

function worldRoadAttachAt(p, z) { return wrAttachAt(p, _wrHitCtx(z)); }

// Every end sticks to its thing again, in memory: the live truth while a scene or a place is carried.
// ⚠ NEVER WHILE A CORNER IS DRAGGED: an end under the hand is not yet the end's anchor.
function worldRoadsFollow() {
  if (typeof isDraggingVertex !== 'undefined' && isDraggingVertex) return false;
  const ctx = _wrWorldCtx();
  let changed = false;
  for (const r of worldRoadRecords()) {
    const v = wrFollow(r, ctx);
    if (v !== r.vertices) { r.vertices = v; changed = true; }
  }
  return changed;
}

// id → the spot on its road, for every scene a road holds.
function worldRoadScenePos() {
  const out = Object.create(null);
  for (const r of worldRoadRecords()) {
    if (!r.scenes.length) continue;
    const pts = wrSamples(r);
    for (const s of r.scenes) out[s.id] = wrPointAt(pts, s.t);
  }
  return out;
}

// The road's line as it is drawn: cut where it enters the place it ends in, or null when it is whole.
function worldRoadVisible(r) { return wrVisible(r, _wrWorldCtx()); }

// The open end of a road under p at zoom z, for the Road tool to pick up from.
function worldRoadEndAt(p, z) { return wrEndNear(worldRoadRecords(), p, 12 / z); }

function worldRoadOfScene(id) {
  return worldRoadRecords().find(r => r.scenes.some(s => s.id === id)) || null;
}

// Whatever the room code or a drag changed: an end moved by hand sticks to what it landed on, every
// end is laid on its thing, the road's scenes sit on their line, and the roads are kept.
function worldRoadsCommit() {
  const ctx = _wrWorldCtx(), hit = _wrHitCtx(_wmCam.z);
  for (const r of worldRoadRecords()) {
    r.ends.forEach((end, k) => {
      // ⚠ ONLY THE PICKED ROAD'S END IS DRAGGED: any other end off its scene or place had that thing move.
      const dragged = r.id === selectedPolygonId && wrEndMoved(r, k, ctx), openPicked = end.kind === null && r.id === selectedPolygonId;
      if (!dragged && !openPicked) return;
      const next = wrAttachAt(r.vertices[k ? r.vertices.length - 1 : 0], hit);
      if (dragged || next.kind !== null) r.ends[k] = next;
    });
  }
  worldRoadsFollow();
  const pos = worldRoadScenePos();
  for (const id of Object.keys(pos)) {
    const s = allScenes.find(x => x.id === id), p = { x: Math.round(pos[id].x), y: Math.round(pos[id].y) };
    if (s && (!s.worldPos || s.worldPos.x !== p.x || s.worldPos.y !== p.y || sanitizeGroupName(s.group))) worldSceneSet(id, { worldPos: p, group: '' });
  }
  worldRoadsSave();
}

function worldRoadsDetach(id) {
  const had = worldRoadOfScene(id);
  if (had) had.scenes = had.scenes.filter(s => s.id !== id);
}

// A scene let go at pos: off any road it was on, and onto the road under it unless a place holds the
// whole card. Answers where it ends up.
function worldRoadsSettleScene(id, pos) {
  worldRoadsDetach(id);
  const outlines = Object.create(null);
  for (const rec of worldPlaceRecords()) outlines[rec.name] = wmOutline(rec);
  if (wmPlaceOf(wmCardRect(pos), outlines)) return pos;
  const snap = wrSnap(worldRoadRecords().map(r => ({ uid: r.uid, pts: wrSamples(r) })), pos, 18 / _wmCam.z);
  if (!snap) return pos;
  worldRoadByUid(snap.uid).scenes.push({ id, t: snap.t });
  return { x: Math.round(snap.x), y: Math.round(snap.y) };
}

// ─── What a place or a scene going does to its roads ─────────────────────────

function worldRoadsOpenPlace(name) {
  for (const r of worldRoadRecords()) r.ends = wrOpenEnds(r, 'place', [name]).ends;
  worldRoadsSave();
}

function worldRoadsRenamePlace(from, to) {
  for (const r of worldRoadRecords()) r.ends = wrRenamePlace(r, from, to).ends;
  worldRoadsSave();
}

// Scenes whose delete is final: their ends open and they leave their roads.
function worldRoadsSceneGone(ids) {
  for (const r of worldRoadRecords()) { const o = wrOpenEnds(r, 'scene', ids); r.ends = o.ends; r.scenes = o.scenes; }
  worldRoadsSave();
}

// An import's roads, from tpMergeRoads: `sceneMap` is { id: id } for the scenes an end may keep, `places` the names
// of the places an end may keep. A new road is moved by (dx, dy); a matched one takes the parts the plan says
// and every road keeps the times that arrived.
function worldRoadsImport(plan, sceneMap, places, dx, dy) {
  const m = _wrLoad();
  _wrQuiet = true;
  try {
    // A road the file deleted after it was last edited here goes, notes with it.
    for (const key of plan.remove || []) {
      if (!_wrOwn(m, key)) continue;
      worldRoadDelete(key);
      notesRoadSet(key, '');
    }
    for (const r of plan.add) {
      const rec = wrRemap(r.rec, sceneMap, places, dx, dy);
      rec.edits = r.rec.edits;
      _wrAdopt(r.key, rec);
      if (r.note) notesRoadSet(r.key, r.note);
    }
    for (const u of plan.update) {
      const rec = m[u.key];
      if (!rec) continue;
      if (u.shape) {
        const c = wrRemap(u.shape, sceneMap, places, 0, 0);
        for (const k of ['vertices', 'ends', 'scenes', 'handles', 'cornerRadius', 'cornerRadii']) { if (c[k] === undefined) delete rec[k]; else rec[k] = c[k]; }
      }
      if (u.text) { rec.name = u.text.name; notesRoadSet(u.key, u.text.note); }
      rec.edits = u.edits;
    }
    _wrMarkSeen();
    worldRoadsSave();
    if (plan.gone) _wrGoneWrite(plan.gone);
  } finally { _wrQuiet = false; }
}
