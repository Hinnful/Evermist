'use strict';
// shapeMenu.js — the bar's Room tool, the Campaign's Group tool, and the list of shapes its arrow opens. The shapes are MODE_SHAPES
// filtered to SHAPE_FAMILY, the drawable ones, with their name, picture and key read off the tool rows (tools.js), so the list and the
// bar can never disagree about what a mode offers.

// The Room list is always the rooms': a shape only Effects has is greyed, not dropped, except on the Campaign, which has no Effects.
// Its Group list holds the three group shapes alone: Road and Marker are buttons of their own. Places take no repairs.
const WORLD_SHAPES = ['rect', 'circle', 'poly'];

function shapeMenuItems() {
  return MODE_SHAPES[placeMode].filter(s => SHAPE_FAMILY.indexOf(s) >= 0);
}

// The tool wears the shape drawn with, always, and a shape the mode lacks is never worn. In Effects mode it wears the room shape,
// never the effect shape in hand.
const _shapeWorn = () => (placeMode === 'rooms' && shapeMenuItems().indexOf(shape) >= 0 ? shape : modeShape('rooms'));

// It says its own word whatever was picked, and is lit while its shape is in hand.
function shapeTool() {
  const inHand = shapeMenuItems().indexOf(shape) >= 0;
  return kit.tool({ kind: 'labeled', name: 'btn-shape', icon: shapeIcon(_shapeWorn()), label: worldMapOpen ? t('Group') : t('Room'),
    title: worldMapOpen ? t('Group - gathers maps together: a kingdom, a village or one tavern. The arrow picks the shape')
      : t('Room - hides part of the map from the players until you reveal it. The arrow picks the shape'),
    on: _shapeToolLit(inHand), act: 'shape', list: { act: 'shapes', title: 'Shapes' } });
}
const _shapeToolLit = inHand => (worldMapOpen ? inHand : placeMode === 'rooms' && (inHand || shape === 'cut'));

function _shapeListOpen(from) {
  const rows = (worldMapOpen ? WORLD_SHAPES : SHAPE_FAMILY).map(s => {
    const [name, key] = SHAPE_ROWS[s], off = !shapeInMode(s, 'rooms');
    return { id: 'btn-' + s, label: t(name), key: off ? t('Effects') : key, icon: shapeIcon(s), off: off && 'Effects only' };
  });
  kit.toolList('btn-shape', from, rows, 'btn-' + _shapeWorn(), id => _shapePick(id.slice(4)));
}

// A plain shape is a new room, so it drops an armed Merge or Cut out and leaves Effects; on the Campaign setShape puts
// Road and Marker down.
function _shapePick(s) {
  if (placeMode === 'effects' && !worldMapOpen) effectsToolLeave();
  if (shapeOp !== 'new') setShapeOp('new');
  setShape(s);
}

function _shapeToolPress() {
  if (_shapeToolLit(shapeMenuItems().indexOf(shape) >= 0) && shape !== 'cut') {   // a second press puts it down
    if (shapeOp !== 'new') setShapeOp('new');
    setShape('select');
    return;
  }
  if (placeMode === 'effects' && !worldMapOpen) effectsToolLeave();
  const want = modeShape(placeMode), has = shapeMenuItems().indexOf(want) >= 0;
  if (shapeOp !== 'new') setShapeOp('new');
  setShape(has ? want : 'poly');
}

const shapeToolActs = { shape: () => _shapeToolPress(), shapes: (at, { from }) => _shapeListOpen(from) };
