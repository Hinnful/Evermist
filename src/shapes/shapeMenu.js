'use strict';
// shapeMenu.js — the bar's chevron lists. One list component serves them all: the shapes (this file)
// and the Effects shape and size lists (effectsRow.js) each hand it rows and what a pick
// does. A press on a control's chevron opens its list, and a right-click anywhere on the control does too (menu.js).

// The shapes are MODE_SHAPES filtered to SHAPE_FAMILY, the drawable ones, with SHAPE_ROWS their name and key, all
// read off the tool rows (tools.js), so the list and the bar can never disagree about what a mode offers. The
// Room list is always the rooms': a shape only Effects has is greyed, not dropped, except on the world map, which
// has no Effects, so there it is absent. The Effects switch has no list: its shapes are a well in the options row
// (effectsRow.js).
// The Campaign's Group list holds the three group shapes alone: Road and Marker are buttons of their own. Places take no repairs.
const WORLD_SHAPES = ['rect', 'circle', 'poly'];

let _worn = 'btn-rect';         // the row the Shape button wears, and the list checks

function shapeMenuItems() {
  return MODE_SHAPES[placeMode].filter(s => SHAPE_FAMILY.indexOf(s) >= 0);
}

function _shapeName(s) { return SHAPE_ROWS[s][0]; }

// The bar's button wears the shape drawn with, always, and a shape the mode lacks is never worn, so the button never goes blank.
function refreshShapeButton() {
  const btn = document.getElementById('btn-shape');
  if (!btn) return;
  const items = shapeMenuItems();
  // The Room button stays Room in Effects mode: it wears the room shape, never the effect shape in hand.
  const inRooms = placeMode === 'rooms';
  const worn = inRooms && items.indexOf(shape) >= 0 ? shape : modeShape('rooms');
  const want = 'btn-' + worn;
  _worn = want;
  const src = document.getElementById(want);
  const box = btn.querySelector('.tb-shape-glyph');
  if (src && box) box.innerHTML = src.querySelector('svg').outerHTML;
  // The scene bar's button is the Room tool and the Campaign's is the Group tool, and each says its word whatever was picked.
  const text = btn.querySelector('.tb-shape-label');
  if (text) text.textContent = worldMapOpen ? t('Group') : t('Room');
  btn.title = worldMapOpen ? t('Group - gathers maps together: a kingdom, a village or one tavern. The arrow picks the shape')
    : t('Room - hides part of the map from the players until you reveal it. The arrow picks the shape');
  btn.classList.toggle('active', worldMapOpen ? items.indexOf(shape) >= 0 : (inRooms && (items.indexOf(shape) >= 0 || shape === 'cut')));
}

// Rows are [id, name, key, off, iconSvg].
function _tbRows() {
  const svgOf = id => { const src = document.getElementById(id); return src ? src.querySelector('svg').outerHTML : ''; };
  const order = worldMapOpen ? WORLD_SHAPES : SHAPE_FAMILY;
  return order.map(s => ['btn-' + s, _shapeName(s), !shapeInMode(s, 'rooms') ? t('Effects') : SHAPE_ROWS[s][1], !shapeInMode(s, 'rooms'), svgOf('btn-' + s)]);
}

// Opens a list over `anchor`, above it, below it when there is no room, kept inside the window. `chev` is the chevron a
// press on which closes it again, whatever opened it; `onPick(id)` is what a row does.
function openBarList(anchor, chev, rows, picked, onPick) {
  // The gap is from the frame the chevron sits in, not the chevron: from the chevron the list stood 2px off the bar.
  const frame = anchor.closest('#context-row, #toolbar-bottom, #fx-pop') || anchor;
  const menu = uiMenuOpen(() => { const r = anchor.getBoundingClientRect(), f = frame.getBoundingClientRect();
    return { left: r.left - 6, top: f.top, right: r.right, bottom: f.bottom }; },
  rows.map(([id, label, key, , icon]) => ({ id, label, raw: true, key, on: id === picked, icon: icon ? '<span class="ui-ic">' + icon + '</span>' : '', run: () => onPick(id) })),
  { owner: () => chev, side: 'above', gap: 10 });
  // The one greyed row: a shape only an effect takes.
  if (menu) for (const r of rows) if (r[3]) uiDisable(menu.el.querySelector('[data-id="' + r[0] + '"]'), 'Effects only');
}

function _tbOpenShapeList() {
  const group = document.getElementById('tb-grp-shape');
  const rows = _tbRows().map(r => [r[0], t(r[1]), r[2], r[3], r[4]]);
  openBarList(group, group.querySelector('.tb-chev'), rows, _worn, _tbPick);
}

// A plain shape is a new room, so it drops an armed Merge or Cut out and leaves Effects; on the Campaign setShape puts
// Road and Marker down.
function _tbPick(id) {
  if (placeMode === 'effects' && !worldMapOpen) effectsToolLeave();
  if (shapeOp !== 'new') setShapeOp('new');
  setShape(id.slice(4));
}

function initShapeMenu() {
  const btn = document.getElementById('btn-shape');

  btn.onclick = e => {
    if (e.target.closest('.tb-chev')) { _tbOpenShapeList(); return; }
    if (btn.classList.contains('active') && shape !== 'cut') {   // a second press puts it down
      if (shapeOp !== 'new') setShapeOp('new');
      setShape('select');
      return;
    }
    if (placeMode === 'effects' && !worldMapOpen) effectsToolLeave();
    const items = shapeMenuItems();
    const want = modeShape(placeMode);
    if (shapeOp !== 'new') setShapeOp('new');
    setShape(items.indexOf(want) >= 0 ? want : 'poly');
  };
  SHAPE_FAMILY.forEach(s => {
    document.getElementById('btn-' + s).onclick = () => setShape(s);
  });

  refreshShapeButton();
}
