'use strict';
// shapeContextMenu.js — the right-click menu on a room, an effect or a light on the map: copy, cut, duplicate and
// delete, the rows the keys already run.

// ⚠ THE WHOLE SHAPE, never deleteSelectedPart: with an edit open that takes the picked corner.
function _scDelete() {
  if (selectedPolygonId == null) return;
  deleteShapesById(placeMode === 'rooms' ? pickedRoomIds() : [selectedPolygonId]);
}

// A right-click on the map: picks what a left click picks in this mode, then the menu; nothing under it, no menu.
function shapeContextMenuOpen(e) {
  e.preventDefault();
  if (isPlayer || worldMapOpen || gridCalArmed || !mapOffscreen || isDrawing || activePolygon) return;
  const raw = screenToMap(e.clientX, e.clientY);
  const hit = findPolygonAt(raw.x, raw.y);
  if (!hit) return;
  const inPick = roomInPick(activeShapeList(), pickedIds(), hit);
  if (!inPick) { selectedPolygonId = hit.id; extraPickedIds = []; pickSetReset(); leaveShapeEditMode(); }
  drawCursor(lastScreenX, lastScreenY);
  scheduleRender();
  uiMenuOpen({ x: e.clientX, y: e.clientY }, [
    { label: 'Copy', key: 'Ctrl+C', run: copySelectedShape },
    { label: 'Cut', key: 'Ctrl+X', run: cutSelectedShape },
    { label: 'Duplicate', key: 'Ctrl+D', run: duplicateSelectedShape },
    { sep: true },
    { label: 'Delete', key: 'Del', danger: true, run: _scDelete },
  ]);
}
