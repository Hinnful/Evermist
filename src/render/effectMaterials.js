'use strict';
// effectMaterials.js — what an effect is made of: its one colour, its place in the picker, its glyph, and the look it draws.
// `kind: 'template'` draws with the effect template (effectTemplate.js) from its `base` with the `steps` it lists, each
// setting named by its uniform without the u; `layer` names a special layer over it; a last `live` step is the living
// edge. Web and Area are kinds of their own, Area reading `tint`.
// A flame adds its warmth (0 ember, 1 white-hot), its border's six-stop ramp (coolest first; the hottest two mixed under
// `warm`) and `look`, its flame's amounts. ⚠ EVERY NUMBER HERE IS A LOOK THE DM PICKED on the boards each record names;
// change one only on a fresh look call. A stored effect keeps only its material's name, so a previous release reads
// every map unchanged. `edge` (= `grid`) is its one colour everywhere; `aka` its old names, for Claude's tools.

// A material's line glyph: its ink in a 24 box, the box moved by `at` ("x y") so the ink sits on the middle.
function _fxGlyph(at, ink) {
  return '<svg class="fx-glyph" width="17" height="17" viewBox="' + at + ' 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">' + ink + '</svg>';
}

// Settings the template records share (effectTemplate.js reads them as uniforms).
function _fxDir(x, y, z) { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }
// A surface's relief: its height and two neighbours `step` lab px across and down, for its lighting.
function _fxRelief(step) { return [{ Mul: 1, T: 1 }, { Mul: 1, T: 1, Off: [step, 0] }, { Mul: 1, T: 1, Off: [0, step] }]; }
// Light shafts slanting along (x, y): the pattern stretched across them.
function _fxShaft(x, y) { const l = Math.hypot(x, y), sx = x / l, sy = y / l; return [0.035 * sy, 0.006 * sx, -0.035 * sx, 0.006 * sy]; }
// The Rolling edge every cloud takes: slow waves driven by the cloud's own body noise.
function _fxRoll() { return { EdgeAmp: 22, EdgeFit: [60, 0.1], EdgeF: 0.02, EdgeCloud: 1, EdgeSet: 1 }; }
// A colour aired out toward grey and lifted, as Poison's gas.
function _fxAir(c, k) { const l = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, g = [0.92, 1.05, 0.9];
  return c.map((v, i) => (v + (l * g[i] - v) * 0.25 * k) * (1 + 0.15 * k)); }
// The effect's light, shadow or stain on the floor past the line (effectFit.js): its colour and strength, each tuned on
// the size check so the effect never reads bigger than its outline (BACKLOG 351).
function _fxPast(c, a, o) { return Object.assign({ PastC: c, PastA: a, PastR: 0.8, PastN: 0, PastV: 0.15, PastFl: 0.6, PastSpd: 1 }, o); }

// The flame step, with the flame's own hash, so Fire keeps its noise.
const _FX_FLAME = { flame: { HashK: [0.1031, 0.1030, 0.0973] } };
// The light from upper left that the reliefs take.
const _FX_L1 = _fxDir(Math.cos(2.3), Math.sin(2.3), 0.9);
// The clouds' shared base, round 1's slow smoke cloud (item-294-dmg1); a type gives its body colours and its own detail.
function _fxCloud(body, extra) {
  return { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'cloud', tab: 'air', steps: Object.assign({
    shape: { Out: 30, Tmul: 1, SwRef: 40, M: [2, -7, 1], LitLin: -3.2 },
    samples: [{ P: 1, F: 1, Mul: 1, T: 1 }, { P: 1, F: 1, Mul: 1, T: 1, Off: [14, 0] }, { P: 1, F: 1, Mul: 1, T: 1, Off: [0, 14] }],
    fields: [{ F: 0.0075, Dq: 0.03, S1: 1.2, B1: [0, 0.025], A2: [5.2, 0], B2: [0, -0.025], A: 1.3, Set1: 1, Set2: 1 }],
    edge: _fxRoll(),
    body: Object.assign({ Ce1: [0.3, 0.62], Cs1: [0, 0, 1], Ce2: [0, 0.6, 0.7], Ce3: 0.45 }, body),
  }, extra) };
}

// Lightning's blue and its white-hot core, the fight table's lightning colour lifted (item-294-dmg2).
const _FX_LB = [0.36, 0.61, 1], _FX_LW = [0.86, 0.93, 1];
// A bolt step: thin blue-white bolts at full strength, each record its count, timing, reach and mode.
function _fxBolt(o) { return Object.assign({ BoltA: 1, BoltW: 0.6, BoltGlow: 34, BoltVis: 1, BoltC: _FX_LB, BoltCore: [0.96, 0.98, 1] }, o); }
// The storm clouds' shared body: faster, finer billows than _fxCloud's (item-294-dmg2 round 4).
const _FX_STORM_SHAPE = { Out: 30, Tmul: 1.9, SwRef: 40, M: [2, -7, 1], LitLin: -3.7 };
const _FX_STORM_FIELDS = [{ F: 0.0102, Dq: 0.05, S1: 1.3, B1: [0, 0.04], A2: [5.2, 0], B2: [0, -0.04], A: 1.5, Set1: 1, Set2: 1 }];
const _FX_STORM = { Cc0: [0.05, 0.07, 0.13], Cc1: [0.17, 0.22, 0.34], Cc2: [0.5, 0.58, 0.75], Cc3: [0.03, 0.04, 0.08], CA: [0.9, 0.9, 0] };

// Thunder's violet and Acid's yellow, #b089f2 and #ffe01a (item-294-dmg3).
const _FX_TV = [0.655, 0.482, 0.941], _FX_AY = [1, 0.88, 0.1];

// A weapon effect's floor (item-294-dmg5): a faint relief over the map, a crisp rim in the effect's colour `edge` over a
// dark band, a soft stain past the line; its figures are its base's own `weapon` step (effectWeapon.js, effectBlades.js).
function _fxWeapon(base, edge, fill, fill2, fa, past, out, weapon) {
  const rim = [1, 3, 5].map(i => parseInt(edge.slice(i, i + 2), 16) / 255);
  return { kind: 'template', arm: { shape: 'circle', size: 20 }, base, tab: 'ground', edge, grid: edge, steps: {
    shape: { Out: out, Tmul: 1, M: [0.6, -0.6, 0], OffA: 8, RelF: 0.035, NrmS: 26, LDir: _FX_L1 },
    samples: _fxRelief(1),
    edge: { EdgeAmp: 5, EdgeFit: [30, 0.15], EdgeF: 0.05, EdgeO: [7, 7] },
    fill: { FillA: fa, FillC: fill, FillC2: fill2, FillE: [0.3, 0.7] },
    light: { ShC: [0.02, 0.02, 0.02], ShA0: 0.05, ShA1: 0.3, ShE: [0.93, 0.7], HiC: [0.9, 0.88, 0.84], HiE: [0.95, 1], HiA: 0.25 },
    past: _fxPast(past, 0.28, { PastN: 0.5, PastR: 0.55, PastFl: 0.2 }),
    rim: { RimSe: 1, RimDC: [0.02, 0.02, 0.025], RimDO: 1.6, RimDW: 1.8, RimDA: 0.85, RimC: rim, RimO: 0, RimW: 0.8, RimA: 1 },
    weapon,
  } };
}

// The record is all a new effect needs, with its name in ru.js: `label` is its name wherever the DM reads it, `glyph` its
// line icon in the picker, the row, its popup and the bar; `say` its name's dictionary key when `label` means something
// else there; `tab` where it sits (ground, air or marks), which with its `damage` type picks its tab in the picker, where it
// fills its type's row or, with none, sits at `at` among the tab's other effects (effectPickerPlan.js).
// `arm`: the shape and size in feet a pick arms until the DM places the material otherwise (effectArmPlan.js).
const EFFECT_MATERIALS = {
  fire: {
    // The flames over a scorched body, the still rim on its dark band every ground effect wears and its rising sparks under
    // them (item-294-dmg1 round 13, Ж1).
    kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'flame', label: 'Fire', tab: 'ground', damage: 'fire', glyph: _fxGlyph('0 0', '<path d="M12 3.15c0.6 2.9 2.4 4.6 3.8 6.4 1.3 1.6 2.2 3.2 2.2 5.3a6 6 0 0 1-12 0c0-2.3 1.2-3.9 2.4-5.2 0.3 1.5 1 2.5 2.1 3-0.5-3.3 0.4-6.6 1.5-9.5z"/><path d="M12 13.15c1 1.2 2.3 2.3 2.3 3.9a2.3 2.3 0 0 1-4.6 0c0-1.5 1-2.5 2.3-3.9z"/>'), warm: 0.30, grid: '#ff8a3d', edge: '#ff8a3d',
    steps: Object.assign({
      shape: { Tmul: 1, M: [0.7, -0.7, 0], RelF: 0.04, NrmS: 20, LDir: _FX_L1 },
      edge: { EdgeAmp: 4, EdgeFit: [30, 0.15], EdgeF: 0.05, EdgeO: [7, 7] },
      fill: { FillA: 0.4, FillC: [0.09, 0.04, 0.025], FillC2: [0.2, 0.08, 0.03], FillE: [0.3, 0.75] },
      light: { ShC: [0, 0, 0], ShA1: 0.3, ShE: [0.9, 0.6], HiC: [0.5, 0.25, 0.1], HiE: [0.95, 1], HiA: 0.25 },
      soot: { PgM: [0.03, 0, 0, 0.03], PgO: [5, 5], PgC1: [0.02, 0.015, 0.01], PgE1: [0.55, 0.7], PgA1: 0.45 },
      rim: { RimSe: 1, RimDC: [0.03, 0.01, 0], RimDO: 1.6, RimDW: 2.4, RimDA: 0.85, RimC: [1, 0.55, 0.2], RimO: 1.6, RimW: 0.9, RimA: 0.9 },
      live: { MoteA: 1, MoteC: [1, 0.8, 0.45], MoteCell: 22, MoteDen: 0.45, MoteSrc: [-18, 0], MoteSz: [0.55, 0.35],
        MoteRate: [0.4, 0.25], MoteTravel: 18, MoteFade: [20, 6], MoteStar: 0, MoteStreak: 3, MoteUp: 0.85 },
    }, _FX_FLAME),
    ramp: [[0.06, 0.0, 0.0], [0.62, 0.05, 0.0], [1.0, 0.30, 0.03],
           [1.0, 0.64, 0.14], [1.0, 0.84, 0.42], [1.0, 0.97, 0.85]],
    look: { heightMul: 0.80, diss: 0.60, smoke: 0.35,
            sparkCol: [1.0, 0.66, 0.28], smokeCol: [0.035, 0.03, 0.03],
            steam: 0.95, steamCol: [0.055, 0.05, 0.045],
            toon: 0.8, core: 0.45, spill: 0.35, flicker: 0.6, scorch: 0.6, drift: 1.0,
            // Soft toon tones, tongues behind them a step cooler, the front ones crossing the rim by 1/12 cell.
            toonSoft: 1, toonOut: 1 / 12, bgTong: 0.85 },
  },
  // A see-through yellow floor where ragged dark pits with no rim open, eat and heal shut somewhere new each time, the
  // edge oozing inside the line (item-294-dmg3 board 3, Я1; BACKLOG 351, В5).
  acid: { kind: 'template', arm: { shape: 'line', size: 30 }, base: 'surface', label: 'Acid', tab: 'ground', damage: 'acid', glyph: _fxGlyph('0 -0.05', '<path d="M4.5 17.15c0-1.5 1.9-2.4 4-2.6 1.4-1.5 4.7-1.7 6.5-0.5 2.5-0.1 4.5 0.9 4.5 2.6 0 1.6-3.4 2.6-7.5 2.6s-7.5-0.7-7.5-2.1z"/><circle cx="9.5" cy="9.55" r="1.9"/><circle cx="14.6" cy="5.95" r="1.3"/>'), edge: '#ffe01a', grid: '#ffe01a', steps: {
    shape: { Out: 30, Tmul: 1, M: [0.7, -0.7, 0], RelF: 0.04, NrmS: 26, LDir: _FX_L1 },
    samples: _fxRelief(1),
    edge: { EdgeAmp: 8, EdgeFit: [30, 0.15], EdgeF: 0.05, EdgeO: [7, 7] },
    light: { ShC: [0.2, 0.15, 0], ShA1: 0.3, ShE: [0.9, 0.6], HiC: [1, 0.95, 0.6], HiE: [0.95, 1], HiA: 0.3 },
    ooze: { Tongue: 4.5, TongueIn: 1 },
    past: _fxPast([0.26, 0.21, 0.01], 0.44, { PastN: 0.6, PastR: 0.6, PastFl: 0.3 }),
    glow: { GlowC: _FX_AY, GlowO: 2, GlowW: 30, GlowA: 0.3 },
    rim: { RimSe: 1, RimDC: [0, 0, 0], RimDO: 1.6, RimDW: 2.4, RimDA: 0.9, RimC: [1, 0.93, 0.4], RimO: 1.6, RimW: 0.9, RimA: 0.85 },
    fill: { FillA: 0.38, FillC: [0.45, 0.38, 0.03], FillC2: [0.9, 0.8, 0.2], FillE: [0.25, 0.85] },
    pits: { PitA: 1, PitS: 52, PitR: 0.26, PitDen: 0.35, PitC: [0.3, 0.24, 0.02], PitDark: 0.8, PitWob: 0.6, PitRate: 0.7 },
  } },
    // Picked in `.claude/private/design/item-187/materials-lab-5.html` (Bezel with glyphs, Heaving ground).
  area: { kind: 'ward', arm: { shape: 'circle', size: 20 }, label: 'Area', tab: 'marks', at: 1, glyph: _fxGlyph('0 0', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.4"/><path d="M12 4.6v1.6M12 17.8v1.6M4.6 12h1.6M17.8 12h1.6M6.8 6.8l1 1M16.2 16.2l1 1M17.2 6.8l-1 1M7.8 16.2l-1 1"/>'), edge: '#ffd173', grid: '#ffd173', tint: [1.0, 0.82, 0.45] },
  terrain: { kind: 'template', arm: { shape: 'rect', size: 20 }, base: 'surface', label: 'Difficult terrain', aka: ['Труднопроходимая местность'], tab: 'ground', at: 5, glyph: _fxGlyph('0 0', '<path d="M3 13.3c1.6-3 2.6-4.6 4.2-4.2 1.4 0.3 1.6 2.2 3 2.2s1.8-3.6 3.6-3.6c1.7 0 1.8 2.6 3.2 2.6 1 0 1.6-0.8 4-1.6V16.3H3z"/><ellipse cx="10" cy="13.9" rx="3.4" ry="1.5"/>'), edge: '#e0bf8a', grid: '#e0bf8a', steps: {
    shape: { Out: 30, Tmul: 1, M: [0.6, -0.6, 0], OffA: 16, RelF: 0.035, NrmS: 30, LDir: _fxDir(Math.cos(2.3), Math.sin(2.3), 0.9) },
    samples: _fxRelief(1),
    edge: { EdgeAmp: 12, EdgeFit: [30, 0.15], EdgeF: 0.05, EdgeO: [7, 7] },
    // ⚠ LOUD ON PURPOSE: a TV crushes contrast and colour, and the faint first look vanished there.
    fill: { FillA: 0.42, FillC: [0.42, 0.3, 0.17], FillC2: [0.42, 0.3, 0.17] },
    light: { ShC: [0.04, 0.03, 0.03], ShA0: 0.081, ShA1: 0.513, ShE: [0.93, 0.7], HiC: [0.95, 0.82, 0.6], HiE: [0.95, 1], HiA: 0.54 },
    pools: { PgM: [0.014, 0, 0, 0.014], PgV: [0.03, 0], PgWa: 1.8, PgWf: 0.008, PgWv1: [0.07, 0.07], PgWo2: [3, 3], PgWv2: [-0.06, -0.06],
      PgC1: [0.03, 0.02, 0.03], PgE1: [0.5, 0.42], PgA1: 0.6, PgC2: [0.03, 0.02, 0.03], PgE2: [0.42, 0.34], PgA2: 0.3 },
    // The cracks ride the relief's own offset, so they heave with the lumps under them.
    cells: [{ Mode: 1, P: 1, S: 28, Wa: 0.5, Wf: 0.03, Wo: [4, 4] }],
    cracks: [{ K: 28, DC: [0.02, 0.015, 0.01], DW: 1.3, DA: 0.85, LC: [0.95, 0.82, 0.6], LO: 2.2, LW: 0.5, LA: 0.35, Gate: 1 }],
    past: _fxPast([0.05, 0.04, 0.03], 0.288, { PastN: 0.5, PastR: 0.5, PastFl: 0.2 }),
    rim: { RimSe: 1, RimDC: [0, 0, 0], RimDO: 1.6, RimDW: 1.9, RimDA: 0.95 },
    // The ragged rim heaves with the mud, and clods push up just past it and sink back (BACKLOG 319, `ter-a`).
    live: { EdgeWob: 1, EdgeCloud: 1, ClodA: 1, ClodCell: 9, ClodDen: 0.55, ClodRate: 0.09, ClodReach: 6, ClodSz: [1.6, 1.4],
      ClodC1: [0.11, 0.075, 0.045], ClodC2: [0.5, 0.38, 0.24] },
  } },
  // Picked on `.claude/private/design/item-286/` round 4.
  ice: { kind: 'template', arm: { shape: 'cone', size: 60 }, base: 'surface', label: 'Cold', aka: ['Ice', 'Лёд'], tab: 'ground', damage: 'cold', glyph: _fxGlyph('0 0', '<path d="M3.5 11.8l5.2-3.6 9.2 0.8 2.6 3.4-5.2 3.4-9.2-0.6z"/><path d="M10 9.8l1.8 2.4-1.2 2.3M15.2 9.6l-0.6 2.4 2.6 1.1"/>'), edge: '#4d9ef5', grid: '#4d9ef5', steps: {
    shape: { Out: 14, Tmul: 1, M: [0.7, -0.7, 0], Ice: 1 },
    fill: { FillA: 0.32, FillB: 0.14, FillC: [0.42, 0.7, 0.95], FillC2: [0.42, 0.7, 0.95] },
    cells: [{ Mode: 0, S: 46 }, { Mode: 0, S: 17, O: [7, 7] }, { Mode: 2, S: 24, Wa: 0.6, Wf: 0.02, Wo: [7, 7] }, { Mode: 0, S: 8 }],
    cracks: [{ K: 23, DC: [0.04, 0.1, 0.22], DW: 1.6, DA: 0.35, LC: [0.88, 0.96, 1], LW: 0.55, LA: 0.8 },
             { K: 8.5, LC: [0.85, 0.94, 1], LW: 0.3, LA: 0.35, Hash: 1 }],
    sparkles: [{ T: 1, C: 13, R: 0.2, A: 1, Col: [1, 1, 1] }, { O: [5, 5], T: 1.3, C: 9, R: 0.3, A: 1, Col: [1, 1, 1], M: 1 }],
    sparklesEnd: [{ O: [3, 3], T: 1.2, C: 7, R: 0.35, A: 1, Col: [1, 1, 1], M: 2 }, { O: [11, 11], T: 1.4, C: 9, R: 0.4, A: 1, Col: [1, 1, 1], M: 3 }],
    // The blue rim round the rime, glinting crystal by crystal.
    rim: { RimSe: 1, RimDC: [0.01, 0.04, 0.13], RimDO: 1.2, RimDW: 2, RimDA: 0.5, RimC: [0.3, 0.62, 1], RimO: 1.2, RimW: 0.85, RimA: 0.92,
      GlMode: 2, GlC: [0.92, 0.98, 1], Gl1: [0.06, -0.5, 0.3, 0], Gl2: [0.5, -3, 0, 9] },
  } },
  web: { kind: 'orbweb', arm: { shape: 'rect', size: 20 }, label: 'Web', tab: 'ground', at: 3, glyph: _fxGlyph('0 0', '<path d="M12 12L21 12M12 12L18.36 18.36M12 12L12 21M12 12L5.64 18.36M12 12L3 12M12 12L5.64 5.64M12 12L12 3M12 12L18.36 5.64M15.4 12L14.4 14.4L12 15.4L9.6 14.4L8.6 12L9.6 9.6L12 8.6L14.4 9.6zM18.6 12L16.67 16.67L12 18.6L7.33 16.67L5.4 12L7.33 7.33L12 5.4L16.67 7.33z"/>'), edge: '#ece8dc', grid: '#ece8dc' },
  // Bubbling tar whose flow turns, with an amber rim (item-286 round 4, `grease4`).
  grease: { kind: 'template', arm: { shape: 'rect', size: 10 }, base: 'surface', label: 'Grease', tab: 'ground', at: 4, glyph: _fxGlyph('-0.25 -0.03', '<path d="M4 16.57c0-1.7 2.4-2.6 4.6-2.5 1.3-1.4 4.8-1.6 6.6-0.3 2.4 0 4.3 1 4.3 2.6s-3.5 2.6-7.7 2.6S4 18.17 4 16.57z"/><path d="M14.6 4.97c1.3 1.7 1.9 2.8 1.9 3.6a1.9 1.9 0 0 1-3.8 0c0-0.8 0.6-1.9 1.9-3.6z"/>'), edge: '#dca04a', grid: '#dca04a', steps: {
    shape: { Out: 30, Tmul: 1, SwRef: 30, M: [0.8, -0.8, 0], Flow: 1, RelF: 0.02, NrmS: 14, NrmS2: 1.8, LDir: _fxDir(-0.35, -0.45, 1) },
    samples: _fxRelief(2),
    // The tar creeps past the line in slow tongues, up to an eighth of a cell, and draws back.
    edge: { Tongue: 4.5, EdgeAmp: 6, EdgeFit: [30, 0.12], EdgeF: 0.035, EdgeWob: 1 },
    fill: { FillA: 0.95, FillC: [0.02, 0.017, 0.015], FillC2: [0.075, 0.06, 0.045], FillE: [0.35, 0.7] },
    spots: { PgM: [0.018, 0, 0, 0.018], PgO: [3, 3], PgC1: [0, 0, 0], PgE1: [0.54, 0.6], PgA1: 0.55, PgC2: [0.12, 0.085, 0.05], PgE2: [0.36, 0.3], PgA2: 0.3 },
    gloss: { SpC1: [0.95, 0.9, 0.8], SpP1: 160, SpA1: 0.6, SpC2: [0.3, 0.24, 0.17], SpP2: 18, SpA2: 0.18 },
    bubbles: { BubA: 0.95, BubC: [0.1, 0.085, 0.07], BubHC: [0.97, 0.93, 0.85], BubLC: [0.4, 0.34, 0.27], BubPC: [0.55, 0.47, 0.36] },
    inner: { InA: 0.6, InC: [0.26, 0.2, 0.13], InO: 1, InW: 1 },
    // The amber rim, a glint running along it.
    rim: { RimSe: 1, RimDC: [0.01, 0.008, 0.005], RimDO: 0.3, RimDW: 2, RimDA: 0.7, RimC: [0.6, 0.42, 0.2], RimO: 1.8, RimW: 0.8, RimA: 0.85,
      GlMode: 1, GlC: [1, 0.9, 0.66], GlA: 0.6, Gl1: [0.06, 0.5, -0.35, 0], Gl2: [0.05, 0.2, 0, 0] },
  } },
  // Picked on item 294's boards 2 (A) and 4 (B).
  radiant: { kind: 'template', arm: { shape: 'circle', size: 15 }, base: 'surface', label: 'Radiant', aka: ['Radiant ground', 'Сияющая земля'], tab: 'ground', damage: 'radiant', glyph: _fxGlyph('0 -0.1', '<ellipse cx="12" cy="17.6" rx="8" ry="2.6"/><path d="M9 3.6l-2 10.6M13.2 3.6l-1.6 10.9M17.4 3.6l-1.2 10.6"/>'), edge: '#fff2c6', grid: '#fff2c6', steps: {
    shape: { Out: 16, Tmul: 1, M: [0.7, -0.7, 0] },
    fill: { FillA: 0.4, FillC: [1, 0.88, 0.52], FillC2: [1, 0.88, 0.52] },
    // Light shafts slanting in from one side, drifting across the pool.
    shafts: { PgM: _fxShaft(-0.55, 0.83), PgV: [0.05, 0], PgC1: [1, 0.95, 0.78], PgE1: [0.4, 0.7], PgA1: 0.5,
      PgC2: [1, 0.98, 0.9], PgE2: [0.62, 0.8], PgA2: 0.25 },
    // Dust in the beam, drifting slowly and catching the light.
    sparkles: [{ V: [3, 5], T: 1, C: 9, R: 0.3, A: 0.9, Col: [1, 1, 1] }, { O: [4, 4], V: [-2, 3], T: 0.8, C: 14, R: 0.4, A: 0.7, Col: [1, 0.97, 0.85] }],
    // A soft bloom spilling past the edge, a bright band just inside it, then the crisp line.
    glow: { GlowOut: 1, GlowW: 50, GlowA: 0.4, GlowC: [1, 0.95, 0.78], RadInA: 0.45, RadInC: [1, 0.95, 0.78] },
    rim: { RimSe: 1, RimDC: [0.08, 0.06, 0.02], RimDO: 1.6, RimDW: 2.6, RimDA: 0.45, RimC: [1, 0.99, 0.94], RimO: 1.6, RimW: 1.1, RimA: 1 },
    // Dust motes rise at the edge and drift out over the line; pulses of light run round the rim; the glow outside
    // breathes and flickers in patches (BACKLOG 319, `rad-bc`).
    live: { RimA: 0.5, GlowA: 0.25, GlowBr: [0.12, 60], GlowFl: [0.28, 70],
      MoteA: 1, MoteC: [1, 0.98, 0.88], MoteCell: 13, MoteDen: 0.8, MoteSrc: [-11, 2], MoteSz: [1, 0.9], MoteRate: [0.13, 0.09],
      MoteTravel: 9, MoteFade: [12, 4], MoteStar: 0.35,
      PulseA: 1, PulseG: 0.75, PulseN: 120, PulseV: [1.1, 0.7], PulseC: [1, 1, 0.97], PulseGC: [1, 0.97, 0.85] },
  } },
  // Ash-grey ground, teal light smouldering in its cracks, sparks rising off the edge (item-294-dmg1 round 2, A).
  necrotic: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'surface', label: 'Necrotic', aka: ['Necrotic ground', 'Некротическая земля'], tab: 'ground', damage: 'necrotic', glyph: _fxGlyph('0 0.05', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M6 0.8a4.6 4.6 0 0 0-4.6 4.6c0 1.6 0.8 2.8 1.9 3.5v2.3h5.4V8.9c1.1-0.7 1.9-1.9 1.9-3.5A4.6 4.6 0 0 0 6 0.8z"/><circle cx="4.2" cy="5.4" r="1"/><circle cx="7.8" cy="5.4" r="1"/></g>'), edge: '#45c4b0', grid: '#45c4b0', steps: {
    shape: { Out: 30, Tmul: 1, M: [0.7, -0.7, 0], OffA: 10, RelF: 0.04, NrmS: 26, LDir: _FX_L1 },
    samples: _fxRelief(1),
    edge: { EdgeAmp: 8, EdgeFit: [30, 0.15], EdgeF: 0.05, EdgeO: [7, 7] },
    fill: { FillA: 0.8, FillC: [0.05, 0.06, 0.055], FillC2: [0.2, 0.21, 0.19], FillE: [0.3, 0.75] },
    light: { ShC: [0, 0, 0], ShA1: 0.4, ShE: [0.9, 0.6], HiC: [0.5, 0.55, 0.5], HiE: [0.95, 1], HiA: 0.3 },
    pools: { PgM: [0.012, 0, 0, 0.012], PgV: [0.04, 0.02], PgC1: [0.17, 0.55, 0.5], PgE1: [0.55, 0.75], PgA1: 0.25,
      PgC2: [0, 0, 0], PgE2: [0.35, 0.2], PgA2: 0.35 },
    cells: [{ Mode: 1, P: 1, S: 44, Wa: 1.2, Wf: 0.025, Wo: [4, 4] }],
    cracks: [{ K: 34, DC: [0, 0, 0], DW: 1.7, DA: 0.9, LC: [0.42, 0.95, 0.86], LO: 0, LW: 0.6, LA: 0.95 }],
    past: _fxPast([0, 0.1, 0.08], 0.44, { PastN: 0.5, PastFl: 0.3 }),
    glow: { GlowC: [0.27, 0.77, 0.69], GlowO: 2, GlowW: 30, GlowA: 0.3 },
    rim: { RimSe: 1, RimDC: [0, 0, 0], RimDO: 1.6, RimDW: 2.4, RimDA: 0.9, RimC: [0.4, 0.88, 0.8], RimO: 1.6, RimW: 0.9, RimA: 0.85 },
    live: { MoteA: 0.9, MoteC: [0.6, 1, 0.92], MoteCell: 13, MoteDen: 0.7, MoteSrc: [-14, 0], MoteSz: [1.2, 1],
      MoteRate: [0.1, 0.06], MoteTravel: 10, MoteFade: [12, 4], MoteStar: 0 },
  } },
  // A red edge with a pale honeycomb near it, a rune lighting in one cell at a time; the middle clear (round 6, Л2).
  force: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'surface', label: 'Force', aka: ['Силовое поле'], tab: 'ground', damage: 'force', glyph: _fxGlyph('0 -0.05', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M6 0.6l4.7 2.7v5.4L6 11.4 1.3 8.7V3.3z"/><path d="M6 3.6l2.1 1.2v2.4L6 8.4 3.9 7.2V4.8z"/></g>'), edge: '#ec787d', grid: '#ec787d', steps: {
    shape: { Out: 30, Tmul: 1, M: [0.7, -0.7, 0] },
    fill: { FillA: 0.12, FillC: [0.75, 0.2, 0.22], FillC2: [0.75, 0.2, 0.22] },
    past: _fxPast([0.9, 0.35, 0.5], 0.02),
    glow: { GlowC: [0.91, 0.35, 0.37], GlowO: 3, GlowW: 50, GlowA: 0.35, RadInA: 0.2, RadInC: [0.85, 0.28, 0.3] },
    inner: { InA: 0.45, InC: [1, 0.8, 0.8], InO: 6, InW: 0.6 },
    rim: { RimSe: 1, RimDC: [0.12, 0.01, 0.02], RimDO: 1.4, RimDW: 3, RimDA: 0.8, RimC: [1, 0.86, 0.86], RimO: 1.4, RimW: 1.3, RimA: 1 },
    live: { MoteA: 0.7, MoteC: [1, 0.62, 0.6], MoteCell: 22, MoteDen: 0.3, MoteSrc: [-6, 2], MoteSz: [0.7, 0.5], MoteRate: [0.2, 0.1],
      MoteTravel: 14, MoteFade: [16, 4], MoteStar: 0.4 },
    cells: [{ Mode: 2, S: 22 }],
    cracks: [{ K: 22, DC: [0.2, 0.02, 0.04], DW: 1.8, DA: 0.25, LC: [1, 0.72, 0.72], LO: 0, LW: 0.6, LA: 0.4, Edge: 38 }],
    runes: { RuneA: 0.85, RuneCellEdge: 40, RuneW: 0.6, RuneC: [1, 0.45, 0.45] },
  } },
  // An electric puddle: light water the floor shows through, the charge striking round one tile at a time, a flickering
  // rim with tiny arcs hopping it (item-294-dmg2 board 2, К2); cyan, a live wire beside the storm cloud (BACKLOG 351, В).
  lightning: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'surface', label: 'Lightning', aka: ['Электричество'], tab: 'ground', damage: 'lightning', glyph: _fxGlyph('0 -0.1', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M7.4 0.5L2.6 6.9h3.7l-1.5 4.6 4.9-6.6H6z"/></g>'), edge: '#5b9bff', grid: '#5b9bff', steps: {
    shape: { Out: 30, Tmul: 1, M: [0.7, -0.7, 0], RelF: 0.03, NrmS: 30, LDir: _FX_L1 },
    samples: _fxRelief(1),
    edge: { EdgeAmp: 8, EdgeFit: [30, 0.15], EdgeF: 0.04, EdgeO: [5, 2] },
    fill: { FillA: 0.45, FillC: [0.12, 0.26, 0.36], FillC2: [0.25, 0.42, 0.55], FillE: [0.3, 0.8] },
    light: { SpA1: 0.35, SpP1: 10, SpC1: [0.5, 0.68, 1], SpA2: 0.25, SpP2: 40, SpC2: [0.92, 0.96, 1] },
    rip: { RipA: 0.08, RipC: [0.6, 0.78, 1] },
    past: _fxPast([0.45, 0.85, 1], 0.012, { PastFl: 1, PastSpd: 4 }),
    glow: { GlowC: [0.4, 0.85, 1], GlowO: 2, GlowW: 30, GlowA: 0.25 },
    rim: { RimSe: 1, RimDC: [0.02, 0.05, 0.12], RimDO: 1.4, RimDW: 2.2, RimDA: 0.5, RimC: [0.7, 0.95, 1], RimO: 1.4, RimW: 0.9, RimA: 1,
      GlMode: 1, GlC: [1, 1, 1], GlA: 1, Gl1: [0.08, -7, 2, 0], Gl2: [0.45, -11, 0, 9] },
    cells: [{ Mode: 1, S: 40, Wa: 1.4, Wf: 0.03, Wo: [4, 4] }],
    cracks: [{ K: 30, DC: [0, 0, 0], DW: 1, DA: 0, LC: [0.95, 0.98, 1], LO: 0, LW: 0.75, LA: 1, Fl: 0.9, Fr: 1.1, Fd: 0.45 }],
    bolt: _fxBolt({ BoltN: 10, BoltRate: 4, BoltLen: 18, BoltMode: 2, BoltW: 0.4, BoltGlow: 14, BoltC: [0.45, 0.9, 1], BoltCore: [0.95, 1, 1] }),
    live: { MoteA: 0.9, MoteC: _FX_LW, MoteCell: 16, MoteDen: 0.35, MoteSrc: [-10, 0], MoteSz: [0.5, 0.35],
      MoteRate: [0.4, 0.3], MoteTravel: 12, MoteFade: [14, 4], MoteStar: 1, MoteStreak: 2 },
  } },
  // The black glossy pool; the tentacles writhing out of it are a layer of their own (effectKinds/tentacles.js).
  // A violet floor torn by long branching fissures: at random moments one trembles and glows while the edge draws in,
  // then a blow sends a hard front out that punches the edge; it grows with its shape (item-294-dmg3 board 3, "15";
  // BACKLOG 351, Б). The rift base is its own (effectGround.js).
  thunder: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'rift', label: 'Thunder', say: 'Thunder damage', aka: ['Звук'], tab: 'ground', damage: 'thunder', glyph: _fxGlyph('0 -0.2', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M1.6 6h0.01M4 4a3 3 0 0 1 0 4M6.2 2a5.9 5.9 0 0 1 0 8M8.5 0.3a8.6 8.6 0 0 1 0 11.4"/></g>'), edge: '#b089f2', grid: '#b089f2', steps: {
    shape: { Out: 40, Tmul: 1, M: [0.7, -0.7, 0], RelF: 0.04, NrmS: 26, LDir: _FX_L1 },
    samples: _fxRelief(1),
    fill: { FillA: 0.45, FillC: [0.16, 0.11, 0.28], FillC2: [0.32, 0.24, 0.5], FillE: [0.3, 0.8] },
    glow: { GlowC: _FX_TV, GlowO: 2, GlowW: 40, GlowA: 0.3, RadInA: 0.2, RadInC: _FX_TV },
    rim: { RimSe: 1, RimDC: [0.02, 0, 0.05], RimDO: 1.6, RimDW: 2.4, RimDA: 0.8, RimC: [0.85, 0.74, 1], RimO: 1.6, RimW: 0.9, RimA: 0.85 },
    light: { ShC: [0, 0, 0], ShA1: 0.25, ShE: [0.9, 0.6], HiC: [0.55, 0.48, 0.72], HiE: [0.95, 1], HiA: 0.25 },
    rift: { RiftA: 1, RiftCell: 95, RiftDen: 0.8, RiftW: 5, RiftPer: 2.2, RiftReach: 100, RiftJag: 0.7, RiftWaveA: 1, RiftC: [0.62, 0.42, 1],
      RiftKick: 9, RiftFire: 0.5 },
  } },
  // A soft pink-violet chaos: an ink blot, whirlpools, faces, eyes and mouths surfacing and sinking, a low haze over it;
  // the flow small and fast in a thin shape (item-294-dmg4, Х2).
  psychic: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'pool', label: 'Psychic', tab: 'ground', damage: 'psychic', glyph: _fxGlyph('0 0.5', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M6.3 6.1c0-0.7 0.9-0.6 0.9 0.1 0 1-1.5 1.4-2.1 0.4-0.8-1.3 0.5-3 2.1-2.7 2 0.3 2.6 2.8 1.4 4.3-1.5 1.9-4.8 1.6-5.8-0.6-1.2-2.6 0.6-5.6 3.6-5.9"/></g>'), edge: '#f07ac8', grid: '#f07ac8', steps: {
    shape: { Out: 30, Tmul: 1, M: [0.7, -0.7, 0], Flow: 1 },
    fill: { FillA: 0.6, FillC: [0.42, 0.2, 0.44], FillC2: [0.42, 0.2, 0.44] },
    pools: { PgM: [0.016, 0, 0, 0.016], PgV: [0.02, 0.01], PgC1: [0.4, 0.12, 0.45], PgE1: [0.5, 0.8], PgA1: 0.35, PgC2: [0.03, 0, 0.05], PgE2: [0.45, 0.25], PgA2: 0.35 },
    warp: { PsBlur: 2, MwA: 1, MwN: 40, MwSw2: 2.4, MwSwS: 110, MwFit: 1, MwFast: 1 },
    blot: { BlA: 1, BlS: 0.012, BlTh: 0.64, BlEdge: 30, BlC: [0.03, 0, 0.05], BlC2: [0.3, 0.05, 0.35], BlE: [0.85, 0.5, 0.8] },
    faces: { FcA: 1, FcS: 24, FcN: 3, FcPer: 7, FcLife: 6, FcStag: 0.5, FcC: [1, 0.8, 0.94] },
    eyes: { E3A: 0.9, E3Cell: 40, E3Den: 0.45, E3Size: 0.36, E3Life: 9, E3Mood: 5, E3Soft: 0.6, E3Follow: 0.3, E3C: [1, 0.44, 0.78], E3W: [1, 0.85, 0.95] },
    mouths: { GrA: 1, GrS: 26, GrN: 3, GrPer: 7, GrLife: 6.5, GrLaugh: 1, GrSoft: 0.5, GrC: [1, 0.62, 0.88] },
    past: _fxPast([0.25, 0.04, 0.22], 0.4, { PastN: 0.6, PastFl: 0.4 }),
    glow: { GlowC: [1, 0.44, 0.78], GlowO: 2, GlowW: 40, GlowA: 0.3 },
    rim: { RimSe: 1, RimDC: [0.1, 0, 0.08], RimDO: 1.6, RimDW: 2.4, RimDA: 0.7, RimC: [1, 0.8, 0.94], RimO: 1.6, RimW: 0.9, RimA: 0.9 },
    // The haze: a thin churning cloud with the clouds' rolling edge, faint patches and paler rings.
    haze: { HzT: 0.8, HzDrift: 1.5, HzSw: 40, HzM: [2, -7], HzE: [22, 0.02, 60, 0.1], HzLit: -3.2, Ce1: [0.3, 0.62], Cs1: [0, 0, 1], Ce2: [0, 0.6, 0.7],
      Ce3: 0.45, Cc0: [0.22, 0.08, 0.34], Cc1: [0.45, 0.18, 0.58], Cc2: [1, 0.55, 0.85], Cc3: [0.2, 0.05, 0.22], CA: [0.22, 0.32, 0],
      Patch: 0.6, PhC: [1, 0.44, 0.78], PhA: 0.3, HzA: 0.35, HzC: [1, 0.8, 0.94] },
    fields: [{ F: 0.0075, Dq: 0.03, S1: 1.2, B1: [0, 0.025], A2: [5.2, 0], B2: [0, -0.025], A: 1.3, Set1: 1, Set2: 1 }],
  } },
  tentacles: { kind: 'template', arm: { shape: 'rect', size: 20 }, base: 'surface', layer: 'tentacles', label: 'Tentacles', tab: 'ground', at: 1, glyph: _fxGlyph('0 1.55', '<ellipse cx="12" cy="17.8" rx="8" ry="2.5"/><path d="M9.2 17c-0.6-3.4-2.6-4.6-2.4-7.6 0.2-2.6 3.4-3.6 4.2-1.4 0.5 1.4-0.6 2.4-1.6 1.8"/><path d="M14.6 17c0.4-2.8 2.6-3.6 2.6-6.4 0-2.2-2.6-3-3.4-1.2-0.5 1.2 0.4 2.2 1.4 1.6"/>'), edge: '#e6669e', grid: '#e6669e', steps: {
    shape: { Out: 16, Tmul: 1, M: [0.6, -0.6, 0] },
    edge: { EdgeAmp: 10, EdgeFit: [30, 0.15], EdgeF: 0.05, EdgeO: [7, 7] },
    fill: { FillA: 0.88, FillC: [0.02, 0.01, 0.03], FillC2: [0.02, 0.01, 0.03] },
    sheen: { PgM: [0.025, 0, 0, 0.025], PgV: [0.05, -0.035], PgC1: [0.38, 0.22, 0.4], PgE1: [0.58, 0.74], PgA1: 0.35,
      PgC2: [0.85, 0.7, 0.9], PgE2: [0.72, 0.78], PgA2: 0.25 },
    // Rings spreading from where the tentacles rise.
    ripples: { RipA: 0.45, RipC: [0.6, 0.4, 0.62] },
    rim: { RimSe: 1, RimDC: [0, 0, 0], RimDO: 1.6, RimDW: 2.6, RimDA: 0.8, RimC: [0.9, 0.4, 0.64], RimO: 1.6, RimW: 1, RimA: 0.9 },
    // The ooze creeps past the line in slow tongues and a glint runs along the pink rim; the tips that lap over it are
    // the layer's (BACKLOG 319, `ten-ac`).
    live: { Tongue: 4.5, EdgeWob: 1, GlMode: 1, GlC: [1, 0.8, 0.94], GlA: 0.75, Gl1: [0.06, 0.5, -0.35, 0], Gl2: [0.05, 0.2, 0, 0] },
  } },
  // Dry ground: dark soil, dry patches and leaf litter; the bushes and the hedge are a layer of their own (thorns.js).
  thorns: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'surface', layer: 'thorns', label: 'Thorns', tab: 'ground', at: 2, glyph: _fxGlyph('0 0.4', '<ellipse cx="12" cy="18" rx="8" ry="2.4"/><path d="M6.4 17.2C8 12 11.6 7.6 17.4 4.4M17.6 17.2C16 12 12.4 7.6 6.6 4.4"/><path d="M9.6 11.6l-2.2-0.9M13.4 7.6l0.2-2.3M14.4 11.6l2.2-0.9M10.6 7.6l-0.2-2.3"/>'), edge: '#d0563f', grid: '#d0563f', steps: {
    shape: { Out: 26, Tmul: 1, M: [0.7, -0.7, 0], RelF: 0.09, NrmS: 12, LDir: _fxDir(-0.6, -0.7, 0.8) },
    samples: _fxRelief(1),
    fill: { FillA: 0.8, FillC: [0.1, 0.09, 0.05], FillC2: [0.1, 0.09, 0.05] },
    light: { ShC: [0, 0, 0], ShA1: 0.35, ShE: [0.8, 0.5], HiC: [0.29, 0.266, 0.17], HiE: [0.88, 1], HiA: 0.35 },
    patches: { PgM: [0.04, 0, 0, 0.04], PgO: [3, 3], PgC1: [0.16, 0.11, 0.06], PgE1: [0.45, 0.62], PgA1: 0.7,
      PgC2: [0.26, 0.18, 0.09], PgE2: [0.6, 0.72], PgA2: 0.45 },
    leaves: { Leaf: 1, LeafC1: [0.3, 0.21, 0.1], LeafC2: [0.38, 0.26, 0.12] },
    rim: { RimDC: [0, 0, 0], RimDO: 0.5, RimDW: 1.4, RimDA: 0.5 },
  } },
  darkness: { kind: 'template', arm: { shape: 'circle', size: 15 }, base: 'cloud', label: 'Darkness', tab: 'air', at: 2, glyph: _fxGlyph('-0.04 0', '<path d="M6.5 17.78h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 17.78z"/><path d="M8.6 15.18h6"/>'), edge: '#a57cff', grid: '#a57cff', steps: {
    // Slow churning billows: each point orbits out of phase with its neighbours, so eddies twist and return.
    shape: { Out: 34, Tmul: 0.6, SwRef: 40, Churn: 1, M: [2, -6, 1], LitLin: 7 },
    samples: [{ P: 1, F: 1, Mul: 1, T: 1.8 }, { P: 1, F: 1, Mul: 1, T: 1.8, Off: [9, 0] }, { P: 1, F: 1, Mul: 1, T: 1.8, Off: [0, 9] },
              { P: 1, F: 1, Mul: 1, T: 1.8, Cfg: 1 }, { P: 1, F: 1, Mul: 1.6, T: 1.44, Off: [30, 30] }],
    fields: [{ F: 0.009, S1: 1.3, B1: [0.05, 0], A2: [4, 0], B2: [0, -0.04], A: 1.6, C: [0.015, 0.01], Set1: 2, Set2: 3 },
             { F: 0.009, S1: 1.3, B1: [0.05, 0], A2: [4, 0], B2: [0, -0.04], A: 1.6, C: [0.015, 0.01], Set1: 0, Set2: 0 }],
    edge: _fxRoll(),
    body: { Cc0: [0.008, 0.005, 0.018], Cc1: [0.07, 0.05, 0.12], Ce1: [-0.35, 0.55], Cs1: [1, 0.8, 0],
      Cc2: [0.3, 0.16, 0.52], Ce2: [0.35, 0.95, 0.6], CA: [0.93, 0.93, 0] },
    // Faint patches with a dark veil under each, so the map never shows bare.
    patches: { Patch: 0.75, PhC: [0.4, 0.2, 0.75], PhA: 0.15, VeilC: [0.025, 0.015, 0.05], VeilA: 0.45, PkC: [0.26, 0.08, 0.44], PkA: 0.38,
      DeepC: [0, 0, 0], DeepE: [-14, -70], DeepA: 0.38, DeepLate: 1 },
    past: _fxPast([0, 0, 0], 0.32),
    glow: { GlowC: [0.4, 0.2, 0.75], GlowO: 1, GlowW: 40, GlowA: 0.3 },
    rim: { RimSe: 1, RimDC: [0.02, 0, 0.05], RimDO: 1.5, RimDW: 2.2, RimDA: 0.5, RimC: [0.66, 0.46, 1], RimO: 1.5, RimW: 0.85, RimA: 0.85 },
    sparklesEnd: [{ B: 1, V: [0, 5], T: 0.5, C: 27, R: 0.06, A: 0.6, Col: [0.45, 0.3, 0.75], M: 4 }],
  } },
  // Picked on `.claude/private/design/item-294/` round 6.
  fogcloud: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'cloud', label: 'Fog', aka: ['Fog cloud', 'Туманное облако'], tab: 'air', at: 1, glyph: _fxGlyph('-0.18 0', '<path d="M6.5 14.73h10.5a3.4 3.4 0 0 0 0.6-6.75 5 5 0 0 0-9.5-1.25A4 4 0 0 0 6.5 14.73z"/><path d="M5 17.83h9M10 20.23h8"/>'), edge: '#d8e6f6', grid: '#d8e6f6', steps: {
    shape: { Out: 30, Tmul: 1, SwRef: 40, M: [2, -7, 1], LitLin: -3.2 },
    samples: [{ P: 1, F: 1, Mul: 1, T: 1 }, { P: 1, F: 1, Mul: 1, T: 1, Off: [14, 0] }, { P: 1, F: 1, Mul: 1, T: 1, Off: [0, 14] }],
    fields: [{ F: 0.0075, Dq: 0.03, S1: 1.2, B1: [0, 0.025], A2: [5.2, 0], B2: [0, -0.025], A: 1.3, Set1: 1, Set2: 1 }],
    edge: _fxRoll(),
    body: { Cc0: [0.5, 0.56, 0.64], Cc1: [0.74, 0.79, 0.85], Ce1: [0.3, 0.62], Cs1: [0, 0, 1],
      Cc2: [0.93, 0.96, 1], Ce2: [0, 0.6, 0.7], Cc3: [0.45, 0.504, 0.576], Ce3: 0.45, CA: [0.92, 0.92, 0] },
    patches: { Patch: 0.5, PDrift: -4, PhC: [0.93, 0.96, 1], PhA: 0.15, DeepC: [0.74, 0.79, 0.85], DeepE: [-12, -60], DeepA: 0.2 },
    past: _fxPast([0.75, 0.78, 0.82], 0.25, { PastN: 0.8, PastR: 1, PastFl: 0.2 }),
    glow: { GlowC: [0.93, 0.96, 1], GlowO: 3, GlowW: 30, GlowA: 0.25 },
    rim: { RimSe: 1, RimDC: [0.04, 0.06, 0.11], RimDO: 1.5, RimDW: 2.2, RimDA: 0.5, RimC: [0.86, 0.92, 1], RimO: 1.5, RimW: 0.85, RimA: 0.9 },
  } },
  // Picked on `.claude/private/design/item-294-smoke/` round 3, Ч1: round 2's black chad slowed to 55%, a smoky halo round
  // the line. Its own base draws it (effectSmoke.js); the one sample feeds only the rolling edge.
  smoke: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'smoke', label: 'Smoke', tab: 'air', at: 3, glyph: _fxGlyph('-0.04 0.42', '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/><g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3"><path d="M3.4 11c-1.2-1.4 1.2-2.4 0-3.8s1.2-2.4 0-3.8M6.6 11c-1.2-1.4 1.2-2.4 0-3.8s1.2-2.4 0-3.8M9.8 11c-1.2-1.4 1.2-2.4 0-3.8s1.2-2.4 0-3.8"/></g>'), edge: '#b9b4ad', grid: '#b9b4ad', steps: {
    shape: { Out: 30, Tmul: 0.55, SwRef: 40, M: [2, -7, 1] },
    samples: [{ P: 1, F: 1, Mul: 1, T: 1 }],
    fields: [{ F: 0.0075, Dq: 0.03, S1: 1.2, B1: [0, 0.025], A2: [5.2, 0], B2: [0, -0.025], A: 1.3, Set1: 1, Set2: 1 }],
    edge: _fxRoll(),
    smoke: { SmkBoil: 1.3, SmkSize: 62, SmkRelief: 0.9, SmkRise: 5, SmkStretch: 1.8, SmkRidge: 0.25, SmkWarp: 0.7,
      SmkFloor: 0.5, SmkLo: 0.3, SmkHi: 0.92, SmkDir: [0.94, -0.34],
      SmkUnder: 0.75, SmkUnderSpd: 0.5, SmkVeil: 0.5, SmkVeilSpd: 1.4, SmkTop: 0.35, SmkTopSpd: 2.2, SmkHalo: 0.75, SmkHaloOut: 16, SmkFray: 0.3,
      SmkLit: [0.56, 0.54, 0.5], SmkMid: [0.26, 0.25, 0.235], SmkShade: [0.08, 0.075, 0.07], SmkUnderC: [0.012, 0.01, 0.009],
      SmkVeilC: [0.11, 0.1, 0.095], SmkTopC: [0.6, 0.58, 0.55], SmkHaloC: [0.42, 0.4, 0.37] },
    flakes: { FlakeA: 0.5, FlakeC: [0.5, 0.48, 0.45], FlakeS: 24, FlakeDen: 0.14, FlakeStreak: 1.4, FlakeV: [11, -4.5], FlakeGust: 0.8 },
    past: _fxPast([0.04, 0.04, 0.04], 0.3, { PastN: 0.6, PastFl: 0.2 }),
    rim: { RimSe: 1, RimDC: [0.02, 0.02, 0.02], RimDO: 1.5, RimDW: 2.2, RimDA: 0.6, RimC: [185 / 255, 180 / 255, 173 / 255], RimO: 1.5, RimW: 0.85, RimA: 0.9 },
  } },
  // Picked on `.claude/private/design/item-294-poison/` round 6.
  poisoncloud: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'cloud', label: 'Poison', aka: ['Poison cloud', 'Ядовитое облако'], tab: 'air', damage: 'poison', glyph: _fxGlyph('-0.04 0', '<path d="M6.5 17.78h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 17.78z"/><circle cx="10.4" cy="14.58" r="1.5"/><circle cx="13.6" cy="10.68" r="1"/>'), edge: '#8fe060', grid: '#8fe060', steps: {
    shape: { Out: 34, Tmul: 1, SwRef: 40, WDrift: 2, M: [1.5, -2.5, 1], NrmS: 5, LDir: _fxDir(-0.55, -0.65, 0.55) },
    samples: [{ P: 1, F: 2, Mul: 1.1, T: 1 }, { P: 1, F: 2, Mul: 1.1, T: 1, Off: [4, 0] }, { P: 1, F: 2, Mul: 1.1, T: 1, Off: [0, 4] },
              { P: 1, F: 1, Mul: 1, T: 1, Cfg: 1 }],
    fields: [{}, { F: 0.01, O: [2, 2], Set2: 1 }],
    edge: _fxRoll(),
    body: { Cc0: [0.104, 0.195, 0.065], Cc1: [0.28, 0.46, 0.14], Ce1: [0.1, 0.7], Cs1: [1, 0, 0],
      Cc2: [0.6, 0.8, 0.36], Ce2: [0.55, 1, 0.55], Air: 1, CA: [0.66, 0.9, 1] },
    patches: { Patch: 0.5, PhC: _fxAir([0.6, 0.8, 0.36], 1), PhA: 0.14 },
    // Rings of gas swelling out from points and breaking into wisps, and a paler haze drifting on its own path.
    rings: { Bloom: 1, BloomSC: [0.064, 0.12, 0.04], BloomRC: [0.672, 0.896, 0.4032], HzA: 0.38, HzC: _fxAir([0.6, 0.8, 0.36], 1.4) },
    past: _fxPast([0.12, 0.28, 0.04], 0.181, { PastN: 0.7, PastFl: 0.3 }),
    glow: { GlowC: [0.56, 0.88, 0.38], GlowO: 3, GlowW: 30, GlowA: 0.18 },
    rim: { RimSe: 1, RimDC: [0.01, 0.04, 0.01], RimDO: 1.5, RimDW: 2.4, RimDA: 0.55, RimC: [0.56, 0.88, 0.38], RimO: 1.5, RimW: 0.9, RimA: 0.95 },
  } },
  // The etched floor: a thin green film over it, glowing scars striking cell by cell, small quick dim flat bubbles swelling
  // and bursting (item-294-dmg4, З1; BACKLOG 351, П1). After the cloud, so "Poison" names the cloud.
  poison: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'pool', label: 'Poison ground', aka: ['Poison ground', 'Ядовитая земля'], tab: 'ground', damage: 'poison', glyph: _fxGlyph('0 0.55', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><circle cx="4" cy="8" r="2.4"/><circle cx="8.4" cy="3.4" r="1.6"/><circle cx="9.6" cy="9" r="1.1"/></g>'), edge: '#8fe060', grid: '#8fe060', steps: {
    shape: { Out: 30, Tmul: 0.5, M: [0.7, -0.7, 0], RelF: 0.04, NrmS: 26, LDir: _FX_L1 },
    samples: _fxRelief(1),
    edge: { EdgeAmp: 8, EdgeFit: [30, 0.15], EdgeF: 0.05, EdgeO: [7, 7] },
    fill: { FillA: 0.35, FillC: [0.06, 0.16, 0.03], FillC2: [0.2, 0.42, 0.08], FillE: [0.3, 0.8] },
    light: { ShC: [0, 0.05, 0], ShA1: 0.3, ShE: [0.9, 0.6], HiC: [0.6, 0.9, 0.4], HiE: [0.95, 1], HiA: 0.25 },
    cells: [{ Mode: 1, P: 1, S: 30, Wa: 2.2, Wf: 0.03, Wo: [4, 4] }],
    // The scars strike at 1.2 on this record's half-speed clock, as fast as the board's 0.6 at full speed.
    cracks: [{ K: 24, DC: [0.01, 0.03, 0], DW: 2.4, DA: 0.85, LC: [0.55, 0.95, 0.3], LO: 0, LW: 0.6, LA: 0.8, Fl: 0.5, Fr: 1.2, Fd: 0.35, Gate: 1 }],
    bubbles: { GoA: 0.75, GoS: 36, GoDen: 0.6, GoRate: 0.07, GoFoam: 0.3, GoSag: 1, GoC: [0.38, 0.62, 0.16], GoC2: [0.1, 0.25, 0.04], GoHC: [0.62, 0.85, 0.45] },
    past: _fxPast([0.12, 0.28, 0.04], 0.44, { PastN: 0.7, PastFl: 0.3, PastV: 0.3, PastSpd: 2 }),
    glow: { GlowC: [0.56, 0.88, 0.38], GlowO: 2, GlowW: 30, GlowA: 0.3 },
    rim: { RimSe: 1, RimDC: [0, 0, 0], RimDO: 1.6, RimDW: 2.4, RimDA: 0.9, RimC: [0.56, 0.88, 0.38], RimO: 1.6, RimW: 0.9, RimA: 0.85 },
  } },
  // A dust storm spinning tumbling stones, its dust edge rolling round the line; on a wall or a ring stones hop along the
  // band, each at its own speed (item-294-dmg5 А, round 8).
  bludgeoning: Object.assign(_fxWeapon('stones', '#e3dfd7', [0.36, 0.3, 0.24], [0.52, 0.44, 0.35], 0.12, [0.06, 0.05, 0.04], 30, {
    WpShare: 0.9, WpSpeed: 1.4, WpSize: 1.05, WpShadow: 0.35, WpChaos: 1.2, WpDust: 0.9,
    WpLt: [0.74, 0.68, 0.6], WpDk: [0.15, 0.13, 0.11], WpGl: [1, 0.96, 0.9], WpAir: [0.68, 0.62, 0.54], WpSh: [0.03, 0.025, 0.02], WpGap: [0.07, 0.06, 0.05] }),
  { label: 'Bludgeoning', damage: 'bludgeoning', glyph: _fxGlyph('0 0.1', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M0.9 4.6l3.7-3.7 3.4 3.4-3.7 3.7zM6.3 6l5 5"/></g>') }),
  // Holes in the ground, spears striking at random and all leaning one way; spears on the line splash blood past it as
  // drops that land and dry each on its own clock (item-294-dmg5 А, round 9).
  piercing: Object.assign(_fxWeapon('spears', '#a8dccf', [0.16, 0.17, 0.18], [0.26, 0.27, 0.28], 0.15, [0.03, 0.03, 0.035], 44, {
    WpShare: 0.6, WpSpeed: 1, WpSize: 1, WpShadow: 0.7, WpGlint: 1,
    WpLt: [0.9, 0.92, 0.95], WpDk: [0.16, 0.18, 0.21], WpGl: [1, 1, 1], WpSh: [0.012, 0.012, 0.016] }),
  { label: 'Piercing', damage: 'piercing', glyph: _fxGlyph('0 0.05', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M6 0.8v10.4M2.9 7.9L6 11l3.1-3.1M4.3 0.8L6 2.4l1.7-1.6"/></g>') }),
  // Thin straight cuts pointed at both ends over the whole area, flurries of strikes, now and then a giant cut slicing
  // the edge with both rim ends bent outward; on a wall or a ring strikes burst out of the band (item-294-dmg5 А, round 15).
  slashing: Object.assign(_fxWeapon('blades', '#8faac8', [0.2, 0.26, 0.34], [0.3, 0.37, 0.47], 0.34, [0.03, 0.04, 0.06], 30, {
    WpCell: 48, WpShare: 0.85, WpSpeed: 1, WpSize: 1, WpGlint: 0.8,
    WpLt: [0.76, 0.84, 0.93], WpDk: [0.17, 0.22, 0.3], WpGl: [0.94, 0.98, 1], WpSh: [0.012, 0.018, 0.03], WpGap: [0.04, 0.045, 0.06] }),
  { label: 'Slashing', damage: 'slashing', glyph: _fxGlyph('0 0.05', '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/><g transform="translate(6 2.6)"><path d="M1.4 8.8L6.6 0.8M4 10.4l5.2-8M6.8 11.6l4.4-6.8"/></g>') }),
  // Smoke lit from inside: the lit sides of its billows burn orange, fire in the gaps, rings of fire swelling in it and
  // embers rising off the edge (round 5, _smokeP2; BACKLOG 351, А).
  firecloud: Object.assign(_fxCloud({ Cc0: [0.12, 0.025, 0.005], Cc1: [0.42, 0.11, 0.02], Cc2: [1, 0.55, 0.14], Cc3: [0.03, 0.005, 0], CA: [0.96, 0.96, 0], Ce2: [0, 0.55, 0.9] }, {
    patches: { Patch: 0.55, PhC: [1, 0.62, 0.2], PhA: 0.4 },
    rings: { Bloom: 1, BloomSC: [0.15, 0.03, 0], BloomRC: [1, 0.78, 0.32] },
    past: _fxPast([0.9, 0.4, 0.08], 0.16),
    glow: { GlowC: [1, 0.5, 0.15], GlowO: 3, GlowW: 30, GlowA: 0.3 },
    rim: { RimSe: 1, RimDC: [0.02, 0.01, 0], RimDO: 1.5, RimDW: 2.2, RimDA: 0.6, RimC: [0.95, 0.55, 0.28], RimO: 1.5, RimW: 0.85, RimA: 0.85 },
    sparklesEnd: [{ B: 1, V: [0, 14], T: 1.6, C: 10, R: 0.35, A: 1, Col: [1, 0.78, 0.35], M: 4 }],
  }), { label: 'Fire cloud', damage: 'fire', glyph: _fxGlyph('-0.04 0.42', '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/><g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3"><path d="M6 0.6c0.5 2.4 2 3.8 3.2 5.3 1 1.3 1.6 2.5 1.6 4a4.8 4.8 0 0 1-9.6 0c0-1.8 1-3.1 2-4.2 0.2 1.2 0.8 2 1.7 2.4-0.4-2.7 0.3-5.3 1.1-7.5z"/></g>'), edge: '#ff8a3d', grid: '#ff8a3d' }),
  // The dark heart: a teal-black cloud, three skulls surfacing in a wave every nine seconds (round 2 H2, round 8 В2).
  necroticcloud: Object.assign(_fxCloud({ Cc0: [0.01, 0.025, 0.025], Cc1: [0.04, 0.1, 0.095], Cc2: [0.15, 0.34, 0.31], Cc3: [0.005, 0.015, 0.015], CA: [0.94, 0.94, 0] }, {
    patches: { Patch: 0.6, PhC: [0.3, 0.85, 0.76], PhA: 0.4, VeilC: [0, 0.01, 0.01], VeilA: 0.6,
      DeepC: [0, 0.005, 0.005], DeepE: [-20, -120], DeepA: 0.7, DeepLate: 1 },
    past: _fxPast([0, 0.1, 0.08], 0.44, { PastN: 0.5, PastFl: 0.3 }),
    glow: { GlowC: [0.27, 0.77, 0.69], GlowO: 3, GlowW: 30, GlowA: 0.22 },
    rim: { RimSe: 1, RimDC: [0, 0.02, 0.02], RimDO: 1.5, RimDW: 2.2, RimDA: 0.6, RimC: [0.36, 0.82, 0.74], RimO: 1.5, RimW: 0.85, RimA: 0.85 },
    skulls: { SkullA: 0.55, SkullS: 80, SkullC: [0.4, 0.8, 0.73], SkullRise: 0, SkullN: 3, SkullPer: 9, SkullLife: 4, SkullStag: 1.2 },
  }), { label: 'Necrotic cloud', damage: 'necrotic', glyph: _fxGlyph('-0.04 0.42', '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/><g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3"><path d="M6 0.8a4.6 4.6 0 0 0-4.6 4.6c0 1.6 0.8 2.8 1.9 3.5v2.3h5.4V8.9c1.1-0.7 1.9-1.9 1.9-3.5A4.6 4.6 0 0 0 6 0.8z"/><circle cx="4.2" cy="5.4" r="1"/><circle cx="7.8" cy="5.4" r="1"/></g>'), edge: '#45c4b0', grid: '#45c4b0' }),
  // A violent dark storm cloud lit from within: fast fine billows, small see-through patches, long branching bolts inside
  // it only, the edge flashing with each strike, a crisp pale-indigo rim on a dark band (item-294-dmg2 board 2, Б1′;
  // BACKLOG 351, В).
  lightningcloud: Object.assign(_fxCloud(Object.assign({}, _FX_STORM, { Cc0: [0.03, 0.035, 0.08], Cc1: [0.1, 0.11, 0.22], Cc2: [0.32, 0.34, 0.55], Cc3: [0.015, 0.02, 0.05], CA: [0.95, 0.95, 0] }), { shape: _FX_STORM_SHAPE, fields: _FX_STORM_FIELDS,
    patches: { Patch: 0.7, PatchR: 0.5, PhC: _FX_LB, PhA: 0.35, PkC: [0.5, 0.7, 1], PkA: 0.12 },
    past: _fxPast([0.4, 0.45, 1], 0.179, { PastFl: 1, PastSpd: 4 }),
    glow: { GlowC: [0.35, 0.38, 0.9], GlowO: 3, GlowW: 30, GlowA: 0.12 },
    rim: { RimSe: 1, RimDC: [0, 0, 0.03], RimDO: 1.5, RimDW: 2.2, RimDA: 0.75, RimC: [0.72, 0.72, 1], RimO: 1.5, RimW: 1, RimA: 0.95 },
    bolt: _fxBolt({ BoltN: 3, BoltRate: 0.7, BoltLen: 95, BoltMode: 1, BoltW: 0.45, BoltGlow: 26, BoltIn: 1, BoltEdge: 0.25,
      BoltC: [0.5, 0.5, 1], FlashA: 0.5, FlashC: [0.6, 0.62, 1] }),
  }), { label: 'Lightning cloud', damage: 'lightning', glyph: _fxGlyph('-0.04 0.42', '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/><g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3"><path d="M7.4 0.5L2.6 6.9h3.7l-1.5 4.6 4.9-6.6H6z"/></g>'), aka: ['Storm cloud', 'Грозовое облако', 'Грозовая туча'], edge: '#5b9bff', grid: '#5b9bff' }),
  // A dark fast frost cloud, hail slanting through it in gusty waves (item-294-dmg2 board 2, М2).
  coldcloud: Object.assign(_fxCloud({ Cc0: [0.1, 0.16, 0.22], Cc1: [0.25, 0.36, 0.45], Cc2: [0.62, 0.74, 0.82], Cc3: [0.06, 0.1, 0.14], CA: [0.9, 0.9, 0] }, {
    shape: Object.assign({}, _FX_STORM_SHAPE, { LitLin: -3.5 }), fields: _FX_STORM_FIELDS,
    patches: { Patch: 0.5, PhC: [0.85, 0.95, 1], PhA: 0.15 },
    past: _fxPast([0.75, 0.88, 1], 0.042, { PastN: 0.8, PastFl: 0.2, PastV: 0.05 }),
    glow: { GlowC: [0.5, 0.82, 0.94], GlowO: 3, GlowW: 30, GlowA: 0.22 },
    rim: { RimSe: 1, RimDC: [0.02, 0.05, 0.08], RimDO: 1.5, RimDW: 2.2, RimDA: 0.5, RimC: [0.66, 0.88, 0.97], RimO: 1.5, RimW: 0.85, RimA: 0.9 },
    flakes: { FlakeA: 1, FlakeC: [0.97, 0.99, 1], FlakeS: 13, FlakeDen: 0.6, FlakeStreak: 1.6, FlakeV: [-55, 140], FlakeGust: 1 },
  }), { label: 'Cold cloud', damage: 'cold', glyph: _fxGlyph('-0.04 0.42', '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/><g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3"><path d="M6 0.6v10.8M1.3 3.3l9.4 5.4M1.3 8.7l9.4-5.4M4.4 0.9L6 2.5 7.6 0.9M4.4 11.1L6 9.5l1.6 1.6"/></g>'), aka: ['Sleet storm', 'Морозное облако', 'Буран'], edge: '#7fd0f0', grid: '#7fd0f0' }),
  // A light violet haze with faint drifting dust, quivering as booms cross it; the whole edge bends and shakes
  // (item-294-dmg3 board 3, Ж11).
  thundercloud: Object.assign(_fxCloud({ Cc0: [0.26, 0.2, 0.4], Cc1: [0.36, 0.29, 0.54], Cc2: [0.55, 0.48, 0.75], Cc3: [0.2, 0.15, 0.32], CA: [0.4, 0.5, 0] }, {
    shape: _FX_STORM_SHAPE, fields: _FX_STORM_FIELDS,
    glow: { GlowC: _FX_TV, GlowO: 3, GlowW: 30, GlowA: 0.25 },
    rim: { RimSe: 1, RimDC: [0.03, 0.01, 0.06], RimDO: 1.5, RimDW: 2.2, RimDA: 0.55, RimC: [0.9, 0.85, 1], RimO: 1.5, RimW: 0.85, RimA: 0.85 },
    sparklesEnd: [{ B: 1, V: [3, -2], T: 0.08, C: 19, R: 0.3, A: 0.35, Col: [0.92, 0.9, 1], M: 1 }],
    wave: { WavePer: 2.6, WaveW: 2.4, WaveN: 2, WaveRun: 0.35, WaveReach: 110, WaveRip: 0.7, WaveEdge: 9, WaveShake: 1, WaveEdgeW: 1, WaveHold: 0.35 },
  }), { label: 'Thunder cloud', damage: 'thunder', glyph: _fxGlyph('-0.04 0.42', '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/><g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3"><path d="M1.6 6h0.01M4 4a3 3 0 0 1 0 4M6.2 2a5.9 5.9 0 0 1 0 8M8.5 0.3a8.6 8.6 0 0 1 0 11.4"/></g>'), edge: '#b089f2', grid: '#b089f2' }),
  // A pale yellow vapour with gas bubbles swelling and bursting, steam rising above it (item-294-dmg3 board 3, Л3).
  acidcloud: { kind: 'template', arm: { shape: 'circle', size: 20 }, base: 'cloud', label: 'Acid cloud', tab: 'air', damage: 'acid', glyph: _fxGlyph('-0.04 0.42', '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/><g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3"><path d="M6 0.8c2 2.7 3.2 4.5 3.2 6a3.2 3.2 0 0 1-6.4 0c0-1.5 1.2-3.3 3.2-6z"/></g>'), edge: '#ffe01a', grid: '#ffe01a', steps: {
    shape: { Out: 70, Tmul: 1.3, SwRef: 40, WDrift: 2, M: [1.5, -2.5, 1], NrmS: 5, LDir: _fxDir(-0.55, -0.65, 0.55) },
    samples: [{ P: 1, F: 2, Mul: 1.1, T: 1 }, { P: 1, F: 2, Mul: 1.1, T: 1, Off: [4, 0] }, { P: 1, F: 2, Mul: 1.1, T: 1, Off: [0, 4] },
              { P: 1, F: 1, Mul: 1, T: 1, Cfg: 1 }],
    fields: [{}, { F: 0.01, O: [2, 2], Set2: 1 }],
    edge: _fxRoll(),
    body: { Cc0: [0.42, 0.36, 0.03], Cc1: [0.75, 0.66, 0.08], Ce1: [0.1, 0.7], Cs1: [1, 0, 0], Cc2: [1, 0.95, 0.5], Ce2: [0.55, 1, 0.55], CA: [0.45, 0.6, 1] },
    past: _fxPast([0.28, 0.24, 0.02], 0.44, { PastN: 0.7, PastFl: 0.3 }),
    glow: { GlowC: _FX_AY, GlowO: 3, GlowW: 30, GlowA: 0.25 },
    rim: { RimSe: 1, RimDC: [0.05, 0.04, 0], RimDO: 1.5, RimDW: 2.2, RimDA: 0.55, RimC: [1, 0.93, 0.4], RimO: 1.5, RimW: 0.85, RimA: 0.85 },
    patches: { Patch: 0.7, PhC: _FX_AY, PhA: 0.55 },
    rings: { Bloom: 1, BloomSC: [0.12, 0.1, 0.01], BloomRC: [1, 0.95, 0.4] },
    steam: { SteamA: 0.7, SteamC: [0.9, 0.88, 0.6] },
  } },
};

// Light is a mark in the picker but no material: a pick sends it to the lights list (lights.js), not the effects array.
const EFFECT_LIGHT = { label: 'Light', say: 'Light effect', tab: 'marks', at: 2, glyph: _fxGlyph('0 0', '<circle cx="12" cy="12" r="3.4"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18"/>') };

// What the picker, the row, a popup and the bar show for `m`: its record, Light's, or null for a name not known here.
function effectPickable(m) { return m === 'light' ? EFFECT_LIGHT : EFFECT_MATERIALS[m] || null; }

// `m`'s glyph, or a plain ring for one that has none, so a record without a glyph never stops the picker drawing.
function effectGlyph(m) {
  const r = effectPickable(m);
  return (r && r.glyph) || _fxGlyph('0 0', '<circle cx="12" cy="12" r="6"/>');
}

// The record for a stored name. An unknown one, from a newer release, burns as fire.
function effectMaterial(name) { return EFFECT_MATERIALS[name] || EFFECT_MATERIALS.fire; }

// The ramp as the shader wants it: six vec3s end to end.
function effectRamp(name) {
  const stops = (effectMaterial(name).ramp || EFFECT_MATERIALS.fire.ramp);
  const out = new Float32Array(18);
  for (let i = 0; i < 6; i++) {
    out[i * 3] = stops[i][0]; out[i * 3 + 1] = stops[i][1]; out[i * 3 + 2] = stops[i][2];
  }
  return out;
}

// What every material shares. The grid relight is separate, in grid.js, because the map grid is
// a canvas above this layer.
const FX_LOOK = { speed: 1.00, fill: 0.20, gridGlow: 0.70 };

// A material's editing outline and tint, for a selected or previewed effect: separate from the
// burning render, and a different colour family from POLY_EDGE_COLORS so an effect never reads as
// a fourth fog state.
function effectEdgeColor(name) { return effectMaterial(name).edge; }

// The same colour as "r,g,b", for the rgba() tint.
function effectEdgeRgb(name) {
  const h = effectEdgeColor(name);
  return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
}

// A shape crossing between the effects and the lights (the picked shape's popup), as the list it lands in stores
// one: outline, rounding, curves and `preset` kept. A light has no name, material or uid; an effect no `light`.
function shapeAsLight(rec) {
  const out = { ...rec, light: true };
  delete out.material; delete out.name; delete out.uid;
  return out;
}
function shapeAsEffect(rec, m) {
  const mat = EFFECT_MATERIALS[m] ? m : 'fire';
  const out = { ...rec, material: mat };
  delete out.light;
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EFFECT_MATERIALS, EFFECT_LIGHT, effectPickable, effectGlyph, effectMaterial, effectEdgeColor, effectEdgeRgb, effectRamp, shapeAsLight, shapeAsEffect };
}
