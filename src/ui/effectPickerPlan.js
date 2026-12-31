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
// The effects not built yet among each tab's others: [id, English name, colour, place among the tab's others, its icon's name].
const FXP_COMING = { damage: [], clouds: [], terrain: [], marks: [] };
const FXP_TABS = [['damage', 'Damage'], ['clouds', 'Clouds'], ['terrain', 'Terrain'], ['marks', 'Marks']];
// The dictionary key of a name the dictionary already gives another meaning: the Thunder sound is Гром, the damage Звук.
const FXP_SAY = { Thunder: 'Thunder damage' };
// What a game system calls a material, by system and material, where it differs from the D&D name the record and the
// damage list carry (gameSystemPlan.js has the systems). Russian from pf2.ru.
const FXP_SYSTEM_NAMES = { pf2: { lightning: 'Electricity', thunder: 'Sonic', radiant: 'Vitality', necrotic: 'Void',
  psychic: 'Mental', necroticcloud: 'Void cloud' } };

// A material's English name under a system, or null where it keeps its own.
function fxSystemName(material, system) {
  const names = FXP_SYSTEM_NAMES[system];
  return (names && names[material]) || null;
}

// Every built mark and material as [key, record]: Light first only because the records follow it.
function _fxpRecords() { return [['light', FXP_REC.EFFECT_LIGHT], ...Object.entries(FXP_REC.EFFECT_MATERIALS)]; }
// The tab a record lists on, from where it sits: a damage type on the ground is a zone, anything else there terrain.
function _fxpTabOfRec(r) { return r.tab === 'air' ? 'clouds' : r.tab === 'marks' ? 'marks' : r.damage ? 'damage' : 'terrain'; }

// One entry: { id, tab, name (English), say (its dictionary key), material (null when not built), other ({ name, say }
// in the other game system, where it differs), and when not built its color and its icon's name, `glyph` }.
const _fxpSaid = nm => ({ name: nm, say: FXP_SAY[nm] || nm });
function _fxpMaterialEntry(tab, mat, rec, name, system) {
  const dnd = name || rec.label, pf2 = fxSystemName(mat, 'pf2');
  const own = system === 'pf2' && pf2 ? pf2 : dnd, other = pf2 ? (own === pf2 ? dnd : pf2) : null;
  return Object.assign({ id: mat, tab }, _fxpSaid(own), { material: mat }, other ? { other: _fxpSaid(other) } : {});
}
function _fxpComingEntry(tab, id, name, color, glyph) {
  return { id: tab + '-' + id, tab, name, say: FXP_SAY[name] || name, material: null, color, glyph };
}

// A tab's blocks, in order: its damage types (Damage all 13, Clouds those with a substance), then its other effects by
// their place. Names follow the game `system` (D&D when none).
function fxPickerBlocks(tab, system) {
  const recs = _fxpRecords().filter(([k, r]) => _fxpTabOfRec(r) === tab && !FXP_GONE.includes(k));
  const other = recs.filter(([, r]) => !r.damage).map(([k, r]) => [r.at, _fxpMaterialEntry(tab, k, r, null, system)])
    .concat(FXP_COMING[tab].map(([id, name, color, at, glyph]) => [at, _fxpComingEntry(tab, id, name, color, glyph)]))
    .sort((a, b) => a[0] - b[0]).map(x => x[1]);
  if (tab !== 'damage' && tab !== 'clouds') return [other];
  const dmg = FXP_DAMAGE.filter(([type]) => tab === 'damage' || FXP_CLOUDED.includes(type)).map(([type, name, color]) => {
    const hit = recs.find(([, r]) => r.damage === type);
    return hit ? _fxpMaterialEntry(tab, hit[0], hit[1], tab === 'clouds' ? null : name, system) : _fxpComingEntry(tab, type, name, color, 'dmg' + name);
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
  if (!String(q || '').trim()) return [];
  const find = (typeof uiFind === 'function' ? uiFind : require('./find.js').uiFind)(q), has = e => find(e.name) || (!!tr && find(tr(e)));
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
  module.exports = { FXP_DAMAGE, FXP_TABS, FXP_GONE, FXP_SYSTEM_NAMES, fxSystemName, fxPickerBlocks, fxPickerTabOf, fxPickerSearch, fxPickerCells };
}
