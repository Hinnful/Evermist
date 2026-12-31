'use strict';
// worldMapColumns.js — the world map while two maps are on: a Left and a Right chip at the top, the active
// one in the tint, each naming the scene its column holds. A double-click on a scene fills the active column and the map
// closes on the columns. A scene a column holds wears an L or R on its print (worldMap.js).

let _wmCols = null;              // the chips

function _wmColChip(id) {
  const s = allScenes.find(x => x.id === panes[id].sceneId);
  return kit.boardChip({ act: 'column', at: id, on: id === panesSelected, side: t(id === 'A' ? 'Left' : 'Right'), holds: s ? s.name : t('Empty') });
}

function worldMapColumnsInit() {
  _wmCols = _wmBoard.chips('wm-cols', { show: () => (panesActive ? PANE_IDS.map(_wmColChip) : null), acts: { column(id) { selectPane(id); worldMapColumnsSync(); } } });
}

// The letter a scene's column wears, or '' for a scene no column holds.
function worldMapColumnMark(sceneId) {
  const id = panesActive ? paneColumnOf(sceneId) : null;
  return id ? t(id === 'A' ? 'L' : 'R') : '';
}

function worldMapColumnsSync() { if (_wmCols) _wmCols.draw(); }

// A double-click on a scene with two maps on: it fills the active column, and the map closes on the columns.
function worldMapColumnFill(sceneId) {
  if (!loadSceneIntoSelectedPane(sceneId)) return;
  worldMapHide();
}
