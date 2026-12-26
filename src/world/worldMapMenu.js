'use strict';
// worldMapMenu.js — the right-click menu on the world map: what can be done to the scene, the place
// or the empty ground under the pointer. The rows reuse the library's own menu look.

let _wmMenu = null;
let _wmAddAt = null;             // where Add a scene puts the next scene, once, when the menu chose it
let _wmAddIn = '';               // the group the next maps are added into, once, when its menu chose it
let _wmKeptPics = new Map();         // scene id → its newest kept picture's file name

function worldMapMenuClose() {
  if (_wmMenu) { const m = _wmMenu; motionHide(m, 'menu', { done: () => m.remove() }); _wmMenu = null; }
}

// The blocks of a menu in order, a block left empty dropped and one separator between those that stay.
function _wmBlocks(...blocks) {
  const rows = [];
  for (const b of blocks.filter(x => x.length)) { if (rows.length) rows.push({ sep: true }); rows.push(...b); }
  return rows;
}

function _wmSceneRows(id) {
  const s = allScenes.find(x => x.id === id);
  if (!s) return [];
  const group = sanitizeGroupName(s.group);
  const placed = !!group, far = _wm.classList.contains('places');
  const el = far && !placed ? _wmEls.get('l' + id).lastChild : _wmEls.get('c' + id).lastChild;
  const organise = [];
  if (group) organise.push({ label: 'Remove from group', run: () => _wmTakeOut(id, group) });
  if (worldRoadOfScene(id)) organise.push({ label: 'Remove from road', run: () => worldMapRoadLeave(id) });
  if (!worldPartyOn(id)) organise.push({ label: 'Put the marker here', run: () => worldPartyPlace({ scene: id }) });
  return _wmBlocks(
    [{ label: 'Open', run: () => worldMapOpenScene(id) },
     { label: 'Rename', off: far && placed, hint: 'Zoom in to rename it', run: () => _wmRenameStart(el, 'scene', id) },
     { label: 'Show notes', run: () => _wmOpenNotes('scene') }],
    organise,
    [{ label: 'Export map…', run: () => worldBackupExport([id]) }].concat(
      _wmKeptPics.has(id) ? [{ label: 'Restore previous picture', run: () => _wmRestoreKept(_wmKeptPics.get(id)) }] : []),
    [{ label: 'Delete map', danger: true, run: () => _wmDeletePicked([id]) }]);
}

// The newest map picture a sync replaced, per map, read ahead because the menu builds at once (sync.js keeps them).
async function worldMapKeptRefresh() {
  let list = [];
  // Without a Google client there is no sync and nothing kept: the remote answers 'off'.
  try { list = await syncEngine.kept(); } catch (err) { if (err.code !== 'off') console.error('[sync]', err); }
  _wmKeptPics = new Map();
  for (const k of list) if (!_wmKeptPics.has(k.sceneId)) _wmKeptPics.set(k.sceneId, k.name);
}

async function _wmRestoreKept(name) {
  let r = '';
  try { r = await syncEngine.restoreKept(name); } catch (err) { console.error('[sync]', err); }
  if (r === 'held') messageDialog({ title: 'Close this map first', message: t('This map is open, on the TV, in a column or in the Notes window, so its picture cannot change now.') });
  else if (r === 'restored') worldMapRefresh();
  worldMapKeptRefresh();
}

// Out of its place: moved just past the outline's right edge, which is what leaving a place is.
function _wmTakeOut(id, group) {
  worldUndoPush();
  const b = wmPolyBounds(wmOutline(worldPlaceByName(group)));
  worldSceneSet(id, { worldPos: { x: Math.round(b.x + b.w + WM_CARD_W / 2 + WM_PAD), y: allScenes.find(s => s.id === id).worldPos.y } });
  worldAssignAll();
  worldMapRefresh();
}

// Several scenes picked: what can be done to them all.
function _wmPickRows(ids) {
  return _wmBlocks(
    [{ label: t.plural(ids.length, 'Group {n} map', 'Group {n} maps'), key: 'Ctrl+G', raw: true, run: worldMapGroupPicked }],
    [{ label: t.plural(ids.length, 'Export {n} map…', 'Export {n} maps…'), run: () => worldBackupExport(ids), raw: true }],
    [{ label: t.plural(ids.length, 'Delete {n} map', 'Delete {n} maps'), danger: true, raw: true, run: () => _wmDeletePicked(ids) }]);
}

// Edit points opens the outline as a double-click inside it does; Export carries the maps filed under the group.
function _wmPlaceRows(name, at) {
  const rec = worldPlaceByName(name), ids = allScenes.filter(s => sanitizeGroupName(s.group) === name).map(s => s.id);
  return _wmBlocks(
    [{ label: 'Add maps…', run: () => { _wmAddIn = name; document.getElementById('wm-add').click(); } }],
    [{ label: 'Rename', off: !_wmNameShown(name), hint: 'Zoom out to rename the group', run: () => _wmRenameStart(_wmEls.get('h' + name), 'place', name) },
     { label: 'Show notes', run: () => _wmOpenNotes('place') },
     { label: 'Edit points', run: () => { enterShapeEditMode(rec.id); _wmSyncSelection(); } }],
    [{ label: 'Put the marker here', run: () => worldPartyPlace(at) }],
    [{ label: 'Zoom to group', key: 'Shift+2', run: () => worldMapFlyToPlace(name) }],
    ids.length ? [{ label: 'Export maps…', run: () => worldBackupExport(ids) }] : [],
    [{ label: 'Ungroup', key: 'Ctrl+Shift+G', run: () => worldPlaceUngroup(worldPlaceByName(name).id) }]);
}

function _wmRoadRows(uid) {
  const rec = worldRoadByUid(uid);
  return _wmBlocks(
    [{ label: 'Rename', run: () => _wmRenameStart(_wmEls.get('r' + uid), 'road', uid) },
     { label: 'Show notes', run: () => _wmOpenNotes('road') },
     { label: 'Edit points', run: () => { worldMapSelect({ sceneId: null, place: '', road: uid }); enterShapeEditMode(rec.id); worldMapRefresh(); } }],
    [{ label: 'Delete road', danger: true, run: () => worldMapRoadDelete(uid) }]);
}

// A corner of the open place under the pointer: the room code's own delete, which keeps three.
function _wmCornerRows(flat) {
  const poly = findActiveShape();
  return [{ label: 'Delete point', danger: true, off: poly.vertices.length <= 3, hint: 'A shape keeps at least three points',
           run: () => { selectedVertexIndex = flat; _wmWithCamera(deleteSelectedPart); } }];
}

// The Notes window on what the menu was opened on, which is already picked and so is what the window follows.
function _wmOpenNotes() { notesShow(null); }

// One map's room in a group of its own, centred on the click, named and ready to rename like one drawn by hand.
function _wmNewGroupAt(at) {
  const r = wmGroupRectAt(at);
  _wmCreatePlace(wmRectShape(r.x, r.y, r.x + r.w, r.y + r.h));
}

function _wmGroundRows(at) {
  return _wmBlocks(
    [{ label: 'Add maps…', run: () => { _wmAddAt = at; document.getElementById('wm-add').click(); } },
     { label: 'New group', run: () => _wmNewGroupAt(at) },
     { label: 'Put the marker here', run: () => worldPartyPlace(at) }],
    [{ label: 'Zoom to fit', key: 'Shift+1', run: () => _wmFly(_wmOverview(), 650) },
     { label: 'Background picture…', run: () => document.getElementById('wm-bg-pick').click() }]);
}

function worldMapMenuOpen(e) {
  e.preventDefault();
  e.stopPropagation();
  worldMapMenuClose();
  if (_wmAnim || _wmEditing || e.target.isContentEditable) return;
  const g = _wmGrab(e);
  const at = _wmToWorld(e.clientX, e.clientY);
  // The ground is the room code's: a corner of the open place, or the inside of a place.
  const under = g.kind !== 'none' ? null : _wmWithCamera(() => {
    const poly = findActiveShape();
    const corner = poly && shapeEditMode ? findVertexAt(poly, at.x, at.y) : -1;
    return { corner, place: corner >= 0 ? null : findPolygonAt(at.x, at.y) };
  });
  let rows;
  const held = g.kind === 'card' || g.kind === 'lm' ? worldMapPicked() : [];
  if (held.length > 1 && held.includes(g.id)) rows = _wmPickRows(held);
  else if (g.kind === 'card' || g.kind === 'lm') { worldMapSelect({ sceneId: g.id, place: '' }); rows = _wmSceneRows(g.id); }
  else if (g.kind === 'road') { worldMapSelect({ sceneId: null, place: '', road: g.uid }); rows = _wmRoadRows(g.uid); }
  else if (under && under.corner >= 0) rows = _wmCornerRows(under.corner);
  else if (under && under.place) { worldMapSelect({ sceneId: null, place: under.place.name }); rows = _wmPlaceRows(under.place.name, at); }
  else if (g.kind === 'place') { worldMapSelect({ sceneId: null, place: g.name }); rows = _wmPlaceRows(g.name, at); }
  else rows = _wmGroundRows(at);
  _wmMenuShow(rows, e);
}

// The marker's own menu holds one row: remove it.
function worldMapPartyMenuOpen(e) {
  e.preventDefault();
  e.stopPropagation();
  worldMapMenuClose();
  if (_wmAnim || _wmEditing) return;
  _wmMenuShow([{ label: 'Remove the marker', run: worldPartyRemove }], e);
}

function _wmMenuShow(rows, e) {
  const menu = document.createElement('div');
  menu.className = 'ui-menu sm-menu wm-menu';
  menu.dataset.noI18n = '';
  for (const r of rows) {
    // A row left out can leave two lines together, or one at an end: a menu draws one line between groups only.
    if (r.sep) { if (menu.lastElementChild && !menu.lastElementChild.matches('.sm-msep')) menu.insertAdjacentHTML('beforeend', '<div class="ui-sep sm-msep"></div>'); continue; }
    // The key sits at the right of its row, as in the bar's lists.
    const b = uiMenuRow({ label: r.raw ? r.label : t(r.label), kind: r.danger ? 'danger' : '', key: r.key, cls: 'sm-mi', hint: r.off ? t(r.hint) : undefined, disabled: !!r.off });
    b.addEventListener('click', () => { worldMapMenuClose(); r.run(); });
    menu.appendChild(b);
  }
  if (menu.lastElementChild && menu.lastElementChild.matches('.sm-msep')) menu.lastElementChild.remove();
  menu.addEventListener('mousedown', ev => ev.stopPropagation());
  menu.addEventListener('contextmenu', ev => ev.preventDefault());
  document.body.appendChild(menu);
  placeSurface(menu, { x: e.clientX, y: e.clientY }, { side: 'below' });
  _wmMenu = menu;
  motionShow(menu, 'menu', { from: { x: e.clientX, y: e.clientY } });
}

// A click anywhere else, the wheel, or the layer closing puts the menu away.
function worldMapMenuInit() {
  window.addEventListener('mousedown', e => { if (_wmMenu && !_wmMenu.contains(e.target)) worldMapMenuClose(); }, true);
  _wm.addEventListener('wheel', worldMapMenuClose, { passive: true });
  _wm.addEventListener('contextmenu', worldMapMenuOpen);
}
