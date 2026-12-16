'use strict';
// effectPickerPlan.js — the effect picker's list, as data and pure rules: four tabs, every damage type once as a zone
// in the DM's order, the clouds of damage with a substance, terrain and marks, each tab's other effects after a blank row,
// built effects placed by their material record's `tab`, `damage` and `at` (effectMaterials.js) and the rest faint, a
// search across every tab grouped by tab, and the cell of each entry, two columns filled top to bottom per block. No DOM.
// Tested.

const FXP_REC = (typeof module !== 'undefined' && module.exports)
  ? require('../render/effectMaterials.js') : { EFFECT_MATERIALS, EFFECT_LIGHT };

// The DM's damage order: [type, English name, provisional colour]. A built type takes its material's own colour.
const FXP_DAMAGE = [
  ['fire', 'Fire', '#ff8a3d'], ['cold', 'Cold', '#4d9ef5'], ['lightning', 'Lightning', '#7fe3ff'], ['thunder', 'Thunder', '#b089f2'],
  ['acid', 'Acid', '#ffe01a'], ['poison', 'Poison', '#8fe060'], ['necrotic', 'Necrotic', '#74d8b0'], ['radiant', 'Radiant', '#fff2c6'],
  ['force', 'Force', '#c69cff'], ['psychic', 'Psychic', '#ff70c8'], ['bludgeoning', 'Bludgeoning', '#c9a27a'],
  ['piercing', 'Piercing', '#d9d4c7'], ['slashing', 'Slashing', '#ff6b6b'],
];
// The damage types with a substance to draw as a cloud, in the DM's order; the rest have a zone only.
const FXP_CLOUDED = ['fire', 'cold', 'lightning', 'acid', 'poison', 'necrotic'];
// Materials off the list that a saved map still draws: a sound has no source to draw as a cloud.
const FXP_GONE = ['thundercloud'];
// The effects not built yet among each tab's others: [id, English name, colour, place among the tab's others].
const FXP_COMING = { damage: [], clouds: [], terrain: [], marks: [] };
const FXP_TABS = [['damage', 'Damage'], ['clouds', 'Clouds'], ['terrain', 'Terrain'], ['marks', 'Marks']];
// The dictionary key of a name the dictionary already gives another meaning: the Thunder sound is Гром, the damage Звук.
const FXP_SAY = { Thunder: 'Thunder damage' };
// What a game system calls a material, by system and material, where it differs from the D&D name the record and the
// damage list carry (gameSystemPlan.js has the systems). Russian from the Foundry fan translation (gitlab.com/gnuraco/pf2r).
const FXP_SYSTEM_NAMES = { pf2: { lightning: 'Electricity', thunder: 'Sonic', radiant: 'Vitality', necrotic: 'Void',
  psychic: 'Mental', necroticcloud: 'Void cloud' } };

// A material's English name under a system, or null where it keeps its own.
function fxSystemName(material, system) {
  const names = FXP_SYSTEM_NAMES[system];
  return (names && names[material]) || null;
}

// The line glyph of an effect not built: the shipped cloud and its sign on Clouds, else a pool and its sign.
// Signs sit in a 12 x 12 box; each glyph's viewBox is moved so its ink sits on the middle of the box (Chromium's getBBox).
const FXP_POOL = '<ellipse cx="12" cy="18.2" rx="8" ry="2.5"/>';
const FXP_CLOUD = '<path d="M6.5 18.2h10.5a3.6 3.6 0 0 0 0.6-7.15 5.2 5.2 0 0 0-9.9-1.3A4.3 4.3 0 0 0 6.5 18.2z"/>';
const FXP_SIGN = {
  fire: '<path d="M6 0.6c0.5 2.4 2 3.8 3.2 5.3 1 1.3 1.6 2.5 1.6 4a4.8 4.8 0 0 1-9.6 0c0-1.8 1-3.1 2-4.2 0.2 1.2 0.8 2 1.7 2.4-0.4-2.7 0.3-5.3 1.1-7.5z"/>',
  cold: '<path d="M6 0.6v10.8M1.3 3.3l9.4 5.4M1.3 8.7l9.4-5.4M4.4 0.9L6 2.5 7.6 0.9M4.4 11.1L6 9.5l1.6 1.6"/>',
  lightning: '<path d="M7.4 0.5L2.6 6.9h3.7l-1.5 4.6 4.9-6.6H6z"/>',
  thunder: '<path d="M1.6 6h0.01M4 4a3 3 0 0 1 0 4M6.2 2a5.9 5.9 0 0 1 0 8M8.5 0.3a8.6 8.6 0 0 1 0 11.4"/>',
  acid: '<path d="M6 0.8c2 2.7 3.2 4.5 3.2 6a3.2 3.2 0 0 1-6.4 0c0-1.5 1.2-3.3 3.2-6z"/>',
  poison: '<circle cx="4" cy="8" r="2.4"/><circle cx="8.4" cy="3.4" r="1.6"/><circle cx="9.6" cy="9" r="1.1"/>',
  necrotic: '<path d="M6 0.8a4.6 4.6 0 0 0-4.6 4.6c0 1.6 0.8 2.8 1.9 3.5v2.3h5.4V8.9c1.1-0.7 1.9-1.9 1.9-3.5A4.6 4.6 0 0 0 6 0.8z"/><circle cx="4.2" cy="5.4" r="1"/><circle cx="7.8" cy="5.4" r="1"/>',
  radiant: '<circle cx="6" cy="6" r="2.4"/><path d="M6 0.4v1.6M6 10v1.6M0.4 6H2M10 6h1.6M2 2l1.1 1.1M8.9 8.9L10 10M10 2L8.9 3.1M3.1 8.9L2 10"/>',
  force: '<path d="M6 0.6l4.7 2.7v5.4L6 11.4 1.3 8.7V3.3z"/><path d="M6 3.6l2.1 1.2v2.4L6 8.4 3.9 7.2V4.8z"/>',
  psychic: '<path d="M6.3 6.1c0-0.7 0.9-0.6 0.9 0.1 0 1-1.5 1.4-2.1 0.4-0.8-1.3 0.5-3 2.1-2.7 2 0.3 2.6 2.8 1.4 4.3-1.5 1.9-4.8 1.6-5.8-0.6-1.2-2.6 0.6-5.6 3.6-5.9"/>',
  bludgeoning: '<path d="M0.9 4.6l3.7-3.7 3.4 3.4-3.7 3.7zM6.3 6l5 5"/>',
  piercing: '<path d="M6 0.8v10.4M2.9 7.9L6 11l3.1-3.1M4.3 0.8L6 2.4l1.7-1.6"/>',
  slashing: '<path d="M1.4 8.8L6.6 0.8M4 10.4l5.2-8M6.8 11.6l4.4-6.8"/>',
};
// The ink's offset from the box's middle: per sign over a pool; the cloud alone sets it on Clouds.
const FXP_GROUND_SHIFT = { fire: [0, -0.05], cold: [0, -0.05], lightning: [0, -0.1], thunder: [0, -0.2], acid: [0, 0.05],
  poison: [0, 0.55], necrotic: [0, 0.05], radiant: [0, -0.15], force: [0, -0.05], psychic: [0, 0.5], bludgeoning: [0, 0.1],
  piercing: [0, 0.05], slashing: [0, 0.05] };
const FXP_AIR_SHIFT = [-0.04, 0.42];

function fxPickerGlyph(tab, sign) {
  const air = tab === 'clouds';
  const inner = air
    ? FXP_CLOUD + '<g transform="translate(8.7 9.6) scale(0.55)" stroke-width="2.3">' + FXP_SIGN[sign] + '</g>'
    : FXP_POOL + '<g transform="translate(6 2.6)">' + FXP_SIGN[sign] + '</g>';
  const d = air ? FXP_AIR_SHIFT : FXP_GROUND_SHIFT[sign];
  return '<svg width="17" height="17" viewBox="' + d[0] + ' ' + d[1] + ' 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
}

// Every built mark and material as [key, record]: Light first only because the records follow it.
function _fxpRecords() { return [['light', FXP_REC.EFFECT_LIGHT], ...Object.entries(FXP_REC.EFFECT_MATERIALS)]; }
// The tab a record lists on, from where it sits: a damage type on the ground is a zone, anything else there terrain.
function _fxpTabOfRec(r) { return r.tab === 'air' ? 'clouds' : r.tab === 'marks' ? 'marks' : r.damage ? 'damage' : 'terrain'; }

// One entry: { id, tab, name (English), say (its dictionary key), material (null when not built), other ({ name, say }
// in the other game system, where it differs), and when not built its color and glyph }.
const _fxpSaid = nm => ({ name: nm, say: FXP_SAY[nm] || nm });
function _fxpMaterialEntry(tab, mat, rec, name, system) {
  const dnd = name || rec.label, pf2 = fxSystemName(mat, 'pf2');
  const own = system === 'pf2' && pf2 ? pf2 : dnd, other = pf2 ? (own === pf2 ? dnd : pf2) : null;
  return Object.assign({ id: mat, tab }, _fxpSaid(own), { material: mat }, other ? { other: _fxpSaid(other) } : {});
}
function _fxpComingEntry(tab, id, name, color, sign) {
  return { id: tab + '-' + id, tab, name, say: FXP_SAY[name] || name, material: null, color, glyph: fxPickerGlyph(tab, sign) };
}

// A tab's blocks, in order: its damage types (Damage all 13, Clouds those with a substance), then its other effects by
// their place. Names follow the game `system` (D&D when none).
function fxPickerBlocks(tab, system) {
  const recs = _fxpRecords().filter(([k, r]) => _fxpTabOfRec(r) === tab && !FXP_GONE.includes(k));
  const other = recs.filter(([, r]) => !r.damage).map(([k, r]) => [r.at, _fxpMaterialEntry(tab, k, r, null, system)])
    .concat(FXP_COMING[tab].map(([id, name, color, at]) => [at, _fxpComingEntry(tab, id, name, color, id)]))
    .sort((a, b) => a[0] - b[0]).map(x => x[1]);
  if (tab !== 'damage' && tab !== 'clouds') return [other];
  const dmg = FXP_DAMAGE.filter(([type]) => tab === 'damage' || FXP_CLOUDED.includes(type)).map(([type, name, color]) => {
    const hit = recs.find(([, r]) => r.damage === type);
    return hit ? _fxpMaterialEntry(tab, hit[0], hit[1], tab === 'clouds' ? null : name, system) : _fxpComingEntry(tab, type, name, color, type);
  });
  return other.length ? [dmg, other] : [dmg];
}

// The tab a material lives on, one off the list included; an unknown one opens the first tab.
function fxPickerTabOf(material) {
  const r = material === 'light' ? FXP_REC.EFFECT_LIGHT : FXP_REC.EFFECT_MATERIALS[material];
  return r ? _fxpTabOfRec(r) : FXP_TABS[0][0];
}

// Every tab's entries whose name holds the query, in English or as `tr` shows the entry, in either game system's name,
// grouped by tab in tab order.
function fxPickerSearch(q, tr, system) {
  const s = String(q || '').trim().toLowerCase(), say = tr || (e => e.name);
  if (!s) return [];
  const has = e => e.name.toLowerCase().includes(s) || String(say(e)).toLowerCase().includes(s);
  const out = [];
  for (const [tab] of FXP_TABS) {
    const hits = fxPickerBlocks(tab, system).flat().filter(e => has(e) || (!!e.other && has(e.other)));
    if (hits.length) out.push({ tab, entries: hits });
  }
  return out;
}

// What the window's grid holds, cell by cell: rows placed in two columns filled top to bottom per block, a blank row
// between a tab's blocks; with a query, each tab's hits under a heading of that tab. Rows count from 1.
// [{ kind: 'row', entry, col, row } | { kind: 'gap', row } | { kind: 'head', tab, row }]
function fxPickerCells(tab, q, tr, system) {
  const cells = [];
  let r = 1;
  const place = list => {
    const half = Math.ceil(list.length / 2);
    list.forEach((entry, i) => cells.push({ kind: 'row', entry, col: i < half ? 1 : 2, row: r + (i < half ? i : i - half) }));
    r += half;
  };
  if (String(q || '').trim()) {
    for (const g of fxPickerSearch(q, tr, system)) { cells.push({ kind: 'head', tab: g.tab, row: r++ }); place(g.entries); }
  } else {
    fxPickerBlocks(tab, system).forEach((list, i) => { if (i) cells.push({ kind: 'gap', row: r++ }); place(list); });
  }
  return cells;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FXP_DAMAGE, FXP_TABS, FXP_GONE, FXP_SYSTEM_NAMES, fxSystemName, fxPickerBlocks, fxPickerTabOf, fxPickerSearch, fxPickerCells, fxPickerGlyph };
}
