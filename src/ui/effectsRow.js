'use strict';
// effectsRow.js — Effects mode's row: a well of its own Select and the shape in hand with its list, a divider, the material field, then
// the size field of the shape, with no divider between them. No Snap or Straight walls here. And the effect picker, which the material
// field and a picked effect's bar (effectPopup.js) both open: a "Find a material" field, tabs and their effects (effectPickerPlan.js).
// The size steps one grid square (5 ft) at a time, [ ] included, and stops at both ends.

function effectsRowParts() {
  const sized = effectsSizeKind();
  return [
    kit.toolGroup(kit.well({ name: 'fx-tools', tint: true, snug: true, act: 'fxTool', value: shape === 'select' ? 'select' : shape === effectsShape ? 'shape' : '', items: [
      { value: 'select', icon: 'select', title: 'Select (V)' },
      { value: 'shape', icon: shapeIcon(effectsShape), title: _fxShapeTitle(), list: { act: 'fxShapes', name: 'fx-shape-list', title: 'Shapes' } }] }), { name: 'fx-shapes' }),
    kit.sep({ v: true }),
    _fxMaterialField('mat-pick', effectPickable(currentMaterial) ? currentMaterial : 'fire', 'fxMaterials', name => name + ' - ' + t('click for every material')),
    sized && kit.toolGroup(_fxSizeField(sized), { name: 'fx-sizes' }),
  ];
}

// A press on the shape, like a pick in the picker, arms the picked effect's remembered shape and size (effectsTool.js).
const effectsRowActs = {
  fxTool(at) {
    kit.keysOff();
    if (at === 'shape' && shape !== effectsShape) { effectsToolArmMaterial(); return; }
    setShape('select');
    reportPaneTool();
  },
  fxShapes: () => effectShapesOpen(),
  fxMaterials: () => effectPickerOpen('mat-pick', 'context-row'),
  fxStep(at, { way, wheel }) {
    if (shape === 'select') effectsToolArm(effectsShape);
    stepPreset(way, wheel);
  },
  // A size picked or typed with Select in hand arms the row's shape at it, ready to place.
  fxTyped(at, { value }) {
    const kind = effectsSizeKind(), ft = _fxFeet(value), now = _fxSizeNow(kind);
    if (ft !== null && ft !== now) _fxSizeSet(kind, presetForSize(kind, ft, presetMapMaxFt(kind)));
    kit.set('fx-size-num', { value: _fxSizeNow(kind) });
  },
  fxSizes: (at, { from }) => {
    const kind = effectsSizeKind();
    effectSizesOpen(from, kind, _fxSizeNow(kind), size => _fxSizeSet(kind, size && { kind, ...size }), PRESET_HAS_HAND[kind] && shapeIcon(kind));
  },
};

// ─── The shape ────────────────────────────────────────────────────────────────

const _fxShapeName = s => t(s === 'rect' ? 'Square' : SHAPE_ROWS[s][0]);
function _fxShapeTitle() { const key = SHAPE_ROWS[effectsShape][1]; return _fxShapeName(effectsShape) + (key ? ' (' + key + ')' : ''); }

// The seven effect shapes and their keys, over the well: from its arrow, or a right click on the bar's Effects.
function effectShapesOpen() {
  const rows = FX_SHAPE_ORDER.map(s => ({ id: 'btn-' + s, label: _fxShapeName(s), key: SHAPE_ROWS[s][1], icon: shapeIcon(s) }));
  kit.toolList('fx-shapes', 'fx-shape-list', rows, 'btn-' + effectsShape, id => effectsToolArm(id.slice(4)));
}

// ─── The material ─────────────────────────────────────────────────────────────

// A material's name as the row and a picked effect's bar show it: the picked game system's name, else its `say` entry in the
// dictionary, else its label.
function effectsMaterialName(m) {
  const alt = fxSystemName(m, gameSystemNow());
  if (alt) return t(alt);
  const r = effectPickable(m), key = r.say || r.label, s = t(key);
  return s === key ? t(r.label) : s;
}

function _fxMaterialField(name, m, act, title) {
  const known = effectPickable(m), said = known ? effectsMaterialName(m) : '';
  return kit.pick({ name, icon: known && kit.icon(kit.effects.glyph(m)), value: said, own: true, title: title(said), listTitle: 'Every material', act });
}
const effectMaterialField = (name, m, act) => _fxMaterialField(name, m, act, () => 'Every material');

// ─── The effect picker ────────────────────────────────────────────────────────

let _fxFor = null;   // the picked effect the picker is open for: { material, whole: it is of several pieces, so it cannot turn into a light }

// An effect's name as the DM reads it: its dictionary entry, else the English name.
function _fxpName(e) { const s = t(e.say); return s === e.say ? e.name : s; }

// The open tab's effects, or with a query every tab's finds under their tab's name. A built effect picks; one not built yet is faint.
function _fxpCells(tab, query) {
  const picked = _fxFor ? _fxFor.material : currentMaterial;
  return fxPickerCells(tab, query, _fxpName, gameSystemNow()).map(({ kind, row, col, entry: e, tab: found }) => {
    if (kind === 'gap') return { row, gap: true };
    if (kind === 'head') return { row, head: t(FXP_TABS.find(x => x[0] === found)[1]) };
    const own = _fxpName(e), other = query && e.other && _fxpName(e.other);
    return { row, col, id: e.material || e.id, label: own,
      also: other !== own && other,   // while searching, an effect the other game system names differently shows that name after its own
      on: !!e.material && e.material === picked, soon: !e.material && 'Coming soon',
      icon: e.material ? kit.effects.glyph(e.material) : e.glyph, tone: e.material ? effectsMaterialColor(e.material) : e.color,
      off: e.material === 'light' && _fxFor && _fxFor.whole && 'An effect of several pieces cannot become a light' };
  });
}

const _fxPalette = kit.tilePicker('mat-pal', {
  names: { find: 'mat-find', tabs: 'mat-tabs', grid: 'mat-grid' }, find: 'Find a material',
  tabs: () => FXP_TABS.map(([value, label]) => ({ value, label: t(label) })), cells: _fxpCells,
  // From the row: the next effect's material, which arms its shape. From a picked effect's bar: that effect alone, Light included.
  pick(m) { if (_fxFor) setPickedMaterial(m); else { setMaterial(m); effectsToolArmMaterial(); } },
});
// `field` opens it, `over` is the bar it stands above; `picked`, the effect it is for, none for the row.
function effectPickerOpen(field, over, picked) {
  if (!_fxPalette.isOpen(field)) _fxFor = picked || null;
  _fxPalette.open(field, over, fxPickerTabOf(picked ? picked.material : currentMaterial));
}
function effectPickerShut(field) { if (_fxPalette.isOpen(field)) _fxPalette.shut(); }

// ─── The size ─────────────────────────────────────────────────────────────────

// The shape the size field speaks for: the one in hand, or with Select the well's shape, at the last size.
function effectsSizeKind() {
  if (placeMode !== 'effects') return null;
  const k = shape === 'select' ? effectsShape : shape;
  return EFFECT_PRESETS[k] ? k : null;
}

// The size in hand, with Select the last one; null while drawing by hand.
function _fxSizeNow(kind) {
  if (presetArmed && presetArmed.kind === kind) return presetArmed.s;
  return shape === 'select' ? presetForSize(kind, effectsSize, presetMapMaxFt(kind)).s : null;
}
function _fxSizeSet(kind, size) {
  if (shape !== kind) setShape(kind);
  setPreset(size);
  reportPaneTool();
}

const _fxSizeField = kind => effectSizeField({ name: 'fx-size-num', value: _fxSizeNow(kind), hand: shapeIcon(kind), step: 'fxStep', act: 'fxTyped', list: 'fxSizes',
  title: PRESET_HAS_HAND[kind] ? 'Size in feet - drag the arrows, type, or scroll; one step is one grid square. Below the smallest: draw it by hand' : EFFECT_SIZE_TIP });

const EFFECT_SIZE_TIP = 'Size in feet - drag the arrows, type, or scroll; one step is one grid square';
const effectSizeField = o => kit.sizeField({ title: EFFECT_SIZE_TIP, unit: t('ft'), listTitle: 'The usual sizes', ...o, value: o.value === null ? null : Number(o.value) });
// Feet as typed, or null where it is no number.
function _fxFeet(text) { const n = parseFloat(String(text).replace(',', '.')); return isFinite(n) ? n : null; }

// The usual sizes of `kind`, the largest first; `byHand`: the picture of its last row, none without. pick(size), null for by hand.
function effectSizesOpen(from, kind, now, pick, byHand) {
  const sizes = EFFECT_PRESETS[kind], rows = sizes.map(z => ({ id: String(z.s), label: presetSizeText(z.s, t, t.plural) })).reverse();
  if (byHand) rows.push({ id: 'hand', label: t('By hand'), icon: byHand });
  kit.toolList(from, from, rows, now === null ? 'hand' : String(now), id => pick(id === 'hand' ? null : sizes.find(z => String(z.s) === id)));
}
