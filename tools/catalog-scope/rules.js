'use strict';

// rules.js — a stylesheet as rules a change can be read off: which rules differ between two versions, the elements a selector
// names, and the same selector as the page can be asked for it at rest.

// Split on commas, or on what joins two elements, outside brackets.
function cut(s, joins) {
  const out = [''];
  let depth = 0;
  for (const ch of s) {
    if (/[([]/.test(ch)) depth++; else if (/[)\]]/.test(ch)) depth--;
    if (!depth && joins.test(ch)) out.push(''); else out[out.length - 1] += ch;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}

// The class words one element of a selector may carry, one list a reading: `.a:is(.b, .c)` is a b and a c. A `:not()` counts as
// a word too, an `:has()` only names another element.
function readings(part, inner) {
  let all = [(part.replace(/:[\w-]+\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|\[[^\]]*\]/g, '').match(/\.-?[a-z][\w-]*/gi) || []).map((c) => c.slice(1))];
  for (const [, fn, arg] of part.matchAll(/:([\w-]+)\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g)) {
    const last = cut(arg, /,/).flatMap((sel) => { const parts = cut(sel, /[\s>+~]/); inner(parts.slice(0, fn === 'has' ? undefined : -1)); return fn === 'has' ? [] : readings(parts.pop() || '', inner); });
    if (last.length) all = all.flatMap((a) => last.map((b) => a.concat(b)));
  }
  return all;
}

// The rules of a sheet as { at, sel, body }, a conditional block opened and its condition kept in `at`.
function sheetRules(css) {
  const out = [];
  const walk = (s, at) => {
    for (let i = 0; i < s.length;) {
      const open = s.indexOf('{', i);
      if (open < 0) break;
      let depth = 1, j = open + 1;
      for (; j < s.length && depth; j++) depth += s[j] === '{' ? 1 : s[j] === '}' ? -1 : 0;
      const sel = flat(s.slice(i, open)), body = s.slice(open + 1, j - 1);
      if (/^@(?:media|supports|container|layer)\b/.test(sel)) walk(body, flat(at + ' ' + sel)); else out.push({ at, sel, body: flat(body) });
      i = j;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''), '');
  return out;
}
const flat = (s) => s.replace(/\s+/g, ' ').trim();

// The rules that differ, as { sel, body, what }: every rule outside the longest run the two versions share in order, so
// one that only moved past another is there too (the cascade reads the order).
function changedRules(was, now) {
  const [a, b] = [was, now].map(sheetRules), key = (r) => r.at + '\0' + r.sel + '\0' + r.body, ka = a.map(key), kb = b.map(key);
  let from = 0, ea = a.length, eb = b.length;
  while (from < ea && from < eb && ka[from] === kb[from]) from++;
  while (ea > from && eb > from && ka[ea - 1] === kb[eb - 1]) { ea--; eb--; }
  const w = eb - from + 1, best = new Uint32Array((ea - from + 1) * w), at = (i, j) => (i - from) * w + j - from;
  for (let i = ea - 1; i >= from; i--) for (let j = eb - 1; j >= from; j--) best[at(i, j)] = ka[i] === kb[j] ? best[at(i + 1, j + 1)] + 1 : Math.max(best[at(i + 1, j)], best[at(i, j + 1)]);
  const gone = [], come = [];
  for (let i = from, j = from; i < ea || j < eb;) {
    if (i < ea && j < eb && ka[i] === kb[j]) { i++; j++; } else if (j >= eb || (i < ea && best[at(i + 1, j)] >= best[at(i, j + 1)])) gone.push(a[i++]); else come.push(b[j++]);
  }
  const same = (r) => (x) => x.sel === r.sel && x.at === r.at;
  return [...come.map((r) => { const old = gone.find(same(r)); return { ...r, what: !old ? 'added' : old.body === r.body ? 'moved' : 'changed' }; }),
    ...gone.map((r) => ({ ...r, what: come.some(same(r)) ? 'changed' : 'removed' }))];
}

// The end of the bracket that opens at `i`.
function closed(s, i) {
  let depth = 0;
  for (; i < s.length; i++) { if (s[i] === '(') depth++; else if (s[i] === ')' && !--depth) return i + 1; }
  return i;
}
// A selector without the pseudo-classes and pseudo-elements `drop` takes; where one stood alone, any element.
function without(sel, drop) {
  let out = '';
  for (let i = 0; i < sel.length;) {
    if (sel[i] === '[') { const to = sel.indexOf(']', i) + 1 || sel.length; out += sel.slice(i, to); i = to; continue; }
    const m = /^::?[\w-]+/.exec(sel.slice(i));
    if (!m) { out += sel[i++]; continue; }
    i += m[0].length;
    if (!drop(m[0])) { out += m[0]; continue; }
    if (sel[i] === '(') i = closed(sel, i);
    if (/(?:^|[\s>+~(,])$/.test(out)) out += '*';
  }
  return out;
}
// Every element a rule may ever meet, whatever state the page draws it in: what holds only now is left out.
const atRest = (sel) => without(sel, (p) => !/^:(?:is|where|has)$/.test(p));

// The class words of each element a selector names, a list each; what a :not() leaves out is not named.
function named(sel) {
  const out = [], put = (parts) => { for (const p of parts) out.push(...readings(p, put)); };
  put(cut(without(sel, (p) => p === ':not'), /[\s>+~]/));
  return out.filter((words) => words.length);
}

// The custom properties the :root of these sheets declares, by name.
const rootValues = (css) => Object.fromEntries(sheetRules(css).filter((r) => cut(r.sel, /,/).includes(':root'))
  .flatMap((r) => [...r.body.matchAll(/(?:^|;)\s*(--[\w-]+)\s*:\s*((?:"[^"]*"|[^;"])*)/g)].map((m) => [r.at + m[1], m[2].trim()])));
const reads = (text) => [...text.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);

module.exports = { cut, readings, sheetRules, changedRules, atRest, named, rootValues, reads };
