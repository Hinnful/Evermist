'use strict';
// notesWindow.js — the Notes window: the free window's shell (ui/freeWindow.js) with the campaign tree as its list,
// what opens and shuts it, and what a shut settles. The tree is notesTree.js; the note's own fields are notesPanel.js.
//
// A viewing setting, so it is saved under its own key and never touches a scene or a backup.

const NW_KEY = 'evermist.notesWin';

// followShut: the DM shut the window with its × and a room pick leaves it shut until Notes on the rail opens it.
const _nwGeo = { appearsShut: false, followShut: false };

function _nwStored() { try { return localStorage.getItem(NW_KEY); } catch (_) { return null; } }

class NotesWindow extends FreeWindow {
  load() {
    const g = notesWinRead(_nwStored());
    return Object.assign(g, { listW: { wide: g.treeW }, listHidden: g.treeHidden });
  }

  save() {
    const st = this.el().style, now = { treeW: this.listWidth('wide'), treeHidden: this.s.listHidden, ..._nwGeo };
    for (const k of ['left', 'top', 'width', 'height']) now[k] = parseFloat(st[k]);
    try { localStorage.setItem(NW_KEY, notesWinWrite(_nwStored(), now)); } catch (_) {}
  }
}

// The edge leaves the note 200, so the tree can take most of a small window.
const _nwWin = new NotesWindow({ p: 'nw', key: NW_KEY, id: 'notes-window', rail: 'dock-tab-notes', setOpen: on => (on ? nwShow() : nwHide()),
  min: { width: 300, height: 220 }, first: { left: 90, top: 40, width: 560, height: 400 }, listMin: NOTES_TREE_MIN, pageMin: 200, listW: { wide: NOTES_TREE_MIN } });

function nwIsOpen() { return _nwWin.isOpen(); }
function nwHoldForCalibration(on) { _nwWin.holdForCalibration(on); }

function nwAppearsShut() { return _nwGeo.appearsShut; }
function nwSetAppearsShut(shut) { _nwGeo.appearsShut = !!shut; _nwWin.save(); }

function _nwApplyTree() {
  const tree = document.getElementById('nw-tree'), btn = document.getElementById('nw-tree-btn'), hidden = _nwWin.listHidden();
  tree.style.width = _nwWin.listWidth('wide') + 'px';
  tree.classList.toggle('hide', hidden);
  btn.classList.toggle('on', !hidden);
  btn.title = t(hidden ? 'Show the tree' : 'Hide the tree');
}

// Asked for: it opens, or comes to the front when it is open already. `place` is the shell's (show).
function nwShow(place) {
  const was = nwIsOpen();
  if (!_nwWin.show(false, place) || was) return;
  _nwApplyTree();
  dockRefreshRail();
  refreshRoomPanel();
  _rpFitNotes();
}

function nwHide() {
  if (!nwIsOpen()) return;
  notesPanelSettle();
  uiMenuClose();
  ntBlankDrop();
  _neHideTip();
  _nwWin.hide();
  // Focus left inside the shut window keeps the map's keys: the window's own keydown swallows them.
  if (_nwWin.el().contains(document.activeElement)) document.activeElement.blur();
  dockRefreshRail();
}

// Notes on the rail. Opening it there makes a room pick open the window again.
function nwToggle() {
  if (!fwWanted(_nwWin.el())) { nwHide(); return; }
  if (_nwGeo.followShut) { _nwGeo.followShut = false; _nwWin.save(); }
  nwShow();
}

// A new room pick with the window shut (notesPanelSync): it opens on the room unless the DM shut it with ×. The first
// time ever it opens small in the map's top-left corner without the tree, as tall as the note needs above the bottom
// bars; after that where the DM left it. Answers whether it opened.
function nwFollowPick() {
  if (nwIsOpen() || _nwGeo.followShut || worldMapOpen) return false;
  const g = _nwWin.load(), z = _nwWin.zoom();
  if (g.left !== null && g.top !== null) { nwShow(); return nwIsOpen(); }
  nwShow(() => {
    const c = document.getElementById('canvas-container').getBoundingClientRect();
    _nwWin.s.listHidden = true;
    _nwWin.size((c.left + 8) / z, (c.top + 8) / z, 300, 220);
  });
  if (!nwIsOpen()) return false;
  // Measured from the smallest the window may be, so a short note leaves it small.
  const st = _nwWin.el().style, body = document.getElementById('np-body');
  const room = Math.max(220, (placeFloor() - 8) / z - parseFloat(st.top));
  st.height = Math.min(room, 220 + Math.max(0, body.scrollHeight - body.clientHeight)) + 'px';
  _nwWin.clamp();
  _nwWin.save();
  return true;
}

// From notesPanelSync with the shown node's key and path.
function nwShown(key, path) {
  _nwWin.record(key);
  _nwWin.buttons();
  _nwWin.crumbs(path);
}

function _nwToggleTree() {
  _nwWin.toggleList('wide', !_nwWin.listHidden());
  _nwApplyTree();
  refreshRoomPanel();
}

// Esc shuts the window from inside it, or from the map when the map has nothing of its own to put down.
function _nwEscape(e) {
  if (!nwIsOpen() || e.key !== 'Escape' || e.defaultPrevented) return;
  const a = document.activeElement, inside = _nwWin.el().contains(a);
  if (nePickerOpen()) return;
  if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) && inside) return;
  if (['cd-modal', 'cl-modal', 'mt-modal', 'mu-modal'].some(id => motionOpen(document.getElementById(id)))) return;
  if (legendVisible || searchIsOpen() || bsHasFocus() || sbkHasFocus() || (worldMapOpen && !inside)) return;
  if (!inside && (activePolygon || shape !== 'select' || shapeOp !== 'new' || selectedPolygonId != null)) return;
  e.stopPropagation();
  nwHide();
}

function nwInit() {
  const w = _nwWin.el();
  if (!w) return;
  const g = _nwWin.load();
  // ⚠ Read before the first open: a flag saved with the window shut writes the whole record.
  _nwWin.listFrom(g);
  Object.assign(_nwGeo, { appearsShut: g.appearsShut, followShut: g.followShut });
  _nwWin.init(ntGoKey, () => { _nwApplyTree(); return true; }, refreshRoomPanel);
  // The map's own handlers listen on the document; nothing pressed or typed in here is theirs.
  w.addEventListener('mousedown', e => e.stopPropagation());
  w.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
  // The window keeps the map's keys, but Ctrl+F opens the search from here too. Caught on the way down,
  // since the note and title fields stop every key they get.
  w.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.code !== 'KeyF') return;
    e.preventDefault(); e.stopPropagation(); searchOpen();
  }, true);
  document.getElementById('nw-tree-btn').addEventListener('click', _nwToggleTree);
  document.getElementById('nw-x').addEventListener('click', () => { _nwGeo.followShut = true; _nwWin.save(); nwHide(); });
  window.addEventListener('keydown', _nwEscape, true);
}
