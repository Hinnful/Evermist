'use strict';
// bestiaryWindow.js — the Bestiary's window: the shared shell (ui/freeWindow.js) under `evermist.bestiaryWin`, and its
// one place of its own, beside the fight table. What the window shows is bestiary.js and bestiaryCopy.js; which parts
// show at which width is bestiaryWidths.js.
//
// Opened from the fight it takes the popup's remembered size and keeps a new one there, so the place the DM keeps for
// the dock's Bestiary survives a fight.

// Beside the fight the window's height is the popup's plus its head and strip.
const BSW_FIGHT_HEAD = 96;

const _bswWin = new FreeWindow({
  p: 'bs', key: 'evermist.bestiaryWin', rail: 'btn-bestiary',
  setOpen: on => bestiarySetOpen(on),
  saveAside: s => _cbSaveCols({ statW: s.width, statH: Math.max(120, s.height - BSW_FIGHT_HEAD) }),
  wideAt: () => bswdWideAt(),
});

function bswListHidden() { return _bswWin.listHidden(); }
function bswListWidth(mode) { return _bswWin.listWidth(mode); }
function bswFromFight() { return _bswWin.aside(); }
function bsIsOpen() { return _bswWin.isOpen(); }
function bswClamp() { _bswWin.clamp(); }
function bswHide() { _bswWin.hide(); }
function bswHoldForCalibration(on) { _bswWin.holdForCalibration(on); }
function bswToggleList(mode, listShown) { _bswWin.toggleList(mode, listShown); }
function bswRecord(key) { _bswWin.record(key); }
function bswForget(key) { _bswWin.forget(key); }
function bswCrumbs(names) { _bswWin.crumbs(names); }
function bswHtml(tools, top, list, page) { return _bswWin.html(tools, top, list, page); }

// Beside the fight table, as the stat block popup opened, at the popup's remembered size.
function _bswBesideFight() {
  const z = cbZoom(), cols = cbCols(), f = document.getElementById('cb-fight').getBoundingClientRect();
  const w = (cols.statW || 440) * z, h = cols.statH ? (cols.statH + BSW_FIGHT_HEAD) * z : Math.min(680 * z, innerHeight - 16);
  let left = f.left - w - 10;
  if (left < 8) left = f.right + 10 + w < dockFreeRight() ? f.right + 10 : 8;
  // With no room on either side it opens over the table, on top of it, so the page the DM asked for is whole.
  if (left === 8 && 8 + w > f.left) fwFront(_bswWin.el());
  _bswWin.size(left / z, f.top / z, w / z, h / z);
}

// `fromFight` places it beside the table with the list hidden, unless it is open already: then it stays as it is.
function bswShow(fromFight) { return _bswWin.show(fromFight, _bswBesideFight); }

function bswInit(go, redraw) { _bswWin.init(go, redraw, bestiaryRender); }
