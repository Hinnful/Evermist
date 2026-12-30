'use strict';
// bookTables.js — a book's tables, read from where their cells stand and taken out before the page is split into columns
// (pdfLayout.js), which a wide table would not survive. A table is found by its columns, or by a title in the style the
// book sets its table titles in, learned from the ones found by their columns. Pure; runs in the extraction process.
//
// A table is { title, rows: [{ group } or { head, cells }], x, y, w, wide, used: its items }.

const { bkFont, bkBold, bkRows } = require('./bookPages.js');

const BK_ROW_GAP = 26;           // farther down than this the table has ended
const BK_SAME_ROW = 2.6;
const BK_LEAD = 1.31;             // two lines of one cell stand this many text sizes apart at most
const BK_ABILITIES = /(\bSTR\b.*\bDEX\b|\bStr\b.*\bDex\b|СИЛ.*ЛОВ|Сил\s.*Лов\s|Мод\s+Спас|MOD\s+SAVE)/s;
const BK_ROLL = /^(\d{1,3}([–-]\d{1,3})?|\d{0,2}[dк]\d{1,3})$/;
const BK_VALUE = /^([+−–-]?[\d½¼⅓]+([/.,–-]\d+)?%?|[—–-])$/;
const BK_NUMBER = /^\d{1,3}([–-]\d{1,3})?$/;

const bkJoin = parts => parts.map(t => t.trim()).filter(Boolean)
  .reduce((a, b) => (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b) ? a.slice(0, -1) + b : a + ' ' + b), '').replace(/\s+/g, ' ').trim();
const _text = cells => bkJoin(cells.map(c => c.t));
const _bullet = c => /^[•●■◆–-]$/.test(c.t.trim()) || /^\d{1,2}[.)]$/.test(c.t.trim());
const _overlap = (col, c) => Math.min(col[1], c.x1) - Math.max(col[0], c.x);

// ── Cells into rows and columns ─────────────────────────────────────────────

// A head over several columns: two cells of another row stand under it.
const _covers = (c, lines) => lines.some(r => !r.includes(c) && r.filter(x => x.x >= c.x - 2 && x.x1 <= c.x1 + 2).length > 1);

// The columns: the spans of the cells on rows of several, run together where they overlap.
function _columns(lines) {
  const cols = [];
  for (const s of lines.flat().filter(c => !_covers(c, lines)).map(c => [c.x, c.x1]).sort((a, b) => a[0] - b[0])) {
    const last = cols[cols.length - 1];
    if (last && s[0] < last[1] - 1) last[1] = Math.max(last[1], s[1]); else cols.push(s);
  }
  return cols;
}

const _median = list => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];

const _key = c => BK_ROLL.test(c.t.trim());

// Lines cut into rows by the numbers in the first column, each standing level with the middle of its row, so a row's lines
// lie as far under it as over it. `keys`: the numbers' heights, top down. Null when they do not stand so.
function _byMiddles(lines, keys) {
  const out = keys.map(() => []);
  let n = 0, first = lines.length && lines[0].y;
  for (const c of lines) {
    while (n < keys.length - 1 && c.y < 2 * keys[n] - first - 3) { n++; first = c.y; }
    out[n].push(c);
  }
  const fit = out.filter((g, i) => g.length && Math.abs((g[0].y + g[g.length - 1].y) / 2 - keys[i]) < 3).length;
  return fit >= keys.length * 0.85 ? out.filter(g => g.length) : null;
}

// Or each number standing level with the first line of its row. Null when many have no line beside them.
function _byTops(lines, keys) {
  const out = keys.map(() => []);
  for (const c of lines) out[Math.max(0, keys.findLastIndex(y => y >= c.y - 3))].push(c);
  return keys.filter(y => lines.some(c => Math.abs(c.y - y) < 1.5)).length >= keys.length * 0.95 ? out.filter(g => g.length) : null;
}

// Whether no two lines of one row stand farther apart than two rows do.
function _spaced(rows) {
  const inside = rows.flatMap(g => g.slice(1).map((c, i) => g[i].y - c.y)), between = rows.slice(1).map((g, i) => rows[i][rows[i].length - 1].y - g[0].y);
  return !inside.length || Math.max(...inside) <= Math.min(...between) + 0.3;
}

function _byKeys(lines, keys) {
  const tops = _byTops(lines, keys), middles = _byMiddles(lines, keys);
  return tops && (!middles || _spaced(tops) || !_spaced(middles)) ? tops : middles;
}

// Every cell's lines as one block { col, top, bottom, cells }: they stand closer than two rows do. Where every row is one
// line the rows' own step is the limit, and two numbers in the first column are two rows however near they stand.
function _blocks(cells, cols, colOf, lead) {
  const lead0 = cells.filter(c => colOf(c) === 0).sort((a, b) => b.y - a.y), at = lead0.findIndex(_key);
  // The head's word over the numbers counts as one of them, or the head would join the first row.
  const out = [], keys = at < 0 ? [] : lead0.slice(Math.max(0, at - 1)).filter((c, i) => _key(c) || !i).map(c => c.y);
  const push = (col, list) => out.push({ col, top: list[0].y, bottom: list[list.length - 1].y, cells: list });
  // Two values one under the other ("5", "11", "—") are two rows, and so is all that stands level with them.
  const values = cols.map((_, col) => new Set(cells.filter(c => colOf(c) === col && BK_VALUE.test(c.t.trim())).map(c => c.y)));
  const apart = (a, b) => values.some(v => v.has(a.y) && v.has(b.y));
  cols.forEach((_, col) => {
    const runs = [], lines = cells.filter(x => colOf(x) === col).sort((a, b) => b.y - a.y);
    // A column wholly cut by the numbers: a row may hold paragraphs and lists of its own.
    const from = at > 1 ? (lead0[at - 2].y + lead0[at - 1].y) / 2 : Infinity, under = lines.filter(c => c.y < from);
    const rows = col && keys.length > 2 && _byKeys(under, keys);
    if (rows) rows.forEach(g => push(col, g));
    for (const c of rows ? lines.filter(x => x.y >= from) : lines) {
      const run = runs[runs.length - 1], last = run && run[run.length - 1], gap = last ? last.y - c.y : Infinity;
      if (gap <= lead && gap > 2 && !(col === 0 && _key(c) && _key(last)) && !apart(c, last)) run.push(c); else runs.push([c]);
    }
    for (const run of runs) {
      const own = keys.filter(y => y <= run[0].y + BK_SAME_ROW && y >= run[run.length - 1].y - BK_SAME_ROW);
      if (col && own.length > 1) (_byKeys(run, own) || [run]).forEach(g => push(col, g)); else push(col, run);
    }
  });
  return out;
}

// Blocks level with each other are one row: a number set in the middle of its row's height meets the row's text.
function _joinRows(blocks) {
  const rows = [];
  for (const b of blocks.sort((x, y) => y.top - x.top || x.col - y.col)) {
    const row = b.col >= 0 && rows.find(r => !r.group && b.top >= r.bottom - BK_SAME_ROW && b.bottom <= r.top + BK_SAME_ROW);
    if (!row) { rows.push({ top: b.top, bottom: b.bottom, blocks: [b], group: b.col < 0 }); continue; }
    row.blocks.push(b);
    row.top = Math.max(row.top, b.top);
    row.bottom = Math.min(row.bottom, b.bottom);
  }
  return rows.sort((a, b) => b.top - a.top);
}

const _merged = (a, b) => ({ ...a, of: a.of.concat(b.of), cells: a.cells.map((c, i) => bkJoin([c, b.cells[i]])) });

// Two lines in a row that fill the table's width are running text: the table ends over them, and never on such a line.
function _trimmed(rows) {
  const from = rows.findIndex((r, i) => !r.group || (rows[i + 1] && !rows[i + 1].group)), list = rows.slice(Math.max(0, from));
  const end = list.findIndex((r, i) => r.group && (!list[i + 1] || list[i + 1].group));
  return end < 0 ? list : list.slice(0, end);
}

// `cells` as rows; null for what is no table. `lead`: how far apart two lines of one cell stand at most.
function bkGrid(cells, lead, fonts) {
  const byY = new Map();
  for (const c of cells) byY.set(c.y, (byY.get(c.y) || []).concat(c));
  const lines = [...byY.values()].filter(r => r.length > 1);
  if (lines.length < 2) return null;
  const cols = _columns(lines);
  if (cols.length < 2 || cols.length > 16) return null;
  // A head over several columns stands with the first of them.
  const colOf = c => (_covers(c, lines) ? Math.max(0, cols.findIndex(k => _overlap(k, c) > 3)) : cols.reduce((best, k, i) => (_overlap(k, c) > _overlap(cols[best], c) ? i : best), 0));
  const ys = [...byY].filter(e => e[1].length > 1).map(e => e[0]).sort((a, b) => b - a);
  const step = (_median(ys.slice(1).map((y, i) => ys[i] - y)) || 99) * 0.94, tight = step < lead;
  // Alone on its line and over two columns: the name of the rows under it.
  const solo = cells.filter(c => byY.get(c.y).length === 1 && cols.filter(k => _overlap(k, c) > 3).length > 1);
  const blocks = _blocks(cells.filter(c => !solo.includes(c)), cols, colOf, Math.min(lead, step));
  const rows = _joinRows(blocks.concat(solo.map(c => ({ col: -1, top: c.y, bottom: c.y, cells: [c] })))).map(r => ({ of: r.blocks.flatMap(b => b.cells), ...(r.group ? { group: _text(r.blocks[0].cells) }
    : { head: r.blocks.every(b => b.cells.every(c => bkBold(fonts, c.f))), cells: cols.map((_, i) => _text(r.blocks.filter(b => b.col === i).flatMap(b => b.cells))) }) }));
  // A row with nothing before it is the end of the row above: in two columns, where the rows are numbered, and where the
  // rows' own step was the limit.
  const numbered = cols.length === 2 || rows.filter(r => r.cells && _key({ t: r.cells[0] })).length > rows.length * 0.5;
  return _oneHead(_trimmed(!tight && !numbered ? rows : rows.reduce((out, r) => {
    const last = out[out.length - 1];
    if (r.cells && !r.cells[0] && last && last.cells && last.head === r.head) out[out.length - 1] = _merged(last, r); else out.push(r);
    return out;
  }, [])));
}

const _full = rows => (rows || []).filter(r => r.cells && r.cells.filter(Boolean).length > 1);
const _isTable = rows => _full(rows).length >= 3;
// Columns of long lines alone are running text set side by side; under a title they may be a table all the same.
const _hasShort = rows => _full(rows)[0].cells.some((_, i) => { const t = _full(rows).map(r => r.cells[i]).filter(Boolean); return t.length > 1 && t.join('').length / t.length < 20; });

// A head of several lines as one row.
const _oneHead = rows => { while (rows.length > 2 && rows[0].head && rows[1].head && rows[1].cells) rows.splice(0, 2, _merged(rows[0], rows[1])); return rows; };

// ── A table found by its columns ────────────────────────────────────────────

// Where the page's two columns of running text begin, from the lines that fill one.
function _proseAt(rows, width, body) {
  const n = new Map();
  for (const c of rows.flatMap(r => r.cells)) {
    const w = c.x1 - c.x, k = Math.round(c.x);
    if (w > width * 0.3 && w < width * 0.5 && Math.abs(c.s - body) < body * 0.15) n.set(k, (n.get(k) || 0) + 1);
  }
  const side = left => [...n].filter(e => (e[0] < width / 2 - 30) === left).sort((a, b) => b[1] - a[1])[0];
  const edges = [side(true), side(false)].filter(e => e && e[1] >= 6).map(e => e[0]);
  return c => c.x1 - c.x > width * 0.24 && edges.some(x => Math.abs(c.x - x) < 3 || Math.abs(c.x - x - 11) < 4);
}

// Whether a row reads as a table's. `kind`: over the whole page, or in the left or right column.
function _tabular(cells, kind, W, big, prose) {
  if (cells.length < 2 || cells.some(big) || _bullet(cells[0]) || cells.some(c => /^[•●■]$/.test(c.t.trim()))) return false;
  // A row led by its number or its die may run the column's width: "d8 | Personality Trait".
  if (kind !== 'full') return !cells.some(c => c.x1 - c.x > W * (cells.length === 2 && BK_ROLL.test(cells[0].t.trim()) ? 0.42 : 0.34));
  if (cells.length < 3 || cells.some(prose)) return false;
  const wide = cells.filter(c => c.x1 - c.x > W * 0.32).length, mid = W / 2;
  // Two columns of text side by side leave the middle empty; a table's cells stand across it.
  return wide < 2 && !(cells.length === 3 && wide === 1 && cells.some(_bullet))
    && cells.some((c, i) => (i && c.x < mid + 30 && c.x > mid - 90) || (c.x < mid && c.x1 > mid));
}

// The rows from `from` on that belong to one table: the last one's index.
function _tableEnd(rows, from, kind, W, big, isRow) {
  let end = from, last = rows[from].y, count = 1;
  const starts = [], rolls = BK_ROLL.test(rows[from].cells[0].t.trim());
  for (let j = from; j < rows.length; j++) {
    const cells = rows[j].cells;
    if (j > from && (last - rows[j].y > BK_ROW_GAP || cells.some(big))) break;
    if (isRow(rows[j])) {
      if (j > from) count++;
      end = j;
      last = rows[j].y;
      starts.push(...cells.slice(1).map(c => c.x));
      continue;
    }
    const one = cells.length === 1 && cells[0], w = one ? one.x1 - one.x : 0, limit = W * (kind === 'full' ? 0.38 : 0.3);
    // The second line of a cell, or a number set between two lines, belongs to its row.
    // In a table led by its rolls, that is anything in the text's column, however wide or numbered of its own.
    if (rolls && starts.some(x => Math.abs(x - cells[0].x) < 3)) { last = rows[j].y; end = j; continue; }
    if (one && w <= limit * (kind === 'full' ? 1 : 1.2) && (starts.some(x => Math.abs(x - one.x) < 3) || BK_NUMBER.test(one.t.trim()))) {
      last = rows[j].y;
      if (/^\d/.test(one.t.trim()) || j - end < 4) end = j;
      continue;
    }
    if ((one && w > limit && j - end >= 1) || j - end > 3 || (kind === 'full' && cells.length === 2 && cells.every(c => c.x1 - c.x > W * 0.3))) break;
    last = rows[j].y;
  }
  return { end, count };
}

// The title over a table: a line alone just above it, in another face or a heading's size.
function _titleOver(above, first, big, P, fonts) {
  const c = above && above.cells.length === 1 && above.cells[0];
  if (!c || above.y - first.y >= 30) return null;
  if (big(c)) return P.articles.includes(c.s) ? null : c;
  const other = bkFont(fonts, c.f) !== bkFont(fonts, first.cells[first.cells.length - 1].f) || /^(TABLE|Table|Таблица)/.test(c.t);
  return c.t.length < 80 && !/[.:,]$/.test(c.t) && other ? c : null;
}

function _byColumns(page, items, P, fonts, kind) {
  const W = page.width, mid = W / 2, big = c => c.s >= P.least, all = bkRows(items), prose = _proseAt(all, W, P.body), out = [];
  const side = c => kind === 'full' || (kind === 'left' ? c.x1 <= mid + 12 : c.x >= mid - 12);
  const rows = all.map(r => ({ y: r.y, cells: r.cells.filter(side) })).filter(r => r.cells.length), isRow = r => _tabular(r.cells, kind, W, big, prose);
  for (let k = 0; k < rows.length; k++) {
    if (!isRow(rows[k])) continue;
    const { end, count } = _tableEnd(rows, k, kind, W, big, isRow);
    let a = k;
    k = end;
    // A head of its own lines over the first row.
    while (a > 0 && rows[a - 1].y - rows[a].y < 14 && rows[a - 1].cells.length > 1 && !rows[a - 1].cells.some(big) && !_bullet(rows[a - 1].cells[0])) a--;
    const cells = rows.slice(a, end + 1).flatMap(r => r.cells);
    if (count < 3 || BK_ABILITIES.test(cells.map(c => c.t).join(' '))) continue;
    const grid = bkGrid(cells, P.body * BK_LEAD, fonts);
    if (!_isTable(grid) || !_hasShort(grid)) continue;
    const above = a > 0 && rows[a - 1], title = _titleOver(above, rows[a], big, P, fonts);
    const over = above && above.cells.length === 1 && above.y - rows[a].y < 30 ? above.cells[0] : null;
    out.push(_table(title, grid, kind === 'full', over && over.s + '|' + bkFont(fonts, over.f)));
  }
  return out;
}

function _table(title, rows, wide, style) {
  const cells = rows.flatMap(r => r.of), of = title ? cells.concat(title) : cells, x = Math.min(...of.map(c => c.x));
  return { title: title ? title.t.replace(/\s+/g, ' ').trim() : '', rows, x, y: Math.max(...of.map(c => c.y)), w: Math.max(...of.map(c => c.x1)) - x, wide, style,
    used: new Set(of.flatMap(c => c.items)) };
}

// ── A table found by its title ──────────────────────────────────────────────

// The styles (size and font) this book sets its table titles in: over a good part of the tables found by their columns,
// and on few other lines. A false one costs nothing, since no table stands under its lines.
function bkTitleStyles(pages, tables, P, fonts) {
  const over = new Map(), all = new Map();
  for (const t of tables) if (t.style) over.set(t.style, (over.get(t.style) || 0) + 1);
  for (const c of pages.flatMap(p => bkRows(p.items)).flatMap(r => r.cells)) {
    const k = c.s + '|' + bkFont(fonts, c.f);
    if (c.t.trim().length > 3 && over.has(k)) all.set(k, (all.get(k) || 0) + 1);
  }
  return new Set([...over].filter(([k, n]) => {
    const share = n / (all.get(k) || 1), s = parseFloat(k);
    return s >= P.body && !P.articles.includes(s) && ((n >= 6 && share >= 0.33) || (n >= 20 && share >= 0.12));
  }).map(e => e[0]));
}

// The cells under a title, down to the next heading, a gap, or a line of running text.
function _under(rows, title, isTitle, x0, x1, P, stop) {
  const out = [];
  let last = title.y;
  for (const r of rows) {
    if (r.y >= title.y - 1) continue;
    const cells = r.cells.filter(c => c.x >= x0 - 4 && c.x1 <= x1 + 6);
    if (!cells.length) continue;
    const one = cells.length === 1 && cells[0];
    if (last - r.y > BK_ROW_GAP - 2 || cells.some(c => isTitle(c) || c.s < P.body * 0.8 || (c.s > Math.min(stop, P.body * 1.12) && !BK_VALUE.test(c.t.trim())))) break;
    if (one && out.length && one.x1 - one.x > (x1 - x0) * 0.8 && one.x < x0 + 36) break;
    out.push(...cells);
    last = r.y;
  }
  return out;
}

function _byTitle(page, items, P, fonts, styles) {
  const W = page.width, mid = W / 2, rows = bkRows(items), out = [];
  const isTitle = c => styles.has(c.s + '|' + bkFont(fonts, c.f)) && !/^\[/.test(c.t.trim());
  const stop = Math.max(...[...styles].map(parseFloat)) + 0.5;
  const titles = rows.flatMap(r => r.cells).filter(isTitle);
  for (const title of titles) {
    const at = (title.x + title.x1) / 2, wide = Math.abs(at - mid) < 26 || title.x1 - title.x > W * 0.5, left = at < mid;
    // Two titles side by side share the width between them.
    const beside = titles.filter(t => t !== title && Math.abs(t.y - title.y) < BK_SAME_ROW).map(t => ((t.x + t.x1) / 2 + at) / 2);
    const x0 = Math.max(wide || left ? 20 : mid - 8, ...beside.filter(x => x < at)), x1 = Math.min(wide || !left ? W - 20 : mid + 8, ...beside.filter(x => x > at));
    const cells = _under(rows, title, isTitle, x0, x1, P, stop);
    const grid = cells.length >= 4 ? bkGrid(cells, P.body * BK_LEAD, fonts) : null;
    if (_isTable(grid)) out.push(_table(title, grid, wide));
  }
  return out;
}

// The page's tables; `items` loses the ones they took.
function bkTables(page, items, P, fonts, styles) {
  const out = [];
  let left = items;
  const take = list => {
    for (const t of list) if (![...t.used].some(i => out.some(o => o.used.has(i)))) out.push(t);
    left = left.filter(i => !out.some(t => t.used.has(i)));
  };
  if (styles && styles.size) take(_byTitle(page, left, P, fonts, styles));
  for (const kind of ['full', 'left', 'right']) take(_byColumns(page, left, P, fonts, kind));
  return { tables: out, items: left };
}

module.exports = { bkGrid, bkJoin, bkTables, bkTitleStyles };
