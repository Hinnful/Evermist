'use strict';
// usage.js — where each value, icon, atom and molecule is used, counted from the source at open. Pure: files in as
// [path, text] pairs and the catalog's names (names.js), places out as { file, count, atom? } per item, an atom set where
// the place is a component of components.css or components.js.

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

// Which atoms one group of class words creates: the most specific selector wins, a hook names its atom.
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
    for (const s of a.hooks) { const m = _cuMark(s); if (m) atomMarks.push(Object.assign({ item: name }, m)); }
  }
  for (const [name, m] of Object.entries(names.CAT_MOLECULES)) for (const s of m.marks) { const k = _cuMark(s); if (k) molMarks.push(Object.assign({ item: name, sel: true }, k)); }
  const partOf = (sel) => {
    const words = (sel.match(/\.[\w-]+/g) || []).map((w) => w.slice(1));
    const atom = _cuAtomsOf(words, atomMarks.filter((m) => m.sel))[0] || _cuAtomsOf(words, atomMarks)[0];
    if (atom) return { atom };
    const molecule = _cuAtomsOf(words, molMarks)[0];
    if (molecule) return { molecule };
    const base = atomMarks.filter((m) => m.sel && m.words.length === 1 && words.some((w) => w.startsWith(m.words[0] + '-')));
    return base.length ? { atom: base[0].item } : undefined;
  };
  return { atomMarks, molMarks, partOf };
}

function catalogUsage(files, names) {
  const tokens = Object.keys(names.CAT_TOKENS), icons = Object.keys(names.CAT_ICONS);
  const res = { tokens: {}, icons: {}, atoms: {}, molecules: {}, outside: {} };
  for (const t of tokens) res.tokens[t] = [];
  for (const k of icons) res.icons[k] = [];
  for (const a of Object.keys(names.CAT_ATOMS)) res.atoms[a] = [];
  for (const a of Object.keys(names.CAT_MOLECULES)) res.molecules[a] = [];
  for (const a of Object.keys(names.CAT_OUTSIDE || {})) res.outside[a] = [];
  const put = (bucket, key, file, n, part) => {
    if (!n) return;
    const list = bucket[key], at = list.find((p) => p.file === file && p.atom === (part && part.atom) && p.molecule === (part && part.molecule));
    if (at) at.count += n; else list.push(Object.assign({ file, count: n }, part));
  };
  const { atomMarks, molMarks, partOf } = catMarks(names);
  // Outside atoms: a class in markup, a range input, a scroll bar rule.
  const outMarks = [];
  for (const [name, o] of Object.entries(names.CAT_OUTSIDE || {})) for (const s of o.sel) { const m = _cuMark(s); if (m && m.words) outMarks.push(Object.assign({ item: name, sel: true }, m)); }
  const KINDS = {};
  for (const [name, a] of Object.entries(names.CAT_ATOMS)) for (const k of a.kinds || []) KINDS[k] = name;

  for (const [file, text] of files) {
    const isCss = file.endsWith('.css'), isHtml = file.endsWith('.html');
    // Values: var(--x) in every file; in a script and a page any mention, and a name it builds from a prefix.
    if (isCss) {
      const comp = file.endsWith('components.css');
      for (const [sel, body] of _cuRules(text)) {
        if (/::-webkit-scrollbar(?![\w-])/.test(sel) && res.outside.Scrollbar) put(res.outside, 'Scrollbar', file, 1);
        for (const m of body.matchAll(/var\(\s*(--[\w-]+)/g)) if (res.tokens[m[1]]) put(res.tokens, m[1], file, 1, comp ? partOf(sel) : undefined);
      }
    } else {
      for (const t of tokens) put(res.tokens, t, file, (text.match(_cuWord(t)) || []).length);
      const lits = new Set(_cuStrings(text));
      for (const m of text.matchAll(/['"`](--[\w-]*-)['"`]\s*\+/g)) {
        for (const t of tokens) {
          if (!t.startsWith(m[1])) continue;
          const rest = t.slice(m[1].length);
          if (lits.has(rest) || [...lits].some((l) => l.startsWith('-') && l.length > 1 && rest.endsWith(l))) put(res.tokens, t, file, 1);
        }
      }
    }
    if (isCss) continue;
    const comp = file.endsWith('components.js');
    // Icons: uiIcon('k'), icon: 'k', data-icon="k".
    const iconHits = {};
    for (const re of [/(?:uiIcon|_uiIconHtml|uiIconHtml)\(\s*['"]([\w]+)['"]/g, /\bicon\s*:\s*['"]([\w]+)['"]/g, /data-icon=\\?["']([\w]+)/g]) {
      for (const m of text.matchAll(re)) iconHits[m[1]] = (iconHits[m[1]] || 0) + 1;
    }
    // A key handed on through a table or a helper (tool('sync', …)) or built from a prefix ('dmg' + type), in a file
    // that draws icons: counted where no direct call names it.
    if (!file.endsWith('icons.js') && /uiIcon|data-icon|\bicon\b/.test(text)) {
      const lits = _cuStrings(text);
      for (const k of icons) if (!iconHits[k] && lits.includes(k)) iconHits[k] = lits.filter((l) => l === k).length;
      for (const m of text.matchAll(/['"](\w+)['"]\s*\+/g)) for (const k of icons) if (!iconHits[k] && k.startsWith(m[1]) && k !== m[1] && /^[A-Z]/.test(k.slice(m[1].length))) iconHits[k] = 1;
    }
    for (const [k, n] of Object.entries(iconHits)) if (res.icons[k]) put(res.icons, k, file, n);
    if (comp) continue;
    // Atoms and molecules: builder calls, then class words in markup strings and a page's attributes.
    for (const args of _cuCalls(text, 'uiButtonHtml').concat(_cuCalls(text, 'uiButton'))) {
      const km = args.match(/\bkind\s*:([^,}]*)/);
      const kinds = km ? [...new Set([...km[1].matchAll(/['"](\w*)['"]/g)].map((m) => m[1]))] : [''];
      for (const k of kinds) if (KINDS[k] !== undefined) put(res.atoms, KINDS[k], file, 1);
    }
    for (const [name, a] of Object.entries(names.CAT_ATOMS)) for (const b of a.builders || []) {
      for (const args of _cuCalls(text, b)) put(res.atoms, b === 'uiRowHtml' || b === 'uiRow' ? (/\bhead\s*:\s*true/.test(args) ? 'List group heading' : name) : name, file, 1);
    }
    for (const [name, m] of Object.entries(names.CAT_MOLECULES)) for (const b of m.builders || []) put(res.molecules, name, file, _cuCalls(text, b).length);
    const groups = [];
    const addGroup = (s) => {
      const attrs = [...s.matchAll(/\b(?:class|id)=\\?["']([^"'\\]*)/g)].map((m) => m[1]);
      for (const g of attrs.length ? attrs : [s]) groups.push(g.split(/\s+/).filter((w) => /^[\w-]+$/.test(w)));
    };
    if (isHtml) {
      for (const m of text.matchAll(/\b(?:class|id)="([^"]*)"/g)) groups.push(m[1].split(/\s+/).filter(Boolean));
      for (const s of text.match(/<script>[\s\S]*?<\/script>/g) || []) _cuStrings(s).forEach(addGroup);
    } else {
      _cuStrings(text).forEach(addGroup);
    }
    for (const g of groups) {
      if (!g.length || g.length > 12) continue;
      for (const a of _cuAtomsOf(g, atomMarks)) put(res.atoms, a, file, 1);
      for (const a of _cuAtomsOf(g, molMarks)) put(res.molecules, a, file, 1);
      for (const a of _cuAtomsOf(g, outMarks)) put(res.outside, a, file, 1);
    }
    if (res.outside.Slider) put(res.outside, 'Slider', file, (text.match(/type=\\?["']?range\b/g) || []).length);
    for (const m of atomMarks.filter((k) => k.tag)) put(res.atoms, m.item, file, (text.match(new RegExp('<' + m.tag + '[\\s>]', 'g')) || []).length);
  }
  return res;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { catalogUsage, catMarks, _cuRules, _cuAtomsOf, _cuWinners };
