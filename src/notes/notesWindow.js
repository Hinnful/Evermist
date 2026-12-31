'use strict';
// notesWindow.js — the Notes window: the library's window with a list and a page (kit/floatPair.js), the campaign tree in one and a note
// in the other; what opens and shuts it, and what a shut settles. The tree is notesTree.js; what the note's fields hold is notesPanel.js's.
//
// A viewing setting, so it is saved under its own key and never touches a scene or a backup.

const NW_KEY = 'evermist.notesWin';

// followShut: the DM shut the window, and a room pick leaves it shut until Notes on the rail opens it.
const _nwGeo = { appearsShut: false, followShut: false };

function _nwStored() { try { return localStorage.getItem(NW_KEY); } catch (_) { return null; } }

// `listW` holds a width by the window's width class, and Notes has one class.
const _nwKeep = {
  read() { const g = notesWinRead(_nwStored()); return Object.assign(g, { listW: { wide: g.treeW }, listHidden: g.treeHidden }); },
  write({ listW, listHidden, ...place }) {
    try { localStorage.setItem(NW_KEY, notesWinWrite(_nwStored(), { ...place, treeW: listW.wide, treeHidden: listHidden, ..._nwGeo })); } catch (_) {}
  },
};

// ─── What stands in it ───────────────────────────────────────────────────────

// The note as notesPanelSync last found it: `room` whether it is a room's, `word` its kind, `about` its key, `fixed` its name is not the DM's
// to type, `ph` what an empty one says, `off` why it takes no typing, `far` its room's map is not open; in: where the notes name it. ⚠ What a field
// holds is written straight into it (notesPanel.js, roomCard.js), never said here: it is typed in while the window is drawn.
let _nwSeen = { room: false, word: '', about: '', fixed: true, ph: '', off: null, far: false, titled: false, in: null };

const _nwPage = () => {
  const s = _nwSeen;
  return [
    kit.noteOf({ name: 'nw-kind', say: s.word }, [
      kit.type({ name: 'nw-title', kind: 'title', max: 60, own: true, still: s.fixed, shown: s.titled && !s.room, act: 'title' }),
      kit.noteField({ name: 'np-field', about: s.room ? '' : s.about, ph: s.ph, off: s.off, fills: true, shown: s.titled && !s.room, act: 'note' }),
      kit.noteHead({ name: 'panel-room', shown: s.room || !s.titled,
        title: kit.type({ name: 'rp-name', kind: 'title', max: 60, ph: 'Room name', title: 'Room name. The module\'s locations drop down here.', act: 'roomName' }),
        end: kit.press({ name: 'rp-delete', kind: 'icon', danger: true, icon: 'trash', title: t('Delete room (Del)'), disabled: s.room && s.far && 'Open the map to delete', act: 'roomDelete' }) },
      kit.noteField({ name: 'rp-desc', about: s.room ? s.about : '', ph: 'What\'s in here, what the party sees, what\'s hidden…', act: 'roomNote' })),
    ]),
    kit.namedIn({ name: 'nw-appears', shown: !!s.in, act: 'appears', pick: 'named', open: !!s.in && !_nwGeo.appearsShut, rows: s.in ? s.in.rows : [], reading: !!s.in && s.in.reading }),
  ];
};

const _nwActs = {
  title: () => npTitleCommit(), note: () => npCommit(),
  roomName: () => _rpCommitName(), roomNote: () => _rpCommitDesc(), roomDelete: () => roomCardDelete(),
  appears: () => { _nwGeo.appearsShut = !_nwGeo.appearsShut; _nwWin.save(); refreshRoomPanel(); },
  named: at => _nwSeen.in.open(+at),
};

// The edge leaves the note 200, so the tree can take most of a small window.
const _nwWin = kit.float('nw', { names: { win: 'notes-window', list: 'nw-tree', listBtn: 'nw-tree-btn', page: 'np-body', close: 'nw-x' }, rail: 'dock-tab-notes',
  min: { width: 300, height: 220 }, first: { left: 90, top: 40, width: 560, height: 400 }, listW: NOTES_TREE_MIN, listMin: NOTES_TREE_MIN, pageMin: 200,
  keep: _nwKeep, words: ['Show the tree', 'Hide the tree'], list: () => ntSide(), page: _nwPage, acts: { ..._nwActs, ...ntActs },
  setOpen: on => (on ? nwShow() : nwHide()), shut: () => _nwShut(), go: key => ntGoKey(key), laid: () => refreshRoomPanel() });

function nwIsOpen() { return _nwWin.isOpen(); }
function nwHoldForCalibration(on) { _nwWin.hold(on); }

// Stands on the page shut, before the room's fields are wired; a column has them too, and never shows the window.
function nwMake() {
  const { appearsShut, followShut } = notesWinRead(_nwStored());
  Object.assign(_nwGeo, { appearsShut, followShut });
  _nwWin.make();
}

// Drawn again only when it differs: a pointer move over the map comes through here.
let _nwDrawn = '';
function nwDraw(seen) {
  _nwSeen = seen;
  const sig = JSON.stringify([seen, _nwGeo.appearsShut]);
  if (sig === _nwDrawn) return;
  _nwDrawn = sig;
  _nwWin.drawPage();
}
function nwSideDraw() { _nwWin.drawList(); }

// ─── Open and shut ───────────────────────────────────────────────────────────

// Asked for: it opens, or comes to the front when it is open already. `place` is the library's (floatPair.js).
function nwShow(place) {
  if (!_nwWin.open(place)) return;
  dockRefreshRail();
  refreshRoomPanel();
}

function nwHide() {
  if (!nwIsOpen()) return;
  notesPanelSettle();
  kit.menuShut();
  ntBlankDrop();
  _nwWin.shut();
  dockRefreshRail();
}

// The DM's own way out: ×, Esc or the rail.
function _nwShut() {
  _nwGeo.followShut = true;
  _nwWin.save();
  nwHide();
}

// Notes on the rail. Opening it there makes a room pick open the window again.
function nwToggle() {
  if (!kit.wanted('notes-window')) { _nwShut(); return; }
  if (_nwGeo.followShut) { _nwGeo.followShut = false; _nwWin.save(); }
  nwShow();
}

// A new room pick with the window shut (notesPanelSync): it opens on the room unless the DM shut it. The first
// time ever it opens small in the map's top-left corner without the tree, as tall as the note needs above the bottom
// bars; after that where the DM left it. Answers whether it opened.
function nwFollowPick() {
  if (nwIsOpen() || _nwGeo.followShut || worldMapOpen) return false;
  const g = notesWinRead(_nwStored()), z = kit.zoom();
  if (g.left !== null && g.top !== null) { nwShow(); return nwIsOpen(); }
  const c = kit.box('canvas-container') || { left: 0, top: 0 };
  nwShow({ left: (c.left + 8) / z, top: (c.top + 8) / z, width: 300, height: 220, alone: true });
  if (!nwIsOpen()) return false;
  // Measured from the smallest the window may be, so a short note leaves it small.
  _nwWin.fit();
  return true;
}

// From notesPanelSync with the shown node's key and path.
function nwShown(key, path) { _nwWin.shown(key, path); }
