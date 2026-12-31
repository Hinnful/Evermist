'use strict';
// roomSwitcher.js — the selected room's own controls, on the map just over it: its fog as the same
// three clouds the tool row holds, in a well, a divider, then the door and the open sky as bare tools. A press on a
// cloud sets THIS room's fog at once (T still cycles it); the door arms the Door tool, which then
// works on any room's wall. The row's clouds (fogBar.js) set what is drawn next
// and touch no room. The open sky lets weather fall in the room (setPolygonsSky). doRender calls refreshRoomSwitcher.

const RF_TIPS = {
  reveal: 'Revealed - the players see this room (T cycles)',
  half: 'Half - explored, but the party is not there now (T cycles)',
  shroud: 'Hidden - the players do not see this room (T cycles)',
};

let _rfBar = null;
let _rfKey = '';   // what it was last drawn for; doRender runs this every dirty frame

function initRoomSwitcher() {
  _rfBar = kit.shapeBar('room-fog', { show: _rfShow, acts: {
    fog: mode => _rfSetMode(mode),
    door: () => setShape(shape === 'door' ? 'select' : 'door'),
    sky: () => _rfToggleSky(),
  } });
}

// Several picked light a cloud only when all of them share it, and have no Door: a door goes on one wall. The open sky shows for
// several, lit only while every one is under it.
function _rfShow() {
  const room = _rfRoom();
  if (!room) return [];
  return [
    fogClouds(_rfSharedMode(room), { titles: RF_TIPS, act: 'fog' }),
    kit.sep({ v: true }),
    kit.toolGroup([
      !pickedExtras().length && kit.tool({ name: 'rf-door', icon: 'door', on: shape === 'door', act: 'door',
        title: shape === 'door' ? 'Click the wall where the door goes. Click a door to remove it. Esc when done.' : 'Add a door - then click a wall' }),
      kit.tool({ name: 'rf-sky', icon: 'sky', on: _rfAllSky(room), act: 'sky', title: 'Open sky - weather falls in this room too' }),
    ]),
  ];
}
const _rfSharedMode = room => (pickedExtras().every(p => p.mode === room.mode) ? room.mode : '');
const _rfAllSky = room => [room, ...pickedExtras()].every(p => !!p.sky);

// Mixed or off: every picked room goes under the open sky; all on: every one comes out.
function _rfToggleSky() {
  const room = _rfRoom();
  if (!room) return;
  setPolygonsSky(pickedIds(), !_rfAllSky(room));
  refreshRoomSwitcher();
}

// The room the switcher is for: the selected room, while Select or Door is in hand. In two-map mode
// the map and its rooms are the columns', so the DM window has none to show.
function _rfRoom() {
  if (isPlayer || worldMapOpen || gridCalArmed || placeMode !== 'rooms') return null;
  if (panesActive && !isPane) return null;
  if (shape !== 'select' && shape !== 'door') return null;
  if (selectedPolygonId == null) return null;
  return polygons.find(p => p.id === selectedPolygonId) || null;
}

function _rfSetMode(mode) {
  if (!_rfRoom()) return;
  if (paneRoomEdit('mode', { mode })) return;
  setPolygonsMode(pickedIds(), mode);   // several picked: every one
  refreshRoomSwitcher();
}

// A drag of the room, or of one of its corners, puts it away until the drop; a deselect sends it back into the room.
function refreshRoomSwitcher() {
  if (!_rfBar) return;
  const room = _rfRoom();
  if (!room || selectDragging()) {
    _rfKey = '';
    if (room || worldMapOpen) _rfBar.away(); else _rfBar.shut();
    return;
  }
  const at = shapeClientBox(room), { width, height } = kit.size();
  // ⚠ The sky is in the key: a press on it or Ctrl+Z changes nothing else in it, and an unchanged key returns early.
  const key = [pickedIds().join(','), _rfSharedMode(room), _rfAllSky(room), shape, at.left, at.top, at.width, at.height, width, height, kit.mapInset()].join('|');
  if (key === _rfKey && _rfBar.isOpen()) return;
  _rfKey = key;
  _rfBar.stand(at);
  hintsFirstPlace();
}
