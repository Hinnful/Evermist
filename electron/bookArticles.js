'use strict';
// bookArticles.js — a book into the reference's articles: its lines cut at the headings its own sizes name, each piece
// written in entryMarks.js's text (paragraphs, lists, tables, sidebars, words for the players, bold and italic). A creature,
// and a hazard are the Bestiary's readers' and left out; a spell is its own reader's too and marked `spell`, for its tables. Pure; runs in the extraction process.
//
// An article is { name, nameEn, kind, level, text, page, spell }.

const { bkHalf, bkLearn, bkWithoutFurniture, bkFullStops, bkDropCaps, bkLines } = require('./bookPages.js');
const { bkTables, bkTitleStyles } = require('./bookTables.js');
const { emWrite, emInlineText } = require('../src/combat/entryMarks.js');
const { statBlockHeadAt } = require('../src/combat/statBlockBook.js');
const { _sprLevel } = require('../src/spells/spellParse.js');

const BK_MIN_TEXT = 60;          // a shorter article is a heading with nothing under it
const BK_COLUMN = 230;           // how wide a full line of a column is, at least
const BK_INDENT = [8, 14];       // how far a paragraph's first line may stand in
const BK_DENSE = /глоссарий|состояния|glossary|conditions/i;
const BK_INDEX = /^(титры|содержание|оглавление|авторы|credits|glossary & index|index|table of contents|legal information)/i;

// Pathfinder prints an entry's kind and level at the right end of its heading.
const BK_LEVELLED = /^(.*\S)\s+(FEAT|RUNE|ITEM|SPELL|CANTRIP|FOCUS|RITUAL|CREATURE|HAZARD|POISON|AFFLICTION|DISEASE|CURSE|SNARE|TALISMAN|ARTIFACT|MATERIAL|VEHICLE|RELIC)\s+(\d{1,2}\+?)$/;
const BK_TAIL = new RegExp('^' + BK_LEVELLED.source.slice(BK_LEVELLED.source.indexOf('(FEAT')));
const BK_BEASTS = new Set(['CREATURE', 'HAZARD']), BK_SPELLS = new Set(['SPELL', 'CANTRIP', 'FOCUS', 'RITUAL']);
const BK_ACTION = /\[(one-action|two-actions|three-actions|free-action|reaction)\]/g;
const BK_GLYPH = { 'one-action': '1', 'two-actions': '2', 'three-actions': '3', 'free-action': 'free', reaction: 'reaction' };

// ── Words of lines joined ───────────────────────────────────────────────────

const _plain = runs => runs.map(r => r.s).join('');
const _clean = s => s.replace(/\u00ad/g, '').replace(/\s+/g, ' ');

// The next line's runs after the ones so far: a word cut at the line's end is one again.
function _add(runs, line) {
  const next = line.map(r => ({ ...r, s: _clean(r.s) }));
  if (!runs.length) return next.filter(r => r.s);
  const last = runs[runs.length - 1], first = next.find(r => r.s.trim());
  if (!first) return runs;
  last.s = last.s.trimEnd();
  next[0].s = next[0].s.trimStart();
  if (/\p{L}-$/u.test(last.s) && /^\p{Ll}/u.test(first.s.trim())) last.s = last.s.slice(0, -1); else next[0].s = ' ' + next[0].s;
  for (const r of next) {
    const p = runs[runs.length - 1];
    if (p.b === r.b && p.i === r.i) p.s += r.s; else if (r.s) runs.push(r);
  }
  return runs;
}

// Runs as entryMarks.js has them, Pathfinder's action glyphs told from the words.
function _marks(runs) {
  const out = [];
  for (const r of runs) {
    r.s.split(BK_ACTION).forEach((s, i) => {
      if (i % 2) out.push({ k: 'glyph', g: BK_GLYPH[s] }); else if (s) out.push({ k: 'text', s, ...(r.b && { b: true }), ...(r.i && { i: true }) });
    });
  }
  return out;
}

// ── An article's lines into blocks ──────────────────────────────────────────

const _ended = l => /[.!?:»);]$/.test(l.t);
const _indented = l => l.ind >= BK_INDENT[0] && l.ind <= BK_INDENT[1];
const _boldEnd = l => l.runs.length > 0 && l.runs[l.runs.length - 1].b;
const _short = l => l.x1 - l.x0 < BK_COLUMN * 0.8;

// Whether a line opens a paragraph with a bold lead ("Заговоры. Вы знаете…", "Price 3,000 gp").
function _leads(l, prev) {
  if (!l.runs[0] || !l.runs[0].b || !prev) return !prev;
  return _ended(prev) || (!_boldEnd(prev) && (_short(prev) || _indented(l)));
}

// Whether `l` begins a new paragraph after `prev`.
function _opens(l, prev) {
  if (!prev || _leads(l, prev)) return true;
  if (!_ended(prev)) return false;
  return (_indented(l) && !(prev.ind > BK_INDENT[1])) || (_short(prev) && /^[\p{Lu}«\d]/u.test(l.t));
}

// Whether `l` still belongs to the list item before it: it stands under the item's words, or runs on.
function _inItem(l, prev, tx) {
  const lead = _leads(l, prev);
  if (tx !== undefined && Math.abs(l.x0 - tx) < 3 && !lead) return true;
  return !(_ended(prev) && (l.ind < BK_INDENT[0] || lead || (_indented(l) && prev.ind < BK_INDENT[0])) && /^\p{Lu}/u.test(l.t));
}

const BK_BULLET = /^\s*[•●■]\s*/;
function _item(l) {
  const runs = l.runs.map(r => ({ ...r }));
  runs[0].s = runs[0].s.replace(BK_BULLET, '');
  const full = runs.filter(r => r.s);
  if (full.length) full[0].s = full[0].s.trimStart();
  return _add([], full);
}

function _tableBlock(t) {
  const cell = s => _marks([{ s: s.replace(/\|/g, '/') }]);
  return { k: 'table', title: _sentence(t.title), rows: t.rows.map(r => (r.group ? [cell(r.group)] : r.cells.map(cell))) };
}

// A table that goes on in the next column or page, its head printed again or its numbers running on, is one table.
function _addTable(out, b) {
  const last = out[out.length - 1], first = r => emInlineText(r[0]).trim(), row = r => r.map(emInlineText).join('|');
  if (!last || last.k !== 'table' || b.title || last.rows[0].length !== b.rows[0].length) { out.push(b); return; }
  const again = row(last.rows[0]) === row(b.rows[0]), end = parseInt(first(last.rows[last.rows.length - 1]).split(/[–-]/).pop(), 10);
  if (again) last.rows.push(...b.rows.slice(1)); else if (end && parseInt(first(b.rows[0]), 10) === end + 1) last.rows.push(...b.rows); else out.push(b);
}

// The lines as blocks { k: 'p', 'sub', 'side', 'read', 'list', 'table' }, each with its paragraphs or items in `lines`.
function _blocksOf(lines, P) {
  // A chapter wholly set in the boxes' size has no boxes.
  const box = lines.filter(l => l.s === P.box).length < lines.filter(l => l.t).length * 0.6 && P.box;
  const out = [];
  let cur = null, prev = null;
  const open = (k, first) => { cur = { k, lines: [first] }; out.push(cur); };
  for (const l of lines) {
    if (l.table) { _addTable(out, _tableBlock(l.table)); cur = prev = null; continue; }
    if (!l.t || !l.runs.length) continue;
    if (l.s === -1 || P.subs.includes(l.s)) {
      if (cur && cur.k === 'sub' && prev) cur.lines[0] = _add(cur.lines[0], [{ s: l.t }]); else open('sub', [{ s: l.t }]);
      prev = l;
      continue;
    }
    if (BK_BULLET.test(l.t)) {
      if (cur && cur.k === 'list') cur.lines.push(_item(l)); else open('list', _item(l));
      cur.tx = l.tx;
      prev = l;
      continue;
    }
    if (cur && cur.k === 'list' && prev && _inItem(l, prev, cur.tx)) { _addTo(cur, l); prev = l; continue; }
    if (box && l.s === box) _boxed(l, prev, cur, open);
    else if (cur && cur.k === 'p' && prev && !_opens(l, prev)) _addTo(cur, l);
    else open('p', _add([], l.runs));
    prev = l;
  }
  return out;
}

const _addTo = (b, l) => { b.lines[b.lines.length - 1] = _add(b.lines[b.lines.length - 1], l.runs); };

// Boxed text: read to the players when a heading or "прочтите:" stands over it, else a sidebar.
function _boxed(l, prev, cur, open) {
  if (!cur || !['side', 'read'].includes(cur.k)) { open(prev && (cur && cur.k === 'sub' || /:$/.test(prev.t)) ? 'read' : 'side', _add([], l.runs)); return; }
  if (_ended(prev) && (_indented(l) || _leads(l, prev))) cur.lines.push(_add([], l.runs)); else _addTo(cur, l);
}

// The last paragraph or item, a few blocks back at most, whose sentence has no end; one ending in a colon only right before.
const _cutBlock = blocks => blocks.slice(-6).reverse().find((x, i) => (x.k === 'p' || x.k === 'list')
  && !(i ? /[.!?:»]\s*$/ : /[.!?]\s*$/).test(_plain(x.lines[x.lines.length - 1])));
const _continue = (b, next) => { b.lines[b.lines.length - 1] = _add(b.lines[b.lines.length - 1], next.lines[0]); };

// A sentence cut by a table, a picture or a page goes on in the paragraph or the item it began in.
function _mended(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.k === 'p' && /^\p{Ll}/u.test(_plain(b.lines[0]).trim())) {
      const before = _cutBlock(out);
      if (before) { _continue(before, b); continue; }
    }
    out.push(b);
  }
  return out;
}

function _write(blocks) {
  return emWrite(blocks.flatMap(b => {
    if (b.k !== 'table') return [b.k === 'list' ? { k: 'list', items: b.lines.map(_marks) } : { k: b.k, lines: b.lines.map(_marks) }];
    return (b.title ? [{ k: 'sub', lines: [[{ k: 'text', s: b.title }]] }] : []).concat({ k: 'table', rows: b.rows });
  }));
}

const _length = b => (b.k === 'table' ? 200 : b.lines.map(_plain).join('').length);

// ── Headings ────────────────────────────────────────────────────────────────

// A heading set in capitals or in small caps, in sentence case.
function _sentence(t) {
  const s = t.replace(/\s+/g, ' ').trim();
  if (!s || (!/\p{Ll}\p{Lu}/u.test(s) && !/^\p{Ll}/u.test(s) && (/\p{Ll}/u.test(s) || !/\p{Lu}{2}/u.test(s)))) return s;
  return s[0].toUpperCase() + s.slice(1).toLowerCase();
}

// A name's brackets: Latin ones in a Russian book hold the English name, any other what kind of a rule it is.
function _named(raw, russian) {
  const out = { name: '', nameEn: '', kind: '', glyphs: '' };
  out.name = raw.replace(BK_ACTION, (_, x) => { out.glyphs += `{@as ${BK_GLYPH[x]}}`; return ''; }).replace(/\s*\[([^\]]+)\]/g, (_, x) => {
    if (russian && /^[^\p{Script=Cyrillic}]+$/u.test(x) && !out.nameEn) out.nameEn = x.trim(); else out.kind = _sentence(x);
    return '';
  });
  out.name = _sentence(out.name) || _sentence(raw);
  return out;
}

// The short word of a chapter for an article's kind: «Глава 3», "Appendix B", or the chapter's own name.
function _kindOf(chapter, russian) {
  const c = _sentence(chapter);
  if (/глоссарий|glossary/i.test(c)) return russian ? 'Правило' : 'Rule';
  if (/состояния|^conditions/i.test(c)) return russian ? 'Состояние' : 'Condition';
  const m = /^((?:Глава|Chapter|Приложение|Appendix|Часть|Part)\s+[\p{L}\d]{1,4})(?![\p{L}\d])/iu.exec(c);
  return m ? m[1] : c.length > 32 ? c.slice(0, 32).replace(/\s+\S*$/, '') : c;
}

// ── The whole book ──────────────────────────────────────────────────────────

// Every line of the book in reading order, its tables standing as one line each.
function _bookLines(pages, P, fonts) {
  const bare = pages.map(p => { const page = bkDropCaps(p, P.body); return { ...page, items: bkWithoutFurniture(page, P) }; });
  const styles = bkTitleStyles(pages, bare.flatMap(p => bkTables(p, p.items, P, fonts).tables), P, fonts);
  return bare.flatMap((page, n) => {
    const { tables, items } = bkTables(page, page.items, P, fonts, styles);
    const marks = tables.map((t, i) => ({ str: '\u0003' + i + '\u0003', x: t.x, y: t.y, w: t.wide ? t.w : Math.min(t.w, 110), s: 1, f: '' }));
    return bkLines(page, items.concat(marks), fonts, P.body).map(l => (l.mark === undefined ? { ...l, page: n + 1 } : { table: tables[l.mark], t: '', s: 0, page: n + 1 }));
  });
}

// Under a glossary's or the conditions' heading, the size its terms are set in: the most common heading there.
function _denseSize(lines, from, P, until) {
  const n = new Map();
  for (let j = from; j < lines.length && !until(lines[j]); j++) if (lines[j].s >= P.least) n.set(lines[j].s, (n.get(lines[j].s) || 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] > 8 ? top[0] : 0;
}

// A D&D spell's name: a heading of any size with the spell's level and school on the next line.
const _isSpell = (lines, i, P) => !lines[i].table && (lines[i].s >= P.least || (lines[i].runs[0] || {}).b) && lines[i].t.length < 70
  && !!lines[i + 1] && !lines[i + 1].table && !!_sprLevel(lines[i + 1].t);

// The lines cut into pieces { raw, chapter, level, type, page, lines }.
function _pieces(lines, P) {
  const out = [];
  let chapter = '', dense = 0, prev = null, cur = null;
  const open = (raw, l, more) => { cur = { raw, chapter, page: l.page, lines: [], ...more }; out.push(cur); };
  lines.forEach((l, i) => {
    const again = prev && !prev.table && prev.s === l.s && prev.page === l.page && cur && !cur.lines.length;
    const levelled = !l.table && P.least <= l.s && BK_LEVELLED.exec(l.t);
    const tail = !l.table && P.least <= l.s && BK_TAIL.exec(l.t);
    if (l.table) { if (cur) cur.lines.push(l); }
    else if (_isSpell(lines, i, P)) {
      // Its English name may stand on a line of its own, under the name.
      const below = cur && !cur.lines.length && !P.chapters.includes(prev.s);
      if (below) Object.assign(cur, { raw: cur.raw + ' ' + l.t, type: 'SPELL' }); else open(l.t, l, { type: 'SPELL' });
    }
    // The kind and level in a size of their own belong to the name just before them.
    else if (tail && cur && !cur.lines.length) Object.assign(cur, { type: tail[1], level: parseInt(tail[2], 10) });
    else if (P.chapters.includes(l.s)) {
      chapter = again ? chapter + ' ' + bkHalf(l.t) : bkHalf(l.t);
      dense = BK_DENSE.test(chapter) ? _denseSize(lines, i + 1, P, x => P.chapters.includes(x.s)) : 0;
      if (again) out.pop();
      open(chapter, l);
    } else if (levelled) open(again && !cur.type ? cur.raw + ' ' + levelled[1] : levelled[1], l, { type: levelled[2], level: parseInt(levelled[3], 10) });
    else if (P.articles.includes(l.s) || (dense && l.s === dense)) {
      if (!dense && BK_DENSE.test(l.t) && l.t.length < 40) dense = _denseSize(lines, i + 1, P, x => P.chapters.includes(x.s) || x.s === l.s);
      if (again && !cur.type) cur.raw += ' ' + l.t; else open(l.t, l);
    } else if (cur) cur.lines.push(l);
    prev = l;
  });
  return out;
}

// A page of contents or an index: lines of dots, or headings with page numbers after them.
const _isIndex = p => BK_INDEX.test(p.raw) || p.lines.filter(l => /\.{6,}/.test(l.t)).length > 3;

// The lines up to a creature's stat block, which the Bestiary's reader takes.
function _beforeBeast(p) {
  const texts = [p.raw, ...p.lines.map(l => l.t)], at = texts.findIndex((_, i) => statBlockHeadAt(texts, i));
  return at < 0 ? p.lines : p.lines.slice(0, Math.max(0, at - 1));
}

// An article that begins in the middle of a sentence, its heading set over the end of another article's column: the words go
// back to the article a little before it whose own sentence was cut.
function _returnCut(list) {
  list.forEach((a, i) => {
    const first = a.blocks[0];
    if (!first || first.k !== 'p' || !/^\p{Ll}/u.test(_plain(first.lines[0]).trim())) return;
    const from = list.slice(Math.max(0, i - 4), i).reverse().find(x => x.page >= a.page - 2 && _cutBlock(x.blocks.slice(-1)));
    if (!from) return;
    _continue(from.blocks[from.blocks.length - 1], first);
    a.blocks.shift();
  });
}

const BK_ENGLISH = /^(?:### )?(?:\{@b )?\[([^\]\p{Script=Cyrillic}]+)\]\}?\s*/u;
function articlesOfBook(raw, fonts) {
  const pages = bkFullStops(raw), P = bkLearn(pages, fonts);
  if (!P) return [];
  const lines = _bookLines(pages, P, fonts);
  const letters = lines.map(l => l.t).join(''), russian = (letters.match(/[а-яё]/gi) || []).length > letters.length * 0.3;
  const list = _pieces(lines, P).filter(p => !_isIndex(p) && !BK_BEASTS.has(p.type) && /\p{L}{3}/u.test(p.raw))
    .map(p => ({ ...p, blocks: _mended(_blocksOf(_beforeBeast(p), P)) }));
  _returnCut(list);
  const out = [];
  for (const { blocks, ...p } of list) {
    if (blocks.reduce((n, b) => n + _length(b), 0) < BK_MIN_TEXT) continue;
    const { name, nameEn: beside, kind, glyphs } = _named(p.raw, russian);
    // The English name under the Russian one, whatever it is set in.
    const words = _write(blocks), top = russian && !beside && BK_ENGLISH.exec(words), nameEn = top ? top[1].trim() : beside;
    out.push({ name, nameEn, kind: kind || (p.type ? _sentence(p.type) : _kindOf(p.chapter, russian)), ...(p.type && { level: p.level }), ...(BK_SPELLS.has(p.type) && { spell: true }), text: (glyphs && glyphs + '\n') + (top ? words.slice(top[0].length) : words), page: p.page });
  }
  return out;
}

module.exports = { articlesOfBook };
