'use strict';
// entryMarks.js — the marks an entry's text may carry, read and written as plain text so the previous release shows
// them verbatim: `{@counter N}` (crystals), `{@as 1|2|3|free|reaction}` (an action glyph, Pf2etools' spelling), lines
// starting "- " (a list), "### " (a sub-heading), "> " (a sidebar) and ">> " (words read to the players), lines of
// "| a | b |" (a table, a row of one cell in a wider one naming the rows under it), and `{@b …}` `{@i …}` (bold, italic). A name of two words or more is never stored as a link: a
// page links its first mention. One picked with «@» is the notes' mention token (mentionPlan.js), so a one-word spell
// links only where the DM put it. Pure; unit-tested in test/entryMarks.test.js.

const _emMp = (typeof module !== 'undefined' && module.exports) ? require('../notes/mentionPlan.js') : { mpParse, mpToken };
const EM_MN_KINDS = ['spell', 'monster', 'article'];

const EM_MARK = /\{@(counter|as) ([^{}]*)\}/g;
const EM_GLYPHS = ['1', '2', '3', 'free', 'reaction'];
const EM_CTR_MAX = 20;
const EM_LIST = /^- /;
const EM_ROW = /^\|.*\|$/;
// The marks a whole line begins with, the longer first.
const EM_LINES = [['read', '>> '], ['side', '> '], ['sub', '### ']];
const _emLineKind = line => EM_LINES.find(([, m]) => line.startsWith(m)) || null;

// One line's runs: { k: 'text', s, b, i } (`b` bold, `i` italic, absent when not), { k: 'ctr', n }, { k: 'glyph', g }, { k: 'mn', name, kind, id }. A mark that does
// not read stays text.
function emInline(s) {
  const out = [];
  const push = (x, st) => {
    if (!x) return;
    const last = out[out.length - 1];
    if (last && last.k === 'text' && !last.b === !(st && st.b) && !last.i === !(st && st.i)) last.s += x; else out.push({ k: 'text', s: x, ...st });
  };
  for (const p of _emMp.mpParse(String(s || ''))) {
    if (p.text === undefined && EM_MN_KINDS.includes(p.kind)) out.push({ k: 'mn', name: p.name, kind: p.kind, id: p.id });
    else for (const [text, st] of _emStyled(p.text === undefined ? p.raw : p.text)) { if (st) push(text, st); else _emMarks(text, out, push); }
  }
  return out;
}

// The text cut at its bold and italic marks: [text, style or null]. A styled piece holds words alone, no other mark.
const EM_STYLED = /\{@([bi]) (?:\{@([bi]) ([^{}]+)\}|([^{}]+))\}/g;
function _emStyled(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(EM_STYLED)) {
    if (m.index > at) out.push([text.slice(at, m.index), null]);
    out.push([m[3] || m[4], { [m[1]]: true, ...(m[2] && { [m[2]]: true }) }]);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push([text.slice(at), null]);
  return out;
}

function _emMarks(text, out, push) {
  let at = 0;
  for (const m of text.matchAll(EM_MARK)) {
    const v = m[2].trim();
    let run = null;
    if (m[1] === 'counter' && /^\d+$/.test(v) && +v >= 1 && +v <= EM_CTR_MAX && m[2] === v) run = { k: 'ctr', n: +v };
    if (m[1] === 'as' && EM_GLYPHS.includes(v) && m[2] === v) run = { k: 'glyph', g: v };
    if (!run) continue;
    push(text.slice(at, m.index));
    out.push(run);
    at = m.index + m[0].length;
  }
  push(text.slice(at));
}

// A styled run's words, its outer spaces left outside the mark and a brace never inside one.
function _emStyledText(r) {
  if (!r.b && !r.i) return r.s;
  const open = (r.b ? '{@b ' : '') + (r.i ? '{@i ' : ''), shut = (r.b ? '}' : '') + (r.i ? '}' : '');
  return r.s.replace(/[^{}]+/g, x => x.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, a, m, z) => a + (m ? open + m + shut : '') + z));
}

function emInlineText(runs) {
  return runs.map(r => r.k === 'ctr' ? `{@counter ${r.n}}` : r.k === 'glyph' ? `{@as ${r.g}}` : r.k === 'mn' ? _emMp.mpToken(r.name, r.kind, r.id) : _emStyledText(r)).join('');
}

const _emCells = line => line.slice(1, -1).split('|').map(c => c.trim());

// The text as blocks: { k: 'p', lines: [runs] }, { k: 'list', items: [runs] }, { k: 'table', rows: [[runs]] },
// { k: 'sub', lines: [runs] } (one line each), { k: 'side' or 'read', lines: [runs] }.
function emParse(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const mark = _emLineKind(line);
    if (mark) {
      const [k, m] = mark, last = out[out.length - 1];
      const b = last && last.k === k && k !== 'sub' ? last : out[out.push({ k, lines: [] }) - 1];
      b.lines.push(emInline(line.slice(m.length)));
      continue;
    }
    const k = EM_LIST.test(line) ? 'list' : EM_ROW.test(line.trim()) && line.trim().length > 1 ? 'table' : 'p';
    let b = out[out.length - 1];
    if (!b || b.k !== k) { b = k === 'p' ? { k, lines: [] } : k === 'list' ? { k, items: [] } : { k, rows: [] }; out.push(b); }
    if (k === 'p') b.lines.push(emInline(line));
    else if (k === 'list') b.items.push(emInline(line.slice(2)));
    else b.rows.push(_emCells(line.trim()).map(emInline));
  }
  return out;
}

function emWrite(blocks) {
  const lines = [];
  for (const b of blocks) {
    if (b.k === 'p') for (const l of b.lines) lines.push(emInlineText(l));
    const mark = EM_LINES.find(([k]) => k === b.k);
    if (mark) for (const l of b.lines) lines.push(mark[1] + emInlineText(l));
    if (b.k === 'list') for (const it of b.items) lines.push('- ' + emInlineText(it));
    if (b.k === 'table') for (const r of b.rows) lines.push('|' + r.map(c => { const x = emInlineText(c); return x ? ' ' + x + ' ' : ' '; }).join('|') + '|');
  }
  return lines.join('\n');
}

// A space at a line's end goes on save (one typed after an atom); an empty list item keeps its "- ", or it is no item.
function emTrimEnds(text) { return String(text || '').split('\n').map(l => /^(?:- |>>? |### )$/.test(l) ? l : l.replace(/[ \u00a0]+$/, '')).join('\n'); }

// ── Blocks: an entry moved, or turned into another kind (entryEditor.js) ──
// `from` and `to` are { s: a key of `secs`, i }; `to.i` is the place before the entry leaves. False when nothing moves.
function emMove(secs, from, to) {
  const src = secs[from.s];
  if (!src || !src[from.i]) return false;
  const dst = secs[to.s] || (secs[to.s] = []);
  let at = Math.max(0, Math.min(to.i, dst.length));
  if (src === dst && at > from.i) at--;
  if (src === dst && at === from.i) return false;
  dst.splice(at, 0, src.splice(from.i, 1)[0]);
  return true;
}

// A line as plain text: a marked line without its mark, a list item without its "- ", a table row as its cells.
const _emPlain = l => _emLineKind(l) ? l.slice(_emLineKind(l)[1].length) : EM_LIST.test(l) ? l.slice(2) : EM_ROW.test(l.trim()) && l.trim().length > 1 ? _emCells(l.trim()).filter(Boolean).join(' ') : l;

// The entries `e` becomes as `kind`: text, list, table, sub, side, read (each line one item, row or marked line), or head, a heading entry
// `{ n, t: '', h: 1 }` whose text, if any, follows it as an entry of its own (a nameless one's first line names it).
function emTurn(e, kind) {
  const { h, ...base } = e, lines = String(e.t || '').split('\n').map(_emPlain);
  if (kind === 'head') {
    if (h) return [e];
    let n = String(e.n || '').trim();
    if (!n) n = (lines.shift() || '').trim();
    const rest = lines.join('\n');
    return [{ n, t: '', h: 1 }].concat(rest.trim() ? [Object.assign({}, base, { n: '', t: rest })] : []);
  }
  const full = lines.filter(l => l.trim()), some = full.length ? full : [''];
  const mark = EM_LINES.find(([k]) => k === kind);
  const tx = mark ? some.map(l => mark[1] + l).join('\n') : kind === 'list' ? some.map(l => '- ' + l).join('\n') : kind === 'table' ? some.map(l => l ? `| ${l} |` : '| |').join('\n') : lines.join('\n');
  return [Object.assign({}, base, { t: tx })];
}

// A counter's crystals are spent under this key (`evermist.entrySpent`): the entry's name and the counter's place in it.
function emCounterKey(entryName, i) { return 'ctr|' + String(entryName || '') + '|' + i; }

// How many of `n` are out, by what is kept as spent.
function emSpent(spent, key, n) {
  const v = spent && Number(spent[key]);
  return Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), n) : 0;
}

// ── A whole text as entries: a spell's or an article's, edited block by block as a creature's section is ──
// Each paragraph, list, table, sidebar and reading is an entry { n: '', t }, a sub-heading { n, t: '', h: 1 }.
function emEntries(text) {
  return emParse(text).flatMap(b => {
    if (b.k === 'sub') return b.lines.map(l => ({ n: emPlain(emInlineText(l)), t: '', h: 1 }));
    if (b.k === 'p') return b.lines.map(l => ({ n: '', t: emInlineText(l) })).filter(e => e.t.trim());
    return [{ n: '', t: emWrite([b]) }];
  });
}

// Back into one text. Two blocks of one kind in a row stay two by the empty line between them.
function emFromEntries(list) {
  const last = t => { const b = emParse(t).pop(); return b && b.k; };
  let out = '';
  list.forEach((e, i) => {
    const t = e.h ? '### ' + e.n : (e.n ? `{@b ${e.n}.} ` : '') + e.t, k = emParse(t)[0].k;
    out += (!i ? '' : k !== 'p' && k !== 'sub' && k === last(out) ? '\n\n' : '\n') + t;
  });
  return out;
}

// ── Bold and italic over a selection ──
const EM_SEL = ['\uE001', '\uE002'];

// The words between the two marks EM_SEL in `text` in style `k` ('b' or 'i'), or out of it when all of them have it. The
// marks stay, so the selection does.
function emStyle(text, k) {
  const chars = [];
  let on = false;
  const lines = String(text).split('\n').map(line => {
    const mark = _emLineKind(line) || (EM_LIST.test(line) && ['list', '- ']), lead = mark ? mark[1] : '';
    return { lead, runs: emInline(line.slice(lead.length)).flatMap(r => (r.k !== 'text' ? [r] : [...r.s].map(s => {
      if (s === EM_SEL[1]) on = false;
      const c = { ...r, s, in: on };
      if (s === EM_SEL[0]) on = true;
      if (c.in && s.trim()) chars.push(c);
      return c;
    }))) };
  });
  const set = !chars.every(c => c[k]);
  return lines.map(l => l.lead + emInlineText(l.runs.reduce((out, { in: sel, ...r }) => {
    if (sel) { if (set) r[k] = true; else delete r[k]; }
    const last = out[out.length - 1];
    if (r.k === 'text' && last && last.k === 'text' && !last.b === !r.b && !last.i === !r.i) last.s += r.s; else out.push(r);
    return out;
  }, []))).join('\n');
}

// The text with every mark taken off and an atom as its words: what a search reads.
function emPlain(text) {
  return String(text || '').split('\n').map(l => emInline(_emPlain(l)).map(r => (r.k === 'text' ? r.s : r.k === 'mn' ? r.name : '')).join('')).join('\n');
}

// Words as they are stored in a style.
function emStyled(s, b, i) { return emInlineText([{ k: 'text', s, b, i }]); }

// One line's runs as such words.
function emWords(runs) { return emPlain(emInlineText(runs)); }

// ── First mentions ──
// Words are letters and digits joined by an apostrophe or a hyphen; case and ё are ignored.
const EM_WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const _emNorm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/’/g, "'");
const _emWords = s => [..._emNorm(s).matchAll(EM_WORD)].map(m => m[0]);

// `items` are { name, … }: an index by first word, the longest name first so "Огненный шар льда" wins over
// "Огненный шар". A one-word name (Щит, Свет, Волк) is a common word in a sentence and is left out.
function emIndex(items) {
  const map = new Map();
  for (const item of items) {
    const words = _emWords(item.name);
    if (words.length < 2) continue;
    const key = words.join(' ');
    if (!map.has(words[0])) map.set(words[0], []);
    const list = map.get(words[0]);
    if (!list.some(x => x.key === key)) list.push({ words, key, item });
  }
  for (const list of map.values()) list.sort((a, b) => b.words.length - a.words.length);
  return map;
}

// The first mentions in `text` of names `idx` knows and `seen` has not met yet, as { start, end, item }, in order. Each
// one met joins `seen`, so a page shares one set across its entries; whole words only, separated by spaces in the text.
function emMentions(text, idx, seen) {
  const s = String(text || ''), toks = [...s.matchAll(EM_WORD)].map(m => ({ w: _emNorm(m[0]), start: m.index, end: m.index + m[0].length }));
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const cands = idx.get(toks[i].w);
    if (!cands) continue;
    const hit = cands.find(c => !seen.has(c.key) && c.words.every((w, j) => toks[i + j] && toks[i + j].w === w
      && (j === 0 || /^\s+$/.test(s.slice(toks[i + j - 1].end, toks[i + j].start)))));
    if (!hit) continue;
    const last = toks[i + hit.words.length - 1];
    out.push({ start: toks[i].start, end: last.end, item: hit.item });
    seen.add(hit.key);
    i += hit.words.length - 1;
  }
  return out;
}

// A name the page shows as a link already (a caster's spell row) counts as met.
function emSee(seen, name) { const w = _emWords(name); if (w.length) seen.add(w.join(' ')); }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EM_GLYPHS, emInline, emInlineText, emPlain, emStyled, emWords, emParse, emWrite, emCounterKey, emSpent, emIndex, emMentions, emSee, emTrimEnds, emMove, emTurn, emEntries, emFromEntries, EM_SEL, emStyle };
}
