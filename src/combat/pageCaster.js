'use strict';
// pageCaster.js — a D&D caster as blocks of its page, and those blocks as the one entry the fight, the search and the previous release
// read (spellcasting.js). Its blocks: `cast` the name, `p` what it says, then a `lv` a level with a `p` of its spells, and what follows
// them. A level keeps its label as printed (`pr`, for the count `pn`). Pure; unit-tested in test/pageBlocks.test.js.

const _pc = (typeof module !== 'undefined' && module.exports) ? { ...require('./pageMarks.js'), ...require('./spellcasting.js'), ...require('../notes/mentionPlan.js') }
  : { pmRuns, pmText, pmCounter, pmName, pmIsLink, pmOld, pmPlain, spellcastingRead, spellKeys, mpParse, mpToken };

const pbRu = s => /[а-яё]/i.test(String(s || ''));
const PC_PER = /^(?:\d+|[lI])\s*(?:[/fjJlI]\s*(?:день|d\s*a\s*y)|в\s+день)(?:\s+(?:каждое|each))?/i;
const PC_PER_SAID = /^(?:В день|Per day)(?:,?\s+(?:каждое|each))?/i;
const PC_LEVEL = /^\s*(?:\d|l(?=st))(?:-?й|st|nd|rd|th)?[\s-]+(?:уровень|круг|level)/i;
const _pcSlots = (n, ru) => `(${n} ${ru ? (n % 10 === 1 && n % 100 !== 11 ? 'ячейка' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'ячейки' : 'ячеек') : n === 1 ? 'slot' : 'slots'})`;

// The stored text from its `at`-th plain letter on, or up to it: a mention stands whole on the side it begins.
function _pcRawCut(raw, at) {
  let left = at, cut = 0;
  for (const p of _pc.mpParse(raw)) {
    const shown = p.text === undefined ? p.name : p.text, whole = p.text === undefined ? p.raw : p.text;
    if (left < shown.length) return p.text === undefined ? cut : cut + left;
    left -= shown.length;
    cut += whole.length;
  }
  return cut;
}

function _pcLevel(g, key, ru) {
  const keyed = _pc.pmCounter(g.n, key), base = { k: 'lv', c: 1, lk: g.kind === 'dayEach' ? 'each' : g.kind };
  if (g.kind === 'will' || g.n > 20) return { ...base, lk: 'will', t: g.label };
  if (g.kind === 'slots') {
    const m = g.label.match(/\(\s*\d+\s+[^()]*\)/);
    return { ...base, pr: m[0], pn: g.n, t: (g.label.slice(0, m.index).trimEnd() + ' ' + keyed + g.label.slice(m.index + m[0].length)) };
  }
  const pr = g.label.match(PC_PER)[0], rest = g.label.slice(pr.length), said = ru ? 'В день' : 'Per day';
  return { ...base, pr, pn: g.n, t: g.kind === 'dayEach' ? `${said}, ${ru ? 'каждое' : 'each'}${rest}` : `${said} ${keyed}${rest}` };
}

// A note the page shows as a mark: «(x2)» its crystals, «(2)» its state number.
function _pcSpell(sp, each, key, links) {
  const at = links.findIndex(l => l.name === sp.name), m = at >= 0 && links.splice(at, 1)[0], own = key + ':' + sp.name.toLowerCase();
  const x = sp.note.match(/^\([xх×](\d{1,2})\)\s*/i), note = x ? sp.note.slice(x[0].length) : sp.note, v = note.match(/^\((\d{1,2})\)\s*/);
  const n = each ? each.n : x ? +x[1] : 0, rest = v ? note.slice(v[0].length) : note;
  return (m ? _pc.mpToken(m.name, m.kind, m.id) : _pc.pmName(sp.name, sp.en)) + (n ? _pc.pmCounter(n, each ? each.key : own) : '') + (v && +v[1] ? `{@val ${+v[1]}}` : '') + (rest ? ' ' + rest : '');
}

// The blocks of the entry `e`, or null for one that does not read as a caster. `lines(text)` makes blocks of its plain words.
function pcBlocks(e, lines) {
  const raw = String(e.t || ''), r = _pc.spellcastingRead(e.n, raw);
  if (!r || r.groups.some(g => g.n > 20)) return null;
  const plain = _pc.mpParse(raw).map(p => (p.text === undefined ? p.name : p.text)).join(''), ru = pbRu(raw);
  const links = _pc.mpParse(raw).filter(p => p.kind), keys = _pc.spellKeys(e.n, r.groups);
  const out = [{ k: 'cast', t: e.n }, ...lines(raw.slice(0, _pcRawCut(raw, r.lead.length)))];
  r.groups.forEach((g, gi) => {
    out.push(_pcLevel(g, keys[gi].key, ru));
    out.push({ k: 'p', c: 1, t: g.spells.map((sp, si) => _pcSpell(sp, g.kind === 'dayEach' && { n: g.n, key: keys[gi].spells[si] }, keys[gi].key, links)).join(' ') });
  });
  if (r.tail) out.push(...lines(plain.endsWith(r.tail) ? raw.slice(_pcRawCut(raw, plain.length - r.tail.length)) : r.tail));
  return out;
}

// A row of spells as its items: { link (its run) or null, n, val, text (what is written after it, or alone) }.
function pcItems(t) {
  const out = [];
  let cur = null;
  const open = link => { cur = { link, n: 0, val: 0, text: '' }; out.push(cur); };
  for (const r of _pc.pmRuns(t)) {
    if (_pc.pmIsLink(r)) { open(r); continue; }
    if (r.k === 'ctr' || r.k === 'val') { if (!cur) open(null); if (r.k === 'ctr') { cur.n += r.n; cur.key = r.key; } else cur.val = r.n; continue; }
    const s = _pc.pmOld([r]);
    let depth = 0;
    for (const c of s) {
      if (c === '(' || c === '[') depth++; else if ((c === ')' || c === ']') && depth) depth--;
      if ((c === ',' || c === '\n') && !depth) { cur = null; continue; }
      if (!cur) { if (!c.trim()) continue; open(null); }
      cur.text += c;
    }
  }
  for (const it of out) it.text = it.text.trim();
  return out.filter(it => it.link || it.text || it.n || it.val);
}

const _pcLinkOld = r => (r.k === 'mn' ? _pc.mpToken(r.name, r.kind, r.id) : r.name + (r.en ? ` [${r.en}]` : ''));
const _pcItem = (it, n) => [it.link && _pcLinkOld(it.link), n && `(x${n})`, it.val && `(${it.val})`, it.text].filter(Boolean).join(' ');

// A level's label as the reader knows it.
function _pcLabel(b, ru) {
  const runs = _pc.pmRuns(b.t), i = runs.findIndex(r => r.k === 'ctr'), all = _pc.pmOld(runs.filter(r => r.k !== 'ctr')).replace(/\s*:\s*$/, '').replace(/\s{2,}/g, ' ').trim();
  if (i < 0) return all;
  const n = runs[i].n, a = _pc.pmOld(runs.slice(0, i)).trimEnd(), z = _pc.pmOld(runs.slice(i + 1).filter(r => r.k !== 'ctr')).replace(/\s*:\s*$/, ''), same = b.pr && n === b.pn;
  if (PC_LEVEL.test(a)) return `${a} ${same && b.lk === 'slots' ? b.pr : _pcSlots(n, ru)}${z}`;
  const said = a.match(PC_PER_SAID), rest = said ? (a.slice(said[0].length) + z).trim() : '';
  if (said) return `${same && b.lk === 'day' ? b.pr : `${n}/${ru ? 'день' : 'day'}`}${rest ? ' ' + (/^\(.*\)$/.test(rest) ? rest : `(${rest})`) : ''}`;
  return `${all} (${n}/${ru ? 'день' : 'day'})`;
}

// An «each» list: a spell with another count goes to that count's own list, one with none to «At will».
function _pcEach(b, items, ru) {
  const by = new Map(), extra = _pc.pmPlain(b.t).replace(PC_PER_SAID, '').trim();
  for (const it of items) by.set(it.n, (by.get(it.n) || []).concat(_pcItem(it, 0)));
  const label = n => (!n ? (ru ? 'Неограниченно' : 'At will') : n === b.pn && b.pr ? b.pr : `${n}/${ru ? 'день каждое' : 'day each'}`);
  return [...by].map(([n, list], i) => ({ moved: n !== b.pn, label: label(n) + (i || !extra ? '' : ' ' + (/^\(.*\)$/.test(extra) ? extra : `(${extra})`)), list }));
}

// The caster's blocks (without its name's) as its text. `lines(blocks)` writes plain ones.
function pcWrite(blocks, lines, ru) {
  const first = blocks.findIndex(b => b.k === 'lv'), out = [lines(blocks.slice(0, first))], groups = [];
  for (let i = first; i < blocks.length;) {
    const lv = blocks[i++], items = [], rest = [];
    for (let row = 0; i < blocks.length && blocks[i].k !== 'lv'; i++) {
      const b = blocks[i];
      if (b.k === 'p' && !rest.length && (!row++ || _pc.pmRuns(b.t).some(_pc.pmIsLink))) items.push(...pcItems(b.t)); else rest.push(b);
    }
    if (lv.lk === 'each' && !_pc.pmRuns(lv.t).some(r => r.k === 'ctr') && PC_PER_SAID.test(lv.t) && items.length) groups.push(..._pcEach(lv, items, ru).map(g => ({ ...g, rest: [] })));
    else groups.push({ label: _pcLabel(lv, ru), list: items.map(it => _pcItem(it, it.n)), rest: [] });
    groups[groups.length - 1].rest = rest;
  }
  // A spell moved to a count that has its list joins that list.
  for (const g of groups.filter(x => x.moved)) {
    const same = groups.find(x => x !== g && x.list && x.label.toLowerCase() === g.label.toLowerCase());
    if (same) { same.list.push(...g.list); same.rest.push(...g.rest); g.list = null; }
  }
  for (const g of groups) if (g.list) out.push(`${g.label}: ${g.list.join(', ')}`.trim(), lines(g.rest));
  return out.filter(Boolean).join('\n');
}

if (typeof module !== 'undefined' && module.exports) module.exports = { pbRu, PC_LEVEL, pcBlocks, pcItems, pcWrite };
