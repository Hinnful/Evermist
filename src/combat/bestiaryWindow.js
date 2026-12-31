'use strict';
// bestiaryWindow.js — the Bestiary's window: a catalogue's (ui/catalogue.js) under `evermist.bestiaryWin`, and its
// one place of its own, beside the fight table. What the window shows is bestiary.js and pages/fightCopyPage.js.
//
// Opened from the fight it takes the popup's remembered size and keeps a new one there, so the place the DM keeps for
// the dock's Bestiary survives a fight.

// Beside the fight the window's height is the popup's plus its head and strip.
const BSW_FIGHT_HEAD = 96;

const BSW_WINDOW = { key: 'evermist.bestiaryWin', rail: 'btn-bestiary',
  saveAside: s => _cbSaveCols({ statW: s.width, statH: Math.max(120, s.height - BSW_FIGHT_HEAD) }) };

function bswFromFight() { return _bsCat.win.aside(); }
function bsIsOpen() { return _bsCat.isOpen(); }
function bswHide() { _bsCat.win.shut(); }
function bswHoldForCalibration(on) { _bsCat.win.hold(on); }
function bswRecord(key) { _bsCat.win.record(key); }
function bswForget(key) { _bsCat.win.forget(key); }
function bswCrumbs(names) { _bsCat.win.path(names); }

// Beside the fight table, as the stat block popup opened, at the popup's remembered size.
function _bswBesideFight() {
  const z = kit.zoom(), cols = cbCols(), f = kit.box('cb-fight') || { left: 0, top: 0, right: 0 };
  const w = (cols.statW || 440) * z, h = cols.statH ? (cols.statH + BSW_FIGHT_HEAD) * z : Math.min(680 * z, kit.size().height - 16);
  let left = f.left - w - 10;
  if (left < 8) left = f.right + 10 + w < kit.freeRight() ? f.right + 10 : 8;
  return { left: left / z, top: f.top / z, width: w / z, height: h / z };
}

// `fromFight` places it beside the table with the list hidden, unless it is open already: then it only comes to the front.
function bswShow(fromFight) { return _bsCat.win.open(fromFight ? _bswBesideFight : undefined); }
