'use strict';
// mcpSee.js — Claude's eyes: view_scene has a map, or an area of it, drawn off the page (kit/sheet.js) with a percent grid and the
// rooms' outlines, and read_scene lists what a map holds. Both read only.
// ⚠ NOTHING HERE TOUCHES THE DM'S MAP, THE TV OR THE OPEN SCENE'S STATE. The map is decoded or
// sought apart from them, so the DM's view and the TV never flicker.

// A scene's contents wherever its live copy is. The open scene is read from the window's own state, since
// _mcpSceneRecord carries only its notes and rooms.
async function _mcpSeeRecord(scene) {
  if (_mcpHolder(scene.id) === 'here') {
    return { live: true, mapWidth, mapHeight, mapType: currentScene.mapType, polygons, effects, ...lightsSceneFields(), gridConfig: captureGridConfig(),
      floorPlan: currentScene.floorPlan, picture: mapOffscreen };
  }
  const rec = await _mcpSceneRecord(scene.id);
  if (!rec.mapWidth) throw new Error('The map "' + scene.name + '" is no longer in the library.');
  return rec;
}

async function _mcpReadScene(args) {
  const found = _mcpScene(args);
  if (found.error) return _mcpNo(found.error);
  const s = found.scene, rec = await _mcpSeeRecord(s);
  const read = mcpSeeRead({ name: s.name, group: s.group, mapW: rec.mapWidth, mapH: rec.mapHeight, mapType: rec.mapType,
    onTv: sceneOnTv(s.id), gridConfig: rec.gridConfig, polygons: rec.polygons, effects: rec.effects,
    lightShapes: rec.lightShapes, lightsHidden: rec.lightsHidden, floorPlan: rec.floorPlan });
  for (const room of read.rooms || []) room.notes = await mcpeShow(room.notes);
  return _mcpOk(mcpSeeJson(read));
}

// Where the map's picture is taken from: the open scene's own decoded one with no decode at all, a stored still, or a frame of
// an animated map's file.
async function _mcpSeeFrom(s, rec) {
  if (rec.live && rec.picture) return { still: rec.picture };
  if (rec.mapType === 'video') {
    const film = window.electronAPI && await window.electronAPI.getVideoFilePath(s.id);
    if (!film) throw new Error('The animated map\'s file is missing.');
    return { film, width: rec.mapWidth };
  }
  if (rec.mapBlob) return { still: rec.mapBlob };
  throw new Error('The map "' + s.name + '" has no image to look at.');
}
const _MCP_SEE_WHY = { unread: 'The animated map could not be read.', slow: 'The animated map took too long to load.' };

// Every room outlined, its holes too, and a named one's name by its largest piece.
function _mcpSeeRooms(polys) {
  const outlines = [], names = [];
  for (const p of polys) {
    const outer = p.vertices || [];
    if (outer.length < 3) continue;
    outlines.push([outer].concat((p.holes || []).filter(h => h && h.length >= 3)));
    if (p.name && !isLivePiece(polys, p)) names.push({ text: p.name, ...mcpSeeAnchor(largestPiece(piecesOf(polys, p)).vertices) });
  }
  return { outlines, names };
}

// One draw at size `out`: the map, the rooms, then the grid on top.
async function _mcpSeeFrame(s, rec, view, out) {
  const { area, step, px } = view, rules = (from, size) => mcpSeeLines(from, size, step).map(p => ({ at: (p - from) / size, label: mcpSeeLabel(p) }));
  const from = await _mcpSeeFrom(s, rec);
  return kit.sheets.survey({ from, crop: { x: px.sx, y: px.sy, w: px.sw, h: px.sh }, out, ..._mcpSeeRooms(rec.polygons || []),
    rules: { across: rules(area.x, area.w), down: rules(area.y, area.h) }, keep: mcpSeeLabelKeep })
    .catch(err => { throw _MCP_SEE_WHY[err.message] ? new Error(_MCP_SEE_WHY[err.message]) : err; });
}

const _mcpSeeEncode = (sheet, quality) => kit.sheets.jpeg(sheet, quality).catch(() => { throw new Error('The picture could not be encoded.'); });

function _mcpSeeBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('The picture could not be read.'));
    r.readAsDataURL(blob);
  });
}

async function _mcpViewScene(args) {
  const found = _mcpScene(args);
  if (found.error) return _mcpNo(found.error);
  const asked = mcpSeeArea(args.area);
  if (asked.error) return _mcpNo(asked.error);
  const s = found.scene, rec = await _mcpSeeRecord(s);
  const area = asked.area, px = mcpSeePixels(area, rec.mapWidth, rec.mapHeight);
  const view = { area, px, step: mcpSeeStep(area, rec.mapWidth, rec.mapHeight) };
  let out = mcpSeeOutSize(px.sw, px.sh), blob = null;
  // Quality falls before the picture shrinks, and the draw happens once per size.
  for (let pass = 0; pass < 3 && !blob; pass++) {
    const sheet = await _mcpSeeFrame(s, rec, view, out);
    for (const q of MCP_SEE_QUALITY) {
      const b = await _mcpSeeEncode(sheet, q);
      if (b.size <= MCP_SEE_MAX_BYTES) { blob = b; break; }
    }
    if (!blob) out = mcpSeeShrink(out, 0.75);
  }
  if (!blob) return _mcpNo('The picture stayed too large to send. Ask for a smaller area.');
  const polys = roomHeads(rec.polygons || []).filter(p => (p.vertices || []).length >= 3);
  const text = mcpSeeViewText({ name: s.name, mapW: rec.mapWidth, mapH: rec.mapHeight, area, px, out, step: view.step,
    roomCount: polys.length, rooms: polys.map(p => p.name) });
  return { text, image: { data: await _mcpSeeBase64(blob), mimeType: 'image/jpeg' } };
}

const MCP_SEE_TOOLS = { view_scene: _mcpViewScene, read_scene: _mcpReadScene };
