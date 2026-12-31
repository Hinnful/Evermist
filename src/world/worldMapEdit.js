'use strict';
// worldMapEdit.js — what the DM does on the world map: pick, drag, drop, rename and add.
// The left button picks and drags, the middle button pans, the wheel zooms; the board tells every
// pointer and key here and lets none reach the map underneath (kit/board.js). Drawing a place and
// editing its corners is worldMapShapes.js.

let _wmDrag = null;
let _wmDropId = '';              // the loose scene a carried one would land on
let _wmMoving = false;           // things are being carried
let _wmAddTo = {};               // where the maps being asked for go: { at } a point, { into } a group's name

// What the board tells; it is made with this (worldMapInit).
const _wmHears = {
  press: e => _wmDown(e),
  move(e) { _wmMove(e); _wptMove(e); },
  lift(e) { _wmUp(e); _wptUp(); },
  double: e => _wmDbl(e),
  right: e => worldMapMenuOpen(e),
  hand: e => _wmFanPress(e),
  wheel: e => _wmWheel(e),
  drag: { on: () => worldMapOpen && ((!!_wmDrag && _wmDrag.moved) || (!!_wptDrag && _wptDrag.moved)), cancel() { if (_wptDrag) _wptCancel(); else _wmDragCancel(); } },
  keys: { on: () => worldMapOpen, key: e => worldMapKeys(e), esc: _wmEsc },
};

function _wmMoves(on) { _wmMoving = on; _wmBoard.is('moving', on); }

function worldMapEditInit() {
  kit.view('wm-files', { show: () => kit.files({ name: 'wm-file-input', many: true, accept: 'image/*,video/mp4,video/webm,.dd2vtt,.uvtt,.df2vtt', act: 'add' }), acts: { add: (at, { value }) => _wmAddFiles(value) } });
}

function _wmAddFiles(files) {
  if (!files.length) return;
  const into = worldPlaceByName(_wmAddTo.into), spot = into ? wmPolyCentre(wmOutline(into)) : _wmAddTo.at, last = allScenes.find(s => s.id === worldMapPicked().slice(-1)[0]);
  const from = { at: spot || (last ? last.worldPos : { x: _wmCam.cx, y: _wmCam.cy }), beside: !spot && !!last, into };
  const before = new Set(allScenes.map(s => s.id));
  addMapsToLibrary(files, from.at).then(() => _wmAddLand(allScenes.filter(s => !before.has(s.id)).map(s => s.id), from));
}

// The toolbar's Map, and the menus' own rows, which name where the maps go; else they go into the picked group, or
// the picked map's.
function worldMapAddAsk(to) {
  _wmAddTo = to || { into: worldMapPlaceName() };
  kit.askFiles('wm-file-input');
}

// New scenes land one by one in the next clear spot, then the first is picked and they are all brought into view, at a
// zoom where scenes show. Nothing opens: the Open bar over the picked map is the next step.
function _wmAddLand(ids, from) {
  const taken = allScenes.filter(s => !ids.includes(s.id) && s.worldPos).map(s => wmCardRect(s.worldPos));
  let at = from.at, beside = from.beside;
  const outline = from.into ? wmOutline(from.into) : null;
  for (const id of ids) {
    // Into a group: the next clear spot inside its outline, so the geometry files the map under it.
    at = (outline && wmSpotInOutline(outline, taken)) || wmFreeSpot(at, taken, beside);
    worldSceneSet(id, { worldPos: at });
    taken.push(wmCardRect(at));
    beside = true;
  }
  worldAssignAll();
  if (!worldMapOpen) return;
  if (!ids.length) { worldMapRefresh(); return; }
  worldMapPickSet([ids[0]], ids[0]);
  const spots = ids.map(id => allScenes.find(s => s.id === id)).filter(s => s && s.worldPos).map(s => s.worldPos);
  _wmFly(wmFrameCamera(wmContentBox(spots, [], null), _wmClear(), false), 600);
}

// ─── The pointer ─────────────────────────────────────────────────────────────
// A card, a name or a marker is the layer's own; the ground between them, and so every place's polygon,
// is the room code's (selectMouseDown and its kin), run on the world's camera.

// What a press took hold of. A map in a hand of cards is a card, and the marker the ground: its own drag is worldParty.js's.
function _wmGrab({ on }) {
  if (on.kind === 'area') return { kind: 'place', name: on.id };
  if (on.kind === 'way') return { kind: 'road', uid: on.id };
  if (on.kind === 'map' || (on.kind === 'hand' && on.id)) return { kind: 'card', id: on.id };
  return on.kind === 'pin' ? { kind: 'lm', id: on.id } : { kind: 'none' };
}

const _wmAt = id => { const s = allScenes.find(x => x.id === id); return s ? { id, x: s.worldPos.x, y: s.worldPos.y } : null; };
const _wmMembers = name => allScenes.filter(s => sanitizeGroupName(s.group) === name).map(s => _wmAt(s.id));

// Answers true for a press the browser may do nothing with.
function _wmDown(e) {
  if (e.on.kind === 'hand' && e.button !== 2) return false;   // its click is worldMapFan.js's
  if (e.on.kind === 'flag' && e.button === 0 && _wmTool === 'select') { _wptDown(e); return true; }
  if (_wmAnim || e.typing) return false;
  const base = { sx: e.clientX, sy: e.clientY, moved: false, shift: e.shiftKey, more: e.shiftKey || e.ctrlKey || e.metaKey };
  if (e.button === 1) {
    _wmDrag = { ...base, kind: 'pan', c0: { ..._wmCam } };
    _wmBoard.is('panning', true);
    return true;
  }
  if (e.button === 0) { if (_wmTool === 'select') _wmTake(e, base); else worldMapDrawDown(e, base); }
  return false;
}

function _wmTake(e, base) {
  const d = { ...base, ..._wmGrab(e) };
  if (d.kind === 'none' && e.shiftKey) { worldMapMarqueeStart(d); _wmDrag = d; return; }
  if (d.kind === 'none') { _wmGroundDown(e, d); return; }
  if (d.kind === 'road') { _wmRoadDown(e, d); return; }
  // An open place's corners, walls and corner circles win over a card printed on top of them.
  if (d.kind === 'card' && selectedPolygonId != null && worldPlaceNameOfId(selectedPolygonId) &&
      _wmWithCamera(() => selectHandleHit(_wmToWorld(e.clientX, e.clientY)))) { _wmGroundDown(e, d); return; }
  if (d.kind === 'card') {
    const w = _wmToWorld(e.clientX, e.clientY), s = _wmAt(d.id);
    if (!s) return;
    d.ox = w.x - s.x;
    d.oy = w.y - s.y;
  }
  if (d.kind === 'place') {
    d.p0 = _wmMembers(d.name);
    d.rec = worldPlaceByName(d.name);
    d.v0 = d.rec.vertices.map(v => ({ x: v.x, y: v.y }));
  }
  if (d.kind === 'lm') d.p0 = [_wmAt(d.id)].filter(Boolean);
  const held = d.kind === 'card' || d.kind === 'lm' ? worldMapPicked() : [];
  if (held.length > 1 && held.includes(d.id)) { d.kind = 'pick'; d.p0 = held.map(_wmAt).filter(Boolean); }
  _wmDrag = d;
}

// A road is picked by its line. Once it is open, its line is the room code's ground: corners, walls, bends.
// Ctrl+click (Cmd on a Mac) opens it in one press, as it opens a place.
function _wmRoadDown(e, d) {
  const rec = worldRoadByUid(d.uid);
  if (!rec) return;
  const onCircle = rec.id === selectedPolygonId && _wmWithCamera(() => !!_cornerHitAt(rec, _wmToWorld(e.clientX, e.clientY)));
  if (rec.id === selectedPolygonId && (shapeEditMode || onCircle)) { _wmGroundDown(e, d); return; }
  if (e.ctrlKey || e.metaKey) {
    worldMapSelect({ sceneId: null, place: '', road: d.uid });
    enterShapeEditMode(rec.id);
    worldMapRefresh();
    return;
  }
  _wmDrag = d;
}

// A press on the ground: the room code picks, grabs a corner, a wall, a box handle or a corner circle.
function _wmGroundDown(e, d) {
  const raw = _wmToWorld(e.clientX, e.clientY);
  d.kind = 'shapes';
  _wmWithCamera(() => selectMouseDown(raw, e));
  _wmSyncSelection();
  if (isDraggingPolygon && selectedPolygonId != null) d.members0 = _wmMembers(worldPlaceNameOfId(selectedPolygonId));
  _wmDrag = d;
}

// The cursor over the ground says what a press there would do, as it does on the map.
function worldMapHover(e) {
  if (_wmTool !== 'select' || _wmAnim) return;
  const ground = !!e.on && (e.on.kind === 'none' || e.on.kind === 'flag');
  _wmBoard.pointer(ground ? _wmWithCamera(() => selectHoverCursor(_wmToWorld(e.clientX, e.clientY), e)) : null);
}

// While a place is carried, the scenes filed under it go with it.
function _wmCarry(d, dx, dy) {
  _wmLive = {};
  for (const o of d.members0 || d.p0) _wmLive[o.id] = { x: o.x + dx, y: o.y + dy };
}

function _wmMove(e) {
  const d = _wmDrag;
  if (!d) { worldMapDrawHover(e); worldMapHover(e); return; }
  const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
  if (!d.moved && Math.hypot(dx, dy) < kit.dragPx) return;
  d.moved = true;
  if (d.kind === 'none' || d.kind === 'road') return;
  if (d.kind === 'marquee') { worldMapMarqueeMove(e, d); return; }
  if (d.kind === 'pan') {
    _wmCam.cx = d.c0.cx - dx / _wmCam.z;
    _wmCam.cy = d.c0.cy - dy / _wmCam.z;
    _wmApplyCam();
    return;
  }
  if (d.kind === 'draw') { worldMapDrawMove(e, d); return; }
  _wmMoves(true);
  if (d.kind === 'shapes') {
    const raw = _wmToWorld(e.clientX, e.clientY);
    _wmWithCamera(() => selectMouseMove(raw, e.clientX, e.clientY, e));
    if (isDraggingPolygon && d.members0 && dragOrigVerts) {
      const rec = findActiveShape();
      if (rec) { _wmCarry(d, rec.vertices[0].x - dragOrigVerts[0][0].x, rec.vertices[0].y - dragOrigVerts[0][0].y); _wmDraw(); }
    }
    return;
  }
  if (d.kind === 'place' || d.kind === 'lm' || d.kind === 'pick') {
    if (!d.pushed) { worldUndoPush(); d.pushed = true; }
    _wmCarry(d, dx / _wmCam.z, dy / _wmCam.z);
    if (d.kind === 'place') d.rec.vertices = d.v0.map(v => ({ x: v.x + dx / _wmCam.z, y: v.y + dy / _wmCam.z }));
    _wmDraw();
    return;
  }
  if (!d.pushed) { worldUndoPush(); d.pushed = true; }
  const w = _wmToWorld(e.clientX, e.clientY);
  _wmBoard.carry(d.id, w.x - d.ox - WM_CARD_W / 2, w.y - d.oy - WM_CARD_H / 2);
  worldPartyFollow(d.id, { x: w.x - d.ox, y: w.y - d.oy });
  const under = _wmBoard.under(e.clientX, e.clientY);
  _wmDropOn(under.kind === 'map' && _wmLoose(under.id) ? under.id : '');
}

// A scene in no place and on no road, which another dropped on it makes a place with.
function _wmLoose(id) {
  const s = allScenes.find(x => x.id === id);
  return !!s && !sanitizeGroupName(s.group) && !_wmRoadPos[id];
}

function _wmDropOn(id) { _wmDropId = id; if (id) _wmBoard.light('map', id); else _wmBoard.light(); }

function _wmCommitLive() {
  const live = _wmLive;
  _wmLive = {};
  for (const id of Object.keys(live)) worldSceneSet(id, { worldPos: { x: Math.round(live[id].x), y: Math.round(live[id].y) } });
}

// Esc in a drag: what it carried goes back where the press found it, with the step it opened.
function _wmDragCancel() {
  const d = _wmDrag;
  _wmDrag = null;
  _wmMoves(false);
  _wmBoard.is('panning', false);
  _wmDropOn('');
  _wmLive = {};
  if (d.kind === 'pan') { Object.assign(_wmCam, { cx: d.c0.cx, cy: d.c0.cy }); _wmApplyCam(); return; }
  if (d.kind === 'draw') { worldMapDrawCancel(); return; }
  if (d.kind === 'marquee') { worldMapMarqueeEnd(); worldMapPickSet(d.base, d.base[d.base.length - 1] || null); return; }
  if (d.kind === 'shapes') { _wmWithCamera(selectDragCancel); _wmSyncSelection(); return; }
  if (d.kind === 'place') d.rec.vertices = d.v0;
  if (d.kind === 'card') _wmBoard.land(d.id);
  if (d.pushed) worldUndoDropLast();
  worldMapRefresh();
}

// A gesture's undo step ends with the gesture.
function _wmUp(e) {
  _wmUpNow(e);
  worldUndoSeal();
}

function _wmUpNow(e) {
  const d = _wmDrag;
  if (!d) return;
  _wmDrag = null;
  _wmMoves(false);
  _wmBoard.is('panning', false);
  const mate = _wmDropId;
  _wmDropOn('');
  if (d.kind === 'draw') { worldMapDrawUp(e, d); return; }
  if (d.kind === 'marquee') { worldMapMarqueeEnd(); return; }
  if (d.kind === 'shapes') {
    // ⚠ THE SCENES LAND FIRST: the room code's release re-files every scene against the new outline.
    if (d.moved && isDraggingPolygon) _wmCommitLive();
    _wmWithCamera(() => selectMouseUp());
    _wmSyncSelection();
    return;
  }
  if (!d.moved) { _wmClick(d); return; }
  if (d.kind === 'place' || d.kind === 'lm' || d.kind === 'pick') {
    if (d.kind !== 'place') for (const id of Object.keys(_wmLive)) _wmLive[id] = worldRoadsSettleScene(id, { x: Math.round(_wmLive[id].x), y: Math.round(_wmLive[id].y) });
    _wmCommitLive();
    worldPlaceCommit();
  } else if (d.kind === 'card') {
    _wmDrop(d, e, allScenes.find(s => s.id === mate));
  }
}

function _wmClick(d) {
  if (d.kind === 'card' || d.kind === 'lm' || d.kind === 'pick') { if (d.more) worldMapPickToggle(d.id); else worldMapSelect({ sceneId: d.id, place: '' }); }
  else if (d.kind === 'place') worldMapSelect({ sceneId: null, place: d.name });
  else if (d.kind === 'road') worldMapSelect({ sceneId: null, place: '', road: d.uid });
  else if (d.kind === 'none') worldMapSelect({ sceneId: null, place: '' });
}

// A dropped scene is in whichever place's outline holds all of it. Dropped on a loose scene it makes a
// place of its own: the rectangle that fits both, named on the spot.
function _wmDrop(d, e, mate) {
  const w = _wmToWorld(e.clientX, e.clientY);
  const pos = { x: w.x - d.ox, y: w.y - d.oy };
  let fresh = null;
  if (mate) {
    const pair = wmPairPlace(mate.worldPos);
    worldRoadsDetach(d.id);
    worldSceneSet(d.id, { worldPos: pair.pos });
    fresh = worldPlaceCreate(pair.shape);
    worldUndoDropLast();   // the drag's own step, taken before the move, undoes the move and the place as one
  } else {
    worldSceneSet(d.id, { worldPos: worldRoadsSettleScene(d.id, { x: Math.round(pos.x), y: Math.round(pos.y) }) });
    worldRoadsCommit();
    worldAssignAll();
  }
  _wmBoard.land(d.id);
  worldMapSelect(fresh ? { sceneId: null, place: fresh } : { sceneId: d.id, place: '' });
  if (fresh && _wmNameShown(fresh)) _wmRenameStart('place', fresh);
}

const _wmWheelSt = wheelState();
function _wmWheel(e) {
  if (_wmAnim) return;
  const kind = classifyWheel(e, _wmWheelSt, e.timeStamp);
  if (kind === 'touchpad') {
    _wmCam.cx += e.deltaX / _wmCam.z;
    _wmCam.cy += e.deltaY / _wmCam.z;
    _wmApplyCam();
    return;
  }
  const dy = kind === 'pinch' ? -Math.log(wheelZoomFactor('pinch', e.deltaY)) / WHEEL_SCROLL_K : e.deltaY;
  _wmCam = wmZoomAround(_wmCam, _wmView(), e.clientX, e.clientY, dy, _wmFloor());
  _wmApplyCam();
}

// ─── Renaming ────────────────────────────────────────────────────────────────

const _WM_NAMED = { area: 'place', way: 'road', map: 'scene', pin: 'pin' };
function _wmDbl(e) {
  const { on } = e;
  if (on.kind === 'hand') { _wmFanDouble(on.id); return; }
  if (_wmTool === 'poly' || _wmTool === 'road') { worldMapPathFinish(); return; }
  if (on.name) { _wmRenameStart(_WM_NAMED[on.kind], on.id); return; }
  const road = on.kind === 'way' ? worldRoadByUid(on.id) : null;
  if (on.kind === 'map' || (on.kind === 'pin' && on.dot)) worldMapOpenScene(on.id);
  else if (road && !(road.id === selectedPolygonId && shapeEditMode)) {
    worldMapSelect({ sceneId: null, place: '', road: road.uid });
    enterShapeEditMode(road.id);
    worldMapRefresh();
  } else if (_wmTool === 'select' && on.kind !== 'pin') {
    _wmWithCamera(() => selectDblClick(_wmToWorld(e.clientX, e.clientY)));
    _wmSyncSelection();
  }
}

// `kind`: 'place', 'road', 'scene' on its print, 'pin' the same scene's name beside its diamond.
function _wmRenameStart(kind, key) {
  _wmBoard.rename({ place: 'area', road: 'way', scene: 'map', pin: 'pin' }[kind], key, (text, was) => {
    // Emptied, a name keeps the old one.
    if (!text.trim() || text === was) { /* as it was */ }
    else if (kind === 'road') worldRoadRenameStep(key, text);
    else if (kind === 'place') {
      const next = sanitizeGroupName(text);
      if (next && next !== was) renameGroupAsking(was, next);
    } else renameScene(key, text);
    worldMapRefresh();
  });
}
