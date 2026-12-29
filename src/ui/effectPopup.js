'use strict';
// effectPopup.js — a picked effect's or light's own controls, on the map just above it, as a room's clouds and
// door are (roomSwitcher.js): its material field and its size field (sizeField.js). The material opens the row's palette over
// this popup and sets that shape alone through setPickedMaterial, Light moving it between the two lists. Size resizes
// a placed effect at its own origin (presetGeometry.js's presetResized), one undo step a change. One drawn,
// reshaped or combined by hand reads "By hand" and its size is greyed. In two maps each column shows its own, and the
// DM window, which holds no map then, none. doRender calls refreshEffectPopup.

function initEffectPopup() {
  const el = document.getElementById('fx-pop');
  if (!el) return;
  el.innerHTML = uiPickHtml({ id: 'fxp-mat', cls: 'mt-btn', html: '<span class="ui-ic fxp-glyph"></span><span class="fxp-name"></span>', chevTitle: t('Every material') }) +
    '<span id="fxp-size"></span>';
  el.addEventListener('mousedown', e => e.stopPropagation());
  el.querySelectorAll('#fxp-mat button').forEach(b => b.onclick = e => {
    e.stopPropagation();
    const rec = _fxpRec();
    if (rec) toggleMaterialPalette(el, rec.light ? 'light' : rec.material, _fxpPieces(rec));
  });
  sizeField(el.querySelector('#fxp-size'), {
    hand: t('By hand'), step: _fxpStep, pick: z => _fxpResize(z.s),
    typed: ft => {
      const p = _fxpPreset(_fxpRec());
      if (p && isFinite(ft)) _fxpResize(presetClampSize(p.kind, ft, _fxpMaxFt(p))); else { _fxpKey = ''; refreshEffectPopup(); }
    },
    sizes: () => { const p = _fxpPreset(_fxpRec()); return p && { list: EFFECT_PRESETS[p.kind], now: p.s }; },
  });
}

// The picked effect or light the popup is for, while Select is in hand in Effects mode, as roomSwitcher.js's _rfRoom.
function _fxpRec() {
  if (isPlayer || worldMapOpen || gridCalArmed || placeMode !== 'effects') return null;
  if (panesActive && !isPane) return null;
  if (shape !== 'select' || selectedPolygonId == null || pickedExtras().length) return null;
  return findActiveShape();
}

// True when the effect has more than one piece: it has no placed size, so it reads By hand.
function _fxpPieces(rec) { return !!rec && !rec.light && piecesOf(activeShapeList(), rec).length > 1; }

function _fxpPreset(rec) { return _fxpPieces(rec) ? null : effectPresetOf(rec); }

// The largest size that fits the map, at the effect's own scale.
function _fxpMaxFt(p) { return presetMaxFt(p.kind, mapWidth, mapHeight, p.pxPerFt); }

function _fxpStep(dir) {
  const p = _fxpPreset(_fxpRec());
  if (p) _fxpResize(stepPresetSize(p.kind, p.s, dir, false, _fxpMaxFt(p)));
}

// [ and ] resize the picked effect; false with none, or one with no size.
function effectPopupStep(dir) {
  if (!_fxpPreset(_fxpRec())) return false;
  _fxpStep(dir);
  return true;
}

// One undo step: the outline rebuilt at size `s`, its corners' rounding kept (the count does not change).
function _fxpResize(s) {
  const rec = _fxpRec(), out = rec && _fxpPreset(rec) && presetResized(rec, s);
  if (!out || out.preset.s === Number(rec.preset.s)) { _fxpKey = ''; refreshEffectPopup(); return; }
  pushUndo();
  rec.vertices = out.vertices;
  setShapeHoles(rec, out.holes);
  rec.preset = out.preset;
  shapeListChanged('effects');
  persistShapeEdit();
  scheduleRender();
  drawCursor(lastScreenX, lastScreenY);
}

// A drag of the effect puts it away until the drop.
let _fxpKey = '';
let _fxpAt = null;   // the effect's box it was last placed over: it grows from there and goes back into it
function refreshEffectPopup() {
  const el = document.getElementById('fx-pop');
  if (!el) return;
  const rec = _fxpRec();
  if (!rec || selectDragging()) {
    _fxpKey = '';
    const pal = document.getElementById('mat-pal');
    if (pal && pal.parentNode === el) { materialPaletteClose(); motionSettle(pal); }
    // A drag puts it away at once; a deselect sends it back into the effect.
    if (rec) { motionSettle(el); el.style.display = 'none'; } else motionHide(el, 'popup', { from: _fxpAt, done: () => { el.style.display = 'none'; } });
    return;
  }
  const at = shapeClientBox(rec), p = _fxpPreset(rec), mat = rec.light ? 'light' : String(rec.material);
  const key = [rec.id, mat, p ? p.s : 'hand', at.left, at.top, at.width, at.height, innerWidth, innerHeight, dockMapInset(), gameSystemNow()].join('|');
  if (key === _fxpKey && motionOpen(el)) return;
  _fxpKey = key;
  const was = motionOpen(el);
  _fxpAt = at;
  const m = effectPickable(mat);
  const btn = el.querySelector('#fxp-mat .mt-btn');
  btn.querySelector('.fxp-glyph').innerHTML = m ? effectGlyph(mat) : '';
  btn.querySelector('.fxp-name').textContent = m ? effectsMaterialName(mat) : '';
  btn.title = t('Every material');
  const field = el.querySelector('.sz-field');
  field.classList.toggle('off', !p);
  field.title = t('Size in feet - drag the arrows, type, or scroll; one step is one grid square');
  uiDisable(field, !p && 'Drawn or reshaped by hand, so it has no size to change');
  const input = field.querySelector('input');
  input.readOnly = !p;
  input.tabIndex = p ? 0 : -1;
  sizeFieldShow(field, p && p.s);
  el.style.display = 'flex';
  placeOverShape(el, at);
  if (!was) motionShow(el, 'popup', { from: _fxpAt });
}
