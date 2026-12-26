'use strict';
// effectsRow.js — Effects mode's row: a well of its own Select and the shape button with its list, a divider, the
// material field (a button and its chevron on one grey field), then the size field of the shape, with no divider
// between them. No Snap or Straight walls here. The material field opens the effect picker: a "Find a material" field,
// three tabs and their effects (effectPickerPlan.js), the ones not built yet faint. The size field steps one grid square (5 ft) at a
// time: drag its arrows, type, scroll, or [ ]; it stops at both ends. Its chevron lists the sizes largest first, "By
// hand" last for the shapes that have it. A material's name and glyph are its record's (effectMaterials.js); a pick calls
// setMaterial (toolbar.js), or setPickedMaterial from a popup.

const SIZE_SCRUB_PX = 14;   // pointer travel for one step while scrubbing

function initEffectsRow() {
  const pal = document.createElement('div');
  pal.id = 'mat-pal';
  pal.hidden = true;
  pal.className = 'ui-menu tint';
  pal.innerHTML = '<input id="mat-find" class="ui-field" placeholder="' + t('Find a material') + '" spellcheck="false" autocomplete="off">' +
    '<div class="mt-tabs"><span class="ui-well" id="mat-tabs"></span></div><div id="mat-grid"></div>';
  document.getElementById('context-row').appendChild(pal);
  pal.querySelector('#mat-find').addEventListener('input', _renderPalette);
  pal.addEventListener('mousedown', e => e.stopPropagation());
  document.addEventListener('mousedown', e => { if (motionOpen(pal) && !e.target.closest('#mat-pick, #fxp-mat')) materialPaletteClose(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && motionOpen(pal)) { materialPaletteClose(); e.stopImmediatePropagation(); }
  }, true);
  _buildShapeWell();
  refreshMaterialButton();
}

// The well: the row's own Select, then one button wearing the effect shape in hand with the Room button's arrow,
// whose list holds all seven shapes and their keys. A click on the shape, like a pick in the palette, arms the picked
// effect's remembered shape and size (effectsTool.js).
function _buildShapeWell() {
  const box = document.getElementById('fx-shapes');
  if (!box) return;
  box.innerHTML = '<span class="fx-track ui-well tint"><button type="button" class="ui-well-item" data-fxshape="select" title="' + t('Select (V)') + '">' +
    document.getElementById('btn-select').querySelector('svg').outerHTML + '</button>' +
    '<button type="button" class="ui-well-item fx-shape"></button>' +
    '<button type="button" class="ui-tool chev fx-chev" title="' + t('Shapes') + '">' + uiIcon('chev', 12) + '</button></span>';
  box.querySelector('[data-fxshape="select"]').onclick = e => { e.currentTarget.blur(); setShape('select'); reportPaneTool(); };
  const shapeBtn = box.querySelector('.fx-shape');
  shapeBtn.onclick = e => { e.currentTarget.blur(); effectsToolArmMaterial(); };
  shapeBtn.oncontextmenu = e => { e.preventDefault(); openFxShapeList(); };
  box.querySelector('.fx-chev').onclick = e => {
    e.stopPropagation();
    if (_tbOpen === 'fxshape') _tbCloseList(); else openFxShapeList();
  };
  refreshFxShapeWell();
}

// The seven effect shapes and their keys, over the well: its arrow, a right-click on its shape or on the bar's Effects.
function openFxShapeList() {
  const box = document.getElementById('fx-shapes');
  if (!box || !box.querySelector('.fx-chev')) return;
  const rows = FX_SHAPE_ORDER.map(s => ['btn-' + s, _fxShapeName(s), SHAPE_ROWS[s][1], false,
    document.getElementById('btn-' + s).querySelector('svg').outerHTML]);
  openBarList('fxshape', box, box.querySelector('.fx-chev'), rows, 'btn-' + effectsShape, id => effectsToolArm(id.slice(4)));
}

function _fxShapeName(s) { return t(s === 'rect' ? 'Square' : SHAPE_ROWS[s][0]); }

let _fxWorn = '';   // the shape the well's button last wore
function refreshFxShapeWell() {
  const box = document.getElementById('fx-shapes');
  const btn = box && box.querySelector('.fx-shape');
  if (!btn) return;
  const fx = placeMode === 'effects';
  box.querySelector('[data-fxshape="select"]').classList.toggle('active', fx && shape === 'select');
  btn.classList.toggle('active', fx && shape === effectsShape);
  if (_fxWorn === effectsShape) return;
  _fxWorn = effectsShape;
  btn.dataset.fxshape = effectsShape;
  const key = SHAPE_ROWS[effectsShape][1];
  btn.title = _fxShapeName(effectsShape) + (key ? ' (' + key + ')' : '');
  btn.innerHTML = document.getElementById('btn-' + effectsShape).querySelector('svg').outerHTML;
}

// A material's name as the row and a popup show it: the picked game system's name, else its `say` entry in the
// dictionary, else its label.
function effectsMaterialName(m) {
  const alt = fxSystemName(m, gameSystemNow());
  if (alt) return t(alt);
  const r = effectPickable(m), key = r.say || r.label, s = t(key);
  return s === key ? t(r.label) : s;
}

function refreshMaterialButton() {
  const box = document.getElementById('mat-pick');
  if (!box) return;
  const m = effectPickable(currentMaterial) ? currentMaterial : 'fire', name = effectsMaterialName(m);
  box.className = 'ui-field pick';
  box.innerHTML = '<button type="button" class="ui-field-value mt-btn" title="' + name + ' - ' + t('click for every material') + '">' + effectGlyph(m) + '<span></span></button>' +
    '<button type="button" class="ui-tool chev mt-chev" title="' + t('Every material') + '">' + uiIcon('chev', 12) + '</button>';
  box.querySelector('.mt-btn span').textContent = name;
  box.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); toggleMaterialPalette(); });
}

// The picker opens above whichever field asked: the row's, or a picked effect's or light's popup (`host`,
// effectPopup.js), which marks that shape's material, `on`, and sets that shape alone, Light included.
// `noLight` greys Light: an effect of several pieces cannot turn into one.
function materialPaletteClose() {
  const pal = document.getElementById('mat-pal');
  motionHide(pal, 'menu', { done: () => { pal.hidden = true; } });
}

let _matTab = 'damage';   // the tab shown while the find field is empty
function toggleMaterialPalette(host, on, noLight) {
  const pal = document.getElementById('mat-pal');
  const to = host || document.getElementById('context-row');
  if (motionOpen(pal) && pal.parentNode === to) { materialPaletteClose(); return; }
  motionSettle(pal);
  to.appendChild(pal);
  pal.dataset.picked = host ? '1' : '';
  pal.dataset.on = on || '';
  pal.dataset.nolight = noLight ? '1' : '';
  pal.hidden = false;
  const find = pal.querySelector('#mat-find');
  find.value = '';
  _fitPalette(pal);
  _matTab = fxPickerTabOf(on || currentMaterial);
  _renderPalette();
  // Above its field's row, below it when there is no room, kept off the open pane and clear of the bars at the bottom,
  // which stand over it.
  placeSurface(pal, to, { side: 'above', gap: 10 * (pal.currentCSSZoom || 1),
    view: () => ({ left: 0, top: 0, right: innerWidth - dockMapInset(), bottom: placeFloor() }) });
  motionShow(pal, 'menu', { from: to.querySelector('#fxp-mat, #mat-pick') });
  find.focus();
}

// One width and one height on every tab, the widest and the tallest, so switching tabs moves nothing.
function _fitPalette(pal) {
  pal.style.width = ''; pal.style.height = '';
  let w = 0, h = 0;
  for (const [tab] of FXP_TABS) {
    _matTab = tab;
    _renderPalette();
    w = Math.max(w, pal.offsetWidth); h = Math.max(h, pal.offsetHeight);
  }
  pal.style.width = w + 'px'; pal.style.height = h + 'px';
}

// An effect's name as the DM reads it: its dictionary entry, else the English name.
function _fxpName(e) { const s = t(e.say); return s === e.say ? e.name : s; }

// The tabs, then the open tab's effects in two columns, or with a query every tab's hits under their tab's name and
// no tab picked. A built effect picks; one not built yet is faint and does nothing.
function _renderPalette() {
  const pal = document.getElementById('mat-pal');
  const find = pal.querySelector('#mat-find');
  const q = find.value.trim();
  const tabs = pal.querySelector('#mat-tabs');
  tabs.innerHTML = FXP_TABS.map(([id, label]) => uiWellItemHtml({ label: t(label), on: !q && id === _matTab, attrs: { 'data-tab': id } })).join('');
  tabs.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { _matTab = b.dataset.tab; find.value = ''; _renderPalette(); find.focus(); });
  const grid = pal.querySelector('#mat-grid');
  grid.innerHTML = '';
  const picked = pal.dataset.on || currentMaterial;
  for (const c of fxPickerCells(_matTab, q, _fxpName, gameSystemNow())) {
    let el;
    if (c.kind === 'row') {
      const e = c.entry;
      el = uiMenuRow({ label: _fxpName(e), noI18n: true, on: !!e.material && e.material === picked, cls: 'mt-tile' + (e.material ? '' : ' off'),
        attrs: e.material ? { 'data-material': e.material } : { 'data-fx': e.id, title: t('Coming soon') },
        icon: '<span class="ui-ic" style="--c:' + (e.material ? effectsMaterialColor(e.material) : e.color) + '">' +
          (e.material ? effectGlyph(e.material) : e.glyph) + '</span>' });
      // While searching, an effect the other game system names differently shows that name after its own.
      if (q && e.other && _fxpName(e.other) !== _fxpName(e)) {
        const alt = document.createElement('span');
        alt.className = 'mt-alt';
        alt.textContent = _fxpName(e.other);
        el.querySelector('.nm').append(' ', alt);
      }
      if (e.material === 'light' && pal.dataset.nolight) uiDisable(el, 'An effect of several pieces cannot become a light');
      else if (e.material) {
        el.onclick = () => {
          if (pal.dataset.picked) setPickedMaterial(e.material);
          else { setMaterial(e.material); effectsToolArmMaterial(); }
          materialPaletteClose();
        };
      }
      el.style.gridColumn = String(c.col);
    } else {
      el = document.createElement('div');
      el.className = c.kind === 'gap' ? 'mt-gap' : 'ui-stitle row mt-head';
      if (c.kind === 'head') el.append(Object.assign(document.createElement('span'), { textContent: t(FXP_TABS.find(x => x[0] === c.tab)[1]) }));
    }
    el.style.gridRow = String(c.row);
    grid.appendChild(el);
  }
  if (q && !grid.firstChild) {
    const none = document.createElement('div');
    none.className = 'ui-empty mt-none';
    none.textContent = t('No material called "{q}"', { q });
    grid.appendChild(none);
  }
}

// ─── The size field ───────────────────────────────────────────────────────────

// The shape the size field speaks for: the one in hand, or with Select the well's shape, at the last size.
function effectsSizeKind() {
  if (placeMode !== 'effects') return null;
  const k = shape === 'select' ? effectsShape : shape;
  return EFFECT_PRESETS[k] ? k : null;
}
function _sizeList() { const k = effectsSizeKind(); return k ? EFFECT_PRESETS[k] : null; }

// A size picked with Select in hand arms the well's shape at it, ready to place.
function _sizeSet(z) {
  const kind = effectsSizeKind();
  if (shape !== kind) setShape(kind);
  setPreset(z ? { kind, ...z } : null);
  reportPaneTool();
}
function _sizeStep(dir, stayArmed) {
  if (shape === 'select') effectsToolArm(effectsShape);
  stepPreset(dir, stayArmed);
}

// Built once per shape, then only updated, so a scrub or a typed number keeps its element.
function refreshPresetRow() {
  const row = document.getElementById('ctx-presets');
  if (!row) return;
  const list = _sizeList();
  if (!list) { row.innerHTML = ''; row.dataset.kind = ''; return; }
  const kind = effectsSizeKind();
  if (row.dataset.kind !== kind) _buildSizeField(row, kind);
  const field = row.querySelector('.sz-field');
  const armed = presetArmed && presetArmed.kind === kind ? presetArmed : shape === 'select' ? presetForSize(kind, effectsSize, presetMapMaxFt(kind)) : null;
  field.classList.toggle('hand', !armed);
  if (armed) {
    const input = field.querySelector('.sz-in');
    if (document.activeElement !== input) input.value = armed.s;
  }
}

function _buildSizeField(row, kind) {
  row.dataset.kind = kind;
  const hasHand = !!PRESET_HAS_HAND[kind];
  const hand = document.getElementById('btn-' + kind).innerHTML;
  row.innerHTML = '<span id="fx-sizes"><span class="ui-field sz-field" title="' + t(hasHand
      ? 'Size in feet - drag the arrows, type, or scroll; one step is one grid square. Below the smallest: draw it by hand'
      : 'Size in feet - drag the arrows, type, or scroll; one step is one grid square') + '">' +
    '<span class="sz-scrub">' + uiIcon('scrub', 14) + '</span>' +
    '<span class="sz-handv">' + hand + '</span>' +
    '<input class="sz-in" spellcheck="false" autocomplete="off"><span class="ui-unit sz-unit">ft</span>' +
    '<button type="button" class="ui-tool chev sz-chev" title="' + t('The usual sizes') + '">' + uiIcon('chev', 12) + '</button></span></span>';
  const field = row.querySelector('.sz-field');
  const input = field.querySelector('.sz-in');
  input.onchange = () => _typeSize(input);
  input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
  const wheelSt = wheelState();
  let wheelAcc = 0;
  field.onwheel = e => {
    e.preventDefault();
    const r = wheelSteps(classifyWheel(e, wheelSt, e.timeStamp), e.deltaY, wheelAcc);
    wheelAcc = r.acc;
    for (let i = 0; i < Math.abs(r.steps); i++) _sizeStep(r.steps > 0 ? 1 : -1, true);
  };
  field.querySelector('.sz-scrub').onmousedown = e => {
    e.preventDefault();
    let x0 = e.clientX;
    const move = ev => {
      if (Math.abs(ev.clientX - x0) < SIZE_SCRUB_PX) return;
      _sizeStep(ev.clientX > x0 ? 1 : -1);
      x0 = ev.clientX;
    };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  };
  const chev = field.querySelector('.sz-chev');
  chev.onclick = e => {
    e.stopPropagation();
    if (_tbOpen === 'sizes') { _tbCloseList(); return; }
    _openSizeList(chev, hasHand, hand);
  };
}

// A typed size lands on the nearest grid square between the smallest and the largest the map holds.
function _typeSize(input) {
  const kind = effectsSizeKind();
  const n = parseFloat(String(input.value).replace(',', '.'));
  if (!kind || !isFinite(n)) { refreshPresetRow(); return; }
  _sizeSet(presetForSize(kind, n, presetMapMaxFt(kind)));
}

function _openSizeList(chev, hasHand, handGlyph) {
  const list = _sizeList();
  if (!list) return;
  const kind = effectsSizeKind();
  const cur = presetArmed && presetArmed.kind === kind ? String(presetArmed.s) : shape === 'select' ? String(presetForSize(kind, effectsSize, presetMapMaxFt(kind)).s) : 'hand';
  const rows = list.slice().reverse().map(z => [String(z.s), presetSizeText(z.s, t, t.plural), '', false, '']);
  if (hasHand) rows.push(['hand', t('By hand'), '', false, handGlyph]);
  openBarList('sizes', chev, chev, rows, cur, id => _sizeSet(id === 'hand' ? null : list.find(z => String(z.s) === id)));
}
