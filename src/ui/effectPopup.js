'use strict';
// effectPopup.js — a picked effect's or light's own controls, on the map just over it, as a room's clouds and
// door are (roomSwitcher.js): its material field and its size field. The material opens the row's picker over
// this bar and sets that shape alone through setPickedMaterial, Light moving it between the two lists. Size resizes
// a placed effect at its own origin (presetGeometry.js's presetResized), one undo step a change. One drawn,
// reshaped or combined by hand reads "By hand" and its size is greyed. In two maps each column shows its own, and the
// DM window, which holds no map then, none. doRender calls refreshEffectPopup.

let _fxpBar = null;
let _fxpKey = '';   // what it was last drawn for; doRender runs this every dirty frame

function initEffectPopup() {
  _fxpBar = kit.shapeBar('fx-pop', { show: _fxpShow, acts: {
    materials() { const rec = _fxpRec(); if (rec) effectPickerOpen('fxp-mat', 'fx-pop', { material: _fxpMaterial(rec), whole: _fxpPieces(rec) }); },
    step: (at, { way }) => _fxpStep(way),
    typed(at, { value }) {
      const p = _fxpPreset(_fxpRec()), ft = _fxFeet(value);
      if (p && ft !== null) _fxpResize(presetClampSize(p.kind, ft, _fxpMaxFt(p)));
      const now = _fxpPreset(_fxpRec());
      if (now) kit.set('fxp-size-num', { value: Number(now.s) });
    },
    sizes(at, { from }) { const p = _fxpPreset(_fxpRec()); if (p) effectSizesOpen(from, p.kind, p.s, size => _fxpResize(size.s)); },
  } });
}

function _fxpShow() {
  const rec = _fxpRec(), p = _fxpPreset(rec);
  return rec ? [
    effectMaterialField('fxp-mat', _fxpMaterial(rec), 'materials'),
    kit.toolGroup(effectSizeField({ name: 'fxp-size-num', value: p ? p.s : null, hand: t('By hand'), off: !p && 'Drawn or reshaped by hand, so it has no size to change', step: 'step', act: 'typed', list: 'sizes' }), { name: 'fxp-size' }),
  ] : [];
}

const _fxpMaterial = rec => (rec.light ? 'light' : String(rec.material));

// The picked effect or light the bar is for, while Select is in hand in Effects mode, as roomSwitcher.js's _rfRoom.
function _fxpRec() {
  if (isPlayer || worldMapOpen || gridCalArmed || placeMode !== 'effects') return null;
  if (panesActive && !isPane) return null;
  if (shape !== 'select' || selectedPolygonId == null || pickedExtras().length) return null;
  return findActiveShape();
}

// True when the effect has more than one piece: it has no placed size, so it reads By hand.
function _fxpPieces(rec) { return !!rec && !rec.light && piecesOf(activeShapeList(), rec).length > 1; }

function _fxpPreset(rec) { return !rec || _fxpPieces(rec) ? null : effectPresetOf(rec); }

// The largest size that fits the map, at the effect's own scale.
function _fxpMaxFt(p) { return presetMaxFt(p.kind, mapWidth, mapHeight, p.pxPerFt); }

function _fxpStep(way) {
  const p = _fxpPreset(_fxpRec());
  if (p) _fxpResize(stepPresetSize(p.kind, p.s, way, false, _fxpMaxFt(p)));
}

// [ and ] resize the picked effect; false with none, or one with no size.
function effectPopupStep(way) {
  if (!_fxpPreset(_fxpRec())) return false;
  _fxpStep(way);
  return true;
}

// One undo step: the outline rebuilt at size `s`, its corners' rounding kept (the count does not change).
function _fxpResize(s) {
  const rec = _fxpRec(), out = rec && _fxpPreset(rec) && presetResized(rec, s);
  if (!out || out.preset.s === Number(rec.preset.s)) return;
  pushUndo();
  rec.vertices = out.vertices;
  setShapeHoles(rec, out.holes);
  rec.preset = out.preset;
  shapeListChanged('effects');
  persistShapeEdit();
  scheduleRender();
  drawCursor(lastScreenX, lastScreenY);
}

// A drag of the effect puts it away until the drop; a deselect sends it back into the effect.
function refreshEffectPopup() {
  if (!_fxpBar) return;
  const rec = _fxpRec();
  if (!rec || selectDragging()) {
    _fxpKey = '';
    effectPickerShut('fxp-mat');
    if (rec || worldMapOpen) _fxpBar.away(); else _fxpBar.shut();
    return;
  }
  const at = shapeClientBox(rec), p = _fxpPreset(rec), { width, height } = kit.size();
  const key = [rec.id, _fxpMaterial(rec), p ? p.s : 'hand', at.left, at.top, at.width, at.height, width, height, kit.mapInset(), gameSystemNow()].join('|');
  if (key === _fxpKey && _fxpBar.isOpen()) return;
  _fxpKey = key;
  _fxpBar.stand(at);
}
