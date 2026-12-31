'use strict';
// worldMap.js — the world map: a board over the map (kit/board.js), with the places drawn on it by the room code. A place keeps its
// polygon zoomed out, where its scenes stay as prints and its name shows. The camera, what lies on the board and the opening and
// closing live here; worldMapEdit.js holds the pointer, the renames and the toolbar.

let _wmBoard = null;             // the board, null on a page with none (a column, the TV)
let _wmCam = { cx: 0, cy: 0, z: 1 };
let _wmAnim = false, _wmFlyGen = 0, _wmFlyEnds = false;   // a new fly stops the running one, unless that one ends by leaving
let _wmPlaceList = [];           // the places as the last draw found them
let _wmLive = {};                // id → position while a drag is under way
let _wmRoadPos = Object.create(null);  // id → spot on its road, for every scene a road holds
let _wmPre = null;               // the shape being drawn: { verts, open }
let _wmKept = null;              // the room selection the map had when this layer opened
let _wmTool = 'select';          // the toolbar's `shape` as the layer reads it: select, rect, circle, poly, road or marker
let _wmHeld = null;              // the scene's tool, placement mode and repair, put back when the layer closes
let _wmExt = null;               // how far the map reaches, kept until a draw or the backdrop changes it
let _wmPickSet = new Set();      // the scenes picked, as the last draw found them
let _wmUz = 1;                   // the interface zoom, which the scene prints and names follow
const _wmPlateMemo = new Map();  // place name → its plate, kept while its shape, text and zoom hold still


function worldMapInit() {
  _wmBoard = kit.board('wm', _wmHears);
  kit.when('resized', () => { if (worldMapOpen) _wmApplyCam(); });
  worldMapEmptyInit();
  worldMapEditInit();
  worldBackgroundInit();
  worldBackupInit();
  worldMapColumnsInit();
  worldMapOpenBarInit();
}

const _wmView = () => _wmBoard.size();
const _wmFar = () => wmLevelFor(_wmCam.z) === 'places';   // the places are shown, and their scenes are not

// ─── What is open ────────────────────────────────────────────────────────────

function _wmIsOpen(id) {
  return panesActive ? !!paneColumnOf(id) : !!(currentScene && currentScene.id === id);
}

// The scene Esc and the button return to. With two maps on the shell holds none, so nothing returns.
function _wmReturnScene() {
  return !panesActive && currentScene ? allScenes.find(s => s.id === currentScene.id) || null : null;
}

const _wmPos = s => _wmLive[s.id] || _wmRoadPos[s.id] || s.worldPos;

// Every place, with the scenes filed under it.
function _wmPlaces() {
  return worldPlaceRecords().map(rec => {
    const outline = wmOutline(rec);
    return {
      name: rec.name, rec, bounds: wmPolyBounds(outline), centre: wmPolyCentre(outline),
      ids: allScenes.filter(s => sanitizeGroupName(s.group) === rec.name).map(s => s.id),
    };
  });
}

// The place the notes panel shows: the picked scene's own, else the picked place.
function worldMapPlaceName() {
  if (worldMapSel.sceneId) {
    const s = allScenes.find(x => x.id === worldMapSel.sceneId);
    return s ? sanitizeGroupName(s.group) : '';
  }
  return worldMapSel.place;
}

// ─── Drawing ─────────────────────────────────────────────────────────────────

function _wmPlaceDim(name) {
  const has = uiFind(_wmQuery);
  return !has(name) && !allScenes.some(s => sanitizeGroupName(s.group) === name && has(s.name));
}

// A place's name is seen from afar and never from inside: zoomed out it shows, zoomed in the scenes' own
// names take over. It is a room's label (roomPanel.js): its type size by zoom, its padding and radius in em, and its gap, laid at the top left of the place a fixed gap from its walls (wmPlateSpot) and cut short
// where the shape narrows. After the name sits the count of its maps, which is part of the plate's width. It is laid in world units, so it is laid again whenever the camera moves.
function _wmReadUz() { _wmUz = kit.zoom(); }

// The zoom rounded to a fiftieth, so a camera moving keeps a plate it already laid and the gap holds to a pixel.
const _wmZq = z => Math.exp(Math.round(Math.log(z) / 0.02) * 0.02);

// A place's plate at zoom z: where it sits and how wide it can be, in world units, and the type size it is laid for.
function _wmPlateAt(p, z, outline) {
  const zq = _wmZq(z), fontPx = roomLabelFontPx(zq, _wmUz), plate = kit.marks.plate(fontPx), textH = plate.h;
  const n = p.ids.length, pillW = n ? wmPillWidth(kit.marks.width(String(n), fontPx * WM_PILL.size), fontPx) : 0;
  const measure = t => kit.marks.width(t, fontPx) + 2, textW = measure(p.name) + plate.pad * 2 + pillW;  // ⚠ +2: the DOM draws a name up to 1px wider
  const sig = [zq.toFixed(4), fontPx, p.name, n, outline.length, outline.reduce((t, v) => t + v.x * 7 + v.y * 13, 0).toFixed(1)].join('|');
  let got = _wmPlateMemo.get(p.name);
  if (!got || got.sig !== sig) {
    const narrow = (measure(p.name.slice(0, 2) + '…') + plate.pad * 2 + pillW) / zq;
    got = { sig, fontPx, padX: plate.pad, pillW, textH: textH / zq, spot: wmPlateSpot(outline, textW / zq, textH / zq, RP_LABEL_GAP / zq, narrow) };
    _wmPlateMemo.set(p.name, got);
  }
  return got;
}

// Rename is off while the name it would edit is hidden: zoomed in, or a plate the shape has no room for.
const _wmNamesOff = new Set();
const _wmNameShown = name => _wmFar() && !!worldPlaceByName(name) && !_wmNamesOff.has(name);

function _wmLayoutLabels() {
  const z = _wmCam.z, zq = _wmZq(z);
  _wmBoard.type(roomLabelFontPx(zq, _wmUz), roomLabelFontPx(zq, _wmUz, true));
  if (z >= WM_SPLIT) return;
  _wmNamesOff.clear();
  for (const p of _wmPlaceList) {
    const { spot, textH, fontPx, padX, pillW } = _wmPlateAt(p, z, wmOutline(p.rec));
    const shown = spot ? ellipsizeToWidth(p.name, spot.w * zq - padX * 2 - pillW, t => kit.marks.width(t, fontPx)) : '';
    const off = !spot || !shown || (shown !== p.name && shown.replace('…', '').trim().length < 2);
    if (off) _wmNamesOff.add(p.name);
    _wmBoard.plateAt(p.name, spot ? { off, x: spot.x, y: spot.y + textH / 2, w: spot.w } : { off });
  }
  worldMapFanLayout();
}

// ─── What the map reaches ────────────────────────────────────────────────────

// The picture with the layout, or the layout with a margin: the camera never shows beyond it.
function _wmExtent() {
  if (_wmExt) return _wmExt;
  const pts = [];
  for (const s of allScenes) {
    const p = _wmPos(s);
    if (p) pts.push({ x: p.x - WM_CARD_W / 2, y: p.y - WM_CARD_H / 2 }, { x: p.x + WM_CARD_W / 2, y: p.y + WM_CARD_H / 2 });
  }
  for (const p of _wmPlaceList) { const b = wmPolyBounds(wmOutline(p.rec)); pts.push({ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y + b.h }); }
  return (_wmExt = wmExtent(pts, worldBackgroundPicture()));
}

function worldMapExtentReset() { _wmExt = null; }

const _wmFloor = () => wmZoomFloor(_wmExtent(), _wmView());

// A scene as a print, and one in no place as a pin from afar too.
function _wmSceneFacts(s, places, maps, pins) {
  const pos = _wmPos(s), group = _wmRoadPos[s.id] ? '' : sanitizeGroupName(s.group), has = uiFind(_wmQuery);
  const it = { id: s.id, words: s.name, letter: worldMapColumnMark(s.id), open: _wmIsOpen(s.id), on: _wmPickSet.has(s.id) };
  maps.push({ ...it, x: pos.x - WM_CARD_W / 2, y: pos.y - WM_CARD_H / 2, picture: thumbURLs.get(s.id), dim: !has(s.name) && !has(group) });
  if (!group || !places.some(p => p.name === group)) pins.push({ ...it, x: pos.x, y: pos.y, bare: !!_wmRoadPos[s.id], dim: !has(s.name) });
}

function _wmDraw() {
  if (!worldMapOpen || !_wmBoard) return;
  worldEnsurePositions();
  _wmReadUz();
  worldRoadsFollow();
  _wmRoadPos = worldRoadScenePos();
  const places = _wmPlaces(), maps = [], pins = [];
  _wmPlaceList = places;
  const selScene = worldMapSel.sceneId && allScenes.find(s => s.id === worldMapSel.sceneId);
  const selPlace = selScene ? sanitizeGroupName(selScene.group) : worldMapSel.place;
  _wmExt = null;
  _wmPickSet = new Set(worldMapPicked());
  _wmBoard.mist({ rings: places.map(p => wmOutline(p.rec)), spots: allScenes.map(s => s.worldPos).filter(Boolean) });
  worldPartyDraw();
  for (const s of allScenes) _wmSceneFacts(s, places, maps, pins);
  _wmBoard.draw({
    areas: places.map(p => ({ id: p.name, words: p.name, count: p.ids.length, on: selPlace === p.name, dim: _wmPlaceDim(p.name) })),
    ways: worldMapRoadFacts(), maps, pins,
  });
  _wmLayoutLabels();
  worldMapEmptySync();
  worldMapDrawOverlay();
}

// ─── The places, drawn and edited by the room code ───────────────────────────
// The room's own functions (drawPolyOutline, selectMouseDown, the box, the corner circles) read the
// camera from globals, so each call is made inside this, which sets them to the world's and puts the
// map's own back. ⚠ SYNCHRONOUS ONLY: nothing that awaits belongs inside it.
function _wmWithCamera(fn) {
  const keep = { zoom, panX, panY, shape, seatTurn };
  const v = _wmView(), r = kit.map.box() || { left: 0, top: 0 };
  zoom = _wmCam.z;
  panX = v.w / 2 - _wmCam.cx * _wmCam.z - r.left;
  panY = v.h / 2 - _wmCam.cy * _wmCam.z - r.top;
  shape = 'select';
  seatTurn = 0;
  try { return fn(); } finally { ({ zoom, panX, panY, shape, seatTurn } = keep); }
}

// The marks' layer is the window's size and unturned while the board is up (kit/board.css), whatever My seat does to the scene's. ⚠ With two
// maps on the map's own place is out of the page until the board is open, and has no size to draw at.
function worldMapDrawOverlay() {
  const at = worldMapOpen && kit.map.box();
  if (!at) return;
  kit.map.fit(Math.round(at.width), Math.round(at.height), 'marks');
  kit.marks.clear();
  _wmWithCamera(() => {
    for (const rec of worldPlaceRecords()) {
      const sel = rec.id === selectedPolygonId;
      drawPolyOutline(rec, sel, sel ? selectedVertexIndex : -1, _wmPlaceDim(rec.name));
    }
    for (const rec of worldRoadRecords()) if (rec.id === selectedPolygonId) drawPolyOutline(rec, true, selectedVertexIndex, false);
    const picked = findActiveShape();
    if (picked) { if (!picked.open) drawShapeBox(picked); drawCornerCircles(picked); }
    if (_wmPre) kit.marks.sketch(_wmPre.verts.map(viewPoint), _wmPre.open);
    worldMapRoadsOverlay();
  });
}

// What the room code calls once an edit is done: the places are kept and every scene is filed again.
function worldPlaceCommit() {
  worldPlacesSave();
  worldRoadsCommit();
  worldAssignAll();
  worldMapRefresh();
}

// Ungroup, and Delete on a picked place: the outline goes to the Trash and its maps stay, so it asks nothing.
function worldPlaceUngroup(id) {
  const road = worldRoadById(id);
  if (road) return worldMapRoadDelete(road.uid);
  const name = worldPlaceNameOfId(id);
  if (!name) return;
  if (worldMapOpen) clearShapeSelection();   // off the Campaign the selection is a room of the open map
  worldMapSel = { sceneId: null, place: '' };
  return deleteGroup({ name, scenes: allScenes.filter(s => sanitizeGroupName(s.group) === name) });
}

// ⚠ THE TOOLBAR IS THE SCENE'S, lent to the layer: Select with no repair armed and the rooms' tool list, so
// no armed mode is left swallowing a shape with its button off the bar. Each goes back as it was.
function _wmHoldTools() {
  _wmHeld = { shape, shapeOp, placeMode };
  if (shapeOp !== 'new') setShapeOp('new');
  if (placeMode !== 'rooms') setPlaceMode('rooms');
  setShape('select');
}

function _wmReturnTools() {
  const held = _wmHeld;
  _wmHeld = null;
  _wmTool = 'select';
  worldMapDrawCancel();
  if (!held) return;
  setShapeOp(held.shapeOp);
  if (placeMode !== held.placeMode) setPlaceMode(held.placeMode);
  setShape(held.shape);
}

// The room selection the layer found is put away and given back, so the map's room is as it was.
function _wmKeepSelection() {
  _wmKept = { sceneId: currentScene ? currentScene.id : null, selectedPolygonId, shapeEditMode, selectedVertexIndex, selectedHoleIndex, holeEditMode };
  clearShapeSelection();
}

function _wmRestoreSelection() {
  clearShapeSelection();
  // ⚠ ONLY ONTO THE SCENE IT CAME FROM: a scene opened from the map has its own rooms under those ids.
  if (!_wmKept || _wmKept.sceneId !== (currentScene ? currentScene.id : null)) { _wmKept = null; return; }
  ({ selectedPolygonId, shapeEditMode, selectedVertexIndex, selectedHoleIndex, holeEditMode } = _wmKept);
  _wmKept = null;
}

// What is picked on the layer, from what the room code left selected.
function _wmSyncSelection() {
  const road = selectedPolygonId == null ? null : worldRoadById(selectedPolygonId);
  const name = selectedPolygonId == null || road ? '' : worldPlaceNameOfId(selectedPolygonId);
  worldMapSel = { sceneId: null, place: name, road: road ? road.uid : '' };
  notesLevelPick = null;
  worldMapRefresh();
}

// Draws, and tells the notes panel what is picked.
function worldMapRefresh() {
  _wmDraw();
  refreshRoomPanel();
  settingsDraw();
  worldMapColumnsSync();
}

// ─── The camera ──────────────────────────────────────────────────────────────

function _wmApplyCam() {
  const v = _wmView();
  _wmReadUz();
  _wmCam = wmClampCamera(_wmCam, v, _wmExtent());
  _wmBoard.camera({ ..._wmCam, uz: _wmUz, far: _wmFar() });
  _wmLayoutLabels();
  worldMapDrawOverlay();
}

function _wmToWorld(px, py) {
  const v = _wmView();
  return { x: _wmCam.cx + (px - v.w / 2) / _wmCam.z, y: _wmCam.cy + (py - v.h / 2) / _wmCam.z };
}

// Zoom is eased on its logarithm and the centre on the inverse scale, so a fly in or out stays on
// the point it is heading for.
function _wmFly(t, ms, done) {
  if (_wmAnim && _wmFlyEnds) return;
  const gen = ++_wmFlyGen; _wmAnim = true; _wmFlyEnds = !!done;
  const s = { ..._wmCam }, t0 = performance.now();
  const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const step = () => { if (gen !== _wmFlyGen) return;
    const k = Math.min(1, (performance.now() - t0) / ms), e = ease(k);
    _wmCam.z = Math.exp(Math.log(s.z) + (Math.log(t.z) - Math.log(s.z)) * e);
    const span = 1 / t.z - 1 / s.z;
    const u = Math.abs(span) > 1e-6 ? (1 / _wmCam.z - 1 / s.z) / span : e;
    _wmCam.cx = s.cx + (t.cx - s.cx) * u;
    _wmCam.cy = s.cy + (t.cy - s.cy) * u;
    _wmApplyCam();
    if (k < 1) kit.nextFrame(step); else { _wmAnim = false; _wmFlyEnds = false; if (done) done(); }
  };
  step();
}

// What the dock leaves clear. ⚠ THE RAIL IS REFRESHED FIRST: this runs as the layer opens, before its refresh, and Notes may come back with it.
function _wmClear() {
  const v = _wmView();
  dockRefreshRail();
  const right = v.w - kit.mapInset();
  return { w: Math.max(200, right), h: v.h, shift: right / 2 - v.w / 2 };
}

function _wmOverview() {
  const places = worldPlaceRecords();
  return wmFrameCamera(wmContentBox(allScenes.map(_wmPos).filter(Boolean), places.map(r => wmPolyBounds(wmOutline(r))), worldBackgroundPicture()), _wmClear(), places.length > 0);
}

function worldMapFlyToPlace(name) {
  const p = _wmPlaces().find(x => x.name === name);
  if (!p) return;
  worldMapSelect({ sceneId: null, place: name });
  _wmFly(wmPlaceCamera(p.bounds, _wmView()), 650);
}

// ─── Opening and closing ─────────────────────────────────────────────────────

// `cam` opens it framed there, with no flight back from the open scene.
function worldMapShow(cam) {
  if (worldMapOpen || !_wmBoard) return;
  worldMapOpen = true;
  hintsRoomsDone();
  worldMapSel = { sceneId: null, place: '' };
  _wmKeepSelection();
  _wmHoldTools();
  worldUndoClear();
  let open = null;
  _wmBoard.open(() => {
    updateContextPanels();
    worldEnsurePositions();
    worldReconcile();
    open = cam ? null : _wmReturnScene();
    _wmCam = cam || (open ? { cx: open.worldPos.x, cy: open.worldPos.y, z: wmFillZoom(_wmView()) } : _wmOverview());
    worldMapRefresh();
    _wmApplyCam();
  });
  dockRefreshRail();
  dockHoldForWorld(true);
  if (open) _wmFly(_wmOverview(), 1100);
  worldMapFollow();
  worldMapKeptRefresh();
}

// The map opens on these scenes, framed and picked: where an import's report points.
function worldMapShowScenes(ids) {
  const at = allScenes.filter(s => ids.includes(s.id) && wmCleanPos(s.worldPos));
  if (!_wmBoard) return;
  if (!at.length) { worldMapShow(); return; }
  const cam = wmFrameCamera(wmContentBox(at.map(s => s.worldPos), [], null), _wmClear(), false);
  if (worldMapOpen) _wmFly(cam, 650); else worldMapShow(cam);
  worldMapPickSet(at.map(s => s.id), at[0].id);
}

function worldMapHide() {
  if (!worldMapOpen) return;
  if (typeof cornerFieldClose === 'function') cornerFieldClose();
  worldMapOpen = false; hintsCuesSync();   // its hints end with it
  worldMapSel = { sceneId: null, place: '' };
  worldMapEmptySync();
  searchClose();
  kit.menuShut();
  _wmReturnTools();
  _wmRestoreSelection();
  _wmBoard.shut();
  updateContextPanels();
  if (!panesActive) syncSize();   // the overlay was sized to the window; the scene's turned layout comes back
  dockRefreshRail();
  dockHoldForWorld(false);
  refreshRoomPanel();
  settingsDraw();
  drawCursor(lastScreenX, lastScreenY);
}

// Back to the open scene. With none open there is nothing to go back to, so nothing happens. With two maps on
// the map just closes: both columns stay as they are.
function worldMapReturn() {
  if (!worldMapOpen || _wmAnim) return;
  if (panesActive) { worldMapHide(); return; }   // the columns are as the DM left them
  const open = _wmReturnScene();
  if (!open) return;
  _wmFly({ cx: open.worldPos.x, cy: open.worldPos.y, z: wmFillZoom(_wmView()) }, 750, worldMapHide);
}

function worldMapToggle() {
  if (worldMapOpen) worldMapReturn(); else worldMapShow();
}

// Zoom into the card, then open the scene. With two maps on there is no zoom: the scene fills the active column.
function worldMapOpenScene(id) {
  const s = allScenes.find(x => x.id === id);
  if (!worldMapOpen || !s) return;
  if (panesActive) { worldMapColumnFill(id); return; }
  _wmFly({ cx: s.worldPos.x, cy: s.worldPos.y, z: wmFillZoom(_wmView()) }, 750, async () => {
    const listed = () => allScenes.some(x => x.id === id);   // deleted in the fly or while opening, it opens nowhere
    if (listed()) await switchScene(id).catch(err => console.error('switchScene failed:', err));
    if (listed()) worldMapHide();
  });
}

function worldMapSelect(sel) {
  worldMapSel = sel;
  worldMapPick = sel.sceneId ? [sel.sceneId] : [];
  notesLevelPick = null;
  const rec = sel.sceneId ? null : sel.road ? worldRoadByUid(sel.road) : sel.place ? worldPlaceByName(sel.place) : null;
  if (!rec) clearShapeSelection();
  else if (selectedPolygonId !== rec.id) { selectedPolygonId = rec.id; leaveShapeEditMode(); }
  worldMapRefresh();
}

// ─── Keys ────────────────────────────────────────────────────────────────────

// What a key does here: true for one it took from the browser. The map under the board hears none of them (kit/board.js).
function worldMapKeys(e) {
  if (worldMapToolKey(e) || worldMapGroupKey(e)) return true;
  const mod = e.ctrlKey || e.metaKey, del = e.code === 'Delete' || e.code === 'Backspace', picked = worldMapPicked();
  if (mod && e.code === 'KeyZ') { if (e.shiftKey) worldRedo(); else worldUndo(); return true; }
  if (mod && e.code === 'KeyY') { worldRedo(); return true; }
  if (del && selectedPolygonId != null) { _wmWithCamera(deleteSelectedPart); return true; }
  if (mod && e.code === 'KeyR') { worldMapRenameHere(); return true; }
  if (del && worldMapSel.party) { worldPartyRemove(); return true; }
  if (del && picked.length) { _wmDeletePicked(picked); return true; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    if (picked.length === 1) worldMapOpenScene(picked[0]); else if (selectedPolygonId != null) _wmEnterPoints();
  } else if (e.code === 'Slash' && e.shiftKey) toggleLegend();
  else if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey) worldMapReturn();
  else if (e.code === 'KeyF' && mod) { searchOpen(); return true; }
  else if (e.code === 'KeyF' && !e.altKey) _wmFly(_wmOverview(), 650);
  return false;
}

// What Esc puts down here; which goes first is escape.js's list.
const _wmEsc = {
  picture: () => galleryTakeDown(),
  // As in Figma, Esc leaves a road as far as it was drawn; a group's outline goes.
  drawing() {
    if (!_wmRoadPath && !_wmPoly) return false;
    if (_wmRoadPath) worldMapRoadFinish(); else worldMapDrawCancel();
    return true;
  },
  armed: () => _wmTool !== 'select' && (setShape('select'), true),
  pick() {
    if (selectedPolygonId != null) { _wmWithCamera(escapeShapeSelection); _wmSyncSelection(); return true; }
    return (worldMapPicked().length > 0 || !!worldMapSel.party) && (worldMapSelect({ sceneId: null, place: '' }), true);
  },
  window: () => kit.closeTopWindow(),
  layer: () => { worldMapReturn(); return true; },
};

// The menu's delete, with its undo toast. Deleting the open scene opens the first one for the DM and leaves
// the TV on its waiting screen (sceneDelete.js).
function _wmDeletePicked(ids) {
  worldMapSelect({ sceneId: null, place: '' });
  deleteScenesWithUndo(ids);
}
