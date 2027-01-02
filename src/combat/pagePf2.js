'use strict';
// pagePf2.js — a Pathfinder 2e creature's entries as blocks of its page and back: an action's cost and traits stand in its name's line, a
// Strike is such a line of its own, a caster's ranks are levels. They stay structured in the record, in the shape pf2Parse.js writes
// (pf2EditPlan.js). Pure; unit-tested in test/pageBlocks.test.js.

const _p2 = (typeof module !== 'undefined' && module.exports)
  ? { ...require('./pageMarks.js'), ...require('./pageCaster.js'), ...require('./pf2EditPlan.js'), ...require('./pf2Parse.js') }
  : { pmRuns, pmText, pmCounter, pmName, pmIsLink, pmOld, pmPlain, pmNameEnd, pcItems, pbRu, pf2BlankCaster, pf2IsStrike, _pfeStrikeT, _pfeSpellsT, _pfeOrd, pfSplit };

const P2_GLYPHS = /\s*\{@as (\w+)\}(?:\s*[-–]\s*\{@as (\w+)\})?/;
const P2_STRIKE = /^(Melee|Ranged|Ближний бой|Дальний бой)(?![\p{L}])/iu;
const P2_BODY = /^(.+?)\s*([+\-–−]\d+)\s*(?:\(([^()]*)\))?\s*[,;.]?\s*(?:(Damage|Effect|Урон|Эффект)\s+([^]*?))?\.?$/i;
const P2_FREE = /^(?:Cantrips|Constant|Фокусы|Заговоры|Постоянные|Всегда)/i, P2_CANTRIP = /^(?:Cantrips|Фокусы|Заговоры)/i;
const P2_WILL = /\s*\((?:at will|неограниченно)\)/i, P2_TIMES = /\s*\([×xх](\d{1,2})\)/i;

const _p2Cost = c => (c ? ' ' + String(c).split('-').map(g => `{@as ${g}}`).join('–') : '');
const _p2Head = e => e.n + _p2Cost(e.cost) + ((e.traits || []).length ? ` (${e.traits.join(', ')})` : '');

// A name's line as { n, cost, traits }, its words still in the page's marks.
function _p2HeadRead(s) {
  const g = s.match(P2_GLYPHS), cost = g ? g[1] + (g[2] ? '-' + g[2] : '') : '', rest = g ? s.slice(0, g.index) + s.slice(g.index + g[0].length) : s;
  const tr = rest.match(/\s*\(([^()]*)\)\s*$/);
  return { n: (tr ? rest.slice(0, tr.index) : rest).trim(), cost, traits: tr ? _p2.pfSplit(_p2.pmPlain(tr[1]), ',') : [] };
}

// The words a page is made in; the app passes its language's.
const P2_WORDS = { melee: 'Melee', ranged: 'Ranged', damage: 'Damage', effect: 'Effect', dc: 'DC', attack: 'attack', focus: 'focus points',
  cantrips: 'Cantrips', constant: 'Constant', rank: n => _p2._pfeOrd(+n) + ' rank', creature: 'Creature', hazard: 'Hazard', complex: 'Complex', rarity: {}, size: {} };

// Words of an entry's own text that none of its fields hold: `t` is its text put together from them.
const P2_KNOWN = /^(?:damage|effect|dc|сл|кс|attack|атака|slots?|focus|points?|фп|круг|фокусы|постоянные|cantrips|constant|\d+(?:st|nd|rd|th)?)$/;
const _p2More = (e, t) => { const w = s => String(s || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [], has = new Set(w(t)); return w(e.t).some(x => !has.has(x) && !P2_KNOWN.test(x)); };

// ── A Strike ──
function _p2StrikeText(e, W) {
  const hit = e.damage ? `, ${W.damage} ${e.damage}` : e.effect ? `, ${W.effect} ${e.effect}` : '';
  return `${e.kind === 'ranged' ? W.ranged : W.melee}${_p2Cost(e.cost)}. ${[e.n, e.bonus].filter(Boolean).join(' ')}${(e.traits || []).length ? ` (${e.traits.join(', ')})` : ''}${hit}`;
}

// The Strike a line says, or null for one that does not parse: it stays an action of plain text.
function p2StrikeRead(t) {
  const s = String(t || ''), word = s.match(P2_STRIKE), end = word && _p2.pmNameEnd(s);
  if (!end || end[1] >= s.length) return null;
  const head = _p2HeadRead(s.slice(0, end[0])), m = _p2.pmOld(s.slice(end[1]), { plain: true }).match(P2_BODY);
  if (!m || head.n.length !== word[0].length || head.traits.length) return null;
  const dmg = m[4] && /^(?:Damage|Урон)$/i.test(m[4]), e = { kind: /^(?:Ranged|Дальний)/i.test(word[0]) ? 'ranged' : 'melee', n: m[1].trim(), cost: head.cost,
    bonus: m[2].replace(/[–−]/g, '-'), traits: m[3] ? _p2.pfSplit(m[3], ',') : [], damage: dmg ? m[5].trim() : '', effect: m[4] && !dmg ? m[5].trim() : '' };
  return Object.assign(e, { t: _p2._pfeStrikeT(e) });
}

// ── A caster ──
// Spells of a prepared rank are cast once a copy, so each wears crystals; a spontaneous rank's slots and a focus pool are shared.
const _p2Once = (r, focus) => !P2_FREE.test(r.rank) && !focus && !r.slots;

function _p2Casting(e, W) {
  const key = (...p) => ['pf', e.n, ...p].join('|'), focus = /^\d{1,2}$/.test(e.focus || '') && +e.focus >= 1 && +e.focus <= 20;
  const say = [e.dc && `${W.dc} ${e.dc}`, e.attack && `${W.attack} ${e.attack}`, e.focus && `${W.focus} ${focus ? _p2.pmCounter(+e.focus, key('fp')) : e.focus}`].filter(Boolean).join(', ');
  const out = [{ k: 'cast', t: e.n }, ...(say ? [{ k: 'p', c: 1, t: say }] : [])];
  if (_p2More(e, _p2._pfeSpellsT(e))) out.push({ k: 'p', c: 1, t: e.t });
  (e.ranks || []).forEach((r, ri) => {
    const n = (String(r.rank).match(/\d+/) || [''])[0], rl = P2_CANTRIP.test(r.rank) ? W.cantrips : P2_FREE.test(r.rank) ? W.constant : n ? W.rank(n) : String(r.rank || '');
    const sl = +r.slots >= 1 && +r.slots <= 20, once = _p2Once(r, e.focus);
    out.push({ k: 'lv', c: 1, rk: r.rank || '', rl, t: [rl, sl ? _p2.pmCounter(+r.slots, key(ri)) : r.slots && `(${r.slots})`].filter(Boolean).join(' ') });
    out.push({ k: 'p', c: 1, t: r.spells.map((x, si) => {
      const times = once && x.match(P2_TIMES), bare = once ? x.replace(P2_TIMES, '').replace(P2_WILL, '') : x, m = bare.trim().match(/^([^(].*?)\s*(\(.+\))$/) || [x, bare.trim(), ''];
      const k = once && !P2_WILL.test(x) ? Math.min(20, +((times || [])[1] || 1)) : 0;
      return _p2.pmName(m[1]) + (k ? _p2.pmCounter(k, key(ri, si)) : '') + (m[2] ? ' ' + m[2] : '');
    }).join(' ') });
  });
  return out;
}

// What a caster's own lines say: its DC, attack and focus points; words that are none of them stay with the DC.
function _p2Says(e, text) {
  const more = [];
  for (const seg of _p2.pfSplit(text.replace(/\n/g, ', '), ',')) {
    const runs = _p2.pmRuns(seg), ctr = runs.find(r => r.k === 'ctr'), s = _p2.pmOld(runs.filter(r => r.k !== 'ctr'), { plain: true }).trim();
    const dc = s.match(/^(?:DC|СЛ|КС)\s+(.+)$/i), at = s.match(/^(?:attack|атака)\s+(.+)$/i);
    if (dc && !e.dc) e.dc = dc[1]; else if (at && !e.attack) e.attack = at[1];
    else if (ctr && !e.focus) { e.focus = String(ctr.n); if (!/^(?:focus(?: points?)?|(?:очки )?фокуса?)?$/i.test(s)) more.push(s); }
    else { const f = s.match(/^(?:focus(?: points?)?|(?:очки )?фокуса?)\s+(.+)$/i); if (f && !e.focus) e.focus = f[1]; else more.push(s + (ctr ? ` (${ctr.n})` : '')); }
  }
  if (more.length) e.dc = [e.dc, ...more].filter(Boolean).join(', ');
}

function _p2RankOf(b) {
  const runs = _p2.pmRuns(b.t), ctr = runs.find(r => r.k === 'ctr'), s = _p2.pmOld(runs.filter(r => r.k !== 'ctr'), { plain: true }).replace(/\s{2,}/g, ' ').trim(), plain = s.match(/^(\d+)(?:\s*(?:st|nd|rd|th|-?й))?(?:\s*(?:rank|круг|уровень|level))?$/i);
  return { rank: b.rl !== undefined && s === b.rl ? b.rk : plain ? _p2._pfeOrd(+plain[1]) : P2_FREE.test(s) ? s.replace(/^(?:Фокусы|Заговоры)/i, 'Cantrips').replace(/^(?:Постоянные|Всегда)/i, 'Constant') : s, slots: ctr ? String(ctr.n) : '', spells: [] };
}

function _p2Write(blocks, old) {
  const e = Object.assign(_p2.pf2BlankCaster(), { cost: (old && old.cost) || '' }), says = [], ru = blocks.some(b => _p2.pbRu(b.t));
  for (const b of blocks) {
    if (b.k === 'cast') e.n = _p2.pmOld(b.t, { plain: true, count: n => `(${n})` }).trim();
    else if (b.k === 'lv') e.ranks.push(_p2RankOf(b));
    else if (!e.ranks.length) says.push(b.t);
    else e.ranks[e.ranks.length - 1].items = (e.ranks[e.ranks.length - 1].items || []).concat(_p2.pcItems(b.t));
  }
  // Words with no level under them are an ability's text.
  if (!e.ranks.length && says.length && !/^(?:DC|СЛ|КС)\s/i.test(says[0])) return { n: e.n, cost: e.cost, traits: [], t: _p2.pmOld(says.join('\n'), { plain: true }) };
  if (says.length) _p2Says(e, says.join('\n'));
  for (const r of e.ranks) {
    const once = _p2Once(r, e.focus);
    for (const it of r.items || []) {
      const n = once && it.link ? (it.n > 1 ? `(×${it.n})` : it.n ? '' : ru ? '(неограниченно)' : '(at will)') : it.n ? `(×${it.n})` : '';
      r.spells.push([it.link && it.link.name, n, it.val && `(${it.val})`, it.text].filter(Boolean).join(' '));
    }
    delete r.items;
  }
  if (!e.ranks.length) e.ranks.push({ rank: '', slots: '', spells: [] });
  return Object.assign(e, { t: _p2._pfeSpellsT(e) });
}

// ── An entry ──
// The blocks of `e` of the list `role`; `lines(text)` makes blocks of its words, the first one drawn into its name's line.
function p2Blocks(e, W, lines, role) {
  if (e.kind === 'spells') return _p2Casting(e, W);
  if (_p2.pf2IsStrike(e) && role === 'Offense') {
    const t = _p2StrikeText(e, W), r = p2StrikeRead(t), same = r && ['kind', 'n', 'cost', 'bonus', 'damage', 'effect'].every(k => (r[k] || '') === (e[k] || '')) && r.traits.join() === (e.traits || []).join();
    // A Strike that did not read has its words in `t`; until its line is edited the entry stays as it came.
    if (same && !_p2More(e, _p2._pfeStrikeT(e))) return [{ k: 'act', t }];
    const s = e.bonus ? t : `${e.kind === 'ranged' ? W.ranged : W.melee}${_p2Cost(e.cost)}. ${e.t}`;
    return [{ k: 'act', t: s, was: { s, e } }];
  }
  const body = lines(e.t), first = body[0] && body[0].k === 'p' ? body.shift().t : '', rt = e.kind === 'routine';
  if (!e.n || rt) return [{ k: 'p', t: [_p2Head({ ...e, n: '' }).trim(), first].filter(Boolean).join(' ') }, ...body];
  const head = _p2Head(e), b = { k: 'act', t: head + (first ? '. ' + first : '') }, r = p2ActRead(b);
  return [r.n === e.n && r.cost === (e.cost || '') && r.traits.join() === (e.traits || []).join() && r.rest === first ? b : { ...b, nm: { s: head, n: e.n, cost: e.cost || '', traits: e.traits || [] } }, ...body];
}

// An action's line: { n, cost, traits, rest }, `n` and `rest` in the page's marks.
function p2ActRead(b) {
  const t = String(b.t || ''), nm = b.nm;
  if (nm && (t === nm.s || t.startsWith(nm.s + '. '))) return { n: nm.n, cost: nm.cost, traits: nm.traits, rest: t.slice(nm.s.length + 2) };
  const end = _p2.pmNameEnd(t);
  return end ? { ..._p2HeadRead(t.slice(0, end[0])), rest: t.slice(end[1]) } : { n: '', cost: '', traits: [], rest: t };
}

// The entry of a group's blocks. `o`: role (the list it goes to), rt (a hazard's routine), name(text) a name's stored words, lines(blocks) their text.
function p2Entry(blocks, old, o) {
  const [h, ...rest] = blocks;
  if (h.k === 'cast' || h.k === 'lv') return _p2Write(blocks, old);
  const strike = h.k === 'act' && o.role === 'Offense' && !rest.length && (h.was && h.was.s === h.t ? h.was.e : p2StrikeRead(h.t));
  if (strike) return JSON.parse(JSON.stringify(strike));
  if (o.rt && h.k !== 'act') {
    const g = h.k === 'p' && h.t.match(new RegExp('^' + P2_GLYPHS.source + '(?:\\s*\\(([^()]*)\\))?\\s*'));
    return { kind: 'routine', n: (old && old.n) || 'Routine', cost: g ? g[1] + (g[2] ? '-' + g[2] : '') : '', traits: g && g[3] ? _p2.pfSplit(g[3], ',') : [], t: o.lines(g ? [{ ...h, t: h.t.slice(g[0].length) }, ...rest] : blocks) };
  }
  const a = h.k === 'act' ? p2ActRead(h) : { n: '', cost: '', traits: [], rest: '' };
  return { n: o.name(a.n), cost: a.cost, traits: a.traits, t: o.lines(h.k === 'act' ? [{ k: 'p', t: a.rest }, ...rest] : blocks) };
}

// ── Level, rarity, size and traits as one line ──
function p2TagsText(b, W) {
  const lvl = b.level == null ? '' : `${b.kind === 'hazard' ? W.hazard : W.creature} ${b.level}`;
  return [lvl, b.kind === 'hazard' && b.complex && W.complex, b.rarity && b.rarity !== 'common' && (W.rarity[b.rarity] || b.rarity), b.size && (W.size[b.size] || b.size), ...(b.traits || [])].filter(Boolean).join(', ');
}

// That line as [the level or null, what is left of it for pf2EditSet's «traits»].
function p2TagsRead(line) {
  let level = null;
  const rest = _p2.pfSplit(String(line).replace(/\n/g, ', '), ',').filter(w => {
    const m = level === null && w.match(/^(?:Creature|Level|Hazard|Существо|Уровень|Опасность)?\s*([+\-−–]?\d+)$/i);
    if (m) level = parseInt(m[1].replace(/[−–]/, '-'), 10);
    return !m;
  });
  return [level, rest.join(', ')];
}

if (typeof module !== 'undefined' && module.exports) module.exports = { P2_WORDS, P2_STRIKE, p2Blocks, p2Entry, p2ActRead, p2StrikeRead, p2TagsText, p2TagsRead };
