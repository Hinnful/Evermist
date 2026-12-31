'use strict';

// sheetRules.js — a stylesheet as its rules, and the values its :root declares.

// Split on commas outside brackets.
function cut(s) {
  const out = [''];
  let depth = 0;
  for (const ch of s) {
    if (/[([]/.test(ch)) depth++; else if (/[)\]]/.test(ch)) depth--;
    if (!depth && ch === ',') out.push(''); else out[out.length - 1] += ch;
  }
  return out.map((x) => x.trim()).filter(Boolean);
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

// The custom properties the :root of these sheets declares, by name.
const rootValues = (css) => Object.fromEntries(sheetRules(css).filter((r) => cut(r.sel).includes(':root'))
  .flatMap((r) => [...r.body.matchAll(/(?:^|;)\s*(--[\w-]+)\s*:\s*((?:"[^"]*"|[^;"])*)/g)].map((m) => [r.at + m[1], m[2].trim()])));

module.exports = { rootValues };
