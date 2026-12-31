'use strict';
// worldParty.js — the party marker: the one flag on the Campaign that says where the party is. It rides on a map
// (and follows it) or stands on the ground, is dragged by hand, and thins the mist around it. DM-only: the TV never
// shows it. The record is { x, y, scene? } (worldPartyPlan.js), kept in its own key, so no scene gains a field and
// the previous release ignores it.

const WPT_KEY = 'evermist.worldParty';

let _wpt = null;                 // the record, or null for none
let _wptLoaded = false;
let _wptDrag = null;             // { sx, sy, moved, over, pushed }

function _wptLoad() {
  if (_wptLoaded) return;
  _wptLoaded = true;
  try { _wpt = wptClean(JSON.parse(localStorage.getItem(WPT_KEY) || 'null')); } catch (_) { _wpt = null; }
}

function _wptSave() {
  try {
    if (_wpt) localStorage.setItem(WPT_KEY, JSON.stringify(_wpt)); else localStorage.removeItem(WPT_KEY);
  } catch (err) { uiSaveFailed('party', err); }
  syncNoteLocal(WPT_KEY);
}

// The marker as a backup carries it, or null.
function worldPartyExport() { _wptLoad(); return _wpt ? { ..._wpt } : null; }

// Undo takes the marker with the places and roads: a step holds it as one string.
function worldPartySnapshot() { _wptLoad(); return JSON.stringify(_wpt); }

function worldPartyRestore(snap) {
  _wptLoad();
  let rec = null;
  try { rec = wptClean(JSON.parse(snap)); } catch (_) { /* a step from before the marker held none */ }
  _wpt = rec;
  _wptSave();
}

// The spot the marker stands on. A marker on a map follows it, and keeps its last spot as its own: when the map is
// gone it stands there, free. ⚠ NEVER SAVED WHILE A DRAG IS UNDER WAY: the live spot is not a final one.
function _wptPoint() {
  _wptLoad();
  if (!_wpt) return null;
  let dirty = false, at = { x: _wpt.x, y: _wpt.y };
  if (_wpt.scene) {
    const s = allScenes.find(x => x.id === _wpt.scene), pos = s && wmCleanPos(_wmPos(s));
    if (pos) {
      at = wptAnchor(pos, WM_CARD_H);
      if (_wpt.x !== at.x || _wpt.y !== at.y) { _wpt.x = at.x; _wpt.y = at.y; dirty = true; }
    } else { delete _wpt.scene; dirty = true; }
  }
  if (dirty && !Object.keys(_wmLive).length) _wptSave();
  return at;
}

// Whether the marker already sits on this map.
function worldPartyOn(id) { _wptLoad(); return !!_wpt && _wpt.scene === id; }

function worldPartyDraw() {
  if (!_wmBoard || (_wptDrag && _wptDrag.moved)) return;   // a drag places it itself
  const p = _wptPoint();
  _wmBoard.flag(p && { ...p, on: !!worldMapSel.party });
}

// A card carried by hand: the marker riding on it goes along, live.
function worldPartyFollow(id, pos) {
  if (!_wpt || _wpt.scene !== id) return;
  const at = wptAnchor(pos, WM_CARD_H);
  _wmBoard.flagAt(at.x, at.y);
}

// "Put the marker here": on a map (`scene`) at the top edge of its card, or at a point on the ground. The one marker moves.
function worldPartyPlace(where) {
  worldUndoPush();
  _wptLoad();
  if (where.scene) {
    const s = allScenes.find(x => x.id === where.scene), pos = s && wmCleanPos(_wmPos(s));
    if (!pos) return;
    _wpt = wptMoved(_wpt, wptAnchor(pos, WM_CARD_H), where.scene, Date.now());
  } else {
    _wpt = wptMoved(_wpt, wptClean({ x: where.x, y: where.y }), null, Date.now());
  }
  _wptSave();
  worldPartyDraw();
}

// The Marker tool, Road's twin: armed, the next click on the map puts the marker there (on a map's card, on that map)
// and the bar goes back to Select. Esc and any other tool put it down (_wmEsc, setShape).
function worldMapMarkerToolToggle() {
  const was = _wmTool === 'marker';
  setShape('select');
  if (was) return;
  _wmTool = 'marker';
  _wmBoard.is('drawing', true);
  updateContextPanels();
}

function worldMapMarkerDown(e) {
  const g = _wmGrab(e);
  worldPartyPlace(g.kind === 'card' || g.kind === 'lm' ? { scene: g.id } : _wmToWorld(e.clientX, e.clientY));
  setShape('select');
}

function worldPartyRemove() {
  _wptLoad();
  if (!_wpt) return;
  worldUndoPush();
  _wpt = null;
  _wptSave();
  if (worldMapSel.party) worldMapSelect({ sceneId: null, place: '' });
  worldPartyDraw();
}

// ─── Dragging ────────────────────────────────────────────────────────────────

// Every map the pointer could land on at this zoom: prints close in, and the diamonds of maps in no group far out.
function _wptCards() {
  const far = _wmCam.z < WM_SPLIT, out = [];
  for (const s of allScenes) {
    const pos = wmCleanPos(_wmPos(s));
    if (!pos) continue;
    if (far && !_wmRoadPos[s.id] && sanitizeGroupName(s.group)) continue;
    out.push(far ? { id: s.id, x: pos.x, y: pos.y, hw: 11 * _wmUz / _wmCam.z, hh: 11 * _wmUz / _wmCam.z }
                 : { id: s.id, x: pos.x, y: pos.y, hw: WM_CARD_W / 2, hh: WM_CARD_H / 2 });
  }
  return out;
}

function _wptLight(id) {
  if (_wptDrag.over === id) return;
  _wptDrag.over = id;
  if (id) _wmBoard.light(_wmFar() ? 'pin' : 'map', id); else _wmBoard.light();
}

function _wptDown(e) {
  if (!_wmAnim) _wptDrag = { sx: e.clientX, sy: e.clientY, moved: false, over: '', pushed: false };
}

function _wptMove(e) {
  const d = _wptDrag;
  if (!d) return;
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < kit.dragPx) return;
  if (!d.pushed) { worldUndoPush(); d.pushed = true; }
  d.moved = true;
  _wmMoves(true);
  _wmBoard.flagHeld(true);
  const w = _wmToWorld(e.clientX, e.clientY);
  d.at = w;
  _wmBoard.flagAt(w.x, w.y);
  _wptLight(wptSceneAt(w, _wptCards(), WPT_HIT_PX / _wmCam.z));
}

function _wptUp() {
  const d = _wptDrag;
  if (!d) return;
  if (!d.moved) { _wptDrag = null; worldMapSelect({ sceneId: null, place: '', party: true }); return; }
  const id = d.over;
  _wptLight('');
  _wptDrag = null;
  _wmMoves(false);
  _wmBoard.flagHeld(false);
  const s = id && allScenes.find(x => x.id === id), pos = s && wmCleanPos(_wmPos(s));
  _wpt = pos ? wptMoved(_wpt, wptAnchor(pos, WM_CARD_H), id, Date.now()) : wptMoved(_wpt, wptClean({ x: d.at.x, y: d.at.y }), null, Date.now());
  _wptSave();
  worldPartyDraw();
}

// Esc in the drag: it stands where it stood.
function _wptCancel() {
  _wptLight('');
  _wptDrag = null;
  _wmMoves(false);
  _wmBoard.flagHeld(false);
  worldUndoDropLast();
  worldPartyDraw();
}

// ─── An import ───────────────────────────────────────────────────────────────

// A backup's marker, taken when the library holds none or the file's was put down later (wptTake). A map it rode on
// keeps it when that map came in, and a marker on bare ground moves with the layout the way an import's places do.
function worldPartyImport(rec, sceneMap, dx, dy) {
  _wptLoad();
  if (!wptTake(_wpt, rec, Date.now())) return;
  const out = { ...rec, x: rec.x + dx, y: rec.y + dy };
  delete out.scene;
  if (rec.scene && sceneMap[rec.scene]) out.scene = sceneMap[rec.scene];
  _wpt = wptClean(out);
  _wptSave();
  if (worldMapOpen) worldPartyDraw();
}
