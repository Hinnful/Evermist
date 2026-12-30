'use strict';
// bookPages.js — a book's pages for the article reader: runs into rows of cells, and what the book itself says about its
// type: the size of its text, of its chapters, articles and sub-headings, its boxed text, the furniture its pages repeat.
// Told nothing about any book. Pure; no <script> tag, it runs in the extraction process (pdfExtract.js).
//
// A page is { width, height, items: [{ str, x, y, w, s, f }] }, y upward; `fonts` maps a run's `f` to the font's real name.

const { _plPageLineObjs } = require('./pdfLayout.js');

const BK_ROW_TOL = 2.5;        // runs this near in height stand on one row
const BK_CELL_GAP = 5.5;       // a wider gap starts another cell
const BK_SAME_SIZE = 0.3;      // sizes nearer than this are one size

const bkFont = (fonts, f) => (fonts[f] || '').replace(/^.*\+/, '');
const bkBold = (fonts, f) => /bold/i.test(fonts[f] || '');
const bkItalic = (fonts, f) => /italic|oblique/i.test(fonts[f] || '');
const bkSmallCaps = (fonts, f) => /SC\d*(-|$)|SmallCaps|SC700/i.test(bkFont(fonts, f));

// The rows of a page, top down: { y, cells: [{ x, x1, y, t, s, f, items }] }, a cell being runs with no gap between.
function bkRows(items) {
  const rows = [];
  for (const it of items.filter(i => i.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - it.y) <= BK_ROW_TOL) last.items.push(it); else rows.push({ y: it.y, items: [it] });
  }
  return rows.map(r => {
    const cells = [];
    for (const it of r.items.sort((a, b) => a.x - b.x)) {
      const p = cells[cells.length - 1], gap = p ? it.x - p.x1 : Infinity;
      if (gap >= BK_CELL_GAP) { cells.push({ x: it.x, x1: it.x + it.w, y: r.y, t: it.str, s: it.s, f: it.f, items: [it] }); continue; }
      p.t += (gap > 1.2 && !/\s$/.test(p.t) ? ' ' : '') + it.str;
      p.x1 = Math.max(p.x1, it.x + it.w);
      p.items.push(it);
    }
    return { y: r.y, cells };
  });
}

// Text drawn twice over itself, once.
function bkHalf(t) {
  const n = t.length / 2;
  return t.slice(0, n) === t.slice(n) ? t.slice(0, n) : t;
}

const _count = (map, k, n) => map.set(k, (map.get(k) || 0) + n);
const _byCount = map => [...map].sort((a, b) => b[1] - a[1]);

// ── What the pages repeat ───────────────────────────────────────────────────

const _norm = t => t.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
const _place = c => _norm(c.t) + '@' + Math.round(c.x / 12);
const _atEdge = (page, y) => y < page.height * 0.06 || y > page.height * 0.95;
const BK_CREDIT = /^(Художник|Illustrat|Artist)/i;

// Words that stand in one place on many pages, or at the pages' edges on a few, whatever their number.
function _repeats(pages, rows) {
  const seen = new Map(), edge = new Map();
  pages.forEach((page, n) => {
    const once = new Set();
    for (const r of rows[n]) {
      for (const c of r.cells) {
        if (_atEdge(page, r.y)) _count(edge, _norm(c.t), 1);
        const k = _place(c);
        if (c.t.trim().length > 1 && !once.has(k)) { once.add(k); _count(seen, k, 1); }
      }
    }
  });
  const many = Math.max(8, pages.length * 0.04);
  return { often: c => seen.get(_place(c)) >= many, atEdge: c => edge.get(_norm(c.t)) >= 3 };
}

const _doubled = t => bkHalf(t) !== t || (t.match(/(\S.{3,}?)\1/g) || []).join('').length > t.length * 0.5;

// The right end of a Pathfinder heading ("FEAT 1") stands in one place on every page and is no furniture.
const BK_LEVEL_TAIL = /^\p{Lu}{3,}\s+\d{1,2}\+?$/u;

// Where the page's running text stands: its left and right ends, by its long lines; the whole page when it has none.
function _textSpan(page, rows, body) {
  const long = rows.flatMap(r => r.cells).filter(c => c.x1 - c.x > page.width * 0.25 && Math.abs(c.s - body) < 1);
  return long.length < 3 ? null : [Math.min(...long.map(c => c.x)) - 8, Math.max(...long.map(c => c.x1)) + 8];
}

// `span` from _textSpan: a line that comes back inside the text ("Price 340 gp") is the book's own words.
function _isFurniture(page, r, c, P, span) {
  const t = c.t.trim(), inside = span && c.x >= span[0] && c.x1 <= span[1] && r.y > page.height * 0.1 && r.y < page.height * 0.92;
  if (BK_LEVEL_TAIL.test(t) && c.s > P.body && !_atEdge(page, r.y)) return false;
  if ((P.repeats.often(c) && !inside) || (_atEdge(page, r.y) && P.repeats.atEdge(c))) return true;
  // A page's number; one with words of its own beside it is a table's.
  if (/^\d{1,3}$/.test(t) && (r.y < 60 || r.y > page.height - 60) && r.cells.every(x => x === c || P.repeats.often(x) || P.repeats.atEdge(x))) return true;
  // A credit under a picture, or a caption drawn twice for its shadow.
  return t.length > 5 && c.s < 20 && (BK_CREDIT.test(t) || _doubled(t));
}

function bkWithoutFurniture(page, P) {
  const out = new Set(), rows = bkRows(page.items), span = _textSpan(page, rows, P.body);
  for (const r of rows) for (const c of r.cells) if (_isFurniture(page, r, c, P, span)) c.items.forEach(i => out.add(i));
  return page.items.filter(i => !out.has(i));
}

// ── What the sizes mean ─────────────────────────────────────────────────────

// Sizes larger than the text that short lines are set in, the largest first, near ones as one: { s, all, n, pages }.
function _headingSizes(rows, body, repeats) {
  const by = new Map();
  rows.forEach((list, n) => {
    for (const c of list.flatMap(r => r.cells)) {
      if (c.s < body * 1.12 || c.t.trim().length < 2 || repeats.often(c)) continue;
      const h = by.get(c.s) || { n: 0, len: 0, pages: new Set() };
      h.n++;
      h.len += c.t.length;
      h.pages.add(n);
      by.set(c.s, h);
    }
  });
  const out = [];
  for (const [s, h] of [...by].filter(e => e[1].n >= 3 && e[1].len / e[1].n < 46).sort((a, b) => b[0] - a[0])) {
    const last = out[out.length - 1];
    if (last && last.s - s <= BK_SAME_SIZE) { last.all.push(s); last.n += h.n; last.pages += h.pages.size; }
    else out.push({ s, all: [s], n: h.n, pages: h.pages.size });
  }
  return out;
}

// The sizes articles begin at: the ones met on many pages, two levels of them at most, a level being sizes within 15%.
function _articleSizes(sizes, body, pages) {
  const out = [];
  let level = 0, ref = 0;
  for (const x of sizes.filter(h => h.s >= body * 1.3 && h.n >= Math.max(8, pages * 0.08))) {
    if (!level || ref / x.s >= 1.15) { if (++level > 2) break; ref = x.s; }
    out.push(x);
  }
  return out;
}

// Boxed text: a second size, smaller than the text and in another face, a good part of the book is set in. 0 for none.
function _boxSize(pages, fonts, body) {
  const face = new Map();
  let total = 0;
  for (const i of pages.flatMap(p => p.items)) { _count(face, i.s + '|' + bkFont(fonts, i.f).split('-')[0], i.str.length); total += i.str.length; }
  const list = _byCount(face).map(([k, n]) => ({ s: +k.split('|')[0], name: k.split('|')[1], n }));
  const own = list.find(x => x.s === body);
  const box = list.find(x => x.name !== own.name && x.s <= body - 0.5 && x.n > total * 0.08);
  return box ? box.s : 0;
}

// { body, box, chapters, articles, subs: the sizes of each, least: the smallest heading's, repeats }.
function bkLearn(pages, fonts) {
  const mass = new Map(), rows = pages.map(p => bkRows(p.items));
  for (const i of pages.flatMap(p => p.items)) if (i.str.trim()) _count(mass, i.s, i.str.length);
  if (!mass.size) return null;
  const body = _byCount(mass)[0][0], repeats = _repeats(pages, rows), sizes = _headingSizes(rows, body, repeats);
  const chapters = sizes.filter(x => x.s >= body * 1.9 && x.pages >= 3 && x.pages <= pages.length * 0.16).slice(0, 3);
  const rest = sizes.filter(x => !chapters.includes(x)), articles = _articleSizes(rest, body, pages.length);
  const all = list => list.flatMap(x => x.all), subs = all(rest.filter(x => !articles.includes(x)));
  return { body, repeats, box: _boxSize(pages, fonts, body), chapters: all(chapters), articles: all(articles), subs,
    least: Math.min(...all(articles), ...subs, 99) - 0.01 };
}

// ── Letters the font names wrongly, and letters set apart from their words ──────────────────────────────────────

// A font may give no name for its full stop: a book where the unnamed sign ends words almost every time means that.
function bkFullStops(pages) {
  let all = 0, end = 0;
  for (const i of pages.flatMap(p => p.items)) for (const m of i.str.matchAll(/\ufffd/g)) { all++; if (!/[\p{L}\d]/u.test(i.str[m.index + 1] || '')) end++; }
  if (all < 20 || end < all * 0.9) return pages;
  return pages.map(p => ({ ...p, items: p.items.map(i => (i.str.includes('\ufffd') ? { ...i, str: i.str.replace(/\ufffd/g, '.') } : i)) }));
}

// A small letter raised after a word (a spell list's "H" for heightened) goes into the word's run in brackets, or its height
// and its gap would make a cell of it.
function _raisedLetters(items, body) {
  for (const it of items) {
    if (it.s > body * 0.7 || !/^\p{Lu}{1,2}$/u.test(it.str.trim())) continue;
    const word = items.filter(i => i !== it && i.s > it.s && i.str.trim() && Math.abs(i.y - it.y) < body * 0.6 && Math.abs(i.x + i.w - it.x) < 3)[0];
    if (word) { word.str = word.str.trimEnd() + ' (' + it.str.trim() + ') '; word.w += it.w; it.str = ''; }
  }
}

// A drop cap goes back to the word it begins, and a heading drawn twice for its shadow is there once. Works on copies: the
// page is another reader's too.
function bkDropCaps(page, body) {
  const once = new Set();
  const items = page.items.filter(i => {
    const k = i.str + '|' + Math.round(i.x) + '|' + Math.round(i.y), seen = i.s > body * 1.12 && once.has(k);
    once.add(k);
    return !seen;
  }).map(i => ({ ...i }));
  _raisedLetters(items, body);
  for (const cap of items) {
    if (cap.s < body * 3 || !/^\p{L}$/u.test(cap.str.trim())) continue;
    const next = items.filter(i => i !== cap && i.s < body * 1.5 && i.str.trim() && i.x > cap.x && i.x < cap.x + cap.s * 1.6
      && i.y > cap.y - 4 && i.y < cap.y + cap.s * 1.2).sort((a, b) => b.y - a.y || a.x - b.x)[0];
    if (next) { next.str = cap.str.trim() + next.str; cap.str = ''; }
  }
  return { ...page, items };
}

// ── Lines in reading order ──────────────────────────────────────────────────

const _mostly = values => { const n = new Map(); values.forEach(v => _count(n, Math.round(v), 1)); return n.size ? _byCount(n)[0][0] : 0; };

// The words of a line as runs { s, b, i }.
function _runs(items, fonts) {
  const out = [];
  let end = Infinity;
  for (const it of items) {
    const b = bkBold(fonts, it.f), i = bkItalic(fonts, it.f), last = out[out.length - 1];
    // Some books leave the space between two runs to their places alone.
    if (last && it.x - end > it.s * 0.18 && /\S$/.test(last.s) && /^\S/.test(it.str)) last.s += ' ';
    if (it.str.trim()) end = it.x + it.w;
    if (last && ((last.b === b && last.i === i) || !it.str.trim())) last.s += it.str; else out.push({ s: it.str, b, i });
  }
  return out;
}

// Small caps no larger than the text mix their letters' sizes ("персоНажа"): the line in plain letters, and a short one
// is a sub-heading of its own (size -1).
function _plainCaps(l, fonts, body) {
  if (!l.items.filter(i => i.str.trim()).every(i => bkSmallCaps(fonts, i.f))) return null;
  // A larger heading keeps its names' capitals: only a capital inside a word is the letters' mix.
  if (l.size > body * 1.12) return /\p{Ll}\p{Lu}/u.test(l.text) ? l.text.replace(/\p{L}+/gu, w => (/\p{Ll}\p{Lu}/u.test(w) ? w[0] + w.slice(1).toLowerCase() : w)) : null;
  if ( !(l.items.some(i => i.s !== l.size) || /\p{Ll}\p{Lu}\p{Ll}/u.test(l.text))) return null;
  return l.text[0].toUpperCase() + l.text.slice(1).toLowerCase();
}

// The page's lines in reading order: { t, s, x0, x1, tx (where its second run stands), ind (from its column's edge), runs },
// a mark (a table's place, `mark: n`) standing where its item stood.
function bkLines(page, items, fonts, body) {
  const mid = page.width / 2, objs = _plPageLineObjs({ width: page.width, items });
  const edge = left => _mostly(objs.filter(l => (l.x0 < mid) === left && l.text.length > 25).map(l => l.x0));
  const edges = [edge(true), edge(false)];
  return objs.flatMap(l => {
    // Tables side by side stand on one line.
    const at = [...l.text.matchAll(/\u0003(\d+)\u0003/g)];
    if (at.length) return at.map(m => ({ mark: +m[1], t: '', s: 0 }));
    const plain = _plainCaps(l, fonts, body), second = l.items.filter(i => i.str.trim())[1];
    return { t: plain || l.text, s: plain && plain.length < 70 && l.size <= body * 1.12 ? -1 : l.size, x0: l.x0, x1: l.x1, tx: second && second.x,
      ind: Math.round(l.x0 - edges[l.x0 < mid ? 0 : 1]), runs: plain ? [{ s: plain, b: true, i: false }] : _runs(l.items, fonts) };
  });
}

module.exports = { bkFont, bkBold, bkRows, bkHalf, bkLearn, bkWithoutFurniture, bkFullStops, bkDropCaps, bkLines };
