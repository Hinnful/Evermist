'use strict';
// docText.js — the text of one place of a typed page (doc.js) as units: a letter { c, b, i } or a mark { r } (pageMarks.js's run), so a
// place in it is a number and every mark is one step of the caret. And an open link's line, where a crystal and a digit of its number
// are letters too. No page here. Unit-tested in test/docText.test.js.

// The library loads ahead of the reckoning it calls, so a page's own names are asked for as they are used.
const _dtPm = (typeof module !== 'undefined' && module.exports) ? require('../combat/pageMarks.js')
  : { pmRuns: t => pmRuns(t), pmText: r => pmText(r), pmIsLink: r => pmIsLink(r), get PM_MAX() { return PM_MAX; } };

function docUnits(t) {
  return _dtPm.pmRuns(t).flatMap(r => (r.k !== 'text' ? [{ r }] : r.s.split('').map(c => ({ c, ...(r.b && { b: true }), ...(r.i && { i: true }) }))));
}

function docText(u) {
  const runs = [];
  for (const x of u) {
    const last = runs[runs.length - 1];
    if (x.r) runs.push(x.r);
    else if (last && last.k === 'text' && !last.b === !x.b && !last.i === !x.i) last.s += x.c;
    else runs.push({ k: 'text', s: x.c, ...(x.b && { b: true }), ...(x.i && { i: true }) });
  }
  return _dtPm.pmText(runs);
}

const docCut = (u, a, b, put = []) => [...u.slice(0, a), ...put, ...u.slice(b)];
// Typed words, in the style of the letter before them.
const docTyped = (s, by) => s.split('').map(c => ({ c, ...(by && by.c && by.b && { b: true }), ...(by && by.c && by.i && { i: true }) }));
// The letters alone, a mark as one that is none.
const docFlat = u => u.map(x => (x.r ? '\uFFFC' : x.c)).join('');
// The words of the line before `at`, back to the nearest mark.
const docBefore = (u, at) => { const s = docFlat(u.slice(0, at)); return s.slice(Math.max(s.lastIndexOf('\n'), s.lastIndexOf('\uFFFC')) + 1); };

// The units as they are drawn: { k: 'text', a, b }, { k: 'link', a, b, ref or item, words, n, key, val }, { k: 'ctr' | 'val' | 'glyph', a, b }. A link
// takes the counter and the number right after it; `named(s)` answers the links plain words hold, each { start, end, item, value, name }.
function docParts(u, named) {
  const out = [], is = (i, k) => u[i] && u[i].r && u[i].r.k === k;
  const wear = (p, gap) => {
    let j = p.b;
    if (gap) { let g = j; while (u[g] && !u[g].r && /[^\S\n]/.test(u[g].c)) g++; if (is(g, 'ctr')) j = g; }
    for (; is(j, 'ctr') && !p.n || is(j, 'val') && !p.val; j++) if (u[j].r.k === 'ctr') { p.n = u[j].r.n; p.key = u[j].r.key; } else p.val = u[j].r.n;
    if (p.n || p.val) p.b = Math.max(p.b, j);
    return p;
  };
  for (let i = 0; i < u.length;) {
    if (!u[i].r) {
      let e = i;
      while (e < u.length && !u[e].r) e++;
      let at = i;
      const s = u.slice(i, e).map(x => x.c).join('');
      for (const m of named ? named(s, i) : []) {
        if (i + m.start < at) continue;
        if (i + m.start > at) out.push({ k: 'text', a: at, b: i + m.start });
        const p = { k: 'link', auto: true, a: i + m.start, b: i + m.end, item: m.item, words: s.slice(m.start, m.value ? m.name : m.end), ...(m.value && { val: m.value }) };
        out.push(wear(p, m.item.kind === 'spell'));
        at = p.b;
      }
      if (at < e) out.push({ k: 'text', a: at, b: e });
      i = Math.max(at, e);
      continue;
    }
    const r = u[i].r, p = { a: i, b: i + 1 };
    if (_dtPm.pmIsLink(r)) out.push(wear({ k: 'link', ...p, ref: r, words: r.name }, r.kind === 'spell'));
    else if (r.k === 'ctr') out.push({ k: 'ctr', ...p, n: r.n, key: r.key });
    else if (r.k === 'val') out.push({ k: 'val', ...p, val: r.n });
    else out.push({ k: 'glyph', ...p, g: r.g });
    i = out[out.length - 1].b;
  }
  return out;
}

// ── An open link's line: its name, a space, a letter a crystal, a space, and its number in digits that are not the name's ──
const DOC_GEM = '\u2015', DOC_OWN = /[\u2015\uFF10-\uFF19]/;
const docIsDigit = c => c >= '\uFF10' && c <= '\uFF19';
const docDigit = c => String(c.charCodeAt(0) - 0xFF10);
const docLine = (name, n, val) => [name, DOC_GEM.repeat(n || 0), val ? String(val).replace(/\d/g, c => String.fromCharCode(0xFF10 + +c)) : ''].filter(Boolean).join(' ');
function docLineRead(v) {
  const own = [...v];
  return { name: own.filter(c => c !== DOC_GEM && !docIsDigit(c)).join('').replace(/\s+/g, ' ').trim(), n: Math.min(_dtPm.PM_MAX, own.filter(c => c === DOC_GEM).length),
    val: Math.min(_dtPm.PM_MAX, +own.filter(docIsDigit).map(docDigit).join('') || 0) };
}

// A digit typed beside a crystal says how many there are, beside the number it is the number: the line after it and its caret; null for
// one that is a letter of the name.
function docLineDigit(v, at, d) {
  const by = [v[at - 1] || '', v[at] || ''], { name, n, val } = docLineRead(v);
  if (by.some(docIsDigit)) { const s = docLine(name, n, +d); return [s, s.length]; }
  if (!by.includes(DOC_GEM)) return null;
  const s = docLine(name, +d, val);
  return [s, +d ? s.lastIndexOf(DOC_GEM) + 1 : name.length];
}

// «счётчик 5», «уровень 3», «5»: the words, and the number that goes with them.
function docAsked(q) {
  const m = q.trim().match(/^(.*?)\s*(\d{1,2})$/);
  return m ? { words: m[1], n: Math.min(_dtPm.PM_MAX, +m[2]) } : { words: q.trim(), n: 0 };
}

// What the letters before the caret ask for: { at (where it begins), sign, q }, or null. «@» for a link, «/» for everything.
function docAsk(u, at) {
  const s = docBefore(u, at), m = s.match(/(?:^|[^\p{L}\p{N}])@([^@/\n]{0,32})$/u) || s.match(/(?:^|[\s(«,])\/(|[^\s@/][^@/\n]{0,31})$/);
  return m && { sign: m[0][m[0].length - m[1].length - 1], at: at - m[1].length - 1, q: m[1] };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { docUnits, docText, docCut, docTyped, docFlat, docBefore, docParts, DOC_GEM, docLine, docLineRead, docLineDigit, docAsked, docAsk };
