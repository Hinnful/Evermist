'use strict';
// shapeContextMenu.js — the right-click menu on a room, an effect or a light on the map: copy, cut, duplicate and
// delete, the rows the keys already run. Opened and closed as worldMapMenu.js does.

let _scMenu = null;

function shapeContextMenuClose() {
  if (_scMenu) { const m = _scMenu; motionHide(m, 'menu', { done: () => m.remove() }); _scMenu = null; }
}

// ⚠ THE WHOLE SHAPE, never deleteSelectedPart: with an edit open that takes the picked corner.
function _scDelete() {
  if (selectedPolygonId == null) return;
  deleteShapesById(placeMode === 'rooms' ? pickedRoomIds() : [selectedPolygonId]);
}

// A right-click on the map: picks what a left click picks in this mode, then the menu; nothing under it, no menu.
function shapeContextMenuOpen(e) {
  e.preventDefault();
  shapeContextMenuClose();
  if (isPlayer || worldMapOpen || gridCalArmed || !mapOffscreen || isDrawing || activePolygon) return;
  const raw = screenToMap(e.clientX, e.clientY);
  const hit = findPolygonAt(raw.x, raw.y);
  if (!hit) return;
  const inPick = roomInPick(activeShapeList(), pickedIds(), hit);
  if (!inPick) { selectedPolygonId = hit.id; extraPickedIds = []; pickSetReset(); leaveShapeEditMode(); }
  drawCursor(lastScreenX, lastScreenY);
  scheduleRender();
  _scShow([
    { label: 'Copy', key: 'Ctrl+C', run: copySelectedShape },
    { label: 'Cut', key: 'Ctrl+X', run: cutSelectedShape },
    { label: 'Duplicate', key: 'Ctrl+D', run: duplicateSelectedShape },
    { sep: true },
    { label: 'Delete', key: 'Del', danger: true, run: _scDelete },
  ], e);
}

function _scShow(rows, e) {
  const menu = document.createElement('div');
  menu.className = 'ui-menu sm-menu shape-menu';
  menu.dataset.noI18n = '';
  for (const r of rows) {
    if (r.sep) { menu.insertAdjacentHTML('beforeend', '<div class="ui-sep sm-msep"></div>'); continue; }
    const b = uiMenuRow({ label: t(r.label), kind: r.danger ? 'danger' : '', key: r.key, cls: 'sm-mi' });
    b.addEventListener('click', () => { shapeContextMenuClose(); r.run(); });
    menu.appendChild(b);
  }
  menu.addEventListener('mousedown', ev => ev.stopPropagation());
  menu.addEventListener('contextmenu', ev => ev.preventDefault());
  document.body.appendChild(menu);
  placeSurface(menu, { x: e.clientX, y: e.clientY }, { side: 'below' });
  _scMenu = menu;
  motionShow(menu, 'menu', { from: { x: e.clientX, y: e.clientY } });
}

// A press anywhere else, Esc or the wheel puts it away. A press on the map only closes it, so nothing on the map changes.
function initShapeContextMenu() {
  window.addEventListener('mousedown', e => {
    if (!_scMenu || _scMenu.contains(e.target)) return;
    shapeContextMenuClose();
    if (container.contains(e.target) && e.button === 0) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  // On the window, ahead of every key listener on the document: Esc closes the menu and does nothing else.
  window.addEventListener('keydown', e => {
    if (_scMenu && e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); shapeContextMenuClose(); }
  }, true);
  window.addEventListener('wheel', shapeContextMenuClose, { passive: true, capture: true });
}
