'use strict';
// effectsTool.js — the Effects switch on the bar, the Room tool's twin. A press or E turns Effects mode on with
// the row's own Select in hand; another press, E, the bar's Select (unlit in the mode) or Esc with nothing picked
// turns it off (Fog, Select). While it is on it wears the blue tint, the options row stays up with every
// tool, a press on Brush or Room leaves the mode with that tool, and the row wears its magenta frame. It wears the
// current material's glyph in the bar's own grey; only the picker's rows are in colour. The shapes are the row's well (effectsRow.js).

const FX_SHAPE_ORDER = fxShapeOrder(s => !!PRESET_MIN[s]);   // tools.js; a shape with a size has a minimum (presetGeometry.js)

function effectsTool() {
  return kit.tool({ kind: 'labeled', name: 'btn-effects', icon: kit.effects.glyph(currentMaterial), label: t('Effects'), on: placeMode === 'effects', act: 'effects', does: { right: 'effectsList' },
    title: placeMode === 'effects' ? 'Effects (E) - click again to leave Effects' : 'Effects (E) - fire, acid, light and more on the map. Its options appear above' });
}
const effectsToolActs = {
  effects: () => effectsToolToggle(),
  // A right press opens the shape list, as the Room tool's does; outside the mode it enters it first.
  effectsList() {
    if (placeMode !== 'effects') effectsToolEnter();
    if (placeMode === 'effects') effectShapesOpen();
  },
};

// Picks `s` in Effects mode and arms it at the last size; the Polygon has no size and just takes the tool.
function effectsToolArm(s) {
  setShape(s);
  const p = presetForSize(s, effectsSize, presetMapMaxFt(s));
  if (p) setPreset(p);
  reportPaneTool();
}

// Arms the current material's remembered shape and size (toolPreset.js), clamped to the map; a shape it remembers
// drawn by hand is armed by hand.
function effectsToolArmMaterial() {
  const a = effectArmFor(currentMaterial);
  setShape(a.shape);
  if (a.size != null) setPreset(presetForSize(a.shape, a.size, presetMapMaxFt(a.shape)));
  reportPaneTool();
}

function effectsToolEnter() {
  if (isPlayer || worldMapOpen) return;
  setPlaceMode('effects');
  setShape('select');
  reportPaneTool();
}

function effectsToolLeave() {
  if (isPlayer || worldMapOpen) return;
  setShape('select');   // first: Select is in both modes, so leaving never swaps the Room tool's shape
  setPlaceMode('rooms');
  reportPaneTool();
}

function effectsToolToggle() {
  if (placeMode !== 'effects') effectsToolEnter();
  else effectsToolLeave();
}

// A material's colour in the picker's rows: its edge colour, and the light's own outline colour.
function effectsMaterialColor(m) { return 'var(--mark-' + (m === 'light' ? 'light' : kit.effects.tone(m)) + ')'; }
