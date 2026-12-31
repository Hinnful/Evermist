'use strict';

// pf2Parse.js — pure kernel: one Pathfinder 2e stat block, English, into a creature record. A line is plain text
// or "font\u0001lead\u0001text"; \u0003 marks where a label ends when the source knows it (a book's label font,
// a page's bold). The record keeps the D&D entry's field names where they mean the same thing.

const PF_HEAD = /^(.*?)\s*\b(?:CREATURE|Creature)\s+(-?\d+)\s*$/;
const PF_SIZE = /^(?:tiny|small|medium|large|huge|gargantuan)$/i;
const PF_RARITY = /^(?:uncommon|rare|unique)$/i;
const PF_ALIGN = /^(?:LG|NG|CG|LN|N|CN|LE|NE|CE)$/;
// A Russian block's size, rarity and alignment, kept under the English key the filters read.
const PF_RU_WORDS = { крошечный: 'tiny', маленький: 'small', небольшой: 'small', средний: 'medium', крупный: 'large', большой: 'large',
  огромный: 'huge', громадный: 'gargantuan', исполинский: 'gargantuan', необычный: 'uncommon', редкий: 'rare',
  уникальный: 'unique', ЗД: 'LG', НД: 'NG', ХД: 'CG', ЗН: 'LN', Н: 'N', ХН: 'CN', ЗЗ: 'LE', НЗ: 'NE', ХЗ: 'CE' };
const PF_COST = { 'one-action': '1', 'two-actions': '2', 'three-actions': '3', 'free-action': 'free', reaction: 'reaction' };
const PF_GLYPH = /\[(one-action|two-actions|three-actions|free-action|reaction)\]/;
const PF_NUM = '[+\\-–−]?\\d+';
// What goes on inside an ability: never an ability of its own.
const PF_SUB = /^(?:Critical Success|Success|Critical Failure|Failure|Trigger|Effect|Frequency|Requirements?|Prerequisite|Saving Throw|Onset|Maximum Duration|Stage \d+|Activate|Cost|Heightened|Special|Range|Targets?|Area|Duration|Defense|Критический успех|Успех|Критический провал|Провал|Условие|Эффект|Частота|Требования|Испытание|Начало|Максимальная длительность|Стадия \d+)(?![\p{L}])/u;
// A line that goes on with the field above whatever its font: "Wis +2, Cha +0", "Damage 2d8+9", "5th fireball".
// A list inside an ability goes on with it too: "• Smart Puppet The smart…", "1 Spongy Flesh The creature…".
const PF_WRAP = /^(?:Dex|Con|Int|Wis|Cha|Damage|\d+(?:st|nd|rd|th)|Cantrips|Constant|Immunities|Weaknesses|Resistances|Hardness)\b|^\(\d+(?:st|nd|rd|th)\)|^•|^\d+\s/;
const PF_TOP = /^(?:Perception|Languages|Skills|Str|Items)\b/;
const PF_SPELLS = /^(?:[A-Z][a-z]+(?: [A-Z][a-z]+){0,2} Spells|Rituals)\b/;
// A Russian spell list is named by its bold label: "Врождённые оккультные заклинания", "Ритуалы".
const PF_SPELLS_RU = /заклинания|^Ритуалы/i;
// A constant spell's further ranks drop the word: "Constant (9th) unfettered movement; (8th) truesight".
const PF_RANK = /^(\d+(?:st|nd|rd|th)|Cantrips(?: \(\d+(?:st|nd|rd|th)\))?|Constant(?: \(\d+(?:st|nd|rd|th)\))?|\(\d+(?:st|nd|rd|th)\)|\d+ круг|(?:Фокусы|Постоянные)(?: \(\d+ круг\))?)\s+([^]*)$/;
// A pasted ability's name stops where a sentence opens.
const PF_OPENER = /^(?:The|A|An|When|If|Each|This|That|It|Its|While|Once|As|At|In|On|Any|All|Until|After|Before|Whenever|You|Your|They|Their|He|She|His|Her|With|For|Every|Up|No|Only|Some|Most|Creatures?|Enemies|Allies|Unlike|Even|Instead|Whatever|Whoever)$/;

// read_stat_block's marks written back: a heading entry `{@head Name}` on its own line, list ("- ") and table ("| a |")
// lines kept apart by PF_NL until the text is cleaned.
const PF_HEAD_MARK = /^\{@head ([^{}]+)\}$/;
const PF_OWN_LINE = /^- |^\|.*\|$/;
const PF_NL = '\u0004';
const PF_NL_AT = /\s*\u0004\s*/g;

const pfSign = s => String(s).replace(/[–−]/g, '-');

// Split at ";" or "," outside brackets.
function pfSplit(s, sep) {
  const out = [];
  let depth = 0, cur = '';
  for (const c of String(s)) {
    if (c === '(' || c === '[') depth++;
    else if ((c === ')' || c === ']') && depth) depth--;
    if (c === sep && !depth) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function pfLine(raw) {
  const p = String(raw).split('\u0001');
  // A page ornament set at a line's end: "…the bill-band launches •".
  return { f: p.length > 2 ? p[0].split('|')[0] : '', lead: p.length > 2 ? p[1] : '', t: p[p.length - 1].replace(/[ \t]+/g, ' ').replace(/\s+•$/, '').trim() };
}

// A pasted ability's name: Title Case words up to a glyph, a bracket, a sub-label or a sentence's opening word.
function _pfGuessName(t) {
  const words = t.split(' ');
  const name = [];
  for (const w of words) {
    if (/^[[({]/.test(w) || name.length && (PF_OPENER.test(w) || PF_SUB.test(words.slice(name.length).join(' ')))) break;
    if (!/^[A-Z0-9’'"-]/.test(w) && !/^(?:of|the|and|to|in|on|a|an|from|with|for|or|by)$/.test(w)) return null;
    name.push(w);
    if (name.length > 6) return null;
  }
  return name.length && name.length < words.length ? name.join(' ') : null;
}

// An ability line into { n, cost, traits, t }.
function pfEntry(t) {
  const cut = t.indexOf('\u0003');
  let n, rest;
  if (cut > 0) { n = t.slice(0, cut).trim(); rest = t.slice(cut + 1).replace(/\u0003/g, ' ').trim(); } else {
    // A mark (entryMarks.js) is no glyph or trait list: the name before it is guessed as a pasted one is.
    const m = t.match(/^([^[({]+?)\s*(?=[[(]|\{@)/);
    n = m && t[m[0].length] !== '{' && !/[.;:]/.test(m[1]) && m[1].split(' ').length <= 7 ? m[1] : _pfGuessName(t);
    // A name printed alone refers to an ability given in full elsewhere: "Vampire Vulnerabilities".
    if (!n && /^[A-Z][\w’'-]*(?: [\w’'-]+){0,6}$/.test(t) && /[a-z]/.test(t)) return { n: t, cost: '', traits: [], t: '' };
    if (!n) return { n: '', cost: '', traits: [], t };
    rest = t.slice(n.length).trim();
  }
  let cost = '';
  const g = rest.match(new RegExp(`^${PF_GLYPH.source}(?:\\s*(?:to|or)\\s*${PF_GLYPH.source})?`));
  if (g) { cost = PF_COST[g[1]] + (g[2] ? '-' + PF_COST[g[2]] : ''); rest = rest.slice(g[0].length).trim(); }
  let traits = [];
  const tr = rest.match(/^\(([^()]*)\)\s*/);
  if (tr && !/\d{2,}|page/.test(tr[1])) { traits = pfSplit(tr[1], ','); rest = rest.slice(tr[0].length); }
  // pf2.ru sets a colon or a stop after the glyph and the traits: "[one-action] (оккультный): …".
  rest = rest.replace(/^[;:.]\s*/, '');
  return { n: n.replace(/\s+/g, ' '), cost, traits, t: rest.trim() };
}

// "Melee [one-action] baton +9 (agile, finesse), Damage 1d4 bludgeoning"; a page adds "[+3/-2]".
function pfStrike(kind, t) {
  const e = pfEntry(kind + '\u0003' + t);
  const m = e.t.match(new RegExp(`^(.+?)\\s*(${PF_NUM})\\s*(?:\\(([^]*?)\\))?\\s*[,;.]?\\s*(?:(Damage|Effect)\\s+([^]*?))?\\.?$`));
  if (!m) return { kind: kind.toLowerCase(), n: '', cost: e.cost, traits: [], t: e.t };
  return { kind: kind.toLowerCase(), n: m[1].trim(), cost: e.cost, bonus: pfSign(m[2]), traits: m[3] ? pfSplit(m[3], ',') : [],
    damage: m[4] === 'Damage' ? pfSign(m[5].trim()) : '', effect: m[4] === 'Effect' ? m[5].trim() : '', t: e.t };
}

// "Divine Prepared Spells DC 27, attack +19; 5th heal (×5), sending; Cantrips (5th) light".
function pfSpells(name, t) {
  const out = { kind: 'spells', n: name.replace(/\s*\d+ ФП\W*$/, ''), cost: '', dc: '', attack: '', focus: '', ranks: [], t };
  // A Russian list: "(СЛ 20, атака +14): 2 круг — сон; 1 круг — приворот. Фокусы: (2 круг) свет."
  t = t.replace(/^\(([^()]*)\):\s*/, '$1; ').replace(/\.\s+(?=Фокусы|Постоянные)/g, '; ')
    .replace(/(Фокусы|Постоянные):\s*(?=\()/g, '$1 ').replace(/(\d+ круг\)?)\s*—\s*/g, '$1 ').replace(/\.$/, '');
  const parts = pfSplit(t, ';');
  const head = PF_RANK.test(parts[0] || '') ? '' : parts.shift();
  const dc = (head || '').match(/(?:DC|СЛ)\s+(\d+)/), at = (head || '').match(/(?:attack|атака)\s+([+\-–−]\d+)/);
  const fp = (name + ' ' + (head || '')).match(/(\d+) (?:Focus Points?|ФП)/);
  if (dc) out.dc = dc[1];
  if (at) out.attack = pfSign(at[1]);
  if (fp) out.focus = fp[1];
  for (const p of parts) {
    const r = p.match(PF_RANK);
    // A spontaneous caster's rank carries its slots: "2nd (3 slots) calm".
    const slots = r && r[2].match(/^\((\d+) slots?\)\s*/);
    if (r) out.ranks.push({ rank: (/^\(/.test(r[1]) ? 'Constant ' : '') + r[1], slots: slots ? slots[1] : '', spells: pfSplit(slots ? r[2].slice(slots[0].length) : r[2], ',').map(x => x.replace(/\s{2,}/g, ' ')) });
    else if (out.ranks.length) out.ranks[out.ranks.length - 1].spells.push(...pfSplit(p, ','));
    // Rituals list no ranks.
    else out.ranks.push({ rank: '', slots: '', spells: pfSplit(p, ',') });
  }
  return out;
}

function _pfTraits(b, t) {
  for (const w of t.replace(/\u0003/g, ' ').split(/\s+/).filter(Boolean)) {
    const en = PF_RU_WORDS[w] || PF_RU_WORDS[w.toLowerCase()] || w;
    if (PF_ALIGN.test(en)) b.alignment = en;
    else if (PF_RARITY.test(en)) b.rarity = en.toLowerCase();
    else if (PF_SIZE.test(en)) b.size = en.toLowerCase();
    else b.traits.push(w.charAt(0) + w.slice(1).toLowerCase());
  }
}

// "AC 17; Fort +6, Ref +10, Will +7; +1 status to all saves vs. magic"
function _pfDefense(b, t) {
  const parts = pfSplit(t.replace(/\u0003/g, ' '), ';');
  const at = parts.findIndex(p => /^Fort\b/.test(p));
  const saves = at < 0 ? '' : parts[at];
  b.ac = parts.slice(0, at < 0 ? 1 : at).join('; ').replace(/^AC\s*/, '').trim();
  // One line of text, as a D&D block keeps its saves: the previous release cleans an object into "[object Object]".
  b.saves = [pfSign(saves), ...parts.slice(at < 0 ? 1 : at + 1)].filter(Boolean).join('; ');
}

// "HP 60, final fate; Immunities poison; Weaknesses cold iron 2; Resistances fire 5"
function _pfHealth(b, t) {
  const map = { immunities: 'immune', weaknesses: 'vuln', resistances: 'resist', hardness: 'hardness' };
  for (const p of pfSplit(t.replace(/\u0003/g, ' '), ';')) {
    const m = p.match(/^(HP|Hardness|Immunities|Weaknesses|Resistances)\s+([^]*)$/i);
    if (!m) { b.hp += '; ' + p; continue; }
    // A creature in parts has an HP line per part: "HP (body) 90" and "HP (head) 15".
    if (/^hp$/i.test(m[1])) b.hp = b.hp ? b.hp + '; ' + m[2].trim() : m[2].trim();
    else b[map[m[1].toLowerCase()]] = m[2].trim();
  }
  const hard = b.hp.match(/^(.*?),?\s*Hardness\s+(\d+)\s*$/);
  if (hard) { b.hp = hard[1]; b.hardness = hard[2]; }
}

function _pfTop(b, t) {
  const v = t.replace(/^[A-Za-z]+\s*\u0003?\s*/, '').replace(/\u0003/g, ' ');
  if (/^Perception/.test(t)) {
    // A misprint sets a comma where the semicolon goes: "+6, darkvision".
    const m = v.match(/^([+\-–−]?\d+(?:\s*\([^)]*\))?)\s*[;,]?\s*([^]*)$/);
    b.perception = pfSign(m ? m[1] : v);
    b.senses = m ? m[2] : '';
  } else if (/^Languages/.test(t)) b.languages = v;
  else if (/^Skills/.test(t)) b.skills = v;
  else if (/^Items/.test(t)) b.items = v;
  else {
    const mods = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'].map(k => (t.match(new RegExp(`\\b${k}\\s*\\u0003?\\s*([+\\-–−]\\s?\\d+)`)) || [])[1]);
    b.abil = mods.map(x => x ? pfSign(x).replace(/\s/g, '') : '');
  }
}

// Whether a line opens a field or an ability; otherwise it wraps the one above.
function _pfOpens(l, prev, labelFont, next, field) {
  const t = l.t;
  if (PF_HEAD_MARK.test(t)) return true;
  if (PF_WRAP.test(t)) return false;
  // A name with nothing after it opens an ability when the next line opens one too: "Vampire Vulnerabilities".
  if (labelFont) return l.lead === labelFont && !PF_SUB.test(t) && (/\u0003/.test(t) || !next || next.lead === labelFont);
  // A page's bold opens a field or an ability, and sets its name apart.
  if (t.indexOf('\u0003') > 0) return !PF_SUB.test(t);
  if (/^(?:Perception|Languages|Skills|Str|Items|AC|HP|Speed|Melee|Ranged)\b/.test(t) || PF_SPELLS.test(t)) return true;
  if (PF_SUB.test(t)) return false;
  // After a field, or a sentence that ended, a name that runs into a sentence opens an ability.
  const after = /[.)]$/.test(prev || '') || PF_HEAD_MARK.test(prev || '') || field && field.kind !== 'entry';
  return /^[A-Z]/.test(t) && (/^[A-Z][^.;:]{0,60}?\s*(?:\[[a-z-]+\]|\(|\{@(?:as|counter) )/.test(t) || after && !!_pfGuessName(t));
}

// A hazard is read by pf2Hazard.js, which loads after this file and reads with its helpers.
const _pfHazard = () => (typeof pf2HazardFromLines === 'function' ? { pf2HazardFromLines, pf2HazardUnclean } : require('./pf2Hazard.js'));

function pf2Blank() {
  return { system: 'pf2', edition: 'remaster', name: '', level: null, rarity: 'common', size: '', alignment: '', traits: [],
    meta: '', perception: '', senses: '', languages: '', skills: '', abil: ['', '', '', '', '', ''], items: '',
    ac: '', saves: '', hp: '', hardness: '', immune: '', vuln: '', resist: '',
    speed: '', secs: { Top: [], Defense: [], Offense: [] } };
}

// A block's lines, its head line first, into a record; null when the first line is no head.
function pf2FromLines(input) {
  const lines = input.map(pfLine).filter(l => l.t);
  if (!lines.length) return null;
  const h = lines[0].t.replace(/\u0003/g, ' ').match(PF_HEAD);
  if (!h) return _pfHazard().pf2HazardFromLines(input);
  const b = pf2Blank();
  // An adventure numbers the creatures an encounter holds: "JINKIN RIPCLAWS (3)".
  b.name = h[1].replace(/^[^\p{L}\d]+/u, '').replace(/\s*\(\d+\)$/, '').replace(/\s+/g, ' ').trim();
  if (!/\p{Ll}/u.test(b.name)) b.name = b.name.toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (m, a, c) => a + c.toUpperCase()).replace(/ (Of|The|And|In|On|To) /g, m => m.toLowerCase());
  b.level = parseInt(pfSign(h[2]), 10);
  const labelFont = (lines.find(l => /^Perception\b/.test(l.t)) || {}).lead || '';
  let i = 1;
  for (; i < lines.length && !/^Perception\b/.test(lines[i].t); i++) {
    const trait = lines[0].f ? lines[i].f === lines[0].f : i === 1 || /^(?:[A-Z][A-Za-z-]*\s*){1,8}$/.test(lines[i].t);
    if (trait) _pfTraits(b, lines[i].t);
    else b.meta = (b.meta ? b.meta + ' ' : '') + lines[i].t.replace(/\u0003/g, ' ');
  }
  let part = 'Top', field = null, prev = '';
  const entries = [];
  for (; i < lines.length; i++) {
    const l = lines[i], t = l.t;
    // A compound broken at its hyphen keeps it: "off-" / "guard".
    if (!_pfOpens(l, prev, labelFont, lines[i + 1], field) && field) {
      // A list or table line keeps its own line (entryMarks.js), and so does the line after one.
      const own = PF_OWN_LINE.test(t) || PF_OWN_LINE.test(prev);
      field.text += (own ? PF_NL : /\p{L}-$/u.test(field.text) ? '' : ' ') + t;
      prev = t; continue;
    }
    const bare = t.replace(/\u0003/g, ' ');
    if (PF_HEAD_MARK.test(bare)) field = { kind: 'head', part, text: t };
    else if (/^AC\b/.test(bare)) { part = 'Defense'; field = { kind: 'ac', text: t }; }
    else if (/^HP\b/.test(bare)) field = { kind: 'hp', text: t };
    else if (/^Speed\b/.test(bare)) { part = 'Offense'; field = { kind: 'speed', text: t }; }
    else if (part === 'Top' && PF_TOP.test(bare) && !entries.some(e => e.part === 'Top')) field = { kind: 'top', text: t };
    else field = { kind: 'entry', part, text: t };
    entries.push(field);
    prev = t;
  }
  for (const e of entries) {
    const t = e.text.replace(/\s+/g, ' ').trim();
    if (e.kind === 'ac') _pfDefense(b, t);
    else if (e.kind === 'hp') _pfHealth(b, t);
    else if (e.kind === 'speed') b.speed = t.replace(/^Speed\s*\u0003?\s*/, '').replace(/\u0003/g, ' ');
    else if (e.kind === 'top') _pfTop(b, t);
    else if (e.kind === 'head') b.secs[e.part].push({ n: t.match(PF_HEAD_MARK)[1].trim(), t: '', h: 1 });
    else {
      const bare = t.replace(/\s*\u0003\s*/g, ' ');
      const s = bare.match(/^(Melee|Ranged)\s+([^]*)$/);
      const label = t.includes('\u0003') ? t.slice(0, t.indexOf('\u0003')).trim() : '';
      const sp = !s && (bare.match(PF_SPELLS) || PF_SPELLS_RU.test(label) && [label]);
      const rec = s ? pfStrike(s[1], s[2]) : sp ? pfSpells(sp[0], bare.slice(sp[0].length).trim()) : pfEntry(t);
      b.secs[e.part].push(rec);
    }
  }
  if (b.alignment) b.edition = 'legacy';
  // A book marks where a spell or item is printed with a run-in "PC2" after its name.
  const unmark = x => x.replace(/([([])\s+/g, '$1').replace(/\s+([,;)\]])/g, '$1').replace(/(\p{Ll})(?:PC|PC1|PC2|GC|MC|MC2|NPC|HotW|RoE|WoI)(?=[\s,;)]|$)/gu, '$1');
  for (const e of Object.values(b.secs).flat()) { e.t = unmark(e.t).replace(/[ \t]{2,}/g, ' ').replace(PF_NL_AT, '\n'); if (e.ranks) for (const r of e.ranks) r.spells = r.spells.map(unmark); }
  b.items = unmark(b.items);
  for (const k of ['ac', 'hp', 'speed', 'senses', 'languages', 'skills', 'items', 'immune', 'vuln', 'resist', 'meta']) b[k] = pfSign(b[k]).replace(/\s*\u0003\s*/g, ' ').replace(/\s{2,}/g, ' ').replace(/\s+([,;)])/g, '$1').trim();
  return b;
}

// Why a record cannot be trusted, or ''. A gap beats a wrong creature.
function pf2Unclean(b) {
  if (b && b.kind === 'hazard') return _pfHazard().pf2HazardUnclean(b);
  if (!b || !b.name || b.name.length > 60 || !Number.isInteger(b.level)) return 'no name or level';
  if (!/^\d+/.test(b.ac) || !/^(?:\([^)]*\)\s*)?\d+/.test(b.hp)) return 'no AC or HP';
  if (!['Fort', 'Ref', 'Will'].every(k => new RegExp(`(?:^|, )${k} [+-]?\\d+(?:[\\s,;]|$)`).test(b.saves))) return 'saving throws';
  if (!/^[+-]?\d+(?:\s|$)/.test(b.perception)) return 'no Perception';
  if (b.abil.some(x => !/^[+-]\d+$/.test(x))) return 'ability modifiers';
  const entries = Object.values(b.secs).flat();
  for (const e of entries) {
    if (!e.n) return 'an ability without a name';
    if (e.n.split(' ').length > 7) return 'an ability name that is a sentence';
    if ((e.kind === 'melee' || e.kind === 'ranged') && !e.bonus) return 'a Strike not read';
  }
  const all = [b.name, b.meta, b.senses, b.languages, b.skills, b.items, b.ac, b.hp, b.immune, b.vuln, b.resist, b.speed,
    ...entries.map(e => e.n + ' ' + e.t)].join('\n');
  // Text from beside the box: words fused across a column, a web address, a running head's page number.
  if (/\p{Ll}{2}\p{Lu}{2,}|\p{Lu}{3,}\p{Ll}{2}|©|https?:|www\./u.test(all)) return 'page text inside it';
  return '';
}

const PF_ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", bull: '•', mdash: '—', ndash: '–', minus: '−', times: '×', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
const pfDecode = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#'
  ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : PF_ENTITIES[e.toLowerCase()] !== undefined ? PF_ENTITIES[e.toLowerCase()] : m);

const _pfBare = html => String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');

// An Archives of Nethys creature page into the block's lines, from the heading that names the level.
function pf2PageLines(html) {
  const src = _pfBare(html);
  const at = src.search(/<h1[^>]*>(?:(?!<\/h1>)[\s\S])*?\b(?:Creature|Hazard)\s+-?\d+\s*(?:<[^>]*>\s*)*<\/h1>/i);
  return at < 0 ? [] : _pfLinesOf(src.slice(at), 5);
}

// A page's text into lines, to the creature family's list, a lore sidebar, the spell button or the footer that stands after
// its first `past` letters. A line ends at a break, a rule or an ability's indent; bold that opens a line ends a label.
function _pfLinesOf(body, past) {
  const end = body.slice(past).search(/<div class="(?:monster-family|footer|creature-spellbook-wrapper)"|<h3 class="title"|<h[12][\s>]/i);
  if (end >= 0) body = body.slice(0, end + past);
  body = body.replace(/<h3[^>]*legacy-content-warning[\s\S]*?<\/h3>/i, '')
    // The multiple attack penalty AoN prints after a Strike's bonus: "+8 [+3/-2]".
    .replace(/\s*\[\s*(?:<[^>]*>\s*)*[+\-−–]\d+\/[+\-−–]\d+(?:\s*<[^>]*>)*\s*\]/g, '')
    .replace(/<\/h1>|<br\s*\/?>|<hr\s*\/?>|<span class="hanging-indent">|<\/span>\s*(?=<b>)/gi, '\n');
  return body.split('\n').map(line => {
    const bold = line.match(/^\s*<b>([\s\S]*?)<\/b>/i);
    const text = l => pfDecode(l.replace(/<span\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+([,;)])/g, '$1').trim();
    if (!bold) return text(line);
    // A reaction's glyph sits inside its bold name: "<b>Reactive Strike [reaction]</b>".
    const [, name, glyph] = text(bold[1]).match(/^(.*?)\s*((?:\[[a-z-]+\]\s*)*)$/);
    return name + '\u0003 ' + (glyph + ' ' + text(line.slice(bold[0].length))).trim();
  }).filter(l => l && !/^Source\b|^Recall Knowledge\b/.test(l.replace(/\u0003/g, '')));
}

// pf2.ru's bold labels, in the English the reader knows; the values stay Russian.
const PF_RU_LABELS = { Внимание: 'Perception', Языки: 'Languages', Навыки: 'Skills', Снаряжение: 'Items', Предметы: 'Items',
  Сил: 'Str', Лвк: 'Dex', Вын: 'Con', Инт: 'Int', Мдр: 'Wis', Хар: 'Cha', КБ: 'AC', Стойкость: 'Fort', Реакция: 'Ref',
  Воля: 'Will', ПЗ: 'HP', Невосприимчивость: 'Immunities', Иммунитеты: 'Immunities', Уязвимости: 'Weaknesses',
  Слабости: 'Weaknesses', Сопротивления: 'Resistances', Сопротивление: 'Resistances', Твёрдость: 'Hardness',
  Твердость: 'Hardness', Скорость: 'Speed', Уязвимость: 'Weaknesses', Устойчивость: 'Resistances', Сложность: 'Complexity',
  Скрытность: 'Stealth', Описание: 'Description', Обезвреживание: 'Disable', Алгоритм: 'Routine', 'Порядок действий': 'Routine',
  Перезарядка: 'Reset', Сброс: 'Reset', 'В ближнем бою': 'Melee', Дистанционная: 'Ranged', 'В дальнем бою': 'Ranged',
  урон: 'Damage', Урон: 'Damage', Источник: 'Source', 'Вспомнить информацию': 'Recall Knowledge' };
const PF_RU_GLYPHS = { 'Single Action': 'one-action', 'Two Actions': 'two-actions', 'Three Actions': 'three-actions',
  Reaction: 'reaction', 'Free Action': 'free-action' };

// A pf2.ru creature page: the Russian block, its labels put in English so one reader serves both.
function _pfRuPage(src) {
  const h1 = src.match(/<h1 class="h1-header">([\s\S]*?)<\/h1>/);
  const level = h1 && h1[1].match(/item-type">\s*(Существо|Опасность)\s+([-–−]?\d+)/);
  const from = src.indexOf('class="item-output"'), to = src.search(/<div id="item-content-en"/);
  if (!level || from < 0) return [];
  const name = pfDecode(h1[1].replace(/<span class="(?:sr-only|item-type)"[\s\S]*?<\/span>/g, '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
  const traits = (src.slice(src.indexOf('class="item-traits"'), from).match(/<span class="item-trait[^"]*">[\s\S]*?<\/span>/g) || [])
    .map(s => pfDecode(s.replace(/<[^>]*>/g, '')).trim()).filter(Boolean);
  // The page breaks its source lines anywhere; only its tags end a line.
  let body = src.slice(src.indexOf('>', from) + 1, to > from ? to : undefined).replace(/\s+/g, ' ');
  body = body.slice(0, (body.search(/<h3[\s>]/) + 1 || body.length + 1) - 1)
    .replace(/<span[^>]*aria-label="([^"]+)"[^>]*>[^<]*<\/span>/g, (m, a) => PF_RU_GLYPHS[a] ? ` [${PF_RU_GLYPHS[a]}] ` : ' ')
    .replace(/(?<=<b>)[\s\S]*?(?=<\/b>)/g, inner => {
      const label = pfDecode(inner.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim().replace(/\s*:$/, '');
      // A part's own numbers: «Твёрдость люка», «ПЗ люка».
      return PF_RU_LABELS[label] || label.replace(/^Тв[её]рдость(?=\s)/, 'Hardness').replace(/^ПЗ(?=\s)/, 'HP');
    })
    .replace(/<span[^>]*>\s*(?=<b>)/g, '\n');
  const fields = /^(?:Perception|Languages|Skills|Str|Items|AC|HP|Speed)\u0003/;
  const lines = _pfLinesOf(_pfBare(`${name} ${level[1] === 'Опасность' ? 'Hazard' : 'Creature'} ${pfSign(level[2])}\n${traits.join(' ')}\n${body}`), 0);
  return lines.map(l => {
    // A link cut out of a compound leaves a space after its hyphen: "женщины- гуманоида".
    l = l.replace(/\u0003\s*((?:\[[a-z-]+\]\s*)*)[:.]\s*/, '\u0003 $1').replace(/(\p{L})- (?=\p{Ll})/gu, '$1-');
    if (/^HP\u0003/.test(l)) l = l.replace(/\.\s+(?=(?:Immunities|Weaknesses|Resistances|Hardness)\b)/g, '; ');
    return fields.test(l) ? l.replace(/\.$/, '') : l;
  });
}

function pf2FromPage(html) {
  const ru = /class="h1-header"/.test(html || '') && _pfRuPage(String(html));
  const lines = ru && ru.length ? ru : pf2PageLines(html);
  return lines.length ? pf2FromLines(lines) : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { pf2FromPage, pf2PageLines, _pfRuPage, pf2FromLines, pf2Unclean, pf2Blank, pfEntry, pfStrike, pfSpells, pfSplit, pfLine, _pfTraits, _pfOpens,
    PF_HEAD, PF_WRAP, PF_SUB, PF_RU_WORDS };
}
