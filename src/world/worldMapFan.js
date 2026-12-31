'use strict';
// worldMapFan.js — what a place holds, zoomed out: a hand of cards (its first three maps, then a "+N" card) in one
// compact spot clear of the walls and the name plate. The spot is worldMapPlan.js's search; this lays it, again
// whenever the labels are laid, and answers a press on a card. It writes nothing to any scene or place.

const _wmFan = new Map();        // place name → { key, spot, holds, cards }, its hand as last laid
let _wmFanTimer = 0;             // a single click waits here to see whether it is a double

// A press on a card: the map is picked and, once it is no double, flown to; "+N" opens up its place.
function _wmFanPress(e) {
  if (e.count > 1) return;
  const { id, of } = e.on;
  if (!id) { worldMapFlyToPlace(of); return; }
  worldMapSelect({ sceneId: id, place: '' });
  clearTimeout(_wmFanTimer);
  _wmFanTimer = setTimeout(() => {
    const s = allScenes.find(x => x.id === id);
    if (worldMapOpen && s && s.worldPos) _wmFly({ cx: s.worldPos.x, cy: s.worldPos.y, z: Math.max(WM_SPLIT * 1.4, 1) }, 650);
  }, 260);
}

function _wmFanDouble(id) {
  clearTimeout(_wmFanTimer);
  if (id) worldMapOpenScene(id);
}

function _wmFanCards(ids) {
  const { shown, cards, more } = wmFanCards(ids.length);
  return Array.from({ length: cards }, (_, i) => {
    const s = i < shown && allScenes.find(x => x.id === ids[i]);
    const at = { left: i * WM_FAN.step, turn: cards === 1 ? 0 : -WM_FAN.tilt + 2 * WM_FAN.tilt * i / (cards - 1), up: i && i < cards - 1 ? WM_FAN.lift : 0 };
    return i < shown ? { ...at, id: ids[i], words: s ? s.name : '', picture: thumbURLs.get(ids[i]) } : { ...at, more };
  });
}

// Laid with the labels, so the camera, the interface zoom and a redraw each move it. Only the places level shows it. What was reckoned
// for a place, its spot and its cards, is kept while what it came from holds still.
function worldMapFanLayout() {
  if (_wmCam.z >= WM_SPLIT || _wmMoving) return;
  const z = _wmCam.z, zq = _wmZq(z), uz = _wmUz || 1, list = [];
  for (const p of _wmPlaceList) {
    if (!p.ids.length) continue;
    const outline = wmOutline(p.rec), plate = _wmPlateAt(p, z, outline), box = plate.spot && { x: plate.spot.x, y: plate.spot.y, w: plate.spot.w, h: plate.textH };
    const key = [zq.toFixed(4), uz, p.ids.length, outline.length, outline.reduce((t, v) => t + v.x * 7 + v.y * 13, 0).toFixed(1), box ? [box.x, box.y, box.w, box.h].map(v => v.toFixed(1)).join(',') : ''].join('|');
    let f = _wmFan.get(p.name);
    if (!f) _wmFan.set(p.name, f = {});
    if (f.key !== key) {
      const size = wmFanSize(p.ids.length);
      f.key = key;
      f.spot = wmFanSpot(outline, { w: size.w * uz, h: size.h * uz }, box, 1 / zq);
    }
    if (!f.spot) continue;
    const holds = p.ids.slice(0, WM_FAN.shown).map(id => id + thumbURLs.get(id) + (allScenes.find(s => s.id === id) || {}).name).concat(p.ids.length).join('|');
    if (f.holds !== holds) { f.holds = holds; f.cards = _wmFanCards(p.ids); }
    list.push({ id: p.name, x: f.spot.x, y: f.spot.y, scale: uz * f.spot.scale, cards: f.cards, dim: _wmPlaceDim(p.name), away: shapeEditMode && selectedPolygonId === p.rec.id });
  }
  const live = new Set(_wmPlaceList.map(p => p.name));
  for (const name of _wmFan.keys()) if (!live.has(name)) _wmFan.delete(name);
  _wmBoard.hands(list);
}
