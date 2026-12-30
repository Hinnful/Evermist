'use strict';

// design-growth.js — what the design system itself is made of, read from the records of its components, its values, its registry and its
// rules, and what it grew or shrank by since the merge-base with origin/main: `node tools/design-growth.js`. test/designGrowth.test.js
// holds components.css to the records by the readings here.

const { execFileSync } = require('child_process');
const { _cuRules } = require('./catalog/usage');
const { ROOT, REGISTRY, PROSE, table, ticks, readRegistry, readStates, readRules, behaviourIds, MAKERS } = require('./coverage/registry');
const { code } = require('./coverage/surfaces');
const { cut, readings } = require('./catalog-scope/rules');
const { FILE: VALUES, rawsOf } = require('./design-registry/values');
const { FILE: COMPONENTS, namesByClass, partClasses, variantsByClass } = require('./design-registry/components');

const CSS = 'src/css/components.css';
// Where a commit from before the split keeps its tables and its prose, molecules as a list, one from before values.json its values,
// and one from before components.json its components (the tables, and the variants its stylesheet draws): read for a merge-base that old, and for
// nothing once none is.
const BEFORE_SPLIT = '.claude/rules/design-system.md', BEFORE_VALUES = 'src/css/base.css';

// Every ui- class a stylesheet writes, and every other class it writes on the same element (`.ui-x.y`, `.ui-x:is(.y, .z)`,
// `.ui-x:not(.y)`), as { 'ui-x': [y, z] }.
function drawnParts(css) {
  const out = {};
  const elements = (parts) => { for (const p of parts) for (const words of readings(p, elements)) {
    for (const u of words.filter((w) => w.startsWith('ui-'))) { out[u] = out[u] || []; for (const w of words) if (!w.startsWith('ui-') && !out[u].includes(w)) out[u].push(w); }
  } };
  for (const [pre] of _cuRules(css)) if (!pre.startsWith('@')) for (const sel of cut(pre, /,/)) elements(cut(sel, /[\s>+~]/));
  return out;
}

// Every custom property a stylesheet writes on :root.
const rootTokens = (css) => _cuRules(css).filter(([pre]) => cut(pre, /,/).includes(':root')).flatMap(([, body]) => [...body.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|;)\s*(--[\w-]+)\s*:/g)].map((m) => m[1]));

// The tokens the registry's tables give a row: a colour's Token, a scale's, a style's, a motion kind's two times, a curve's, an icon
// size's, the domain's, and the few of the Other token table. A token a script sets (`--c`) is told in words and is no value of the data.
function tokenRows(md) {
  const col = (first, i) => table(md, first).filter((r) => r[i].startsWith('`--')).flatMap((r) => ticks(r[i]));
  return [...col('Token', 0), ...col('Height', 2), ...col('Radius', 2), ...col('Style', 4), ...col('Gap', 2), ...col('Curve', 0), ...col('Domain', 1), ...col('Other token', 0),
    ...table(md, 'Icon size').flatMap((r) => ticks(r[0]).map((n) => '--icon-' + n)),
    ...table(md, 'Motion').filter((r) => r[1]).flatMap((r) => (r[2] ? ['-in', '-out'] : ['']).map((end) => '--m-' + ticks(r[0])[0] + end))];
}

// ─── Where a variant is used ──────────────────────────────────────────────────
// The files that hold the builders. A variant one of them gives another component itself ({ kind: 'list' } of a side list's header) is
// used wherever that one is.
const OWN = /^src\/ui\/(?:components|controls|pageParts)\.js$/;
// The options that carry another component's own options: `head: { kind: 'dock' }` is the header's variant.
const PASSED = { head: 'ui-whead', foot: 'ui-wfoot', edge: 'ui-edge', status: 'ui-status', tick: 'ui-tick', sub: 'ui-sub', row: 'ui-row', body: 'ui-wbody',
  close: 'ui-btn', action: 'ui-btn', acts: 'ui-btn', buttons: 'ui-btn', gems: 'ui-gems', title: 'ui-wtitle', win: 'ui-win', side: 'ui-side' };
// The builders beside each component's one function (MAKERS), and those that take another component's options in a list.
const ALSO = { uiButtonHtml: 'ui-btn', uiButtonClass: 'ui-btn', uiWellItemHtml: 'ui-well-item', uiMenuRowHtml: 'ui-menu-row', uiRowHtml: 'ui-row', uiMenu: 'ui-menu', uiField: 'ui-field',
  uiSearchHtml: 'ui-field', uiPickHtml: 'ui-field', uiTitle: 'ui-wtitle', uiSection: 'ui-stitle', uiNote: 'ui-note', uiNoteSet: 'ui-note', uiEmpty: 'ui-empty', uiNoMatchHtml: 'ui-empty', uiNoMatch: 'ui-empty',
  uiLabelled: 'ui-labelled', uiChevHtml: 'ui-chev', uiTickSet: 'ui-tick', uiProgressSet: 'ui-progress', uiToastSide: 'ui-toast', uiFootHtml: 'ui-wfoot' };
const LISTS = { uiFoot: 'ui-btn', uiFootHtml: 'ui-btn', uiPillHtml: 'ui-thing', uiWellHtml: 'ui-well-item', uiCrumbsHtml: 'ui-crumb', uiCrumbsInner: 'ui-crumb' };
// A variant the builder puts on for an option of another name: [component, option, what it draws].
const SAID = [['ui-menu-row', 'hint', 'ui-menu-row.two'], ['ui-toast', 'title', 'ui-toast.callout']];

// The text from an opening bracket to the one that closes it.
function block(text, at) {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    if ('([{'.includes(text[i])) depth++; else if (')]}'.includes(text[i]) && !--depth) return text.slice(at, i + 1);
  }
  return text.slice(at);
}
const wordsOf = (text) => new Set(text.match(/[a-z][\w-]*/gi) || []);

// The calls and options in a script that make a component, as { at, text, of }: its builders, a function of the file that
// hands its own arguments to one, an option that carries another component's, and a menu's row ({ label, run }).
function builds(text) {
  const fns = Object.assign(Object.fromEntries(Object.entries(MAKERS).map(([c, [fn]]) => [fn, c])), ALSO), names = Object.keys(fns).join('|'), out = [];
  const local = {};
  for (const m of text.matchAll(new RegExp('(?<![\\w$.])(' + names + ')\\(', 'g'))) {
    const line = text.slice(text.lastIndexOf('\n', m.index) + 1, m.index), head = [...line.matchAll(/function\s+([\w$]+)\s*\(([^)]*)\)|([\w$]+)\s*=\s*(?:\(([^)]*)\)|([\w$]+))\s*=>/g)].pop();
    const given = head && wordsOf(head[2] || head[4] || head[5] || '');
    if (given && [...wordsOf(block(text, m.index + m[0].length - 1).replace(/'[^'\n]*'/g, ''))].some((w) => given.has(w))) local[head[1] || head[3]] = fns[m[1]];
  }
  const put = (at, of) => out.push({ at, of, text: block(text, at) });
  for (const m of text.matchAll(/(?<![\w$.])([\w$]+)\s*\(/g)) {
    if (/function\s+$/.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
    const of = Object.hasOwn(fns, m[1]) ? fns[m[1]] : Object.hasOwn(local, m[1]) && local[m[1]];
    for (const c of [of, Object.hasOwn(LISTS, m[1]) && LISTS[m[1]]]) if (c) put(m.index + m[0].length - 1, c);
  }
  for (const m of text.matchAll(/(?<![\w$.-])(\w+)\s*:\s*[^,{}[\]\n]*(?=[[{])/g)) if (Object.hasOwn(PASSED, m[1])) put(m.index + m[0].length, PASSED[m[1]]);
  for (const m of text.matchAll(/\{\s*label\s*:/g)) if (/\brun\b/.test(block(text, m.index))) put(m.index, 'ui-menu-row');
  for (const m of text.matchAll(/\{\s*kind\s*:\s*'(?:primary|tertiary|danger|icon|link|accent)'/g)) put(m.index, 'ui-btn');
  // What stands in a call and belongs to another component is that one's alone.
  return out.map((s) => { let t = s.text;
    for (const k of out) if (k.at > s.at && k.at < s.at + s.text.length) t = t.slice(0, k.at - s.at) + ' '.repeat(k.text.length) + t.slice(k.at - s.at + k.text.length);
    return Object.assign({}, s, { text: t }); });
}

// The screens each variant is used on, as { 'ui-x.y': [screens] }, less those the builders alone give out: the words of a class list, of a builder's call, and a class
// a script puts on. `files` are [name, text] pairs, a page cut into its screens (report.js); `variants` is drawnParts less the states.
function variantUse(files, variants) {
  const out = {}, has = (c, w) => Object.hasOwn(variants, c) && variants[c].includes(w);
  for (const [c, list] of Object.entries(variants)) for (const w of list) out[c + '.' + w] = [];
  const read = [], maybe = [], ids = {};
  for (const [file, text] of files) if (!file.endsWith('.js')) for (const [tag] of text.matchAll(/<[a-z][^>]*>/g)) {
    const id = (/\bid="([\w-]+)"/.exec(tag) || [])[1], cls = (/\bclass="([^"]*)"/.exec(tag) || [])[1];
    if (id && cls) ids[id] = cls.split(/\s+/).filter((c) => c.startsWith('ui-'));
  }
  const put = (c, w, file) => { if (has(c, w) && !out[c + '.' + w].includes(file)) out[c + '.' + w].push(file); };
  for (const [file, raw] of files) {
    if (OWN.test(file)) continue;
    const text = file.endsWith('.js') ? code(raw) : raw, here = new Set();
    const all = (c, t) => { here.add(c);
      for (const w of wordsOf(t)) { put(c, w, file); for (const [of, option, v] of SAID) if (of === c && option === w) put(...v.split('.'), file); } };
    for (const m of text.matchAll(/(?<![\w.-])(ui-[a-z]+(?:-[a-z]+)*)([^"'`<>\n]*)/g)) all(m[1], m[2]);
    if (!file.endsWith('.js')) continue;
    read.push([file, text, here]);
    for (const s of builds(text)) all(s.of, s.text);
    for (const [, id] of text.matchAll(/['"]#?([\w-]+)['"]/g)) if (Object.hasOwn(ids, id)) ids[id].forEach((c) => here.add(c));
    for (const m of text.matchAll(/classList\.(?:add|toggle)\(([^)]*)\)/g)) for (const [, w] of m[1].matchAll(/['"]([\w-]+)['"]/g)) {
      const may = Object.keys(variants).filter((c) => has(c, w)), near = may.filter((c) => here.has(c));
      for (const c of near.length ? near : may.length === 1 ? may : []) put(c, w, file);
      if (!near.length && may.length > 1) for (const c of may) maybe.push([c, w, file]);
    }
  }
  // What a screen never chooses, as `built`.
  const built = new Set();
  for (const [file, raw] of files) if (OWN.test(file)) {
    const text = code(raw);
    for (const s of builds(text)) for (const m of s.text.matchAll(/\bkind:\s*'([\w-]+)'|\b(\w+):\s*true\b/g)) if (has(s.of, m[1] || m[2])) built.add(s.of + '.' + (m[1] || m[2]));
    for (const m of text.matchAll(/function (\w+)\([^)]*\) \{[^}]*classList\.toggle\('([\w-]+)'/g)) if (Object.hasOwn(ALSO, m[1]) && has(ALSO[m[1]], m[2])) built.add(ALSO[m[1]] + '.' + m[2]);
  }
  for (const k of built) delete out[k];
  // A class put on an element another file makes, whose word several components have: only where nothing else uses it.
  const none = new Set(Object.keys(out).filter((k) => !out[k].length));
  for (const [c, w, file] of maybe) if (none.has(c + '.' + w)) put(c, w, file);
  // A word the calls do not hold, an option built apart from them: the scripts that quote it and make the component.
  for (const [k, on] of Object.entries(out)) if (!on.length) { const [c, w] = k.split('.');
    for (const [file, t, here] of read) if (here.has(c) && new RegExp('[\'"\\s]' + w + '[\'"\\s]').test((t.match(/'[^'\\n]*'|"[^"\\n]*"/g) || []).join('\n'))) on.push(file); }
  return out;
}


// ─── What grew ────────────────────────────────────────────────────────────────
const has = (md, first) => md.split('\n').some((l) => l.startsWith('| ' + first + ' |'));
const rowsOf = (md, first) => (has(md, first) ? table(md, first) : []);

// The values by their roles' names, and the raw ones under them; a version from before the data has no raw layer, as null.
function valuesOf(read) {
  let text;
  try { text = read(VALUES); } catch { return { value: rootTokens(read(BEFORE_VALUES)), 'raw value': null }; }
  const data = JSON.parse(text);
  return { value: Object.keys(data.roles), 'raw value': Object.keys(rawsOf(data)) };
}

// The components, their classes and variants by the names the records give them. A version from before the records is read off its tables and
// its stylesheet, less the states `states` holds, so both are measured by one rule and nothing it had already counts as new.
function componentsOf(read, md, states) {
  let data, drawn, atom, molecule, names = readRegistry().components;
  try { data = JSON.parse(read(COMPONENTS)); } catch { /* from before the records */ }
  if (data) {
    const variants = variantsByClass(data), own = [...new Set(Object.keys(namesByClass(data)).concat(partClasses(data), Object.keys(variants)))];
    names = Object.assign(namesByClass(data), names);
    drawn = Object.fromEntries(own.map((c) => [c, variants[c] || []]));
    [atom, molecule] = [data.components.filter((r) => r.kind === 'atom'), data.components.filter((r) => r.kind === 'molecule' || r.whole)].map((l) => l.map((r) => r.name));
  } else {
    drawn = Object.fromEntries(Object.entries(drawnParts(read(CSS))).map(([c, words]) => [c, words.filter((w) => !states.includes(w))]));
    // One the stylesheet does not draw (a canvas) is there where its rules name it.
    for (const c of Object.keys(names)) if (!drawn[c] && md.includes('`.' + c + '`')) drawn[c] = [];
    atom = table(md, 'Atom').map((r) => r[0]);
    molecule = has(md, 'Molecule') ? table(md, 'Molecule').map((r) => r[0]) : [...((md.split('\n## Molecules\n')[1] || '').split('\n## ')[0]).matchAll(/^- \*\*([^*]+)\*\*/gm)].map((m) => m[1]);
  }
  // Two classes under one name are told apart by the class.
  const name = (c) => { const n = c === 'ui-btn' ? 'Button' : names[c]; return !n ? c : Object.keys(names).filter((o) => names[o] === n).length > 1 ? n + ' (' + c + ')' : n; };
  return { atom, molecule, 'component class': Object.keys(drawn).map((c) => '.' + c), variant: Object.entries(drawn).flatMap(([c, words]) => words.map((w) => name(c) + ' ' + w)) };
}

// What the system is made of, by kind, as names: `read(path)` gives a file's text.
function systemOf(read, states) {
  let md, prose;
  try { md = read(REGISTRY); prose = PROSE.map(read); } catch { md = read(BEFORE_SPLIT); prose = [md]; }
  const held = rowsOf(md, 'Rule');
  return {
    ...componentsOf(read, md, states),
    state: rowsOf(md, 'State').flatMap((r) => ticks(r[0])),
    ...valuesOf(read),
    'behaviour rule': prose.flatMap(behaviourIds),
    'accepted gap': held.filter((r) => /"Accepted gaps"/.test(r[1])).map((r) => r[0]),
  };
}

// One line a kind and a direction: "+1 variant: Button loud"; "no change" when nothing moved.
function growth(was, now) {
  const out = [];
  for (const kind of Object.keys(now)) if (!was[kind]) out.push(kind + 's: ' + now[kind].length + ', counted from now on'); else for (const [sign, from, to] of [['+', was[kind], now[kind]], ['-', now[kind], was[kind]]]) {
    const names = to.filter((n) => !from.includes(n));
    if (names.length) out.push(sign + names.length + ' ' + kind + (names.length > 1 ? 's' : '') + ': ' + names.join(', '));
  }
  return out.length ? out : ['no change'];
}

function main() {
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, stdio: 'pipe' });
  const base = git('merge-base', 'HEAD', 'origin/main').trim(), states = readStates(readRules(REGISTRY));
  console.log('The design system since ' + base.slice(0, 7) + ':');
  for (const l of growth(systemOf((rel) => git('show', base + ':' + rel), states), systemOf(readRules, states))) console.log('  ' + l);
}
if (require.main === module) main();

module.exports = { drawnParts, rootTokens, tokenRows, variantUse, systemOf, growth };
