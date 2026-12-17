'use strict';

// pf2Hazard.js — pure kernel: one Pathfinder 2e hazard (a trap, a haunt, an environmental hazard) into a record, from
// the same lines pf2Parse.js reads a creature from, and the hazard's own rules: its Initiative from Stealth, whether its
// strikes take the multiple attack penalty. Its kind for the Bestiary's Type filter is pf2Traits.js's. No DOM. Unit-tested; see
// test/pf2Hazard.test.js.

const PFH = (typeof module !== 'undefined' && module.exports) ? require('./pf2Parse.js')
  : { pfLine, pfEntry, pfStrike, pfSplit, pf2Blank, _pfTraits, _pfOpens, PF_SUB };

const PF_HAZARD_HEAD = /^(.*?)\s*\b(?:HAZARD|Hazard)\s+(-?\d+)\s*$/;
// The book's labels, and pf2.ru's put in English by pf2Parse.js's page reader.
const PFH_FIELD = /^(Complexity|Stealth|Description|Disable|AC|Routine|Reset|Speed|Immunities|Weaknesses|Resistances|Melee|Ranged)\b/;
const PFH_HP = /^(?:[\p{L}’'-]+\s+){0,3}(?:Hardness|HP)\b/u;
// A strike that takes no multiple attack penalty says so in its own text or the hazard's routine.
const PFH_NO_MAP = /no multiple attack penalty|doesn[’']t take (?:a|the) multiple attack penalty|does not take (?:a|the) multiple attack penalty|без штрафа за множественные атаки|не применяет штраф за множественные атаки/i;
// "(3 actions)", «(1 действие; ментальный)»: a routine's cost and traits.
const PFH_ROUTINE_COST = /^\((\d+)\s*(?:free\s+)?(?:actions?|действи[еяй])(?:\s*;\s*([^)]*))?\)\s*[:.]?\s*/i;
const PFH_COMPLEX = /^(?:complex|сложн\S*)$/i;

const pf2IsHazard = b => !!b && b.kind === 'hazard';
const _pfhSign = s => String(s).replace(/[–−]/g, '-');

// "DC 23 (trained)", "+11 (expert; DC 26 to notice the panel)", «СЛ 23 (экспертный)», "30 (or 0 if …) or detect magic".
function pf2StealthRead(text) {
  const s = _pfhSign(String(text || '').replace(/\u0003/g, ' ')).replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  const m = s.match(/^((?:DC|СЛ)\s*\+?\d+|[+-]\d+|\d+)\s*(?:\(([^()]*)\))?\s*([^]*)$/);
  if (!m) return { stealth: s, note: '' };
  return { stealth: m[1], note: [m[2], m[3].replace(/^[,;]\s*/, '')].filter(Boolean).join('; ') };
}

// The Initiative a complex hazard rolls: its Stealth modifier, or its DC less 10 when only a DC is printed. A simple
// hazard rolls none.
function pf2HazardInit(b) {
  if (!pf2IsHazard(b) || !b.complex) return '';
  const s = _pfhSign(String(b.stealth || '')).trim(), mod = s.match(/^([+-])(\d+)/), dc = s.match(/^(?:(?:DC|СЛ)\s*\+?)?(\d+)/);
  const n = mod ? +(mod[1] + mod[2]) : dc ? +dc[1] - 10 : NaN;
  return Number.isNaN(n) ? '' : (n >= 0 ? '+' : '') + n;
}


function pf2HazardBlank() {
  return Object.assign(PFH.pf2Blank(), { kind: 'hazard', complex: false, stealth: '', stealthNote: '', disable: '', lore: '',
    bt: '', hp2: '', reset: '', noMap: false });
}

// "AC 28; Fort +12, Ref +12": the AC with its note, the saves as one line as a creature's are kept.
function _pfhDefense(b, t) {
  t = t.replace(/Стойкость/g, 'Fort').replace(/Реакция/g, 'Ref').replace(/Воля/g, 'Will');
  const at = t.search(/\b(?:Fort|Ref|Will)\b/);
  b.ac = (at < 0 ? t : t.slice(0, at)).replace(/^AC\s*/, '').replace(/[\s,;.]+$/, '').trim();
  if (at >= 0) b.saves = _pfhSign(t.slice(at)).replace(/\s*,\s*/g, ', ').replace(/(\d)\s+(?=(?:Ref|Will)\b)/g, '$1, ').replace(/\.$/, '').trim();
}

// "Trapdoor Hardness 9; Trapdoor HP 36 (BT 18); Immunities critical hits": the first part's numbers on the record, a
// second part's (a control panel's) kept as a line.
function _pfhHealth(b, t) {
  const map = { immunities: 'immune', weaknesses: 'vuln', resistances: 'resist' };
  // pf2.ru ends each part with a full stop: «ПЗ 58. Невосприимчивость …».
  t = t.replace(/\.\s+(?=(?:[\p{L}’'-]+\s+){0,3}(?:Hardness|HP)\b)/gu, '; ').replace(/[.;,]?\s+(?=(?:Immunities|Weaknesses|Resistances)\s)/g, '; ');
  const parts = t.split(/\s*;\s*|,\s*(?=(?:[\p{L}’'-]+\s+){0,3}(?:Hardness|HP|Immunities|Weaknesses|Resistances)\b)/u);
  const extra = [];
  let part = null;
  for (const p of parts.map(x => x.trim()).filter(Boolean)) {
    const lst = p.match(/^(Immunities|Weaknesses|Resistances)\s+([^]*)$/);
    if (lst) { b[map[lst[1].toLowerCase()]] = lst[2].replace(/\.$/, '').trim(); continue; }
    const m = p.match(/^(.*?)\s*\b(Hardness|HP)\b\s*([^\d]*?)\s*(\d+)\s*([^]*)$/u);
    if (!m) { extra.push(p); continue; }
    const who = (m[1] || m[3]).replace(/^\((.*)\)$/, '$1').trim(), bt = m[5].match(/\((?:BT|ПП)\s*(\d+)\)/);
    const rest = m[5].replace(/\((?:BT|ПП)\s*\d+\)/, '').replace(/^[,\s]+|[,.\s]+$/g, '').trim();
    if (part === null) part = who;
    // A part named only on its hardness still owns the first hit points: «Твёрдость лезвий 30, ПЗ 30 каждое».
    if (who !== part && (m[2] === 'HP' ? b.hp : b.hardness)) { extra.push(p); continue; }
    if (m[2] === 'Hardness') b.hardness = m[4];
    else { b.hp = [m[4], rest, who && `(${who.toLowerCase()})`].filter(Boolean).join(' '); if (bt) b.bt = bt[1]; }
  }
  if (extra.length) b.hp2 = [b.hp2, extra.join('; ')].filter(Boolean).join('; ');
}

function _pfhRoutine(t) {
  const m = t.match(PFH_ROUTINE_COST), n = m ? +m[1] : 0;
  const cost = n >= 1 && n <= 3 ? String(n) : '';
  return { kind: 'routine', n: 'Routine', cost, traits: m && m[2] ? PFH.pfSplit(m[2], ',') : [], t: m && cost ? t.slice(m[0].length) : t };
}

// A hazard's lines, its head line first, into a record; null when the first line is no hazard head.
function pf2HazardFromLines(input) {
  const lines = input.map(PFH.pfLine).filter(l => l.t);
  if (!lines.length) return null;
  const h = lines[0].t.replace(/\u0003/g, ' ').match(PF_HAZARD_HEAD);
  if (!h) return null;
  const b = pf2HazardBlank();
  b.name = h[1].replace(/^[^\p{L}\d]+/u, '').replace(/\s*\(\d+\)$/, '').replace(/\s+/g, ' ').trim();
  if (!/\p{Ll}/u.test(b.name)) b.name = b.name.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (m, a, c) => a + c.toUpperCase()).replace(/ (Of|The|And|In|On|To) /g, m => m.toLowerCase());
  b.level = parseInt(_pfhSign(h[2]), 10);
  const bare = l => l.t.replace(/\u0003/g, ' ');
  const first = lines.findIndex((l, k) => k > 0 && /^(?:Complexity|Stealth|Description|Disable)\b/.test(bare(l)));
  const labelFont = first > 0 ? lines[first].lead : '';
  let i = 1;
  for (; i < lines.length && (first < 0 || i < first); i++) PFH._pfTraits(b, lines[i].t);
  if (b.traits.some(w => PFH_COMPLEX.test(w))) { b.complex = true; b.traits = b.traits.filter(w => !PFH_COMPLEX.test(w)); }
  const fields = [];
  let field = null, prev = '';
  for (; i < lines.length; i++) {
    const l = lines[i], t = bare(l);
    const known = PFH_FIELD.test(t) || PFH_HP.test(t) || /^(?:Fort|Ref|Will)\s[+-]?\d/.test(t);
    // A part's numbers broken onto the next line ("…; Spout" / "Hardness 8") and a numbered list item stay with
    // the field above.
    const goesOn = field && (field.kind === 'HP' && PFH_HP.test(t) || /^\d+\u0003/.test(l.t));
    const opens = !field || !goesOn && ((known && (!labelFont || l.lead === labelFont || !/\u0003/.test(l.t))) || PFH._pfOpens(l, prev, labelFont, lines[i + 1], field));
    if (!opens && field) { field.text += (/\p{L}-$/u.test(field.text) ? '' : ' ') + l.t; prev = l.t; continue; }
    field = { text: l.t, kind: (t.match(PFH_FIELD) || [])[1] || (PFH_HP.test(t) ? 'HP' : /^(?:Fort|Ref|Will)\b/.test(t) ? 'AC' : 'entry') };
    fields.push(field);
    prev = l.t;
  }
  for (const f of fields) {
    const raw = f.text.replace(/\s+/g, ' ').trim(), t = raw.replace(/\s*\u0003\s*/g, ' ').trim();
    const v = t.replace(/^\S+\s*/, '').trim();
    if (f.kind === 'Complexity') b.complex = /complex|сложн/i.test(v);
    else if (f.kind === 'Stealth') { const s = pf2StealthRead(v); b.stealth = s.stealth; b.stealthNote = s.note; }
    else if (f.kind === 'Description') b.lore = v;
    else if (f.kind === 'Disable') b.disable = v;
    else if (f.kind === 'AC') _pfhDefense(b, t);
    else if (f.kind === 'HP') _pfhHealth(b, t);
    else if (f.kind === 'Immunities' || f.kind === 'Weaknesses' || f.kind === 'Resistances') _pfhHealth(b, t);
    else if (f.kind === 'Speed') b.speed = v.replace(/\.$/, '');
    else if (f.kind === 'Reset') b.reset = v;
    else if (f.kind === 'Routine') b.secs.Offense.push(_pfhRoutine(v));
    else if (f.kind === 'Melee' || f.kind === 'Ranged') b.secs.Offense.push(PFH.pfStrike(f.kind, v));
    else b.secs.Offense.push(PFH.pfEntry(raw));
  }
  for (const e of b.secs.Offense) e.t = e.t.replace(/[ \t]{2,}/g, ' ');
  b.noMap = b.secs.Offense.some(e => PFH_NO_MAP.test(e.t));
  if (b.noMap) for (const e of b.secs.Offense) if (e.damage) e.damage = e.damage.replace(/[;,]?\s*(?:and\s+)?(?:no multiple attack penalty|без штрафа за множественные атаки)\s*$/i, '').trim();
  for (const k of ['ac', 'hp', 'speed', 'immune', 'vuln', 'resist', 'disable', 'lore', 'reset', 'stealthNote', 'hp2']) b[k] = _pfhSign(b[k]).replace(/\s{2,}/g, ' ').replace(/\s+([,;)])/g, '$1').trim();
  return b;
}

// Why a hazard cannot be trusted, or ''. Stealth and Disable are what every hazard prints.
function pf2HazardUnclean(b) {
  if (!b || !b.name || b.name.length > 60 || !Number.isInteger(b.level)) return 'no name or level';
  if (!/\d/.test(b.stealth)) return 'no Stealth';
  if (!b.disable) return 'no Disable';
  if (b.ac && !/^\d+/.test(b.ac)) return 'AC not read';
  if (b.hp && !/^\d+/.test(b.hp)) return 'HP not read';
  const entries = b.secs.Offense;
  for (const e of entries) {
    if (!e.n) return 'an ability without a name';
    if (e.n.split(' ').length > 7) return 'an ability name that is a sentence';
    if ((e.kind === 'melee' || e.kind === 'ranged') && !e.bonus) return 'a Strike not read';
  }
  const all = [b.name, b.stealthNote, b.disable, b.lore, b.ac, b.hp, b.immune, b.reset, ...entries.map(e => e.n + ' ' + e.t)].join('\n');
  if (/\p{Ll}{2}\p{Lu}{2,}|\p{Lu}{3,}\p{Ll}{2}|©|https?:|www\./u.test(all)) return 'page text inside it';
  return '';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PF_HAZARD_HEAD, PFH_NO_MAP, pf2IsHazard, pf2StealthRead, pf2HazardInit, pf2HazardBlank, pf2HazardFromLines, pf2HazardUnclean };
}
