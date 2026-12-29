'use strict';

// bestiaryPlan.js — pure kernel for the bestiary: what a monster is filed under, which ones a
// search and the filters let through, their order, and the file an export writes. No DOM.
// Unit-tested; see test/bestiaryPlan.test.js.

// English and Russian name the same size, type and alignment, so one filter holds both.
// "Маленький" is Small in the 2014 translation and Tiny in the 2024 one; bsSize reads it by the hit die.
const BS_SIZES = [['Tiny', /^(tiny|крошечн|крохотн)/i], ['Small', /^(small|небольш|маленьк)/i], ['Medium', /^(medium|средн)/i],
  ['Large', /^(large|больш|крупн)/i], ['Huge', /^(huge|огромн)/i], ['Gargantuan', /^(gargantuan|громадн|исполинск)/i]];
const BS_TYPES = [['Aberration', /^(aberration|аберрац)/i], ['Beast', /^(beast|звер|животн)/i], ['Celestial', /^(celestial|небожит)/i],
  ['Construct', /^(construct|конструк)/i], ['Dragon', /^(dragon|дракон)/i], ['Elemental', /^(elemental|элементал)/i],
  ['Fey', /^(fey|фе[яи])/i], ['Fiend', /^(fiend|исчади|бести)/i], ['Giant', /^(giant|великан)/i], ['Humanoid', /^(humanoid|гуманоид)/i],
  ['Monstrosity', /^(monstrosity|монстр|чудовищ)/i], ['Ooze', /^(ooze|слиз|жиж)/i], ['Plant', /^(plant|растени)/i], ['Undead', /^(undead|нежит)/i]];
// Read after bsAlign turns hyphens into spaces. Plain Neutral comes last: "нейтрально злой" would match it first.
const BS_ALIGN = [['Lawful good', /(lawful good|(законопослушн|законн|принципиальн)\S* добр)/i], ['Neutral good', /(neutral good|нейтральн\S* добр)/i],
  ['Chaotic good', /(chaotic good|хаотичн\S* добр)/i], ['Lawful neutral', /(lawful neutral|(законопослушн|законн|принципиальн)\S* нейтральн)/i],
  ['Chaotic neutral', /(chaotic neutral|хаотичн\S* нейтральн)/i], ['Lawful evil', /(lawful evil|(законопослушн|законн|принципиальн)\S* зл)/i],
  ['Neutral evil', /(neutral evil|нейтральн\S* зл)/i], ['Chaotic evil', /(chaotic evil|хаотичн\S* зл)/i],
  ['Any evil', /(any evil|любое злое)/i], ['Unaligned', /(unaligned|без мировоззрения)/i], ['Neutral', /^(neutral|нейтральн\S*)$/i]];
const BS_MOVES = [['Fly', /fly|лета|пол[её]т/i], ['Swim', /swim|плава/i], ['Climb', /climb|лаза/i], ['Burrow', /burrow|копа/i]];
const BS_CRS = ['0', '1/8', '1/4', '1/2'].concat(Array.from({ length: 30 }, (_, i) => String(i + 1)));

function _bsWords(b) { return String(b.meta || '').replace(/[(),]/g, ' ').split(/\s+/).filter(Boolean); }
// A Pathfinder creature carries its size, type, alignment and level in fields of their own.
const _bsPf2 = b => !!b && b.system === 'pf2';
const BS_PF2_ALIGN = { LG: 'Lawful good', NG: 'Neutral good', CG: 'Chaotic good', LN: 'Lawful neutral', N: 'Neutral',
  CN: 'Chaotic neutral', LE: 'Lawful evil', NE: 'Neutral evil', CE: 'Chaotic evil' };
function bsSize(b) {
  if (_bsPf2(b)) return (BS_SIZES.find(([n]) => n.toLowerCase() === String(b.size || '').toLowerCase()) || ['—'])[0];
  const w = _bsWords(b)[0] || '';
  if (/^маленьк/i.test(w)) return /[dк]4\b/i.test(String(b.hp || '')) ? 'Tiny' : 'Small';
  return (BS_SIZES.find(([, r]) => r.test(w)) || ['—'])[0];
}
function bsType(b) {
  const words = _bsPf2(b) ? (Array.isArray(b.traits) ? b.traits : []) : _bsWords({ meta: String(b.meta || '').split(',')[0] });
  for (const w of words) { const ty = BS_TYPES.find(([, r]) => r.test(w)); if (ty) return ty[0]; }
  return 'Other';
}
function bsAlign(b) {
  if (_bsPf2(b)) return BS_PF2_ALIGN[b.alignment] || '—';
  // A bracket can hold a comma: "исчадие (демон, перевёртыш), хаотично-злое".
  const a = String(b.meta || '').replace(/\([^)]*\)/g, '').split(',').slice(1).join(',').replace(/-/g, ' ').trim();
  return (BS_ALIGN.find(([, r]) => r.test(a)) || ['—'])[0];
}
function bsMoves(b) {
  const m = BS_MOVES.filter(([, r]) => r.test(String(b.speed || ''))).map(([n]) => n);
  return m.length ? m : ['Walk only'];
}
const BS_FRACTIONS = { '⅛': '1/8', '¼': '1/4', '½': '1/2' };
function bsCr(b) { return String(b.cr || '').trim().split(/[\s(]/)[0].replace(/[⅛¼½]/, c => BS_FRACTIONS[c]) || '—'; }
// What the list's challenge column, its sort and its range read: a Pathfinder creature's level.
function bsRank(b) { return _bsPf2(b) ? (Number.isInteger(b.level) ? String(b.level) : '—') : bsCr(b); }
function bsCrValue(cr) {
  const c = String(cr);
  if (c.includes('/')) { const [a, d] = c.split('/'); return a / d; }
  const n = parseFloat(c);
  return Number.isNaN(n) ? -1 : n;
}
// The 2024 rules' XP and proficiency bonus per challenge rating, in BS_CRS order.
const BS_CR_XP = [10, 25, 50, 100, 200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900, 7200, 8400, 10000, 11500,
  13000, 15000, 18000, 20000, 22000, 25000, 33000, 41000, 50000, 62000, 75000, 90000, 105000, 120000, 135000, 155000];
function bsCrTable(cr) {
  const i = BS_CRS.indexOf(String(cr));
  if (i < 0) return null;
  return { xp: BS_CR_XP[i], pb: 2 + Math.floor((Math.max(1, bsCrValue(cr)) - 1) / 4) };
}

// What each filter reads off a monster. A monster can move several ways, so every value is a list.
// `name` gives what t() shows for a value, `all` ticks narrow (a creature needs every one), `byCount` lists the most
// frequent first, `search` puts a field over the list, `after` files a value after the others (a hazard's kind).
const BS_FILTERS = [
  { k: 'size', label: 'Size', of: b => [bsSize(b)], order: BS_SIZES.map(s => s[0]).concat('—') },
  { k: 'type', label: 'Type', of: b => [bsType(b)] },
  { k: 'cr', label: 'Challenge', range: true, of: b => bsCrValue(bsRank(b)), num: bsCrValue },
  { k: 'source', label: 'Source', of: b => [b.source || 'No source'] },
  { k: 'align', label: 'Alignment', of: b => [bsAlign(b)], more: true, order: BS_ALIGN.map(a => a[0]).concat('—') },
  { k: 'move', label: 'Movement', of: b => bsMoves(b), more: true },
];
const _bsPt = typeof pf2Types === 'function' ? { pf2Types, pf2OtherTraits, pf2TraitLabel, pf2IsHazardKind } : require('./pf2Traits.js');
const BS_PF2_RARITY = ['common', 'uncommon', 'rare', 'unique'];
const BS_PF2_LEVELS = Array.from({ length: 27 }, (_, i) => String(i - 1));
const BS_FILTERS_PF2 = [
  { k: 'cr', label: 'Level', range: true, of: b => (Number.isInteger(b.level) ? b.level : NaN), num: Number },
  { k: 'size', label: 'Size', of: b => [bsSize(b)], order: BS_SIZES.map(s => s[0]).concat('—'), name: v => (v === '—' ? v : 'PF2 size: ' + v) },
  { k: 'type', label: 'Type', of: b => _bsPt.pf2Types(b), name: _bsPt.pf2TraitLabel, after: _bsPt.pf2IsHazardKind },
  { k: 'traits', label: 'PF2 filter: Traits', of: b => _bsPt.pf2OtherTraits(b), name: _bsPt.pf2TraitLabel, all: true, byCount: true, search: true },
  { k: 'source', label: 'Source', of: b => [b.source || 'No source'] },
  { k: 'rarity', label: 'Rarity', of: b => [BS_PF2_RARITY.includes(b.rarity) ? b.rarity : 'common'], more: true, order: BS_PF2_RARITY,
    name: v => v.charAt(0).toUpperCase() + v.slice(1) },
  { k: 'move', label: 'Movement', of: b => bsMoves(b), more: true },
];
// The filters the game system shows; the state names its system, so a switch starts it afresh.
function bsFilters(system) { return system === 'pf2' ? BS_FILTERS_PF2 : BS_FILTERS; }
function bsNoFilter(system) {
  const f = { system: system === 'pf2' ? 'pf2' : 'dnd', q: '', cr: [null, null] };
  for (const F of bsFilters(f.system)) if (!F.range) f[F.k] = [];
  return f;
}
function bsFiltered(f) { return !!(f.q.trim() || f.cr[0] !== null || f.cr[1] !== null || bsFilters(f.system).some(F => !F.range && f[F.k].length)); }

// `skip` leaves one filter out, so its own list can count what picking each option would show.
function bsMatches(b, f, skip) {
  if (!(typeof uiFind === 'function' ? uiFind : require('../ui/find.js').uiFind)(f.q)(b.name)) return false;
  for (const F of bsFilters(f.system)) {
    if (F.k === skip) continue;
    if (F.range) {
      const c = F.of(b);
      if (f.cr[0] !== null && !(c >= F.num(f.cr[0]))) return false;
      if (f.cr[1] !== null && !(c <= F.num(f.cr[1]))) return false;
    } else if (f[F.k].length) {
      const vals = F.of(b);
      if (F.all ? !f[F.k].every(v => vals.includes(v)) : !vals.some(v => f[F.k].includes(v))) return false;
    }
  }
  return true;
}

// The options a filter offers, each with how many monsters it would show, in the filter's order. Under a narrowing
// filter that is how many would remain with that one ticked too. `label` names a value as shown, for the A to Z order
// of a filter with `name`; D&D's keep the order of their English keys.
function bsOptions(blocks, f, k, label) {
  const F = bsFilters(f.system).find(x => x.k === k), counts = new Map(), name = (F.name && label) || (v => v);
  for (const b of blocks) {
    if (!bsMatches(b, f, k)) continue;
    const vals = F.of(b);
    if (F.all && !f[k].every(v => vals.includes(v))) continue;
    for (const v of vals) counts.set(v, (counts.get(v) || 0) + 1);
  }
  for (const v of f[k]) if (!counts.has(v)) counts.set(v, 0);
  const rank = v => (F.order ? F.order.indexOf(v) : -1), abc = (a, b) => String(name(a)).localeCompare(String(name(b)));
  const late = v => (F.after && F.after(v) ? 1 : 0);
  return [...counts.entries()].sort((a, b) => (late(a[0]) - late(b[0])) || (F.order ? rank(a[0]) - rank(b[0]) : F.byCount ? (b[1] - a[1]) || abc(a[0], b[0]) : abc(a[0], b[0])))
    .map(([value, count]) => (late(value) ? { value, count, after: true } : { value, count }));
}

const _bsNum = s => parseInt((String(s || '').match(/\d+/) || ['0'])[0], 10);
const BS_SORT = {
  name: b => String(b.name).toLowerCase(), cr: b => bsCrValue(bsRank(b)), size: b => BS_SIZES.findIndex(s => s[0] === bsSize(b)),
  type: b => (_bsPf2(b) ? _bsPt.pf2Types(b).join(', ') : bsType(b)), ac: b => _bsNum(b.ac), hp: b => _bsNum(b.hp), source: b => b.source || '',
};
// Ties fall back to the name, so an equal CR still reads alphabetically.
function bsSorted(blocks, key, dir) {
  const val = BS_SORT[key] || BS_SORT.name;
  return blocks.slice().sort((a, b) => {
    const x = val(a), y = val(b);
    return ((x > y) - (x < y)) * dir || String(a.name).localeCompare(String(b.name));
  });
}

// A save the block lists wins; an ability it does not list saves at its modifier.
const BS_SAVE_ABBR = [/^(str|сил)/i, /^(dex|лов)/i, /^(con|тел)/i, /^(int|инт)/i, /^(wis|мдр)/i, /^(cha|хар)/i];
function bsSave(b, i) {
  if (_bsPf2(b)) return { value: '', listed: false };
  const hit = String(b.saves || '').split(/[,;]/).map(s => s.trim()).find(s => BS_SAVE_ABBR[i].test(s));
  if (hit) return { value: ((hit.match(/[+\-−]\s*\d+/) || [''])[0]).replace(/\s/g, '').replace('−', '-'), listed: true };
  const n = parseInt((b.abil || [])[i], 10);
  const m = Math.floor((n - 10) / 2);
  return { value: Number.isNaN(m) ? '' : (m >= 0 ? '+' : '') + m, listed: false };
}

// An export is a file of copies; importing one adds them, never replaces.
function bsExportFile(blocks) {
  return JSON.stringify({ evermist: 'bestiary', version: 1, monsters: blocks.map(b => { const c = Object.assign({}, b); delete c.id; return c; }) }, null, 1);
}
function bsReadFile(text) {
  let d;
  try { d = JSON.parse(text); } catch (_) { return null; }
  if (!d || d.evermist !== 'bestiary' || !Array.isArray(d.monsters)) return null;
  const clean = typeof combatCleanBlock === 'function' ? combatCleanBlock : require('./combatPlan.js').combatCleanBlock;
  return d.monsters.map(clean).filter(Boolean);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BS_FILTERS, BS_FILTERS_PF2, BS_PF2_LEVELS, BS_CRS, bsFilters, bsSize, bsType, bsAlign, bsMoves, bsCr, bsRank, bsCrValue, bsCrTable, bsNoFilter, bsFiltered, bsMatches,
    bsOptions, bsSorted, bsSave, bsExportFile, bsReadFile };
}
