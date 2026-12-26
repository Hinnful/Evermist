'use strict';
// roomSwitcher.js — the selected room's own controls, on the map just above it: its fog as the same
// three clouds the tool row holds, in a well, a divider, then the door and the open sky as bare buttons. A click on a
// cloud sets THIS room's fog at once (T still cycles it); the door button arms the Door tool, which then
// works on any room's wall, as the tool always did. The row's clouds (fogBar.js) set what is drawn next
// and touch no room. The open sky lets weather fall in the room (setPolygonsSky). doRender calls refreshRoomSwitcher.

const RF_TIPS = {
  reveal: 'Revealed - the players see this room (T cycles)',
  half: 'Half - explored, but the party is not there now (T cycles)',
  shroud: 'Hidden - the players do not see this room (T cycles)',
};

function initRoomSwitcher() {
  const el = document.getElementById('room-fog');
  if (!el) return;
  el.innerHTML = fogCloudsHtml(RF_TIPS) +
    '<i class="ui-sep v tb-mdiv"></i>' +
    '<span class="tb-group"><button type="button" class="ui-tool rf-door">' + uiIcon('door', 18) + '</button>' +
    '<button type="button" class="ui-tool rf-sky">' + uiIcon('sky', 18) + '</button></span>';
  el.addEventListener('mousedown', e => e.stopPropagation());
  el.querySelectorAll('.fx-dir').forEach(b => b.onclick = () => _rfSetMode(b.dataset.dir));
  el.querySelector('.rf-door').onclick = () => setShape(shape === 'door' ? 'select' : 'door');
  el.querySelector('.rf-sky').onclick = _rfToggleSky;
}

// Mixed or off: every picked room goes under the open sky; all on: every one comes out.
function _rfToggleSky() {
  const room = _rfRoom();
  if (!room) return;
  setPolygonsSky(pickedIds(), !_rfAllSky(room));
  refreshRoomSwitcher();
}

function _rfAllSky(room) { return [room, ...pickedExtras()].every(p => !!p.sky); }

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
  const room = _rfRoom();
  if (!room) return;
  if (paneRoomEdit('mode', { mode })) return;
  setPolygonsMode(pickedIds(), mode);   // several picked: every one
  refreshRoomSwitcher();
}

// A drag of the room, or of one of its corners, puts it away until the drop.
let _rfKey = '';   // what the switcher was last laid out for; doRender runs it every dirty frame
let _rfAt = null;  // the room's box it was last placed over: it grows from there and goes back into it
function refreshRoomSwitcher() {
  const el = document.getElementById('room-fog');
  if (!el) return;
  const room = _rfRoom();
  if (!room || selectDragging()) {
    _rfKey = '';
    // A drag puts it away at once; a deselect sends it back into the room.
    if (room) { motionSettle(el); el.style.display = 'none'; } else motionHide(el, 'popup', { from: _rfAt, done: () => { el.style.display = 'none'; } });
    return;
  }
  const at = shapeClientBox(room);
  // Several picked light a cloud only when all of them share it, and have no Door: a door goes on one wall. The open
  // sky shows for several, lit only while every one is under it.
  const picked = [room, ...pickedExtras()];
  const mode = picked.every(p => p.mode === room.mode) ? room.mode : '';
  const many = picked.length > 1;
  const sky = _rfAllSky(room);
  // ⚠ `sky` is in the key: a click or Ctrl+Z changes nothing else in it, and an unchanged key returns early.
  const key = [picked.map(p => p.id).join(','), mode, sky, shape, at.left, at.top, at.width, at.height, innerWidth, innerHeight, dockMapInset()].join('|');
  if (key === _rfKey && motionOpen(el)) return;
  _rfKey = key;
  const was = motionOpen(el);
  _rfAt = at;
  el.querySelectorAll('.fx-dir').forEach(b => b.classList.toggle('active', b.dataset.dir === mode));
  const door = el.querySelector('.rf-door');
  door.style.display = many ? 'none' : '';
  const skyBtn = el.querySelector('.rf-sky');
  skyBtn.classList.toggle('active', sky);
  skyBtn.title = t('Open sky - weather falls in this room too');
  door.classList.toggle('active', shape === 'door');
  door.title = shape === 'door' ? t('Click the wall where the door goes. Click a door to remove it. Esc when done.')
                                : t('Add a door - then click a wall');
  el.style.display = 'flex';
  placeOverShape(el, at);
  if (!was) motionShow(el, 'popup', { from: _rfAt });
  hintsFirstPlace();
}
