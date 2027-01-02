'use strict';
// pageBlocks.js — a creature as a run of blocks, and blocks as the fields every other reader of the record knows. A block is
// { id, k, t }, `t` in pageMarks.js's text, and `c` when it goes on with the entry above it. Kinds: `h` a heading (`sec` the list it
// stands for, `d` its ready words; with no `sec` the DM's own), `act` an action, `cast` a caster's name, `lv` a level, `p` text, `li`, `sub`,
// `side`, `read`, `tb` (`rows`), `line` a stat line (`f` its field), and the cards `big`, `abil`, `saves` (`v` by field), `tags`, `recall`.
// Which of it is written and what another writer changed is pageSync.js. Pure; unit-tested in test/pageBlocks.test.js.

const _pb = (typeof module !== 'undefined' && module.exports)
  ? { ...require('./pageMarks.js'), ...require('./pageCaster.js'), ...require('./pagePf2.js'), ...require('./limitedUses.js'), ...require('./entryMarks.js'), ...require('./spellcasting.js') }
  : { pmRuns, pmText, pmCounter, pmOld, pmFrom, pmPlain, pmNameEnd, pbRu, pcBlocks, pcWrite, P2_WORDS, p2Blocks, p2Entry, p2StrikeRead, p2TagsText, usesFromName, usesKeys, legendaryPool, LU_POOL_KEY, emCounterKey, spellcastingRead };

const PB_SECS = ['Traits', 'Actions', 'Bonus actions', 'Reactions', 'Legendary actions', 'Mythic actions', 'Lair actions'];
const PB_LORE = 'lore';
// Pathfinder's lists.
const PB_ROLE = { top: 'Top', defense: 'Defense', offense: 'Offense' };
// What a stat line's field is called on each system, in the page's order; `cards` and `after` are what stands round them.
const PB_LINES = {
  dnd: ['saves', 'skills', 'vuln', 'resist', 'immune', 'senses', 'languages', 'cr', 'quick'],
  pf2: ['senses', 'languages', 'skills', 'items', 'immune', 'vuln', 'resist'],
  hazard: ['stealth', 'disable', 'immune', 'vuln', 'resist', 'hp2', 'speed', 'reset'],
};
const PB_BIG = { dnd: ['ac', 'hp', 'speed'], pf2: ['ac', 'hp', 'perception', 'speed'], hazard: ['ac', 'hp', 'hardness', 'bt'] };
const pbKind = b => (b.system !== 'pf2' ? 'dnd' : b.kind === 'hazard' ? 'hazard' : 'pf2');
// Where a block with no section above it goes.
const PB_FIRST = { dnd: 'Traits', pf2: 'Top', hazard: 'Offense' };

// The words of the ready headings; the app passes its language's.
const PB_WORDS = { ...Object.fromEntries(PB_SECS.map(s => [s, s])), lore: 'Lore', Top: 'Traits', Defense: 'Defense', str: 'Strikes', sp: 'Spells', act: 'Actions', hzAct: 'Reactions and actions', rt: 'Routine' };
const pbWords = W => ({ ...PB_WORDS, ..._pb.P2_WORDS, ...W });

// ── Text ──
const PB_TEXT = ['p', 'li', 'sub', 'side', 'read', 'tb', 'lv'];
const PB_MARKS = [['read', '>> '], ['side', '> '], ['sub', '### '], ['li', '- ']];
const pbRow = l => l.slice(1, -1).split('|').map(c => c.trim());

// An entry's text as blocks that go on with it, each line of words one of its own; key(i) for its counters.
function pbLines(text, key) {
  const out = [];
  let same = '';
  for (const raw of String(text || '').split('\n')) {
    const line = _pb.pmFrom(raw, key), mark = PB_MARKS.find(([, m]) => line.startsWith(m)), last = out[out.length - 1], row = line.trim();
    const k = mark ? mark[0] : /^\|.+\|$/.test(row) ? 'tb' : row ? 'p' : '';
    if (k === 'tb') { if (same === k) last.rows.push(pbRow(row)); else out.push({ k, c: 1, rows: [pbRow(row)] }); }
    else if (mark && k === same && (k === 'side' || k === 'read')) last.t += '\n' + line.slice(mark[1].length);
    else if (k) out.push({ k, c: 1, t: mark ? line.slice(mark[1].length) : line });
    same = k;
  }
  return out;
}

const _pbOld = (t, o) => _pb.pmOld(t, o).replace(/[ \u00a0]+(?=\n|$)/g, '');

// Blocks as the text an entry stores.
function pbText(blocks, o) {
  const out = [];
  blocks.forEach((b, i) => {
    const mark = PB_MARKS.find(([k]) => k === b.k), prev = blocks[i - 1];
    // Two boxes or tables in a row stay two by the empty line between them.
    if (prev && prev.k === b.k && ['side', 'read', 'tb'].includes(b.k)) out.push('');
    if (b.k === 'tb') for (const r of b.rows) out.push('|' + r.map(c => { const x = _pbOld(c, o).replace(/\|/g, '/').replace(/\n/g, ' ').trim(); return x ? ` ${x} ` : ' '; }).join('|') + '|');
    else if (b.k === 'li' || b.k === 'sub') out.push(mark[1] + _pbOld(b.t, o).replace(/\n/g, ' '));
    else if (mark) for (const l of _pbOld(b.t, o).split('\n')) out.push(mark[1] + l);
    else { const s = _pbOld(b.t, o); if (s || b.k !== 'p') out.push(s); }
  });
  return out.join('\n');
}

// ── A name and its uses ──
const PB_DAY = /(\d+)(\s*(?:\/\s*(?:день|day)|в\s+день))/i, PB_DAYS = new RegExp('^' + PB_DAY.source + '$', 'i');
function _pbName(n, use) {
  const at = use && [...n.matchAll(/\(([^()]*)\)/g)].find(m => m[1].trim() === use.u.printed);
  if (!at) return { t: n };
  // A period that is more than «N/день» (a rest, a lair's own count) keeps its words, and the crystals stand before them.
  const own = PB_DAYS.test(at[1].trim());
  return { t: n.slice(0, at.index) + _pb.pmCounter(use.u.n, use.key) + (own ? '' : ' ' + at[0]) + n.slice(at.index + at[0].length), ...(own && { per: at[0] }), pn: use.u.n };
}

// The name's words as the record keeps them: its crystals as «(N/день)», the period as it was printed.
function pbNameOld(t, b) {
  const ru = _pb.pbRu(t), count = n => {
    if (b && b.pn === n && !b.per) return '';
    return b && b.per ? (n === b.pn ? b.per : b.per.replace(PB_DAY, (_, x, rest) => n + rest)) : `(${n}/${ru ? 'день' : 'Day'})`;
  };
  return _pb.pmOld(t, { plain: true, count }).replace(/\s*\n\s*/g, ' ').replace(/ {2,}/g, ' ').trim();
}

// A D&D action's line as [name in the page's marks, its text].
function pbActRead(b) {
  const t = String(b.t || ''), nm = b.nm && b.nm.s;
  if (nm && (t === nm || t.startsWith(nm + '. '))) return [nm, t.slice(nm.length + 2)];
  const end = _pb.pmNameEnd(t);
  return end ? [t.slice(0, end[0]), t.slice(end[1])] : ['', t];
}
// How much of an action's text is its name: what the page draws in bold.
const pbActName = (b, pf) => { const t = String(b.t || ''), nm = b.nm && b.nm.s; if (nm && (t === nm || t.startsWith(nm + '. '))) return nm.length; const end = _pb.pmNameEnd(t); return end ? end[0] : 0; };

// ── A record's entry as blocks ──
// The counted names of a record with their keys, as its page has always keyed them.
function pbUses(b) {
  const found = [];
  if (pbKind(b) === 'dnd') for (const s of PB_SECS) for (const e of (b.secs && b.secs[s]) || []) {
    const u = !e.h && !_pb.spellcastingRead(e.n, e.t) && _pb.usesFromName(e.n);
    if (u && u.n <= 20) found.push([e, u]);
  }
  const keys = _pb.usesKeys(found.map(([, u]) => u.name));
  return new Map(found.map(([e, u], i) => [e, { u, key: keys[i] }]));
}

function pbEntryBlocks(e, b, W, uses, role) {
  let ci = 0;
  const key = () => _pb.emCounterKey(e.n, ci++), lines = text => pbLines(text, key);
  if (e.h) return [{ k: 'h', t: _pb.pmFrom(e.n, key) }].concat(lines(e.t));
  if (pbKind(b) !== 'dnd') return _pbHead(_pb.p2Blocks(e, W, lines, role));
  const cast = _pb.pcBlocks(e, lines);
  if (cast) return _pbHead(cast);
  const body = lines(e.t), first = e.n && body[0] && body[0].k === 'p' ? body.shift().t : '';
  if (!e.n) return _pbHead(body.length ? body : [{ k: 'p', t: '' }]);
  const nm = _pbName(e.n, uses.get(e)), a = { k: 'act', t: nm.t + (first ? '. ' + first : ''), ...(nm.pn && { pn: nm.pn, ...(nm.per && { per: nm.per }) }) }, r = pbActRead(a);
  return [r[0] === nm.t && r[1] === first ? a : { ...a, nm: { s: nm.t } }, ...body];
}
const _pbHead = list => { delete list[0].c; return list; };

// ── Blocks as entries ──
// The page cut into what each piece of the record is made of: { id, role (the list), blocks } for an entry, { id, head } for a ready
// heading, { id, field } for a card or a line.
function pbGroups(blocks, b) {
  const pf = pbKind(b) !== 'dnd', out = [];
  let head = null, cur = null;
  const role = () => (head ? head.sec : PB_FIRST[pbKind(b)]);
  const fresh = x => { cur = { id: x.id, role: role(), blocks: [x], ...(head && head.rt && { rt: true }) }; out.push(cur); };
  for (const x of blocks) {
    if (x.k === 'h' && x.sec) { head = x; cur = null; out.push({ id: x.id, head: x, role: x.sec }); }
    else if (x.k === 'h') { fresh(x); cur = null; }
    else if (!PB_TEXT.includes(x.k) && x.k !== 'act' && x.k !== 'cast') { cur = null; out.push({ id: x.id, field: x }); }
    else if (x.k === 'act' || x.k === 'cast' || !x.c || !cur || !_pbGoesOn(cur, x, pf)) fresh(x);
    else cur.blocks.push(x);
  }
  return out;
}

// Whether a block may go on with the entry over it. A Strike is one line, a Pathfinder caster levels and their spells alone, and a level
// under an action that casts nothing begins a caster of its own.
function _pbGoesOn(g, x, pf) {
  const h = g.blocks[0], levels = g.blocks.some(y => y.k === 'lv');
  if (!pf) return x.k !== 'lv' || levels || h.k !== 'act' || /spell|заклин|колдов/i.test(_pb.pmPlain(pbActRead(h)[0]));
  if (h.k === 'act') return x.k !== 'lv' && !(g.role === 'Offense' && _pb.p2StrikeRead(h.t));
  if (h.k !== 'cast' && h.k !== 'lv') return x.k !== 'lv';
  const last = g.blocks[g.blocks.length - 1];
  return x.k === 'lv' || (x.k === 'p' && (!levels || last.k === 'lv' || _pb.pmRuns(x.t).some(_pb.pmIsLink)));
}

// A group as the entry its list keeps, over the old one's other facts.
function pbEntry(g, b, old) {
  const pf = pbKind(b) !== 'dnd', h = g.blocks[0], base = { ...old };
  if (h.k === 'h') return { n: pbNameOld(h.t, h), t: '', h: 1 };
  delete base.h;
  if (pf) {
    const e = _pb.p2Entry(g.blocks, old, { role: g.role, rt: g.rt, name: t => pbNameOld(t), lines: pbText });
    if (g.role === 'Offense') for (const k of ['kind', 'bonus', 'damage', 'effect', 'dc', 'attack', 'focus', 'ranks']) delete base[k];
    return Object.assign(base, e);
  }
  const [name, first] = h.k === 'act' ? pbActRead(h) : h.k === 'cast' ? [h.t, ''] : ['', ''], rest = h.k === 'act' || h.k === 'cast' ? g.blocks.slice(1) : g.blocks;
  const body = first ? [{ k: 'p', t: first }, ...rest] : rest, ru = g.blocks.some(x => _pb.pbRu(x.t));
  return Object.assign(base, { n: pbNameOld(name, h), t: body.some(x => x.k === 'lv') ? _pb.pcWrite(body, pbText, ru) : pbText(body) });
}

// The lore is plain words to every other reader, so an action there is its words alone.
function pbLoreText(groups) {
  const flat = groups.flatMap(g => g.blocks.map(x => (x.k === 'h' ? { k: 'sub', t: x.t } : x.k === 'act' || x.k === 'cast' || x.k === 'lv' ? { k: 'p', t: x.t } : x)));
  const out = [];
  flat.forEach((x, i) => { if (i) out.push(x.k === 'p' && flat[i - 1].k === 'p' ? '\n\n' : '\n'); out.push(pbText([x])); });
  return out.join('').replace(/^\n+/, '');
}

// ── The fields ──
const PB_SCORES = JSON.stringify(Array(6).fill('10'));
// Every field a block may write: where it stands, its value as one comparable text.
function pbFields(b) {
  const kind = pbKind(b), card = PB_BIG[kind].concat('abil', kind === 'dnd' ? [] : ['saves', 'tags']);
  return card.concat(PB_LINES[kind].filter(f => !card.includes(f)));
}
function pbFieldRaw(b, f) {
  if (f === 'tags') return JSON.stringify([b.level == null ? null : b.level, b.rarity || 'common', b.size || '', b.traits || [], !!b.complex]);
  if (f === 'abil') return JSON.stringify((b.abil || []).map(String));
  if (f === 'stealth') return JSON.stringify([b.stealth || '', b.stealthNote || '']);
  return String(b[f] == null ? '' : b[f]);
}
function pbFieldEmpty(b, f) {
  if (f === 'tags') return b.level == null && !(b.traits || []).length && !b.size && !b.complex && (b.rarity || 'common') === 'common';
  if (f === 'abil') return !(b.abil || []).some(Boolean) || (pbKind(b) === 'dnd' && pbFieldRaw(b, f) === PB_SCORES && !b.ac && !b.hp && !Object.keys(b.secs || {}).length);
  if (f === 'stealth') return !b.stealth && !b.stealthNote;
  return !pbFieldRaw(b, f).trim();
}
function pbFieldText(b, f, W) {
  if (f === 'tags') return _pb.p2TagsText(b, W);
  if (f === 'stealth') return (b.stealth || '') + (b.stealthNote ? ` (${b.stealthNote})` : '');
  let i = 0;
  return _pb.pmFrom(b[f], () => 'line|' + f + '|' + i++);
}
const pbFieldBlock = (b, f, W) => (f === 'tags' ? { k: 'tags', t: pbFieldText(b, f, W) } : { k: 'line', f, t: pbFieldText(b, f, W) });
const pbValue = (b, f) => (f === 'abil' ? (b.abil || []).map(String) : String(b[f] == null ? '' : b[f]));

function _pbTop(b, W) {
  const kind = pbKind(b), has = f => !pbFieldEmpty(b, f), out = [], line = fs => { for (const f of fs) if (has(f)) out.push(pbFieldBlock(b, f, W)); };
  const big = () => { if (PB_BIG[kind].some(has)) out.push({ k: 'big', v: Object.fromEntries(PB_BIG[kind].map(f => [f, pbValue(b, f)])) }); };
  const abil = () => { if (has('abil')) out.push({ k: 'abil', v: { abil: pbValue(b, 'abil') } }); }, saves = () => { if (has('saves')) out.push({ k: 'saves', v: { saves: pbValue(b, 'saves') } }); };
  if (kind === 'dnd') { big(); abil(); line(PB_LINES.dnd); return out; }
  line(['tags']);
  if (kind === 'hazard') { line(['stealth', 'disable']); big(); saves(); return out; }
  big();
  if (b.level != null && (b.traits || []).length) out.push({ k: 'recall' });
  line(PB_LINES.pf2.slice(0, 4)); abil(); saves(); line(PB_LINES.pf2.slice(4));
  return out;
}

// ── The record as blocks ──
const pbHeading = (sec, d, more) => ({ k: 'h', sec, d, t: d, ...more });

// The page of a record that has none, with what each of its blocks was made of: [[blocks, list, the entry]], drawn by pageSync.js.
function pbDerive(b, W0) {
  const W = pbWords(W0), kind = pbKind(b), secs = b.secs || {}, uses = pbUses(b), out = [];
  const put = (blocks, from) => out.push([blocks, from]), all = (s, fits = () => true) => (secs[s] || []).forEach((e, i) => { if (fits(e)) put(pbEntryBlocks(e, b, W, uses, s), { s, i }); });
  put(_pbTop(b, W));
  const lore = () => { if (b.lore && String(b.lore).trim()) put([pbHeading(PB_LORE, W.lore), ...pbLore(b.lore)]); };
  const sec = (s, d, fits, more) => { if ((secs[s] || []).some(fits || (() => true))) { put([pbHeading(s, d, more)]); all(s, fits); } };
  if (kind === 'dnd') {
    for (const s of PB_SECS.concat(Object.keys(secs).filter(x => !PB_SECS.includes(x)))) sec(s, W[s] || s);
    const at = out.find(([x]) => x[0] && x[0].sec === 'Legendary actions'), intro = (secs['Legendary actions'] || [])[0], n = intro && !intro.n && _pb.legendaryPool(intro.t);
    if (at && n && n <= 20) at[0][0].t += ' ' + _pb.pmCounter(n, _pb.LU_POOL_KEY);
  } else {
    if (kind === 'hazard') { lore(); put(PB_LINES.hazard.slice(2, 7).filter(f => !pbFieldEmpty(b, f)).map(f => pbFieldBlock(b, f, W))); }
    sec('Top', W.Top); sec('Defense', W.Defense);
    sec('Offense', W.str, e => e.kind === 'melee' || e.kind === 'ranged');
    sec('Offense', W.sp, e => e.kind === 'spells');
    sec('Offense', kind === 'hazard' ? W.hzAct : W.act, e => !e.kind);
    sec('Offense', W.rt, e => e.kind === 'routine', { rt: 1 });
    if (kind === 'hazard' && !pbFieldEmpty(b, 'reset')) put([pbFieldBlock(b, 'reset', W)]);
    for (const s of Object.keys(secs).filter(x => !['Top', 'Defense', 'Offense'].includes(x))) sec(s, W[s] || s);
  }
  if (kind !== 'hazard') lore();
  return out.filter(([x]) => x.length);
}
function pbLore(text) { let i = 0; const l = pbLines(text, () => 'lore|' + i++); if (l[0]) delete l[0].c; return l; }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PB_SECS, PB_ROLE, PB_LORE, PB_LINES, PB_BIG, PB_FIRST, PB_TEXT, pbKind, pbWords, pbText, pbNameOld, pbActRead, pbActName, pbUses, pbEntryBlocks, pbGroups, pbEntry, pbLoreText, pbLore,
    pbFields, pbFieldRaw, pbFieldEmpty, pbFieldText, pbFieldBlock, pbValue, pbHeading, pbDerive };
}
