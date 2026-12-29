'use strict';

// pf2EditPlan.js — pure kernel of a Pathfinder 2e creature's edit mode: each value the page shows as one line of text,
// and that text written back into the record in the shape pf2Parse.js writes. A value typed back unchanged changes
// nothing, so an edit never rewrites what the DM did not touch.

const PFE = (typeof module !== 'undefined' && module.exports) ? require('./pf2Parse.js') : { pfSplit, PF_RU_WORDS };

// The costs `pfEntry` writes, in the order the menu offers them.
const PF2_EDIT_COSTS = ['', '1', '2', '3', 'free', 'reaction', '1-2', '1-3', '2-3'];
const PFE_RARITY = /^(?:common|uncommon|rare|unique)$/;
const PFE_SIZE = /^(?:tiny|small|medium|large|huge|gargantuan)$/;
const PFE_MELEE = /^(?:melee|ближний бой)$/i, PFE_RANGED = /^(?:ranged|дальний бой)$/i;
const PFE_CANTRIP = /^(?:Cantrips|Фокусы)/, PFE_CONSTANT = /^(?:Constant|Постоянные)/;
const PFE_SLOTS = /\s*\((?:(\d+)\s*(?:slots?|ячей\S*)|(?:slots?|ячейки|ячеек)\s*:?\s*(\d+))\)/i;

const _pfeOrd = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

// The words the page shows; the app passes Russian ones, a test the English.
const PF2_EDIT_WORDS = {
  rarity: { uncommon: 'Uncommon', rare: 'Rare', unique: 'Unique' },
  size: { tiny: 'Tiny', small: 'Small', medium: 'Medium', large: 'Large', huge: 'Huge', gargantuan: 'Gargantuan' },
  melee: 'melee', ranged: 'ranged', cantrips: 'Cantrips', constant: 'Constant',
  rank: n => _pfeOrd(+n), slots: n => `(${n} slots)`, complex: 'Complex',
};
const PFE_COMPLEX = /^(?:complex|сложн\S*)$/i;

const _pfeWord = w => { const l = String(w).toLowerCase(); return PFE.PF_RU_WORDS[l] || l; };
const _pfeJson = x => JSON.stringify(x);
const pf2IsStrike = e => !!e && (e.kind === 'melee' || e.kind === 'ranged');

// ── Level, rarity, size and traits: "Rare, Large, Dragon, Fire"; a complex hazard's line starts "Complex" ──
function _pfeTraitsLine(b, W) {
  return [b.kind === 'hazard' && b.complex && W.complex, b.rarity && b.rarity !== 'common' && (W.rarity[b.rarity] || b.rarity), b.size && (W.size[b.size] || b.size), ...(b.traits || [])].filter(Boolean).join(', ');
}

function _pfeTraitsSet(b, line) {
  let rarity = 'common', size = '', complex = false;
  const traits = [];
  for (const w of PFE.pfSplit(line, ',')) {
    const en = _pfeWord(w);
    if (b.kind === 'hazard' && PFE_COMPLEX.test(w)) complex = true;
    else if (PFE_RARITY.test(en)) rarity = en; else if (PFE_SIZE.test(en)) size = en; else traits.push(w);
  }
  let changed = false;
  if (b.kind === 'hazard' && !!b.complex !== complex) { b.complex = complex; changed = true; }
  if ((b.rarity || 'common') !== rarity) { b.rarity = rarity; changed = true; }
  if ((b.size || '') !== size) { b.size = size; changed = true; }
  if (_pfeJson(b.traits || []) !== _pfeJson(traits)) { b.traits = traits; changed = true; }
  return changed;
}

// ── The saves are one string, "Fort +11, Ref +11, Will +12; note", as `_pfDefense` writes it ──
const PFE_SAVES = { fort: 'Fort', ref: 'Ref', will: 'Will' };

function pf2SavesRead(s) {
  const str = String(s || ''), v = k => (str.match(new RegExp(`\\b${PFE_SAVES[k]} ([+\\-−]?\\d+)`)) || [])[1] || '';
  return { fort: v('fort'), ref: v('ref'), will: v('will'), note: str.split(';').slice(1).join(';').trim() };
}

function _pfeSavesSet(s, k, text) {
  const str = String(s || ''), v = String(text).trim(), cur = pf2SavesRead(str);
  if (cur[k] === v) return str;
  const head = str.split(';')[0].trim();
  if (k === 'note') return [head, v].filter(Boolean).join('; ');
  const re = new RegExp(`(\\b${PFE_SAVES[k]} )([+\\-−]?\\d+)`);
  if (v && re.test(head)) return str.replace(re, `$1${v}`);
  const all = Object.assign(cur, { [k]: v });
  const nh = Object.keys(PFE_SAVES).filter(x => all[x]).map(x => `${PFE_SAVES[x]} ${all[x]}`).join(', ');
  return [nh, cur.note].filter(Boolean).join('; ');
}

// ── AC and HP: a number and a note, the note's joint kept ("60, regeneration 10", "20 (22 with shield raised)") ──
function pf2BigRead(v) {
  const s = String(v || ''), m = s.match(/^\s*(\d+)\s*(.*)$/);
  if (!m) return { n: s, note: '', sep: '' };
  const rest = m[2].trim();
  if (/^[,;]/.test(rest)) return { n: m[1], note: rest.slice(1).trim(), sep: rest[0] };
  const br = rest.match(/^\((.*)\)$/);
  return br ? { n: m[1], note: br[1], sep: '(' } : { n: m[1], note: rest, sep: rest ? ' ' : '' };
}

function _pfeBigSet(v, part, text, sep0) {
  const cur = pf2BigRead(v), t = String(text).trim();
  if (cur[part] === t) return String(v || '');
  const next = Object.assign(cur, { [part]: t }), sep = cur.sep || sep0;
  if (!next.note) return next.n;
  if (!/^\d+$/.test(next.n)) return [next.n, next.note].filter(Boolean).join(' ');
  return sep === '(' ? `${next.n} (${next.note})` : sep === ' ' ? `${next.n} ${next.note}` : `${next.n}${sep} ${next.note}`;
}

// ── A Strike: its kind is the traits line's first item, its `t` the reader's "name +14 (traits), Damage …" ──
function _pfeStrikeTraits(e, W) { return [e.kind === 'ranged' ? W.ranged : W.melee, ...(e.traits || [])].join(', '); }

function _pfeStrikeT(e) {
  const hit = e.damage ? ', Damage ' + e.damage : e.effect ? ', Effect ' + e.effect : '';
  return [e.n, e.bonus].filter(Boolean).join(' ') + ((e.traits || []).length ? ` (${e.traits.join(', ')})` : '') + hit;
}

function _pfeStrikeSet(e, f, text) {
  const v = String(text).trim();
  if (f === 'traits') {
    const items = PFE.pfSplit(text, ',');
    let kind = e.kind;
    if (items.length && PFE_MELEE.test(items[0])) { kind = 'melee'; items.shift(); } else if (items.length && PFE_RANGED.test(items[0])) { kind = 'ranged'; items.shift(); }
    if (kind === e.kind && _pfeJson(items) === _pfeJson(e.traits || [])) return false;
    e.kind = kind;
    e.traits = items;
  } else if (f === 'damage') {
    const k = e.effect && !e.damage ? 'effect' : 'damage';
    if ((e[k] || '') === v) return false;
    e[k] = v;
  } else {
    if ((e[f] || '') === v) return false;
    e[f] = v;
  }
  e.t = _pfeStrikeT(e);
  return true;
}

// ── A caster's spells: a rank row is its label and a line of spells; `t` the reader's "DC 27, attack +19; 5th heal" ──
function _pfeRankKind(rank) { return PFE_CANTRIP.test(rank) ? 'cantrip' : PFE_CONSTANT.test(rank) ? 'constant' : ''; }

function _pfeRankLabel(r, W) {
  const k = _pfeRankKind(r.rank), n = (String(r.rank).match(/\d+/) || [''])[0];
  const label = k === 'cantrip' ? W.cantrips : k === 'constant' ? W.constant : n ? W.rank(n) : '';
  return r.slots ? [label, W.slots(r.slots)].filter(Boolean).join(' ') : label;
}

function _pfeRankSet(r, text) {
  const s = String(text).trim(), sl = s.match(PFE_SLOTS), slots = sl ? sl[1] || sl[2] : '';
  const label = s.replace(PFE_SLOTS, '').trim();
  const k = /^(?:cantrips|заговоры|фокусы)/i.test(label) ? 'cantrip' : /^(?:constant|всегда|постоянные)/i.test(label) ? 'constant' : '';
  const n = (label.match(/\d+/) || [''])[0];
  const same = k === _pfeRankKind(r.rank) && (k || n === (String(r.rank).match(/\d+/) || [''])[0]);
  const rank = same ? r.rank : k === 'cantrip' ? 'Cantrips' : k === 'constant' ? 'Constant' : n ? _pfeOrd(+n) : '';
  if (rank === r.rank && slots === (r.slots || '')) return false;
  r.rank = rank;
  r.slots = slots;
  return true;
}

function _pfeSpellsT(e) {
  const head = [e.dc && 'DC ' + e.dc, e.attack && 'attack ' + e.attack, e.focus && e.focus + ' Focus Points'].filter(Boolean).join(', ');
  const ranks = e.ranks.map(r => [r.rank, r.slots && `(${r.slots} slots)`, r.spells.join(', ')].filter(Boolean).join(' ')).filter(Boolean);
  return [head, ...ranks].filter(Boolean).join('; ');
}

function _pfeSpellsSet(e, f, j, text) {
  const v = String(text).trim();
  if (f === 'rank') { if (!_pfeRankSet(e.ranks[j], v)) return false; }
  else if (f === 'spells') {
    const list = PFE.pfSplit(text, ',').map(x => x.replace(/\s+/g, ' '));
    if (_pfeJson(list) === _pfeJson(e.ranks[j].spells)) return false;
    e.ranks[j].spells = list;
  } else {
    if ((e[f] || '') === v) return false;
    e[f] = v;
  }
  e.t = _pfeSpellsT(e);
  return true;
}

// ── One path for every value the page derives: "level", "traits", "saves.fort", "ac.note", "secs.Offense.2.bonus",
// "secs.Offense.3.ranks.0.spells" ──
function _pfeAt(b, path) {
  const p = path.split('.');
  return { p, e: p[0] === 'secs' ? (b.secs[p[1]] || [])[+p[2]] : null };
}

function pf2EditValue(b, path, W) {
  const w = W || PF2_EDIT_WORDS, { p, e } = _pfeAt(b, path);
  if (path === 'level') return b.level == null ? '' : String(b.level);
  if (path === 'traits') return _pfeTraitsLine(b, w);
  if (p[0] === 'saves') return pf2SavesRead(b.saves)[p[1]];
  if (p[0] === 'ac' || p[0] === 'hp') return pf2BigRead(b[p[0]])[p[1]];
  if (!e) return '';
  const f = p[3];
  if (f === 'ranks') return p[5] === 'rank' ? _pfeRankLabel(e.ranks[+p[4]], w) : e.ranks[+p[4]].spells.join(', ');
  if (f === 'traits') return pf2IsStrike(e) ? _pfeStrikeTraits(e, w) : (e.traits || []).join(', ');
  if (f === 'damage') return e.damage || e.effect || '';
  return e[f] || '';
}

// Writes `text` at `path`; null when nothing changed, else the record's top field and, for a spell list, its old name
// (its crystals are keyed by name and position, so they no longer match).
function pf2EditSet(b, path, text) {
  const { p, e } = _pfeAt(b, path), v = String(text).trim();
  if (path === 'level') {
    if (v && !/^[+-]?\d+$/.test(v)) return null;   // letters leave it as it was
    const n = v ? parseInt(v, 10) : null;
    if (n === b.level || (n === null && b.level == null)) return null;
    b.level = n;
    return { field: 'level' };
  }
  if (path === 'traits') return _pfeTraitsSet(b, text) ? { field: 'traits' } : null;
  if (p[0] === 'saves') {
    const s = _pfeSavesSet(b.saves, p[1], text);
    if (s === String(b.saves || '')) return null;
    b.saves = s;
    return { field: 'saves' };
  }
  if (p[0] === 'ac' || p[0] === 'hp') {
    const s = _pfeBigSet(b[p[0]], p[1], text, p[0] === 'hp' ? ',' : '(');
    if (s === String(b[p[0]] || '')) return null;
    b[p[0]] = s;
    return { field: p[0] };
  }
  if (!e) return null;
  const f = p[3];
  if (f === 'cost') {
    if (!PF2_EDIT_COSTS.includes(v) || (e.cost || '') === v) return null;
    e.cost = v;
    return { field: 'secs' };
  }
  if (e.kind === 'spells') {
    const old = e.n;
    return _pfeSpellsSet(e, f === 'ranks' ? p[5] : f, +p[4], text) ? { field: 'secs', spellsOf: old } : null;
  }
  if (pf2IsStrike(e)) return _pfeStrikeSet(e, f, text) ? { field: 'secs' } : null;
  if (f === 'traits') {
    const list = PFE.pfSplit(text, ',');
    if (_pfeJson(list) === _pfeJson(e.traits || [])) return null;
    e.traits = list;
    return { field: 'secs' };
  }
  return null;
}

// Every derived value's path, in page order.
function pf2EditPaths(b) {
  const out = ['level', 'traits', 'ac.n', 'ac.note', 'hp.n', 'hp.note', 'saves.fort', 'saves.ref', 'saves.will', 'saves.note'];
  for (const s of ['Top', 'Defense', 'Offense']) (b.secs[s] || []).forEach((e, i) => {
    const p = `secs.${s}.${i}.`;
    if (e.kind === 'spells') {
      out.push(p + 'n', p + 'dc', p + 'attack', p + 'focus');
      e.ranks.forEach((r, j) => out.push(`${p}ranks.${j}.rank`, `${p}ranks.${j}.spells`));
    } else {
      out.push(p + 'cost', p + 'traits');
      if (pf2IsStrike(e)) out.push(p + 'n', p + 'bonus', p + 'damage');
    }
  });
  return out;
}

// ── The page's sections: Traits and Defense are their own lists, Strikes, Spells and Actions the Offense by kind ──
const PF2_EDIT_SECS = [['top', 'Traits'], ['def', 'Defense'], ['str', 'Strikes'], ['sp', 'Spells'], ['act', 'Actions']];
const _PFE_SEC = { top: ['Top', () => true], def: ['Defense', () => true], str: ['Offense', pf2IsStrike],
  sp: ['Offense', e => e.kind === 'spells'], act: ['Offense', e => !e.kind], rt: ['Offense', e => e.kind === 'routine'] };

// The section's entries as their paths into the record.
function pf2SecPaths(b, k) {
  const [s, fits] = _PFE_SEC[k];
  return (b.secs[s] || []).map((e, i) => fits(e) ? `secs.${s}.${i}` : null).filter(Boolean);
}

function pf2BlankEntry(k) {
  if (k === 'str') return { kind: 'melee', n: '', cost: '1', bonus: '', traits: [], damage: '', effect: '', t: '' };
  if (k === 'rt') return { kind: 'routine', n: 'Routine', cost: '', traits: [], t: '' };
  if (k === 'sp') return { kind: 'spells', n: '', cost: '', dc: '', attack: '', focus: '', ranks: [pf2BlankRank()], t: '' };
  return { n: '', cost: '', traits: [], t: '' };
}

function pf2BlankRank() { return { rank: '', slots: '', spells: [] }; }

// A blank entry of the section's kind at its end; answers its path.
function pf2SecAdd(b, k) {
  const s = _PFE_SEC[k][0];
  if (!b.secs[s]) b.secs[s] = [];
  b.secs[s].push(pf2BlankEntry(k));
  return `secs.${s}.${b.secs[s].length - 1}`;
}

function pf2SecRemove(b, k) {
  const [s, fits] = _PFE_SEC[k];
  if (b.secs[s]) b.secs[s] = b.secs[s].filter(e => !fits(e));
}

function pf2EntryRemove(b, path) {
  const p = path.split('.');
  if (b.secs[p[1]]) b.secs[p[1]].splice(+p[2], 1);
}

function pf2EntryAt(b, path) { return _pfeAt(b, path).e; }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PF2_EDIT_COSTS, PF2_EDIT_WORDS, PF2_EDIT_SECS, pf2EditValue, pf2EditSet, pf2EditPaths, pf2SavesRead, pf2BigRead,
    pf2SecPaths, pf2SecAdd, pf2SecRemove, pf2EntryRemove, pf2EntryAt, pf2BlankEntry, pf2BlankRank, pf2IsStrike };
}
