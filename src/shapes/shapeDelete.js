// Deleting shapes: the picked ones in one undo step, or one room by id with every piece of it.

// Every id in one undo step. startFogTransition() takes no argument: no mode survives to fade to.
function deleteShapesById(ids) {
  const id = ids[0];
  if (id == null || worldMapOpen) { if (id != null) worldPlaceUngroup(id); return; }   // a place goes by the world map's delete
  const gone = new Set(ids);
  pushUndo();
  if (placeMode !== 'rooms') {
    setShapeListNamed(placeMode, activeShapeList().filter(e => !gone.has(e.id)));
    if (gone.has(selectedPolygonId)) clearShapeSelection();
    shapeListChanged(placeMode);
    drawCursor(null, null);
    scheduleAutoSync();   // rides the Auto/Manual gate exactly as a fog edit does
    scheduleAutoSave();
    scheduleRender();
    return;
  }
  _deleteRooms(gone);
}

function _deleteRooms(gone) {
  polygons = polygons.filter(p => !gone.has(p.id));
  if (gone.has(selectedPolygonId)) clearShapeSelection();
  rebuildFogChanged();
  drawCursor(null, null);
  startFogTransition();
  rebuildFogEffect();
  fogDirty = true;
  scheduleRender();
  scheduleAutoSync();
}

function deleteSelectedPolygon() { deleteShapesById(pickedRoomIds()); }

// One room and every piece of it, whatever else is picked here or on the Campaign: the room card's
// trash and the Notes tree's Delete name their own room.
function deleteRoomsById(ids) {
  const gone = new Set(roomRecordIds(polygons, ids));
  if (!gone.size) return;
  pushUndo();
  _deleteRooms(gone);
}
