'use strict';
// pdfLayout.js — turning a PDF page's positioned text back into lines, in reading order.
//
// A PDF has no lines and no paragraphs, only glyph runs at coordinates. pdf.js recovers the text;
// recovering the READING ORDER of a two-column book is this file. Pure, so it can be tested.
//
// Not browser code despite living in src/ — main.js requires it and there is no <script> tag. It
// stays dependency-free so either side can require it.
//
// ⚠ COLUMNS FIRST, LINES SECOND. On a two-column page the left and right lines share a baseline, so
// grouping by y merges them into one double-width line, the column split never fires, and the
// output interleaves the two columns sentence by sentence.

// "Same line" tolerance in PDF points: loose enough for typesetter baseline jitter, tight
// enough not to merge consecutive lines (~12pt apart).
const PL_LINE_TOL = 3;

// How far past the midline a run must reach to count as SPANNING both columns. A column's text
// stops well short of the gutter, so this only has to exceed a justified edge's raggedness.
const PL_SPAN_MARGIN = 40;

// Group runs sharing a baseline into one line. Safe ONLY within a single column.
// `items` are {str, x, y, w}; the result carries the line's extent.
function plGroupLines(items, tol) {
  const t = tol == null ? PL_LINE_TOL : tol;
  const sorted = (Array.isArray(items) ? items : [])
    .filter(it => it && typeof it.str === 'string' && it.str.length)
    .slice()
    .sort((a, b) => (b.y - a.y) || (a.x - b.x));   // top-to-bottom, then left-to-right

  const lines = [];
  for (const it of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - it.y) <= t) last.items.push(it);
    else lines.push({ y: it.y, items: [it] });
  }
  return lines.map(l => {
    l.items.sort((a, b) => a.x - b.x);
    // Joined with NO separator: a PDF splits a word across runs at every kerning or style
    // change, so inserting spaces would break words apart. The runs carry their own spaces,
    // ⚠ INCLUDING RUNS THAT ARE ONLY A SPACE - some books put every space in one.
    const text = l.items.map(i => String(i.str)).join('').replace(/\s+/g, ' ').trim();
    const chars = new Map(), sizes = new Map();
    for (const i of l.items) {
      const n = String(i.str).trim().length;
      if (i.f) chars.set(i.f, (chars.get(i.f) || 0) + n);
      if (i.s) sizes.set(i.s, (sizes.get(i.s) || 0) + n);
    }
    return {
      text,
      font: [...chars].sort((a, b) => b[1] - a[1]).map(e => e[0])[0] || '',
      // The size most of the line is set in, so a drop cap does not make a paragraph a heading.
      size: [...sizes].sort((a, b) => b[1] - a[1]).map(e => e[0])[0] || 0,
      lead: (l.items.find(i => i.f && String(i.str).trim()) || {}).f || '',
      y: l.y,
      x0: Math.min(...l.items.map(i => i.x)),
      x1: Math.max(...l.items.map(i => i.x + (i.w || 0))),
    };
  }).filter(l => l.text);
}

// Runs closer than this on one baseline belong to one stretch of text. A column gutter is wider; a
// space or a font change inside a line is not.
const PL_RUN_GAP = 6;

// The runs of a full-width line that classify as 'left' or 'right' only because a bold or italic
// word split the line into runs. Judged per run, a word past the midline reads as the right column
// and the line comes out scrambled; judged per STRETCH of touching runs, the whole line spans.
function _plSpanningRuns(items, pageWidth, o) {
  const m = o.spanMargin == null ? PL_SPAN_MARGIN : o.spanMargin;
  const t = o.lineTol == null ? PL_LINE_TOL : o.lineTol;
  const mid = pageWidth / 2;
  const out = new Set();
  const flush = run => {
    if (run.length < 2) return;
    const x0 = Math.min(...run.map(i => i.x)), x1 = Math.max(...run.map(i => i.x + (i.w || 0)));
    if (x0 < mid - m && x1 > mid + m) run.forEach(i => out.add(i));
  };
  const sorted = items.filter(it => String(it.str).length).slice().sort((a, b) => (b.y - a.y) || (a.x - b.x));
  let row = [], rowY = null;
  const endRow = () => {
    row.sort((a, b) => a.x - b.x);
    let run = [], edge = -Infinity;
    for (const it of row) {
      if (run.length && it.x - edge > PL_RUN_GAP) { flush(run); run = []; }
      run.push(it);
      edge = Math.max(edge, it.x + (it.w || 0));
    }
    flush(run);
  };
  for (const it of sorted) {
    if (row.length && Math.abs(rowY - it.y) > t) { endRow(); row = []; }
    if (!row.length) rowY = it.y;
    row.push(it);
  }
  endRow();
  return out;
}

// Left column, right column, or spanning both.
function plClassify(item, pageWidth, spanMargin) {
  const m = spanMargin == null ? PL_SPAN_MARGIN : spanMargin;
  const mid = pageWidth / 2;
  const x0 = item.x, x1 = item.x + (item.w || 0);
  if (x0 < mid - m && x1 > mid + m) return 'span';
  return (x0 + x1) / 2 < mid ? 'left' : 'right';
}

// One page's runs → its lines, in reading order.
//
// Spanning lines cut the page into BANDS, and within a band the left column is read before the
// right. Without the banding, a heading halfway down the page is read after both columns and its
// rooms land under the wrong heading.
function plPageLines(page, opts) {
  return _plPageLineObjs(page, opts).map(l => l.text);
}

// How far the other column must be empty around a stat block's name for it to start a band.
const PL_CUT_CLEAR = 12;
const PL_CUT_GAP = 24;
const PL_CUT_BACK = 16;
const PL_CUT_HEAD = 3;
const PL_CUT_REACH = 60;
const PL_CUT_WIDE = 45;

// Blocks set three abreast: the middle column straddles the midline, and the columns may touch.
function _plThreeColumns(items, width, cutAbove) {
  const xs = items.filter(it => String(it.str).trim()).map(it => it.x);
  const mass = x => xs.filter(v => Math.abs(v - x) <= 8).length;
  const peak = (lo, hi) => xs.filter(x => x >= width * lo && x < width * hi).map(x => [x, mass(x)]).sort((a, b) => b[1] - a[1])[0];
  const peaks = [peak(0, 0.2), peak(0.3, 0.47), peak(0.62, 0.8)];
  if (peaks.some(p => !p)) return null;
  const least = Math.min(...peaks.map(p => p[1]));
  if (xs.some(x => peaks.every(p => Math.abs(x - p[0]) > 16) && mass(x) > least)) return null;
  const cols = [[], [], []];
  for (const it of items) cols[it.x < peaks[1][0] - 8 ? 0 : it.x < peaks[2][0] - 8 ? 1 : 2].push(it);
  const lines = cols.map(c => plGroupLines(c));
  const heads = lines.filter(c => { const t = c.map(l => l.text); return t.some((_, i) => cutAbove(t, i)); }).length;
  return heads >= 2 ? lines : null;
}

// Words in the outer margin (an Adventure Path's chapter tab, a margin caption) sit level with the body,
// so they fuse onto body lines and land in every room. Words wholly outside the body's edges are
// dropped. A page number stays for the furniture pass, a lone hyphen or dice cell stays in the text,
// and a sparse page (a map, a cover) has no body to measure.
const PL_EDGE_MIN_RUNS = 100;
const PL_EDGE_GAP = 10;
function _plDropEdge(items) {
  const runs = items.filter(it => String(it.str).trim());
  if (runs.length < PL_EDGE_MIN_RUNS) return items;
  // Weighted by characters: a page of short runs (stat blocks) has as many tab runs as body ones at its edge.
  const at = (edge, q) => {
    const v = runs.map(it => [edge(it), String(it.str).length]).sort((a, b) => a[0] - b[0]);
    let n = v.reduce((t, e) => t + e[1], 0) * q;
    return (v.find(e => (n -= e[1]) <= 0) || v[v.length - 1])[0];
  };
  const right = at(it => it.x + (it.w || 0), 0.9), left = at(it => it.x, 0.1);
  const out = it => it.x > right + PL_EDGE_GAP || it.x + (it.w || 0) < left - PL_EDGE_GAP;
  return items.filter(it => !(out(it) && /\p{L}{2}/u.test(it.str)));
}

function _plPageLineObjs(page, opts) {
  const o = opts || {};
  const width = (page && page.width) || 0;
  const items = _plDropEdge((page && page.items) || []);
  if (!width || !items.length) return [];
  const three = o.cutAbove && _plThreeColumns(items, width, o.cutAbove);
  if (three) return three.flat();

  const buckets = { left: [], right: [], span: [] };
  const whole = _plSpanningRuns(items, width, o);
  for (const it of items) buckets[whole.has(it) ? 'span' : plClassify(it, width, o.spanMargin)].push(it);

  const left  = plGroupLines(buckets.left,  o.lineTol);
  const right = plGroupLines(buckets.right, o.lineTol);
  const span  = plGroupLines(buckets.span,  o.lineTol);

  // A wide two-column stat block box starts a band at its name, or the lore beside it is read into
  // the block. A block inside one column sits beside running text, which leaves no gap for a band.
  const cuts = [];
  if (o.cutAbove) {
    for (const [col, other] of [[left, right], [right, left]]) {
      const texts = col.map(l => l.text);
      const otherTexts = other.map(x => x.text);
      col.forEach((l, i) => {
        if (!o.cutAbove(texts, i)) return;
        const b = l.y + 1;
        if (!other.some(x => Math.abs(x.y - b) < PL_CUT_CLEAR)) {
          // Only a wide box's other half starts below a wide gap; beside a one-column block the other column runs on.
          const above = other.filter(x => x.y > b).pop(), bi = other.findIndex(x => x.y < b && b - x.y <= PL_CUT_REACH);
          if (above && (bi < 0 || above.y - other[bi].y < PL_CUT_WIDE || o.cutAbove(otherTexts, bi))) return;
          cuts.push(b); return;
        }
        // Two boxes stacked on a page: this box's other half starts level with its name, under a gap.
        const k = other.findIndex((x, j) => j && other[j - 1].y - x.y >= PL_CUT_GAP && x.y >= l.y && x.y - l.y <= PL_CUT_CLEAR);
        const own = new Set(col.slice(i + 1, i + 30).map(x => x.font));
        const fits = x => x && own.has(x.font);
        if (k > 0 && other[k].font !== l.font && (fits(other[k]) || o.sectionAt && o.sectionAt(other[k].text) || fits(other[k + 1]) && other[k].y - l.y <= PL_CUT_HEAD) && ![...Array(PL_CUT_BACK).keys()].some(d => k - d >= 0 && o.cutAbove(otherTexts, k - d))) { cuts.push(other[k].y + 1); return; }
        // With no gap: lore in a font the block never uses runs down to the name, and the block's own font starts level with it.
        const h = other.findIndex(x => Math.abs(x.y - l.y) <= PL_CUT_HEAD);
        if (h > 2 && fits(other[h]) && [1, 2, 3].every(d => !own.has(other[h - d].font)) && !own.has(l.font) && ![...Array(PL_CUT_BACK).keys()].some(d => h - d >= 0 && o.cutAbove(otherTexts, h - d))) { cuts.push(Math.max(l.y, other[h].y) + 1); return; }
        // The block above runs on past this name: a heading repeated in the other column starts this block's half there.
        if (!o.sectionAt) return;
        const j = other.findIndex(x => x.y < l.y && o.sectionAt(x.text));
        const u = j > 0 ? other.findLastIndex((z, m) => m < j && z.y > l.y && o.sectionAt(z.text) === o.sectionAt(other[j].text)) : -1;
        if (u >= 0 && !other.some((z, m) => m > u && m < j && o.cutAbove(otherTexts, m))) {
          let n = i;
          while (n > 0 && col[n - 1].font === l.font && col[n - 1].y - col[n].y <= 16) n--;
          cuts.push(col === left ? { l: col[n].y + 1, r: other[j].y + 1 } : { l: other[j].y + 1, r: col[n].y + 1 });
        }
      });
    }
  }

  // Bands run downward, so boundaries are descending y values, one per column.
  const out = [];
  let topL = Infinity, topR = Infinity;
  const bounds = [...span.map(x => ({ l: x.y, r: x.y, s: x })), ...cuts.map(c => typeof c === 'number' ? { l: c, r: c } : c)]
    .sort((a, b) => Math.max(b.l, b.r) - Math.max(a.l, a.r));
  for (const bd of [...bounds, { l: -Infinity, r: -Infinity }]) {
    left.filter(x => x.y <= topL && x.y > bd.l).forEach(x => out.push(x));
    right.filter(x => x.y <= topR && x.y > bd.r).forEach(x => out.push(x));
    if (bd.s) out.push(bd.s);
    topL = bd.l; topR = bd.r;
  }
  return out;
}

// Every page's lines, concatenated into the blob the module parser consumes. Page furniture is left
// in: moduleText.js identifies it better than coordinates can, because a running header is not
// reliably positioned but IS reliably the same text with a different number.
function plDocumentText(pages, opts) {
  return plDocumentLines(pages, opts).text;
}

// The same text with each line's type size, one per line: a room ends where larger type starts.
function plDocumentLines(pages, opts) {
  const per = (Array.isArray(pages) ? pages : []).map(p => _plPageLineObjs(p, opts));
  return {
    text: per.map(ls => ls.map(l => l.text).join('\n')).join('\n'),
    sizes: per.flatMap(ls => ls.length ? ls.map(l => l.size) : [0]),
  };
}

// The same pages for the stat block finder: each line as "font\u0001first run's font\u0001text", with
// a band started wherever `cutAbove(columnTexts, i)` names a stat block, or its other half opens at a
// `sectionAt(text)` heading. The rooms keep plDocumentText untouched.
function plDocumentBlockText(pages, cutAbove, sectionAt) {
  return (Array.isArray(pages) ? pages : [])
    .map(p => _plPageLineObjs(p, { cutAbove, sectionAt }).map(l => `${l.font}\u0001${l.lead}\u0001${l.text}`).join('\n'))
    .join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    plGroupLines, plClassify, plPageLines, plDocumentText, plDocumentLines, plDocumentBlockText,
    PL_LINE_TOL, PL_SPAN_MARGIN,
  };
}
