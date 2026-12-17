'use strict';

// pf2Strikes.js — pure kernel: a Pathfinder 2e record's strikes (`secs.Offense` of kind melee or ranged, pf2Parse.js)
// as the fight table's pills: the three bonuses of the multiple attack penalty, each damage part with its type, and
// the tail that is no damage («Хватка», "Knockdown") as an effect. No DOM. Unit-tested; see test/pf2Strikes.test.js.

// A damage type by its stem, English or Russian, onto the D&D type whose glyph and colour it wears (CB_DAMAGE_LOOK);
// spirit and bleed have no D&D pair and wear none.
const PF2_DAMAGE_STEMS = [
  [/pierc|колющ/i, 'piercing'], [/slash|режущ/i, 'slashing'], [/bludgeon|дробящ/i, 'bludgeoning'],
  [/fire|огн/i, 'fire'], [/cold|холод/i, 'cold'], [/electric|электрич/i, 'lightning'], [/acid|кислот/i, 'acid'],
  [/sonic|звук/i, 'thunder'], [/force|силов/i, 'force'], [/vitality|жизненн/i, 'radiant'], [/void|пустот/i, 'necrotic'],
  [/mental|ментальн/i, 'psychic'], [/poison|яд/i, 'poison'], [/spirit|дух/i, ''], [/bleed|кровотеч/i, ''],
];
const PF2_DICE = /\d+\s*[dкД]\s*\d+(?:\s*[+\-−–]\s*\d+)?/;
const PF2_PERSISTENT = /persistent|продолжительн\S*/i;

const _p2Sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);
const _p2Cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

function _pfsIsStrike(e) { return !!e && (e.kind === 'melee' || e.kind === 'ranged'); }

// An agile weapon's penalty steps by 4, any other by 5.
function pf2StrikeBonuses(bonus, traits) {
  const n = parseInt(String(bonus).replace(/[−–]/g, '-'), 10);
  if (Number.isNaN(n)) return [];
  const step = (traits || []).some(x => /^(?:agile|быстр)/i.test(String(x).trim())) ? 4 : 5;
  return [n, n - step, n - 2 * step].map(_p2Sign);
}

function pf2DamageType(text) {
  const hit = PF2_DAMAGE_STEMS.find(([re]) => re.test(text));
  return hit ? hit[1] : '';
}

// "2d8+9 bludgeoning plus 1d6 persistent fire and Knockdown" into damage parts and effects.
function pf2DamageParts(damage) {
  const parts = [], effects = [];
  for (const raw of String(damage || '').split(/\s+(?:plus|плюс|and|и)\s+|\s*;\s*/i)) {
    const s = raw.trim().replace(/\.$/, '');
    if (!s) continue;
    const dice = s.match(PF2_DICE);
    if (!dice) { effects.push(_p2Cap(s)); continue; }
    const rest = s.slice(dice.index + dice[0].length), per = rest.match(PF2_PERSISTENT);
    parts.push({ dmg: dice[0].replace(/\s+/g, '').replace(/[−–]/g, '-') + (per ? ' ' + per[0] : ''), type: pf2DamageType(rest) });
  }
  return { parts, effects };
}

// A hazard's strike that takes no multiple attack penalty (`noMap`, pf2Hazard.js) has one bonus, and the words saying
// so are no effect of the hit.
const PF2_NO_MAP_WORDS = /multiple attack penalty|штраф\S* за множественные атаки/i;

// One strike as a pill: { pf2, n, t, hits, parts, effects }. A strike with no bonus read stays a fallback pill.
function pf2StrikePill(s, noMap) {
  const n = _p2Cap(s.n || ''), t = _p2Cap(s.t || '');
  const hits = pf2StrikeBonuses(s.bonus, s.traits).slice(0, noMap ? 1 : 3);
  if (!hits.length) return { fallback: true, n: n || t.split(' ')[0] || '?', t };
  const d = pf2DamageParts(s.damage);
  if (s.effect) d.effects.push(...pf2DamageParts(s.effect).effects);
  return { pf2: true, n, t, hits, parts: d.parts, effects: noMap ? d.effects.filter(x => !PF2_NO_MAP_WORDS.test(x)) : d.effects };
}

function pf2Strikes(sb) {
  const off = (sb && sb.secs && sb.secs.Offense) || [];
  return off.filter(_pfsIsStrike).map(s => pf2StrikePill(s, !!sb.noMap));
}

// The plain line a double-click starts the DM's own line from.
function pf2StrikeLine(sb) {
  return pf2Strikes(sb).filter(a => !a.fallback)
    .map(a => `${a.n} ${a.hits.join('/')} ${a.parts.map(p => p.dmg).concat(a.effects).join(' + ')}`.trim()).join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PF2_DAMAGE_STEMS, pf2StrikeBonuses, pf2DamageType, pf2DamageParts, pf2StrikePill, pf2Strikes, pf2StrikeLine };
}
