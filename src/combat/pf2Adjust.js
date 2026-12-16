'use strict';

// pf2Adjust.js — pure kernel: a Pathfinder 2e creature made elite or weak by the rules' adjustments, as a copy the
// fight row reads (`row.adj`); the row's stored copy keeps the creature's own numbers, so the previous release shows
// them. No DOM. Unit-tested; see test/pf2Adjust.test.js.

const PF2_ADJ = ['elite', 'weak'];
const pf2CleanAdj = a => (PF2_ADJ.includes(a) ? a : null);

// Elite is a level up, two from -1 or 0; weak a level down, two from 1.
function pf2AdjLevel(level, adj) {
  if (!Number.isInteger(level) || !pf2CleanAdj(adj)) return level;
  if (adj === 'elite') return level + (level <= 0 ? 2 : 1);
  return level - (level === 1 ? 2 : 1);
}

// Hit points by the creature's own level.
function pf2AdjHp(level, adj) {
  const l = Number.isInteger(level) ? level : 1;
  if (adj === 'elite') return l <= 1 ? 10 : l <= 4 ? 15 : l <= 19 ? 20 : 30;
  if (adj === 'weak') return -(l <= 2 ? 10 : l <= 5 ? 15 : l <= 20 ? 20 : 30);
  return 0;
}

// A weak creature below level 1 has no such version.
function pf2CanWeaken(b) { return !!b && Number.isInteger(b.level) && b.level >= 1; }

const _p2aSign = n => (n >= 0 ? '+' : '-') + Math.abs(n);
const _p2aNum = s => parseInt(String(s).replace(/[−–]/g, '-').replace(/\s/g, ''), 10);
// Every signed number in a line moved by d: "Athletics +12, Stealth +7".
const _p2aSigned = (s, d) => String(s || '').replace(/[+\-−–]\s?\d+/g, m => _p2aSign(_p2aNum(m) + d));
// The first number, never under `min`.
const _p2aFirst = (s, d, min) => String(s || '').replace(/\d+/, m => String(Math.max(min, Number(m) + d)));

// "2d8+9 bludgeoning" → "2d8+11 bludgeoning": the first dice expression's flat part.
function pf2AdjDamage(damage, d) {
  return String(damage || '').replace(/(\d+\s*[dкД]\s*\d+)(\s*[+\-−–]\s*\d+)?/, (m, dice, flat) => {
    const n = (flat ? _p2aNum(flat) : 0) + d;
    return dice + (n ? _p2aSign(n) : '');
  });
}

// The copy as an elite or weak creature, or the record itself for neither.
function pf2Adjust(b, adj) {
  const a = pf2CleanAdj(adj);
  if (!b || !a) return b;
  const d = a === 'elite' ? 2 : -2, c = JSON.parse(JSON.stringify(b));
  c.level = pf2AdjLevel(b.level, a);
  c.ac = _p2aFirst(b.ac, d, 0);
  c.hp = _p2aFirst(b.hp, pf2AdjHp(b.level, a), 1);
  c.perception = String(b.perception || '').replace(/^[+\-−–]?\d+/, m => _p2aSign(_p2aNum(m) + d));
  c.skills = _p2aSigned(b.skills, d);
  const saves = String(b.saves || '').split(';');
  saves[0] = saves[0].replace(/\b(Fort|Ref|Will)\s+([+\-−–]?\d+)/g, (m, k, n) => `${k} ${_p2aSign(_p2aNum(n) + d)}`);
  c.saves = saves.join(';');
  for (const e of (c.secs && c.secs.Offense) || []) {
    if ((e.kind === 'melee' || e.kind === 'ranged') && e.bonus) {
      const bonus = _p2aSign(_p2aNum(e.bonus) + d), damage = pf2AdjDamage(e.damage, d);
      e.t = String(e.t || '').replace(e.bonus, bonus).replace(e.damage || '\u0000', damage);
      e.bonus = bonus;
      e.damage = damage;
    }
    if (e.kind === 'spells') {
      if (e.dc) e.dc = String(_p2aNum(e.dc) + d);
      if (e.attack) e.attack = _p2aSign(_p2aNum(e.attack) + d);
    }
  }
  return c;
}

// The name with the new version's prefix, the old one's taken off only while the name still carries it. `fmt(adj,
// base)` writes a version's name in the interface language, `fmt(null, base)` the base itself.
function pf2AdjName(name, from, to, fmt) {
  let base = String(name || '');
  if (pf2CleanAdj(from)) {
    const [pre, post] = fmt(from, '\u0001').split('\u0001');
    if (base.length > pre.length + post.length && base.startsWith(pre) && base.endsWith(post)) base = base.slice(pre.length, base.length - post.length);
  }
  return pf2CleanAdj(to) ? fmt(to, base) : base;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PF2_ADJ, pf2CleanAdj, pf2AdjLevel, pf2AdjHp, pf2CanWeaken, pf2AdjDamage, pf2Adjust, pf2AdjName };
}
