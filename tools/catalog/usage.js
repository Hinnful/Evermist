'use strict';
// usage.js — where each value, icon and component is used, counted from the source at open. A screen takes a component through the
// kit, so its places are the screens' calls of the parts that draw it, read out of the library itself. Pure: files in as [path, text]
// pairs and the catalog's names (names.js), places out as { file, count, atom? } per item, an atom set where the place is a rule of
// components.css.

const _CU_STR = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
const _cuStrings = (text) => (text.match(_CU_STR) || []).map((s) => s.slice(1, -1));
const _cuEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const _cuWord = (w) => new RegExp('(?<![\\w-])' + _cuEsc(w) + '(?![\\w-])', 'g');

// A selector's last compound as the words a class or id attribute carries; a bare element is counted by its tag.
function _cuMark(sel) {
  const last = sel.trim().split(/\s*[\s>]\s*/).filter(Boolean);
  for (let i = last.length - 1; i >= 0; i--) {
    const words = (last[i].match(/[.#][\w-]+/g) || []).map((w) => w.slice(1));
    if (words.length) return { words };
    const attr = /^\[([\w-]+)\]$/.exec(last[i]);
    if (attr) return { attr: attr[1] };
    if (i === last.length - 1 && last.length === 1) return { tag: last[i] };
  }
  return null;
}

// The CSS rules of a sheet as [selector, body], @media opened.
function _cuRules(css) {
  const out = [];
  const walk = (s) => {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf('{', i);
      if (open < 0) break;
      let depth = 1, j = open + 1;
      for (; j < s.length && depth; j++) depth += s[j] === '{' ? 1 : s[j] === '}' ? -1 : 0;
      const pre = s.slice(i, open).replace(/\/\*[\s\S]*?\*\//g, '').trim(), body = s.slice(open + 1, j - 1);
      if (pre.startsWith('@media') || pre.startsWith('@supports')) walk(body); else out.push([pre, body]);
      i = j;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return out;
}

// A selector's specificity as one number: ids, then classes, attributes and pseudo-classes, then tags. :is() and :not()
// weigh as their heaviest argument, :where() nothing.
function _cuWeight(sel) {
  let s = sel, w = 0;
  for (let m; (m = s.match(/:(where|is|not|has)\(((?:[^()]|\([^()]*\))*)\)/));) {
    if (m[1] !== 'where') w += Math.max(...m[2].split(/,(?![^(]*\))/).map(_cuWeight));
    s = s.replace(m[0], '');
  }
  s = s.replace(/\[[^\]]*\]/g, () => { w += 1e3; return ''; });
  return w + (s.match(/#[\w-]+/g) || []).length * 1e6 + (s.match(/\.[\w-]+|(?<!:):(?!:)[\w-]+/g) || []).length * 1e3 +
    (s.replace(/[.#:]+[\w-]+(?:\([^)]*\))?/g, '').match(/[a-z][\w-]*/gi) || []).length;
}

// The values that win on the elements each rule meets: hits are [rule, elements] in the sheet's order, a rule's `decls`
// its [property, values] pairs. A pseudo-element's properties are its own.
function _cuWinners(hits) {
  const best = new Map();
  hits.forEach(([r, els]) => {
    const w = _cuWeight(r.sel), pseudo = (r.sel.match(/::[\w-]+/) || [''])[0];
    for (const el of els) {
      if (!best.has(el)) best.set(el, {});
      const on = best.get(el);
      for (const [prop, vars] of r.decls) { const k = pseudo + prop.replace(/^background-color$/, 'background'); if (!on[k] || w >= on[k].w) on[k] = { w, vars }; }
    }
  });
  return [...new Set([...best.values()].flatMap((on) => Object.values(on).flatMap((d) => d.vars)))];
}

// Which atoms one group of class words creates: the most specific selector wins.
function _cuAtomsOf(words, marks) {
  const set = new Set(words), hit = [];
  for (const m of marks) if (m.words && m.words.every((w) => set.has(w))) hit.push(m);
  return [...new Set(hit.filter((a) => !hit.some((b) => b !== a && b.sel && a.sel && b.words.length > a.words.length && a.words.every((w) => b.words.includes(w))))
    .map((m) => m.item))];
}

// The argument text of each call to `fn` in `text`.
function _cuCalls(text, fn) {
  const out = [], re = new RegExp('(?<![\\w$.])' + _cuEsc(fn) + '\\s*\\(', 'g');
  let m;
  while ((m = re.exec(text))) {
    let depth = 1, j = m.index + m[0].length;
    for (; j < text.length && depth; j++) depth += text[j] === '(' ? 1 : text[j] === ')' ? -1 : 0;
    out.push(text.slice(m.index + m[0].length, j - 1));
  }
  return out;
}

// Every atom's and molecule's selectors as class words, and the part of the system one selector of components.css draws:
// the atom it names most specifically, else its molecule, else the atom whose class it extends (.ui-field-value).
function catMarks(names) {
  const atomMarks = [], molMarks = [];
  for (const [name, a] of Object.entries(names.CAT_ATOMS)) {
    for (const s of a.sel) { const m = _cuMark(s); if (m) atomMarks.push(Object.assign({ item: name, sel: true }, m)); }
  }
  for (const [name, m] of Object.entries(names.CAT_MOLECULES)) for (const s of m.marks) { const k = _cuMark(s); if (k) molMarks.push(Object.assign({ item: name, sel: true }, k)); }
  const partOf = (sel) => {
    const words = (sel.match(/\.[\w-]+/g) || []).map((w) => w.slice(1));
    const atom = _cuAtomsOf(words, atomMarks)[0];
    if (atom) return { atom };
    const molecule = _cuAtomsOf(words, molMarks)[0];
    if (molecule) return { molecule };
    const base = atomMarks.filter((m) => m.words && m.words.length === 1 && words.some((w) => w.startsWith(m.words[0] + '-')));
    return base.length ? { atom: base[0].item } : undefined;
  };
  return { atomMarks, molMarks, partOf };
}

// ── The parts of the kit, and what each draws ──
const _CU_LIBRARY = /^src\/kit\//;
// The library's own functions and parts by name, each with its text: a part of the kit is `kit.name`.
function _cuParts(files) {
  const parts = Object.create(null);
  for (const [file, text] of files) {
    if (!_CU_LIBRARY.test(file) || !file.endsWith('.js')) continue;
    const at = [...text.matchAll(/^(?:(?:const|let) (kit) = |(?:async )?(?:function |const |let |class )([\w$]+)|kit\.(\w+) = | {2}(\w+)(?=\(|: ))/gm)];
    at.forEach((m, i) => { const name = m[2] || (m[1] ? '' : 'kit.' + (m[3] || m[4])); if (name) parts[name] = (parts[name] || '') + text.slice(m.index + m[0].length, (at[i + 1] || { index: text.length }).index); });
  }
  return parts;
}
// The `ui-…` classes a part writes, itself or through what it calls, and the words beside them.
function _cuDraws(parts) {
  const had = Object.create(null);
  return function draws(name) {
    if (had[name]) return had[name];
    const text = parts[name] || '', out = had[name] = { classes: new Set(), words: new Set() };
    for (const [, c] of text.matchAll(/(?<![.\w-])(ui-[\w-]+)/g)) out.classes.add(c);
    for (const m of text.matchAll(/(\w+):|'([\w -]+)'/g)) for (const w of (m[1] || m[2]).split(' ')) out.words.add(w);
    for (const [, called] of text.matchAll(/(?<![\w$'-]|[\w$)\]]\.)(kit\.\w+|_\w+|ui[A-Z]\w+)/g)) {
      if (parts[called] === undefined || called === name) continue;
      const of = draws(called);
      for (const k of ['classes', 'words']) of[k].forEach((x) => out[k].add(x));
    }
    return out;
  };
}
// A file that draws a class: it writes it, or calls its builder (`ui-map-card`, uiMapCardHtml).
const _cuShows = (text, c) => new RegExp('(?<![.\\w-])' + c + '(?![\\w-])|\\b' + c.replace(/-(\w)/g, (m, l) => l.toUpperCase()) + '(?:Html)?\\(', 'i').test(text);

function catalogUsage(files, names) {
  const tokens = Object.keys(names.CAT_TOKENS), icons = Object.keys(names.CAT_ICONS), empty = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, []]));
  const res = { tokens: empty(names.CAT_TOKENS), icons: empty(names.CAT_ICONS), atoms: empty(names.CAT_ATOMS), molecules: empty(names.CAT_MOLECULES) };
  const put = (list, file, n, part) => {
    if (!n) return;
    const at = list.find((p) => p.file === file && p.atom === (part && part.atom) && p.molecule === (part && part.molecule));
    if (at) at.count += n; else list.push(Object.assign({ file, count: n }, part));
  };
  const { partOf } = catMarks(names), draws = _cuDraws(_cuParts(files));
  // Each component by its classes, `.ui-row.head` as [ui-row, head]; a button's tiers are told by its kind.
  const shape = (sels) => sels.filter((s) => /^(?:\.[\w-]+)+$/.test(s)).map((s) => s.split('.').slice(1));
  const shapes = [...Object.entries(names.CAT_ATOMS).filter(([, a]) => !a.kinds).map(([n, a]) => [res.atoms, n, shape(a.sel)]), ...Object.entries(names.CAT_MOLECULES).map(([n, m]) => [res.molecules, n, shape(m.marks)])];
  const tiers = Object.fromEntries(Object.entries(names.CAT_ATOMS).flatMap(([name, a]) => (a.kinds || []).map((k) => [k, name])));

  // One named by no class of its own cannot be counted.
  for (const [bucket, item, all] of shapes) if (!all.length) bucket[item] = null;

  for (const [file, text] of files) {
    if (file.endsWith('.css')) {
      const comp = file.endsWith('components.css');
      for (const [sel, body] of _cuRules(text)) for (const m of body.matchAll(/var\(\s*(--[\w-]+)/g)) if (res.tokens[m[1]]) put(res.tokens[m[1]], file, 1, comp ? partOf(sel) : undefined);
      continue;
    }
    // Values and icons by any mention, a name built from a prefix ('--m-' + kind, 'dmg' + type) too.
    const lits = _cuStrings(text), built = [...text.matchAll(/['"`]([\w-]+)['"`]\s*\+/g)].map((m) => m[1]);
    for (const t of tokens) {
      const n = (text.match(_cuWord(t)) || []).length, rest = built.filter((b) => b.startsWith('--') && t.startsWith(b)).map((b) => t.slice(b.length));
      put(res.tokens[t], file, n || (rest.some((r) => lits.includes(r) || lits.some((l) => l.startsWith('-') && l.length > 1 && r.endsWith(l))) ? 1 : 0));
    }
    if (!file.endsWith('icons.js')) for (const k of icons) put(res.icons[k], file, lits.filter((l) => l === k).length || (built.some((b) => k !== b && k.startsWith(b) && /^[A-Z]/.test(k.slice(b.length))) ? 1 : 0));
    if (_CU_LIBRARY.test(file)) continue;
    // Components: each call of a part, by what the part draws; a button by the tier it is said to be.
    for (const name of new Set([...text.matchAll(/(?<![\w$.])kit\.(\w+)\s*\(/g)].map((m) => m[1]))) {
      const { classes, words } = draws('kit.' + name), n = _cuCalls(text, 'kit.' + name).length;
      for (const [bucket, item, all] of shapes) if (all.some(([c, ...more]) => classes.has(c) && more.every((w) => words.has(w)))) put(bucket[item], file, n);
    }
    for (const [k, item] of Object.entries(tiers)) put(res.atoms[item], file, k ? (text.match(new RegExp('\\bkind: \'' + k + '\'', 'g')) || []).length
      : ['press', 'button', 'add'].flatMap((p) => _cuCalls(text, 'kit.' + p)).filter((args) => !/^\s*\{[^{}]*\bkind:/.test(args)).length);
  }
  // What no screen asks for through a part stands in the files that draw it.
  for (const [bucket, item, all] of shapes) if (all.length && !bucket[item].length) for (const [file, text] of files) {
    if (!file.endsWith('.css') && !/\/(?:components|controls|pageParts)\.js$/.test(file)) put(bucket[item], file, all.some(([c, ...more]) => _cuShows(text, c) && more.every((w) => _cuWord(w).test(text))) ? 1 : 0);
  }
  return res;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { catalogUsage, catMarks, _cuRules, _cuAtomsOf, _cuWinners };
