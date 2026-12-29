'use strict';
// effectsTool.js — the Effects switch on the bar, the Room button's twin. A click or E turns Effects mode on with
// the row's own Select in hand; another click, E, the bar's Select (unlit in the mode) or Esc with nothing picked
// turns it off (Fog, Select). While it is on the button wears the blue tint, the options row stays up with every
// tool, a press on Brush or Room leaves the mode with that tool, and the row wears its magenta frame (modeFrame.js). The button wears the
// current material's glyph in the bar's own grey; only the picker's rows are in colour. The shapes are the row's well (effectsRow.js).

const FX_SHAPE_ORDER = fxShapeOrder(s => !!PRESET_MIN[s]);   // tools.js; a shape with a size has a minimum (presetGeometry.js)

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
  setShape('select');   // first: Select is in both modes, so leaving never swaps the Room button's shape
  setPlaceMode('rooms');
  reportPaneTool();
}

function effectsToolToggle() {
  if (placeMode !== 'effects') effectsToolEnter();
  else effectsToolLeave();
}

// A material's colour in the picker's rows: its edge colour, and the light's own outline colour.
function effectsMaterialColor(m) { return m === 'light' ? LIGHT_RGB : effectEdgeColor(m); }

function refreshEffectsTool() {
  const fx = placeMode === 'effects';
  const btn = document.getElementById('btn-effects');
  if (!btn) return;
  btn.classList.toggle('on', fx);
  btn.title = t(!fx ? 'Effects (E) - fire, acid, light and more on the map. Its options appear above'
    : 'Effects (E) - click again to leave Effects');
  // The row's Select is the one lit in the mode; the bar's leaves it.
  const sel = document.getElementById('btn-select');
  if (sel) {
    sel.classList.toggle('active', !fx && shape === 'select');
    sel.title = t(fx ? 'Select - leave Effects' : 'Select (V)');
  }
  const label = btn.querySelector('.tb-shape-label');
  if (label) label.textContent = t('Effects');
  const glyph = btn.querySelector('.tb-shape-glyph');
  if (glyph) glyph.innerHTML = effectGlyph(currentMaterial);
  refreshFxShapeWell();
}

function initEffectsTool() {
  const btn = document.getElementById('btn-effects');
  btn.onclick = effectsToolToggle;
  // A right-click opens the shape list, as the Room button's does; outside the mode it enters it first.
  btn.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (placeMode !== 'effects') effectsToolEnter();
    if (placeMode === 'effects') openFxShapeList();
  });
  refreshEffectsTool();
}
