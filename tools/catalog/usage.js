'use strict';
// usage.js — where each value, icon and part is used, counted from the source at open. A screen takes a part through the kit, so its places
// are the screens' calls of the parts of the kit that come to it, read out of the library itself. Pure: files in as [path, text] pairs and
// the catalog's names (names.js), places out as { file, count, part? } per item, `part` set where the place is a rule of a stylesheet that
// draws one.

const _CU_STR = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
const _cuStrings = (text) => (text.match(_CU_STR) || []).map((s) => s.slice(1, -1));
const _cuEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const _cuWord = (w) => new RegExp('(?<![\\w-])' + _cuEsc(w) + '(?![\\w-])', 'g');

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
// Which parts of the catalog each part of the kit comes to: it calls the builder, itself or through what it calls, or writes its class. A
// part asked for with a kind (`uiRowHtml head`) is come to where the kind is said.
function _cuDraws(parts, keys) {
  const wants = keys.map((key) => {
    const [fn, kind] = key.split(' '), cls = fn.replace(/Html$/, '').replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
    // One with no builder of its own is come to by its name alone.
    if (cls === fn) return [key, () => false];
    const is = new RegExp('(?<![\\w$.-])(?:' + fn + '|' + cls + ')(?![\\w-])'), said = kind && new RegExp("\\b" + kind + ": true|'" + kind + "'");
    return [key, (text) => is.test(text) && (!said || said.test(text))];
  }), had = Object.create(null);
  const draws = (name) => {
    if (had[name]) return had[name];
    const text = parts[name] || '', out = had[name] = new Set(wants.filter(([key, is]) => name === 'kit.' + key || is(text)).map(([key]) => key));
    for (const [, called] of text.matchAll(/(?<![\w$'-]|[\w$)\]]\.)(kit\.\w+|_\w+|ui[A-Z]\w+)/g)) if (parts[called] !== undefined && called !== name) for (const key of draws(called)) out.add(key);
    return out;
  };
  return { draws, wants };
}

// `partOf(selector)`: the part of the catalog a rule draws, or nothing.
function catalogUsage(files, names, partOf) {
  const tokens = Object.keys(names.CAT_TOKENS), icons = Object.keys(names.CAT_ICONS), keys = names.catItems().map((it) => it.key), empty = (list) => Object.fromEntries(list.map((k) => [k, []]));
  const res = { tokens: empty(tokens), icons: empty(icons), parts: empty(keys) };
  const put = (list, file, n, part) => {
    if (!n) return;
    const at = list.find((p) => p.file === file && p.part === part);
    if (at) at.count += n; else list.push(part ? { file, count: n, part } : { file, count: n });
  };
  // A button is told by the kind it is asked for; the rest by what the call comes to.
  const press = keys.filter((k) => k.split(' ')[0] === 'press').map((k) => [k, k.split(' ')[1]]);
  const { draws, wants } = _cuDraws(_cuParts(files), keys.filter((k) => !press.some(([p]) => p === k)));
  // One with no function, and one that stands on a page by itself, cannot be counted.
  for (const k of ['scrollbar', 'tv.turns']) res.parts[k] = null;
  for (const [file, text] of files) {
    if (file.endsWith('.css')) {
      for (const [sel, body] of _cuRules(text)) for (const m of body.matchAll(/var\(\s*(--[\w-]+)/g)) if (res.tokens[m[1]]) put(res.tokens[m[1]], file, 1, partOf(sel));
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
    for (const name of new Set([...text.matchAll(/(?<![\w$.])kit\.(\w+)\s*\(/g)].map((m) => m[1]))) {
      const n = _cuCalls(text, 'kit.' + name).length;
      for (const key of draws('kit.' + name)) put(res.parts[key], file, n);
    }
    for (const [key, kind] of press) put(res.parts[key], file, kind ? (text.match(new RegExp("\\bkind: '" + kind + "'" + (kind === 'danger' ? '|\\bdanger: true' : kind === 'tertiary' ? "|\\bkind: 'accent'" : ''), 'g')) || []).length
      : ['press', 'button', 'add'].flatMap((p) => _cuCalls(text, 'kit.' + p)).filter((args) => !/^\s*\{[^{}]*\b(?:kind|danger):/.test(args)).length);
  }
  // What no screen asks for (the card of a link, a map on the board) stands in the files of the library that draw it.
  for (const [key, is] of wants) if (res.parts[key] && !res.parts[key].length) for (const [file, text] of files) {
    if (file.endsWith('.js') && _CU_LIBRARY.test(file) && !/\/(?:components|controls|pageParts)\.js$/.test(file) && is(text)) put(res.parts[key], file, 1);
  }
  // What each part is put together from: the parts its builder calls itself.
  const own = _cuParts(files);
  res.holds = Object.fromEntries(keys.map((key) => { const fn = key.split(' ')[0], text = own[fn] || own['kit.' + fn] || ''; return [key, wants.filter(([k, is]) => !k.startsWith(fn) && !k.includes(' ') && is(text)).map(([k]) => k)]; }));
  return res;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { catalogUsage, _cuRules, _cuWinners };
