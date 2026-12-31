'use strict';
// worldMapRoads.js — roads in the world map's layer: drawn as a dashed line on a dark casing, picked, named
// and deleted, and the Road tool that clicks one out. Editing a picked road's corners and bends is the room
// code's, run on the world's camera (worldMapEdit.js) over a record marked `open`.

let _wmRoadPath = null;          // the road being drawn: { pts: [{ x, y, hh? }], and for a road picked up again resume, keep, base, scenes }

// What the toolbar shows of the Campaign: the tool in hand, which is Road or Marker while one of them is, and whether there is no map yet.
function worldMapBar() { return { hand: _wmTool === 'road' || _wmTool === 'marker' ? _wmTool : shape, empty: !allScenes.length }; }

// The Road tool is a switch beside the bar's shapes: picking any shape tool puts it away.
function worldMapRoadToolToggle() {
  const was = _wmTool === 'road';
  setShape('select');
  if (was) return;
  _wmTool = 'road';
  _wmBoard.is('drawing', true);
  updateContextPanels();
}

// ─── Drawing ─────────────────────────────────────────────────────────────────

// Every road as a line, and its name at the middle of it.
function worldMapRoadFacts() {
  return worldRoadRecords().map(r => {
    const vis = worldRoadVisible(r), mid = wrPointAt(vis || wrSamples(r), 0.5);
    return { id: r.uid, line: vis ? wrPolylinePath(vis) : wrSvgPath(r), x: mid.x, y: mid.y, words: r.name, on: worldMapSel.road === r.uid };
  });
}

// ─── The Road tool ───────────────────────────────────────────────────────────
// Drawn as Figma's pen draws. A press puts a point; dragging out of it bends the line through that point, the
// two sides mirrored; the line follows the pointer; Shift locks 45 degrees; Enter, a double-click or Esc
// finishes; a press on the open end of a road picks it up again. A point on a scene with no place sits on the
// scene's centre, and the thing an end will stick to is ringed before the press.

let _wmRoadHover = null;         // where the pointer is for the tool: { p, at, resume }

function _wmRoadSnap(p, shift, from) {
  if (shift && from) return wrLockAngle(from, p);
  const at = worldRoadAttachAt(p, _wmCam.z);
  const s = at.kind === 'scene' ? allScenes.find(x => x.id === at.ref) : null;
  return s ? { x: s.worldPos.x, y: s.worldPos.y } : { x: p.x, y: p.y };
}

const _wmRoadLast = () => _wmRoadPath.pts[_wmRoadPath.pts.length - 1];

// The path as the room code reads a road: its points, and the curve each was dragged out to.
function _wmRoadLine(pts) {
  const handles = pts.map(p => p.hh || null);
  const radii = pts.map(p => (p.r == null ? null : p.r));
  return { vertices: pts.map(p => ({ x: p.x, y: p.y })), handles: handles.some(Boolean) ? handles : null, cornerRadii: radii.some(r => r !== null) ? radii : null };
}

// A road picked up by an open end: walked so that end is the last point, and its scenes noted by spot, since
// they must stay where they stand when the line gets longer.
function _wmRoadResume(end) {
  const rec = worldRoadByUid(end.uid), line = end.k === 0 ? wrReverse(rec) : rec, along = wrSamples(line);
  _wmRoadPath = {
    resume: end.uid, keep: line.ends[0], base: line.vertices.length,
    scenes: line.scenes.map(s => ({ id: s.id, p: wrPointAt(along, s.t) })),
    pts: line.vertices.map((v, i) => ({ x: v.x, y: v.y, hh: line.handles && line.handles[i] ? { ...line.handles[i] } : null, r: line.cornerRadii ? line.cornerRadii[i] : null })),
  };
}

function worldMapRoadDown(e, p) {
  _wmRoadHover = null;
  if (!_wmRoadPath) {
    const end = worldRoadEndAt(p, _wmCam.z);
    if (end) { _wmRoadResume(end); worldMapDrawOverlay(); return; }
    _wmRoadPath = { pts: [] };
  }
  _wmRoadPath.pts.push(_wmRoadSnap(p, e.shiftKey, _wmRoadPath.pts.length ? _wmRoadLast() : null));
  worldMapDrawOverlay();
}

// Held down and moved: the last point's curve follows the pointer, and the other side mirrors it.
function worldMapRoadDrag(e) {
  if (!_wmRoadPath || !_wmRoadPath.pts.length) return;
  const pt = _wmRoadLast(), w = _wmToWorld(e.clientX, e.clientY);
  const dx = w.x - pt.x, dy = w.y - pt.y;
  pt.hh = { ix: -dx, iy: -dy, ox: dx, oy: dy };
  worldMapDrawOverlay();
}

// The pointer, with no button down: the line's next stretch, and what a press here would stick to or pick up.
function worldMapRoadHover(e) {
  const w = _wmToWorld(e.clientX, e.clientY), z = _wmCam.z;
  const resume = _wmRoadPath ? null : worldRoadEndAt(w, z);
  const from = _wmRoadPath && _wmRoadPath.pts.length ? _wmRoadLast() : null;
  const p = _wmRoadSnap(w, e.shiftKey, from);
  _wmRoadHover = { p, resume: resume ? worldRoadByUid(resume.uid).vertices[resume.k ? worldRoadByUid(resume.uid).vertices.length - 1 : 0] : null,
                   at: resume || e.shiftKey ? null : worldRoadAttachAt(p, z) };
  worldMapDrawOverlay();
}

// What the tool draws, in the world's camera: the halo, the line so far, its points, the last point's curve.
function worldMapRoadsOverlay() {
  const path = _wmRoadPath, hov = _wmRoadHover, at = hov && hov.at;
  if (at && at.kind === 'scene') {
    const p = allScenes.find(x => x.id === at.ref).worldPos, a = viewPoint({ x: p.x - WM_CARD_W / 2, y: p.y - WM_CARD_H / 2 }), b = viewPoint({ x: p.x + WM_CARD_W / 2, y: p.y + WM_CARD_H / 2 });
    kit.marks.reach(_wmCam.z < WM_SPLIT ? { pin: viewPoint(p) } : { card: { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y } });
  } else if (at && at.kind === 'place') kit.marks.reach({ area: wmOutline(worldPlaceByName(at.ref)).map(viewPoint) });
  if (hov && hov.resume) kit.marks.reach({ end: viewPoint(hov.resume) });
  if (!path || !path.pts.length) return;
  const pts = hov && !hov.resume ? path.pts.concat([{ x: hov.p.x, y: hov.p.y }]) : path.pts;
  kit.marks.way(wrSamples(_wmRoadLine(pts)).map(viewPoint));
  path.pts.forEach((v, i) => { const q = viewPoint(v); kit.marks.corner(q.x, q.y, i === path.pts.length - 1 ? 'picked' : 'bare'); });
  const tip = _wmRoadLast();
  if (!tip.hh) return;
  for (const [dx, dy] of [[tip.hh.ox, tip.hh.oy], [tip.hh.ix, tip.hh.iy]]) kit.marks.handle(viewPoint(tip), viewPoint({ x: tip.x + dx, y: tip.y + dy }), true);
}

// Enter, a double-click or Esc. A path too short to be a road, or a picked-up road no longer, makes nothing.
// The road stays picked with its points open, so the next move is editing it.
function worldMapRoadFinish() {
  const path = _wmRoadPath;
  worldMapDrawCancel();
  if (!path) return;
  const base = path.base || 0;
  const pts = path.pts.filter((p, i, a) => i < Math.max(1, base) || Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) > 2);
  if (path.resume ? pts.length <= base : pts.length < 2) return;
  worldUndoPush();
  const line = _wmRoadLine(pts), z = _wmCam.z, far = worldRoadAttachAt(pts[pts.length - 1], z);
  let uid;
  if (path.resume) {
    const rec = worldRoadByUid(path.resume);
    rec.vertices = line.vertices;
    if (line.handles) rec.handles = line.handles; else delete rec.handles;
    if (line.cornerRadii) rec.cornerRadii = line.cornerRadii; else delete rec.cornerRadii;
    rec.ends = [path.keep, far];
    const along = wrSamples(rec);
    rec.scenes = path.scenes.map(s => ({ id: s.id, t: wrNearest(along, s.p).t }));
    uid = rec.uid;
  } else {
    uid = worldRoadCreate(line.vertices, [worldRoadAttachAt(pts[0], z), far], line.handles, line.cornerRadii);
  }
  setShape('select');
  worldMapSelect({ sceneId: null, place: '', road: uid });
  enterShapeEditMode(worldRoadByUid(uid).id);
  worldPlaceCommit();
}

// ─── Deleting ────────────────────────────────────────────────────────────────

// A road goes to the Trash first (worldTrash.js) and its scenes stay where they are, as scenes with no road. It asks
// nothing and shows the Trash toast; Ctrl+Z still brings it back and drops the Trash row.
async function worldMapRoadDelete(uid) {
  const item = worldRoadTrashItem(uid);
  if (!item) return;
  const back = await trashItems([item]);
  if (!back || !worldRoadByUid(uid)) return;
  worldUndoPush();
  if (worldMapOpen) clearShapeSelection();
  worldMapSel = { sceneId: null, place: '', road: '' };
  worldRoadDelete(uid);
  worldUndoTrash([item]);
  worldMapRefresh();
  uiTrashed('road', [item.name], back);
}

// A scene let go of its road: set a little to the side, so it is plain that it left.
function worldMapRoadLeave(id) {
  const r = worldRoadOfScene(id), s = allScenes.find(x => x.id === id);
  if (!r || !s) return;
  worldUndoPush();
  r.scenes = r.scenes.filter(x => x.id !== id);
  worldSceneSet(id, { worldPos: { x: s.worldPos.x, y: Math.round(s.worldPos.y + WM_CARD_H + WM_PAD) } });
  worldRoadsSave();
  worldPlaceCommit();
}
