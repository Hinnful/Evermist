'use strict';

// pf2EditPlan.js — pure kernel: the values of a Pathfinder 2e creature that are one line of text on its page, written into the record in the shape
// pf2Parse.js writes: the traits line, the saves, AC and HP, and a Strike's and a caster's own text put together from their fields. A value typed
// back unchanged changes nothing, so an edit never rewrites what the DM did not touch.

const PFE = (typeof module !== 'undefined' && module.exports) ? require('./pf2Parse.js') : { pfSplit, PF_RU_WORDS };

const PFE_RARITY = /^(?:common|uncommon|rare|unique)$/;
const PFE_SIZE = /^(?:tiny|small|medium|large|huge|gargantuan)$/;
const _pfeOrd = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

const PFE_COMPLEX = /^(?:complex|сложн\S*)$/i;

const _pfeWord = w => { const l = String(w).toLowerCase(); return PFE.PF_RU_WORDS[l] || l; };
const _pfeJson = x => JSON.stringify(x);
const pf2IsStrike = e => !!e && (e.kind === 'melee' || e.kind === 'ranged');

// ── Rarity, size and traits: "Rare, Large, Dragon, Fire"; a complex hazard's line says "Complex" ──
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

// ── A Strike's `t`, the reader's "name +14 (traits), Damage …", and a caster's, "DC 27, attack +19; 5th heal" ──
function _pfeStrikeT(e) {
  const hit = e.damage ? ', Damage ' + e.damage : e.effect ? ', Effect ' + e.effect : '';
  return [e.n, e.bonus].filter(Boolean).join(' ') + ((e.traits || []).length ? ` (${e.traits.join(', ')})` : '') + hit;
}

function _pfeSpellsT(e) {
  const head = [e.dc && 'DC ' + e.dc, e.attack && 'attack ' + e.attack, e.focus && e.focus + ' Focus Points'].filter(Boolean).join(', ');
  const ranks = e.ranks.map(r => [r.rank, r.slots && `(${r.slots} slots)`, r.spells.join(', ')].filter(Boolean).join(' ')).filter(Boolean);
  return [head, ...ranks].filter(Boolean).join('; ');
}

// Writes `text` at `path`: "traits", "saves.fort", "ac.note". Answers whether anything changed.
function pf2EditSet(b, path, text) {
  const p = path.split('.'), was = b[p[0]];
  if (path === 'traits') return _pfeTraitsSet(b, text);
  if (p[0] === 'saves') b.saves = _pfeSavesSet(b.saves, p[1], text);
  else b[p[0]] = _pfeBigSet(b[p[0]], p[1], text, p[0] === 'hp' ? ',' : '(');
  return String(b[p[0]]) !== String(was || '');
}

// A caster with nothing in it, in the reader's shape.
const pf2BlankCaster = () => ({ kind: 'spells', n: '', cost: '', dc: '', attack: '', focus: '', ranks: [], t: '' });

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { pf2EditSet, pf2SavesRead, pf2BigRead, pf2BlankCaster, pf2IsStrike, _pfeStrikeT, _pfeSpellsT, _pfeOrd };
}
