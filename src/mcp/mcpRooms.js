'use strict';
// mcpRooms.js — Claude's room tools: draw, edit and delete a room, Merge, Cut out and Split, and a door added or
// taken away, on any map the TV does not show. Points are percent of the map, as read_scene gives them.
// ⚠ EVERY CHANGE GOES THROUGH mcpEditMap (mcpMapEdit.js), on its plain copy of the rooms. The app's own kernels
// do the geometry: roomOps.js, shapeDetail.js, doorGeometry.js and shapePlanApplied (shapeCommit.js).

// The map's grid as the DM's tools read it. mcpEditMap has refused a column, so the map is open here or closed.
async function _mcpRoomsGrid(scene) {
  if (_mcpHolder(scene.id) === 'here') return captureGridConfig();
  const rec = await sceneStore.loadScene(scene.id);
  return (rec && rec.gridConfig) || captureGridConfig();
}

// One room tool's call: the map found, `change(d, scene)` run on its rooms, the step recorded. `change` returns a
// refusal's text, or { label, text } for the step and the reply.
async function _mcpRoomsEdit(args, what, change, parts = ['rooms']) {
  const found = _mcpScene(args);
  if (found.error) return _mcpNo(found.error);
  const s = found.scene;
  let said = null;
  const edit = await mcpEditMap(s, what, parts, async d => {
    const r = await change(d, s);
    if (typeof r === 'string') return r;
    said = r;
    return undefined;
  });
  if (edit.no) return edit.no;
  const open = _mcpHolder(s.id) === 'here' ? ' The DM has it open and sees the change now.' : '';
  return mcpDone(said.label + ' on the map "' + s.name + '"', edit.undo, said.text + open);
}

const _mcpRoomPct = (p, d) => '[' + mcpSeeR1(p.x / d.mapWidth * 100) + ', ' + mcpSeeR1(p.y / d.mapHeight * 100) + ']';
const _mcpDoorsGone = n => (n ? ' ' + n + ' door' + (n === 1 ? ' was' : 's were') + ' removed with the wall they sat on.' : '');

// A repair's pieces put in place of their rooms, the way the DM's Merge, Cut out and Split land. Returns the doors lost.
function _mcpRoomsPlan(d, plan, mode) {
  const out = shapePlanApplied(d.polygons, plan, mode, () => d.nextPolygonId++);
  d.polygons = out.list;
  return out.lostDoors;
}

const _mcpRoomsMinArea = async s => roomOpMinArea((await _mcpRoomsGrid(s)).cellSize);

// A room's notes with their @{Name} resolved (mcpEntries.js). { args } carries them, or { no } says why not.
async function _mcpRoomNotes(args) {
  if (args.notes === undefined) return { args, say: '' };
  const link = await mcpeLink(args.notes);
  if (mcpRoomNotesOver(link.text)) return { no: _mcpNo('Nothing was changed: the notes would pass ' + _mcpCap() + ' characters. Send a shorter text.') };
  return { args: { ...args, notes: link.text }, say: link.say };
}

async function _mcpCreateRoom(args0) {
  const mode = mcpRoomFog(args0.fog);
  if (!mode) return _mcpNo('fog must be hidden, half or revealed.');
  const nt = await _mcpRoomNotes(args0);
  if (nt.no) return nt.no;
  const args = nt.args;
  const fromPlan = args.at !== undefined;
  if (fromPlan === (args.outline !== undefined)) return _mcpNo('Give outline (the corners) or at (a point inside a room of the floor plan), one of the two.');
  const r = await _mcpRoomsEdit(args, 'drawing a room on it', async (d, s) => {
    const out = fromPlan ? mcpRoomFromPoint(d.floorPlan, args.at, args.close, d.mapWidth, d.mapHeight) : mcpRoomOutline(args.outline, d.mapWidth, d.mapHeight);
    if (out.error) return 'Not done: ' + out.error;
    if (out.plan) d.floorPlan = out.plan;
    const id = d.nextPolygonId++;
    const room = mcpRoomNew(id, out.verts, args.room, args.notes, mode, t('Room {n}', { n: id }));
    if (out.holes && out.holes.length) room.holes = out.holes;
    if (args.sky === true) room.sky = true;
    const at = mcpRoomInsert(d.polygons, room, (await _mcpRoomsGrid(s)).cellSize);
    const shifted = at < roomHeads(d.polygons).length ? ' Every room after it now has an index one higher.' : '';
    const plan = fromPlan ? ' It follows the floor plan\'s walls: ' + out.verts.length + ' corners' + (out.holes.length ? ', ' + out.holes.length + ' hole' + (out.holes.length === 1 ? '' : 's') : '') + '.'
      + (out.closed ? ' The ' + out.closed + ' closing line' + (out.closed === 1 ? ' stays' : 's stay') + ' on the map\'s floor plan, so the next room from a point needs only its own.' : '') : '';
    return { label: 'drew the room "' + room.name + '"',
      text: 'Drew the room "' + room.name + '" (' + mcpSeeFog(mode) + (room.sky ? ', open sky' : '') + ', index ' + at + ').' + plan + shifted };
  }, fromPlan ? ['rooms', 'plan'] : ['rooms']);
  if (nt.say && !r.isError) r.text += nt.say;
  return r;
}

async function _mcpEditRoom(args0) {
  if (args0.newName === undefined && args0.notes === undefined && args0.outline === undefined && args0.sky === undefined) return _mcpNo('Nothing to change: give newName, notes, outline or sky.');
  const nt = await _mcpRoomNotes(args0);
  if (nt.no) return nt.no;
  const args = nt.args;
  const r = await _mcpRoomsEdit(args, 'changing its rooms', (d, s) => {
    const f = mcpRoomFind(d.polygons, args.room, args.index, s.name);
    if (f.error) return 'Not done: ' + f.error;
    const room = f.room, old = room.name || '', done = [];
    let lost = 0;
    if (args.outline !== undefined) {
      const out = mcpRoomOutline(args.outline, d.mapWidth, d.mapHeight);
      if (out.error) return 'Not done: ' + out.error;
      const re = mcpRoomReshape(room, out.verts, d.mapWidth, d.mapHeight);
      applyPieceToShape(room, re.piece);
      lost = re.lost;
      done.push('outline');
    }
    if (args.notes !== undefined) { room.desc = sanitizeRoomDesc(args.notes); done.push('notes'); }
    if (args.newName !== undefined) { room.name = sanitizeRoomName(args.newName, room.name); done.push('name'); }
    if (args.sky !== undefined) { mcpRoomSky(d.polygons, room, args.sky === true); done.push('open sky (' + (args.sky === true ? 'on' : 'off') + ')'); }
    const now = room.name !== old ? ' It is now called "' + room.name + '".' : '';
    return { label: 'changed the room "' + old + '"',
      text: 'Changed the ' + done.join(', ') + ' of the room "' + old + '".' + now + _mcpDoorsGone(lost) };
  });
  if (nt.say && !r.isError) r.text += nt.say;
  return r;
}

async function _mcpDeleteRoom(args) {
  let asked = null;
  const r = await _mcpRoomsEdit(args, 'deleting a room', (d, s) => {
    const f = mcpRoomFind(d.polygons, args.room, args.index, s.name);
    if (f.error) return 'Not done: ' + f.error;
    if (args.confirmed !== true) { asked = mcpRoomWouldDelete(f.room); return asked; }
    const gone = new Set(piecesOf(d.polygons, f.room));
    d.polygons = d.polygons.filter(p => !gone.has(p));
    return { label: 'deleted the room "' + (f.room.name || '') + '"', text: 'Deleted the room "' + (f.room.name || '') + '" with its notes and doors.' };
  });
  return asked ? _mcpOk(asked) : r;
}

// The rooms a merge names, each a name or { room, index }, in their order in the map: { rooms } or { error }.
function _mcpRoomsNamed(d, s, list) {
  if (!Array.isArray(list) || list.length < 2) return { error: 'Name at least two rooms in rooms.' };
  const at = new Set();
  for (const ref of list) {
    const q = ref && typeof ref === 'object' ? ref : { room: ref };
    const f = mcpRoomFind(d.polygons, q.room, q.index, s.name);
    if (f.error) return f;
    at.add(f.index);
  }
  if (at.size < 2) return { error: 'Those names point at one room. Name at least two different rooms.' };
  return { rooms: [...at].sort((a, b) => a - b).map(i => d.polygons[i]) };
}

// Rooms that do not touch become one room of separate pieces, as the DM's Merge does (pickedBooleanPlan).
async function _mcpMergeRooms(args) {
  return _mcpRoomsEdit(args, 'merging its rooms', async (d, s) => {
    const named = _mcpRoomsNamed(d, s, args.rooms);
    if (named.error) return 'Not done: ' + named.error;
    const hits = named.rooms, rooms = hits.map(h => piecesOf(d.polygons, h)), recs = [].concat(...rooms);
    const out = joinShapes(recs, recs[0], await _mcpRoomsMinArea(s));
    if (out.reason) return out.reason;
    const names = hits.map(h => '"' + (h.name || '') + '"').join(', ');
    const mode = mostHiddenMode(recs.map(h => h.mode)), uid = ensureRoomUid(hits[0]);
    const lost = _mcpRoomsPlan(d, pickedBooleanPlan(d.polygons, recs, rooms[0].length, out), mode);
    const head = d.polygons.find(p => p.uid === uid && !isLivePiece(d.polygons, p));
    const n = head ? piecesOf(d.polygons, head).length : 1;
    return { label: 'merged the rooms ' + names, text: 'Merged the rooms ' + names + ' into one room, "' + (hits[0].name || '') + '", '
      + mcpSeeFog(mode) + (n > 1 ? ', made of ' + n + ' separate pieces' : '') + '. The others\' notes went with them.' + _mcpDoorsGone(lost) };
  });
}

async function _mcpCutRoom(args) {
  return _mcpRoomsEdit(args, 'cutting one of its rooms', async (d, s) => {
    const f = mcpRoomFind(d.polygons, args.room, args.index, s.name);
    if (f.error) return 'Not done: ' + f.error;
    const shape = mcpRoomOutline(args.outline, d.mapWidth, d.mapHeight);
    if (shape.error) return 'Not done: ' + shape.error;
    const hit = piecesOf(d.polygons, f.room).filter(p => shapesOverlap(p, shape.verts));
    if (!hit.length) return 'Not done: the shape does not overlap the room "' + (f.room.name || '') + '".';
    const out = trimShapes(hit, shape.verts, await _mcpRoomsMinArea(s));
    if (out.reason) return out.reason;
    const had = piecesOf(d.polygons, f.room).length;
    if (had === hit.length && out.groups.every(g => !g.length)) return 'Not done: the shape covers the whole room "' + (f.room.name || '') + '". Use delete_room to remove it.';
    const uid = ensureRoomUid(f.room), name = f.room.name || '';
    const lost = _mcpRoomsPlan(d, hit.map((p, i) => ({ shapes: [p], pieces: out.groups[i], kind: 'link' })), null);
    const head = d.polygons.find(p => p.uid === uid && !isLivePiece(d.polygons, p));
    const n = head ? piecesOf(d.polygons, head).length : 0;
    return { label: 'cut a shape out of the room "' + name + '"', text: 'Cut the shape out of the room "' + name + '"'
      + (n > 1 ? ', which is now one room of ' + n + ' separate pieces.' : '.') + _mcpDoorsGone(lost) };
  });
}

async function _mcpSplitRoom(args) {
  return _mcpRoomsEdit(args, 'splitting one of its rooms', async (d, s) => {
    const f = mcpRoomFind(d.polygons, args.room, args.index, s.name);
    if (f.error) return 'Not done: ' + f.error;
    const line = mcpRoomLine(args.line, d.mapWidth, d.mapHeight);
    if (line.error) return 'Not done: ' + line.error;
    const crossed = piecesOf(d.polygons, f.room).filter(p => ringPathCrossings(cutRings(p)[0], line.path).length);
    if (!crossed.length) return 'Not done: the line does not cross the room "' + (f.room.name || '') + '"\'s walls.';
    const minArea = await _mcpRoomsMinArea(s), plan = [];
    for (const p of crossed) {
      const out = cutRing(p, line.path, minArea);
      if (out.reason) return out.reason;
      plan.push({ shapes: [p], pieces: out.pieces, kind: 'split' });
    }
    const name = f.room.name || '', was = new Set(piecesOf(d.polygons, f.room));
    const had = new Set(d.polygons.map(p => p.id));
    const lost = _mcpRoomsPlan(d, plan, null);
    // Every part and every other piece of the room is now a room of its own; the largest kept the name.
    const made = d.polygons.filter(p => (!had.has(p.id) || was.has(p)) && p.name !== name).map(p => '"' + p.name + '"');
    return { label: 'split the room "' + name + '"', text: 'Split the room "' + name + '"'
      + (made.length ? '; its largest part keeps the name, and the other part' + (made.length === 1 ? ' is the new room ' : 's are the new rooms ') + made.join(', ') + ', with the same fog.' : '; the other part was too small to keep.') + _mcpDoorsGone(lost) };
  });
}

// What a Door tool click at the point would do on the map's rooms, or a refusal's text.
async function _mcpDoorAt(d, s, raw) {
  const p = mcpRoomPoint(raw, d.mapWidth, d.mapHeight);
  if (!p) return 'Not done: at must be [x, y] with both from 0 to 100 (percent of the map).';
  const g = await _mcpRoomsGrid(s), cell = Number(g.cellSize) || 0;
  if (!(cell > 0)) return 'Not done: the map has no grid size, and a door is one grid square wide. Set one with set_scene first.';
  const dc = doorCellForGrid(cell, g.mode);
  const plan = doorClickPlan(d.polygons, p.x, p.y, { cell: dc, slack: cell / 4, size: doorSizeForCell(dc, doorWidthPct, doorDepthPct),
    offsetX: g.offsetX || 0, offsetY: g.offsetY || 0, square: !String(g.mode || '').startsWith('hex') });
  if (plan) return plan;
  let best = Infinity;
  for (const poly of d.polygons) {
    const near = (poly.vertices || []).length >= 3 && nearestOutlinePoint(poly, p.x, p.y);
    if (near && near.dist < best) best = near.dist;
  }
  return mcpRoomDoorMiss(best, d.mapWidth, cell);
}

async function _mcpAddDoor(args) {
  return _mcpRoomsEdit(args, 'adding a door', async (d, s) => {
    const plan = await _mcpDoorAt(d, s, args.at);
    if (typeof plan === 'string') return plan;
    const name = plan.poly.name || '';
    if (plan.action === 'remove') return 'Not done: the room "' + name + '" already has a door there. remove_door takes it away.';
    plan.poly.doors = (plan.poly.doors || []).concat([plan.door]);
    const at = mcpSeeDoorAt(plan.poly, plan.door);
    return { label: 'added a door to the room "' + name + '"', text: 'Added a door to the room "' + name + '", snapped to the grid at ' + _mcpRoomPct(at, d) + '.' };
  });
}

async function _mcpRemoveDoor(args) {
  return _mcpRoomsEdit(args, 'removing a door', async (d, s) => {
    const plan = await _mcpDoorAt(d, s, args.at);
    if (typeof plan === 'string') return plan;
    if (plan.action !== 'remove') return 'Not done: no door is there. read_scene lists each room\'s doors.';
    const name = plan.poly.name || '';
    plan.poly.doors = plan.poly.doors.filter((_, k) => k !== plan.index);
    return { label: 'removed a door from the room "' + name + '"', text: 'Removed a door from the room "' + name + '".' };
  });
}

const MCP_ROOMS_TOOLS = { create_room: _mcpCreateRoom, edit_room: _mcpEditRoom, delete_room: _mcpDeleteRoom, merge_rooms: _mcpMergeRooms,
  cut_room: _mcpCutRoom, split_room: _mcpSplitRoom, add_door: _mcpAddDoor, remove_door: _mcpRemoveDoor };
