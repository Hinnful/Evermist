'use strict';
// entryMarks.js — the marks an entry's text may carry, read and written as plain text so the previous release shows
// them verbatim: `{@counter N}` (crystals), `{@as 1|2|3|free|reaction}` (an action glyph, Pf2etools' spelling), lines
// starting "- " (a list) and lines of "| a | b |" (a table). A name of two words or more is never stored as a link: a
// page links its first mention. One picked with «@» is the notes' mention token (mentionPlan.js), so a one-word spell
// links only where the DM put it. Pure; unit-tested in test/entryMarks.test.js.

const _emMp = (typeof module !== 'undefined' && module.exports) ? require('../notes/mentionPlan.js') : { mpParse, mpToken };
const EM_MN_KINDS = ['spell', 'monster'];

const EM_MARK = /\{@(counter|as) ([^{}]*)\}/g;
const EM_GLYPHS = ['1', '2', '3', 'free', 'reaction'];
const EM_CTR_MAX = 20;
const EM_LIST = /^- /;
const EM_ROW = /^\|.*\|$/;

// One line's runs: { k: 'text', s }, { k: 'ctr', n }, { k: 'glyph', g }, { k: 'mn', name, kind, id }. A mark that does
// not read stays text.
function emInline(s) {
  const out = [];
  const push = x => { if (!x) return; const last = out[out.length - 1]; if (last && last.k === 'text') last.s += x; else out.push({ k: 'text', s: x }); };
  for (const p of _emMp.mpParse(String(s || ''))) {
    if (p.text === undefined && EM_MN_KINDS.includes(p.kind)) out.push({ k: 'mn', name: p.name, kind: p.kind, id: p.id });
    else _emMarks(p.text === undefined ? p.raw : p.text, out, push);
  }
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

function emInlineText(runs) {
  return runs.map(r => r.k === 'ctr' ? `{@counter ${r.n}}` : r.k === 'glyph' ? `{@as ${r.g}}` : r.k === 'mn' ? _emMp.mpToken(r.name, r.kind, r.id) : r.s).join('');
}

const _emCells = line => line.slice(1, -1).split('|').map(c => c.trim());

// The text as blocks: { k: 'p', lines: [runs] }, { k: 'list', items: [runs] }, { k: 'table', rows: [[runs]] }.
function emParse(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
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
    if (b.k === 'list') for (const it of b.items) lines.push('- ' + emInlineText(it));
    if (b.k === 'table') for (const r of b.rows) lines.push('|' + r.map(c => { const x = emInlineText(c); return x ? ' ' + x + ' ' : ' '; }).join('|') + '|');
  }
  return lines.join('\n');
}

// A space at a line's end goes on save (one typed after an atom); an empty list item keeps its "- ", or it is no item.
function emTrimEnds(text) { return String(text || '').split('\n').map(l => /^- $/.test(l) ? l : l.replace(/[ \u00a0]+$/, '')).join('\n'); }

// ── Blocks: an entry moved, or turned into another kind (entryDrag.js) ──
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

// A line as plain text: a list item without its "- ", a table row as its cells.
const _emPlain = l => EM_LIST.test(l) ? l.slice(2) : EM_ROW.test(l.trim()) && l.trim().length > 1 ? _emCells(l.trim()).filter(Boolean).join(' ') : l;

// The entries `e` becomes as `kind`: text, list, table (each line one item or row), or head, a heading entry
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
  const tx = kind === 'list' ? some.map(l => '- ' + l).join('\n') : kind === 'table' ? some.map(l => l ? `| ${l} |` : '| |').join('\n') : lines.join('\n');
  return [Object.assign({}, base, { t: tx })];
}

// A counter's crystals are spent under this key (`evermist.entrySpent`): the entry's name and the counter's place in it.
function emCounterKey(entryName, i) { return 'ctr|' + String(entryName || '') + '|' + i; }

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

// A name the page shows as a pill already (a caster's spell row) counts as met.
function emSee(seen, name) { const w = _emWords(name); if (w.length) seen.add(w.join(' ')); }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EM_GLYPHS, emInline, emInlineText, emParse, emWrite, emCounterKey, emIndex, emMentions, emSee, emTrimEnds, emMove, emTurn };
}
