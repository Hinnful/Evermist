'use strict';
// roomCard.js — the Notes window's room level: the selected room's name and notes, and what is written when they are left. The fields
// themselves are notesWindow.js's.
//
// Called once from initToolbar() (DM only). The name labels on the map are roomPanel.js.

// A field of the Notes window by its name: what stands in it, whether the caret is there, and `filled`, what it last took from the
// room, so a field left untouched writes nothing back.
const _rpFields = Object.create(null);
function _rpEl(name) {
  return _rpFields[name] || (_rpFields[name] = { filled: undefined, get value() { return kit.typed(name); }, set value(v) { kit.set(name, { value: v }); },
    get typing() { return kit.keysIn(name); } });
}

// Resolves against whichever list the placement mode names, since that is where the selection
// came from. One helper therefore serves a room and an effect. A piece answers its room's head, which holds the fields.
function _rpFindPoly(id) {
  return id == null ? null : roomHeadById(activeShapeList(), id);
}

// ⚠ THE CARD'S OWN FIELDS RESOLVE AGAINST `polygons`, NOT the active list. The card holds a ROOM,
// and what closes it on a live edit is the placement mode changing — at which point the active
// list is the OTHER one. Ids are numbered per list, so the name would land on an effect.
function _rpFindRoom(id) {
  return id == null ? null : roomHeadById(polygons, id);
}

// A room defaults to "Room 4", an effect to "Fire 4". `material` is the discriminator
// everywhere; there is no type field to keep in step with it.
function _rpFallbackName(poly) {
  return t(poly.material ? 'Fire {n}' : 'Room {n}', { n: poly.id });
}

// pushUndo() runs BEFORE the write and only on a real change, so one Ctrl+Z reverts one edit.
function _rpCommitName() {
  const el = _rpEl('rp-name');
  if (!el.value.trim()) el.value = el.filled || '';   // emptied, it keeps the old one
  if (el.value === el.filled) return;   // untouched since filled: a blur writes nothing stale back
  el.filled = el.value;
  if (notesForeignRoomEdit('name', { value: el.value })) return;
  if (paneRoomEdit('name', { value: el.value })) return;
  const poly = _rpFindRoom(_rpFieldPid);
  if (!poly) return;
  const v = sanitizeRoomName(el.value, _rpFallbackName(poly));
  el.value = v;
  if (v === poly.name) return;
  pushUndo();
  poly.name = v;
  _rpInvalidateLabel(poly.id);
  scheduleAutoSave();   // nothing else writes scene.polygons — without this it's lost on reload
  drawCursor(lastScreenX, lastScreenY);
}

function _rpCommitDesc() {
  const el = _rpEl('rp-desc');
  if (el.value === el.filled) return;
  const raw = notesNamed(el.value);
  if (notesForeignRoomEdit('desc', { value: raw })) return;
  if (paneRoomEdit('desc', { value: raw })) return;
  const poly = _rpFindRoom(_rpFieldPid);
  if (!poly) return;
  const v = sanitizeRoomDesc(raw);
  if (el.value !== v) el.value = v;
  mxBump();
  // `desc` is absent until typed, so missing and empty are one value — otherwise a blur on an
  // untouched field pushes a pointless undo.
  if (v === (poly.desc == null ? '' : poly.desc)) return;
  pushUndo();
  poly.desc = v;
  scheduleAutoSave();
}

// A room's name or notes written by id, whether or not it is selected: the tree's rename and a column's inbox.
function roomCardPatch(id, fields) {
  const poly = _rpFindRoom(id);
  if (!poly) return false;
  const name = fields.name !== undefined ? sanitizeRoomName(fields.name, _rpFallbackName(poly)) : poly.name;
  const desc = fields.desc !== undefined ? sanitizeRoomDesc(fields.desc) : poly.desc == null ? '' : poly.desc;
  if (name === poly.name && desc === (poly.desc == null ? '' : poly.desc)) return true;
  pushUndo();
  poly.name = name;
  poly.desc = desc;
  mxBump();
  _rpInvalidateLabel(poly.id);
  scheduleAutoSave();
  drawCursor(lastScreenX, lastScreenY);
  return true;
}

function _rpCommitFields() {
  _rpCommitName();
  _rpCommitDesc();
}

function rpFill(name, v) {
  const el = _rpEl(name);
  el.value = v;
  kit.noteFresh(name);
  el.filled = el.value;
}

// Before a change from outside (Claude): what is typed lands, and the next repaint refills the fields even with the
// cursor in them, so a later blur cannot write the old text over the new.
let _rpRefill = false;
function roomCardSettle() {
  if (_rpFieldPid != null || notesForeignRoom()) _rpCommitFields();
  _rpRefill = true;
}

// The map is about to change. Room ids restart at 1 on every map, so a commit after the swap
// would resolve this id against the next map's rooms and overwrite one of them.
function roomCardLeaveScene() {
  if (_rpFieldPid == null) return;
  _rpCommitFields();
  _rpFieldPid = null;
  _rpTabKey = null;
}

// Fill name AND description from one module-text entry, when the DM picks from the dropdown.
//
// ONE pushUndo() for the pair: a pick is a single act. Pushed lazily, on the first real write, so
// declining the question leaves no empty undo.
//
// The description is never silently replaced. ⚠ THE QUESTION IS ASYNCHRONOUS: write the NAME up
// front, because opening the dialog blurs the name field and runs its commit, which would write
// the OLD text back over the pick.
function applyModuleEntryToRoom(entry) {
  if (entry && notesForeignRoomEdit('entry', { entry })) return true;
  if (entry && paneRoomEdit('entry', { entry })) return true;
  const poly = _rpFindPoly(selectedPolygonId);
  if (!poly || !entry) return false;

  const nextName = sanitizeRoomName(entry.title, _rpFallbackName(poly));
  const nextDesc = sanitizeRoomDesc(entry.body);
  const curDesc  = poly.desc == null ? '' : poly.desc;
  const writeName  = nextName !== poly.name;
  const descDiffers = nextDesc !== curDesc;
  if (!writeName && !descDiffers) return true;   // nothing to do, but the pick still counts

  let pushed = false;
  const undoOnce = () => { if (!pushed) { pushed = true; pushUndo(); } };

  if (writeName) {
    undoOnce();
    poly.name = nextName;
    _rpInvalidateLabel(poly.id);
  }
  const ask = descDiffers && !!curDesc;
  if (descDiffers && !ask) { undoOnce(); poly.desc = nextDesc; }
  _rpSyncEntryFields(poly);

  if (ask) {
    kit.ask({
      title: 'Replace description?',
      message: 'This room already has a description. Replacing it with the module text ' +
               'overwrites what you wrote. Keeping yours still applies the name.',
      confirmLabel: 'Replace',
      cancelLabel: 'Keep mine',
      danger: true,
      onConfirm: () => {
        // Re-resolve rather than closing over the object: the DM can change room or scene while
        // the question is on screen.
        const p = _rpFindPoly(poly.id);
        if (!p) return;
        undoOnce();
        p.desc = nextDesc;
        _rpSyncEntryFields(p);
      },
    });
  }
  return true;
}

// Push a room's values back into the fields and repaint its map label.
function _rpSyncEntryFields(poly) {
  scheduleAutoSave();
  rpFill('rp-name', poly.name);
  _rpEl('rp-desc').value = poly.desc == null ? '' : poly.desc;
  kit.noteFresh('rp-desc');
  _rpFieldPid = poly.id;
  drawCursor(lastScreenX, lastScreenY);   // repaints the map label under its new name
}

function initRoomPanel() {
  if (typeof isPlayer !== 'undefined' && isPlayer) return;
  nwMake();
  initModuleText('rp-name');
}

function roomCardDelete() {
  if (paneRoomEdit('delete')) return;
  if (_rpFieldPid != null) deleteRoomsById([_rpFieldPid]);
}

// Refill, from drawCursor() on every repaint. ⚠ NEVER from setPolygonMode(), where a rebuild
// mid-edit steals field focus. The tab follows the selection ONLY, never the tool.
let _rpTrioPid = null;
function refreshRoomPanel() {
  if (typeof isPlayer !== 'undefined' && isPlayer) return;
  if (!kit.has('panel-room')) return;

  // Calibration takes the map's mouse and puts the pane away (dock.js). SELECTION IS UNTOUCHED,
  // so the same room is in the tab at Done. ⚠ Committing first: a tab put away mid-sentence
  // would otherwise drop what was typed.
  if (typeof gridCalArmed !== 'undefined' && gridCalArmed) {
    if (_rpFieldPid != null) _rpCommitFields();
    if (typeof mtCloseDropdown === 'function') mtCloseDropdown();
    notesPanelSync(null);
    return;
  }

  const poly = _rpFindPoly(selectedPolygonId);
  const linked = paneSelectedRoom();
  const room = linked || (poly && !poly.material && !poly.light ? poly : null);
  if (isPane) paneReportRoom(room);
  hintsFirstSync(room);
  notesPanelSync(room);
  if (roomTabKey(room) !== _rpTrioPid) { _rpTrioPid = roomTabKey(room); updateContextPanels(); }
  if (notesForeignRoom()) return;   // the fields hold a room of another map

  // ⚠ AN EFFECT OR A LIGHT GETS NO TAB: it has no name, notes or module text. It leaves by the SAME path as
  // a deselect, or the tab can go without committing what was typed into a real room.
  const refill = _rpRefill;
  _rpRefill = false;
  if (!room) {
    if (_rpFieldPid != null) { _rpCommitFields(); _rpFieldPid = null; }
    paneRoomAim(null);
    if (typeof mtCloseDropdown === 'function') mtCloseDropdown();
    return;
  }

  // Selection moved: commit what the fields still hold for the OLD room before overwriting.
  const sameRoom = _rpFieldPid === room.id && _rpTabKey === roomTabKey(room);
  _rpTabKey = roomTabKey(room);
  if (!sameRoom && _rpFieldPid != null) _rpCommitFields();
  // A dropdown left open across a room change picks into the new room while filtered by the old.
  if (!sameRoom && typeof mtCloseDropdown === 'function') mtCloseDropdown();

  // Never clobber a field being typed in.
  if (!sameRoom || refill || !_rpEl('rp-name').typing) rpFill('rp-name', room.name != null ? room.name : _rpFallbackName(room));
  if (!sameRoom || refill || !_rpEl('rp-desc').typing) rpFill('rp-desc', room.desc != null ? room.desc : '');
  npLinksNamed('rp-desc');
  _rpFieldPid = room.id;
  paneRoomAim(room);
}

