'use strict';

// catalog-scope.js — which components of the design system a change can have moved, each with why, so the gate's catalog check
// (board-check.js --changed) reads their pages and no other. What the map cannot follow answers the whole catalog, with the
// file that made it so: it never guesses narrower. A page that draws a changed component inside its own is found on the
// drawn page (heldPages), never in a list kept here.
//
//   catalogScope(change, system)    pure: the versions of the changed files in, the scope out
//   changeScope(root)               the same for the working tree against its merge-base with main

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { cut, changedRules, sheetRules, atRest, named, rootValues, reads } = require('./catalog-scope/rules');
const { changedUnits } = require('./catalog-scope/scripts');
const { FILE: COMPONENTS } = require('./design-registry/components');
const { FILE: VALUES, rootCss } = require('./design-registry/values');

const CATALOG = 'tools/catalog.html', DRAWN = 'src/css/components.css';
// Where the catalog draws a component under its own name; every other script of its pages is its shell.
const DRAWING = ['draw', 'examples', 'names', 'behaviour'].map((f) => 'tools/catalog/' + f + '.js');
// board-check reads no frame, so the live example is behaviour-check's alone; the last two open the DM's own window.
const UNREAD = /^tools\/catalog\/(?:stage[^/]*|window\.js|preload\.js)$|\.md$/;
const SHEET = /^src\/css\/[^/]+\.css$/;
const SYSTEM = /^(?:src\/css|docs\/design-system|tools\/catalog)\//;

// ── Who a selector names ──
const CLASSES = /^(?:\.[\w-]+)+$/;
// Each record's own selectors as class words (`.ui-btn.primary`), an id, an attribute or more than one element kept as text.
function indexOf(records) {
  const owners = [], texts = [], within = [];
  const wears = (r, words) => new Set([...Object.keys(r.variants || {}), ...(r.states || [])].filter((k) => k.startsWith('.' + words[0] + '.')).map((k) => k.split('.')[2]));
  for (const r of records) {
    const own = r.selectors.map((sel) => [sel, (words) => owners.push({ name: r.name, sel, words, wears: wears(r, words) })]);
    const held = (r.hooks || []).concat((r.parts || []).flatMap((p) => p.selectors)).map((sel) => [sel, (words) => within.push({ name: r.name, words })]);
    for (const [sel, put] of own.concat(held)) if (CLASSES.test(sel)) put(sel.split('.').slice(1)); else texts.push({ name: r.name, sel });
  }
  return { owners, texts, within };
}
const holds = (words, all) => all.every((w) => words.includes(w));
const beyond = (a, b) => a.words.length > b.words.length && holds(a.words, b.words);

// The components one element's class words name: the most exact selectors they fill, and with no tier said every tier of it
// (`.ui-btn` moves the primary one too). A variant or a state is its who wear it, when a record says so.
function ownersOf(words, { owners, within }) {
  const filled = owners.filter((o) => holds(words, o.words)), top = filled.filter((o) => !filled.some((p) => beyond(p, o)));
  if (!top.length) return within.filter((h) => holds(words, h.words)).map((h) => h.name);
  const near = owners.filter((o) => top.includes(o) || top.every((t) => beyond(o, t)));
  const wearing = near.filter((o) => words.every((w) => o.words.includes(w) || o.wears.has(w)));
  return (wearing.length ? wearing : near).map((o) => o.name);
}
// A component on the page, less those a more exact selector makes another one: `.ui-btn` is no `.ui-btn.primary`.
function marksOf(r, index) {
  const own = r.selectors.length ? r.selectors : r.catalog.marks || [];
  return own.map((sel) => { const me = index.owners.find((o) => o.sel === sel), more = me ? index.owners.filter((o) => beyond(o, me)).map((o) => o.sel) : [];
    return more.length ? sel + ':not(' + more.join(', ') + ')' : sel; });
}

const short = (s) => (s.length > 90 ? s.slice(0, 87) + '...' : s);

// ── The scope ──
// Fills `out` = { whole: [why], components: { name: [why] }, marks: Map(selector → why) }. A mark is what a drawn page is asked for.
function reader(change, { data, sheets, loads, tools }) {
  const out = { whole: [], components: {}, marks: new Map() };
  const versions = (file) => (change[file] || [sheets[file], sheets[file]]).map((t) => (t || '').replace(/\r\n/g, '\n'));
  const old = (change[COMPONENTS] || [])[0], before = old ? JSON.parse(old) : data, gone = before.components.filter((r) => !data.components.some((n) => n.name === r.name));
  const records = data.components.concat(gone), index = indexOf(records), parts = data.parts.concat(before.parts).flatMap((p) => p.selectors);
  const all = (file, why) => out.whole.push(file + ': ' + why);
  const mark = (sel, why) => { if (!out.marks.has(sel)) out.marks.set(sel, why); };
  const move = (name, why) => { const list = out.components[name] = out.components[name] || []; if (!list.includes(why)) list.push(why); };
  const everySheet = () => [...new Set([...Object.keys(sheets), ...Object.keys(change).filter((f) => SHEET.test(f))])].map((f) => [f, sheetRules(versions(f)[1])]);

  // One rule: the components each of its selectors names, and the selector itself for the page.
  function rule(file, r, why) {
    const frames = /^@keyframes ([\w-]+)/.exec(r.sel);
    if (frames) {
      const plays = everySheet().flatMap(([f, rules]) => rules.filter((x) => new RegExp('animation[^;]*[\\s:]' + frames[1] + '(?![\\w-])').test(x.body)).map((x) => [f, x]));
      if (!plays.length) all(file, r.sel + ' is played by no rule');
      for (const [f, x] of plays) rule(f, x, why);
      return;
    }
    if (r.sel.startsWith('@')) { all(file, r.sel + ' draws for no component of its own'); return; }
    for (const sel of cut(r.sel, /,/)) {
      const words = named(sel), said = sel.replace(/\s+/g, ' ');
      const names = words.flatMap((w) => ownersOf(w, index)).concat(index.texts.filter((t) => said.includes(t.sel)).map((t) => t.name));
      for (const n of names) move(n, why);
      const part = parts.some((p) => words.some((w) => holds(w, p.split('.').slice(1))));
      // A screen's own class moves what it stands round, which the page says; a rule on bare elements may meet anything.
      if (!names.length && !part && (file === DRAWN || !/[.#]/.test(sel))) all(file, short(sel) + ' names no component');
      mark(atRest(sel), short(sel));
    }
  }
  function sheet(file) {
    for (const r of changedRules(...versions(file))) if (r.sel !== ':root') rule(file, r, path.basename(file) + ' ' + short(r.sel) + ' ' + r.what);
  }
  // The values that differ, what points at them, and every rule that reads one.
  function values() {
    const root = (i) => Object.assign({}, ...Object.keys({ ...sheets, ...change }).filter((f) => SHEET.test(f)).map((f) => rootValues(versions(f)[i])));
    const pairs = [[root(0), root(1)]];
    if (change[VALUES]) {
      if (!change[VALUES][0] || !change[VALUES][1]) { all(VALUES, 'has no other version to compare'); return; }
      pairs.push(change[VALUES].map((t) => rootValues(rootCss(JSON.parse(t)))));
    }
    const moved = new Set(pairs.flatMap(([a, b]) => Object.keys({ ...a, ...b }).filter((n) => a[n] !== b[n])));
    if (!moved.size) return;
    for (let n = -1; n !== moved.size;) { n = moved.size; for (const [name, value] of pairs.flat().flatMap(Object.entries)) if (reads(value).some((v) => moved.has(v))) moved.add(name); }
    for (const name of moved) mark('[style*="var(' + name + '"]', name);
    for (const [file, rules] of everySheet()) for (const r of rules) {
      const by = r.sel === ':root' ? [] : [...new Set(reads(r.body))].filter((v) => moved.has(v));
      if (by.length) rule(file, r, by.join(', ') + ' changed, read by ' + path.basename(file) + ' ' + short(r.sel));
    }
  }
  function described() {
    if (!old || !change[COMPONENTS][1]) { all(COMPONENTS, 'has no other version to compare'); return; }
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), one = (list, name) => list.find((r) => r.name === name);
    for (const { name } of records) if (!same(one(before.components, name), one(data.components, name))) move(name, 'its record changed');
    for (const p of [...data.parts, ...before.parts]) if (![data, before].every((d) => d.parts.some((q) => same(p, q)))) for (const s of p.selectors) mark(s, s);
  }
  // A script of the app the page loads, function by function: a builder's name is its record's, with a word more or less
  // (`uiSwitchHtml`, `uiSwitchSet`); any other function may be behind whatever is built there.
  function script(file) {
    const made = records.flatMap((r) => Object.entries(r.builder).filter(([, [, at]]) => at === file).map(([cls, [fn]]) => ({ base: fn.replace(/Html$/, ''), cls })));
    const tiers = (cls) => index.owners.filter((o) => o.words.includes(cls)).map((o) => o.name);
    for (const { name } of changedUnits(...versions(file))) {
      const by = made.filter((m) => name === m.base || (name.startsWith(m.base) && /^[A-Z]/.test(name.slice(m.base.length)))).sort((a, b) => b.base.length - a.base.length)[0];
      const word = name ? name + '()' : 'code outside any function';
      if (!made.length) all(file, word + ' changed, and no component is built there');
      for (const m of by ? [by] : made) for (const n of tiers(m.cls)) move(n, path.basename(file) + ' ' + word + ' changed' + (by ? '' : ', shared by all that is built there'));
    }
  }
  function drawing(file) {
    for (const { name, key } of changedUnits(...versions(file))) {
      if (records.some((r) => r.name === key)) move(key, path.basename(file) + ' draws it another way'); else all(file, (name || 'code outside any function') + ' changed, which is no one component\'s drawing');
    }
  }
  // A page in a frame of its own (turns.html): the component built by what it alone loads.
  function framed(file, page) {
    const own = [file, ...loads[page]].filter((f) => !loads[CATALOG].includes(f)), names = records.filter((r) => Object.values(r.builder).some(([, at]) => own.includes(at))).map((r) => r.name);
    if (!names.length) all(file, 'stands in ' + page + ', which draws no component of the records');
    for (const n of names) move(n, path.basename(file) + ' changed, loaded by its own page');
  }
  function file(f) {
    const page = Object.keys(loads).find((p) => !UNREAD.test(p) && p !== CATALOG && (p === f || loads[p].includes(f)));
    if (tools.includes(f) || f === CATALOG || f.startsWith('tools/design-registry')) all(f, 'is the check itself');
    else if (f === COMPONENTS) described();
    else if (f === VALUES) return;
    else if (SHEET.test(f)) sheet(f);
    else if (DRAWING.includes(f)) drawing(f);
    else if (loads[CATALOG].includes(f)) { if (f.startsWith('src/')) script(f); else all(f, 'is the catalog\'s own page'); }
    else if (page) framed(f, page);
    else if (SYSTEM.test(f) && !UNREAD.test(f)) all(f, 'nothing says what it draws');
  }
  function finish() {
    for (const name of Object.keys(out.components)) for (const sel of marksOf(records.find((r) => r.name === name), index)) mark(sel, name);
    return { whole: out.whole, components: out.components, marks: [...out.marks].map(([sel, why]) => ({ sel, why })) };
  }
  return { file, values, all, finish };
}

// `change` is { path: [was, now] }, a missing version null. `system` is what stands now: `data`, the records; `sheets`, { path: css };
// `loads`, { page: [files] } of the catalog's pages; `tools`, the files of the check itself.
// Answers { whole: [why], components: { name: [why] }, marks: [{ sel, why }] }.
function catalogScope(change, system) {
  const r = reader(change, system), tried = (f, run) => { try { run(); } catch (e) { r.all(f, 'could not be read: ' + e.message.split('\n')[0]); } };
  for (const f of Object.keys(change)) tried(f, () => r.file(f));
  tried(VALUES, r.values);
  return r.finish();
}
const isEmpty = (scope) => !scope.whole.length && !scope.marks.length && !Object.keys(scope.components).length;

// ── The working tree ──
// What the change is read against: the merge-base with main, or the last commit where there is none.
function changeBase(root) {
  try { return execFileSync('git', ['merge-base', 'HEAD', 'main'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || 'HEAD'; } catch { return 'HEAD'; }
}
// Every file this change touches, committed or not. A renamed file is both its names.
function changedPaths(root) {
  const run = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  return [...new Set([...run('diff', '--name-only', '--no-renames', changeBase(root)), ...run('ls-files', '--others', '--exclude-standard')])];
}

// The files each page of the catalog loads, read from its tags. The dictionary changes with every new text and draws
// nothing: a word of it cannot move a component.
function pageLoads(root) {
  const dir = path.join(root, 'tools', 'catalog'), rel = (f) => path.relative(root, f).replace(/\\/g, '/');
  return Object.fromEntries([dir + '.html', ...fs.readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => path.join(dir, f))].map((page) => [rel(page),
    [...fs.readFileSync(page, 'utf8').matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g)].map((m) => rel(path.resolve(path.dirname(page), m[1]))).filter((f) => f !== 'src/i18n/ru.js')]));
}
// A tool with every file of ours it requires, less those in `skip`.
function toolFiles(root, from, skip = []) {
  const seen = new Set(), next = [from];
  while (next.length) {
    const f = next.pop();
    if (seen.has(f) || skip.includes(f)) continue;
    seen.add(f);
    for (const [, at] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/require\('(\.[^']+)'\)/g)) next.push(path.posix.join(path.posix.dirname(f), at).replace(/(?:\.js)?$/, '.js'));
  }
  // headless.js hands this one to Electron by its path.
  return [...seen, 'tools/rig/noDialogs.js'];
}

function changeScope(root, paths = changedPaths(root)) {
  const now = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : null), base = changeBase(root);
  const was = (f) => { try { return execFileSync('git', ['show', base + ':' + f], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
  // board-check presses nothing, so the hands its library brings along (rig/user.js) are no part of it.
  const loads = pageLoads(root), tools = toolFiles(root, 'tools/board-check.js', ['tools/rig/user.js']), loaded = new Set(Object.values(loads).flat());
  const css = path.join(root, 'src', 'css'), sheets = Object.fromEntries(fs.readdirSync(css).filter((f) => f.endsWith('.css')).map((f) => ['src/css/' + f, now('src/css/' + f)]));
  const mine = paths.filter((f) => SYSTEM.test(f) || loaded.has(f) || tools.includes(f) || f === CATALOG || f.startsWith('tools/design-registry'));
  return catalogScope(Object.fromEntries(mine.map((f) => [f, [was(f), now(f)]])), { data: JSON.parse(now(COMPONENTS)), sheets, loads, tools });
}

// What behaviour-check performs its rules on: the live example with the parts of the app it loads, the page that ticks
// them, and the check. A stylesheet alone changes no answer to a press.
function behaviourFiles(root) {
  const stage = 'tools/catalog/stage.html', dir = path.join(root, 'tools', 'catalog');
  return new Set([...pageLoads(root)[stage].filter((f) => f.endsWith('.js')), ...fs.readdirSync(dir).filter((f) => f.startsWith('stage')).map((f) => 'tools/catalog/' + f),
    CATALOG, 'tools/catalog/catalog.js', 'tools/catalog/views.js', ...toolFiles(root, 'tools/behaviour-check.js')]);
}

// ── In words ──
const LINES = 4;
// The scope as the check prints it, before the pages are asked what they hold.
function scopeLines({ whole, components }) {
  const some = (list) => list.slice(0, LINES).join('; ') + (list.length > LINES ? '; and ' + (list.length - LINES) + ' more' : '');
  if (whole.length) return ['the whole catalog, for ' + some(whole)];
  const names = Object.keys(components);
  return [names.length ? names.length + (names.length === 1 ? ' component' : ' components') + ' the change can have moved:' : 'no component is named by the change; what its rules meet is looked for on the pages', ...names.map((n) => '  ' + n + ': ' + some(components[n]))];
}
// Run in the drawn catalog: every component's page with the marks its samples hold, `table` when its
// table of combinations does. The buttons round a sample are the
// catalog's own and count for nothing. A selector the page cannot be asked for counts as held everywhere.
const heldPages = (marks) => `(() => {
  const pages = new Map(CAT.items.map((it) => [catSlug(it.key), { name: it.key, slug: catSlug(it.key), holds: [], table: false }]));
  const put = (slug, why, table) => { const p = pages.get(slug); if (!p) return; if (!p.holds.includes(why)) p.holds.push(why); p.table = p.table || table; };
  for (const { sel, why } of ${JSON.stringify(marks)}) {
    let met;
    try { met = document.querySelectorAll(sel); } catch { for (const s of pages.keys()) put(s, why, true); continue; }
    for (const e of met) {
      const box = e.closest('.cx-cell, .ex-row, .tl-ex'), of = box && box !== e && box.closest('.el, .tl');
      if (of) put(of.matches('.tl') ? of.dataset.go.slice(3) : catSlug(of.dataset.item), why, !!box.closest('.cx-mx'));
    }
  }
  return [...pages.values()];
})()`;

module.exports = { catalogScope, changeScope, isEmpty, changedPaths, behaviourFiles, scopeLines, heldPages };
