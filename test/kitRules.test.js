'use strict';

// What the library (src/kit/) holds to in how it moves, closes and hears a key. A screen cannot break these, since it has no element and
// no event of its own; a part of the library can, and no page would say so.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const { _cuRules } = require('../tools/catalog/usage');

const KIT = path.join(__dirname, '../src/kit');
const files = (ext) => fs.readdirSync(KIT, { recursive: true }).map((f) => f.replace(/\\/g, '/')).filter((f) => f.endsWith(ext)).sort().map((f) => [f, fs.readFileSync(path.join(KIT, f), 'utf8')]);

// ── A script, read ──
const isFn = (n) => /Function/.test(n.type);
function tree([file, text]) {
  const ast = espree.parse(text, { ecmaVersion: 'latest', sourceType: 'script', range: true, loc: true }), all = [];
  const walk = (n, parent) => { n.parent = parent; all.push(n); for (const [k, v] of Object.entries(n)) if (k !== 'parent') for (const c of Array.isArray(v) ? v : [v]) if (c && typeof c.type === 'string') walk(c, n); };
  walk(ast, null);
  return { file, all, text: (n) => text.slice(...n.range) };
}
const up = (n, is) => { for (let p = n.parent; p; p = p.parent) if (is(p)) return p; return null; };
const calls = (n, name) => n.type === 'CallExpression' && (n.callee.name || (n.callee.property || {}).name) === name;
const inside = (n, all) => all.filter((x) => x.range[0] >= n.range[0] && x.range[1] <= n.range[1]);

// The function that declares the name a thing goes by (`el`, `c` of `c.el`), so two things of one name stay two.
const home = (n, name, all) => { const id = name.split('.')[0]; return up(n, (p) => isFn(p) && (p.params.some((x) => x.name === id) || inside(p, all).some((x) => x.type === 'VariableDeclarator' && x.id.name === id && up(x, isFn) === p))); };

// What a motion shuts is put out of sight by the end of that motion alone: `x.hidden = true`, a display of none or `x.remove()` anywhere
// else cuts it short. The function that makes it may start it hidden, and one that settles the motion first ends it.
function cutShort({ file, all, text }) {
  const shut = all.filter((n) => calls(n, 'motionHide')).map((n) => [text(n.arguments[0]), home(n, text(n.arguments[0]), all)]);
  const gone = (n) => (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && /^(?:true|'none')$/.test(text(n.right)) && (text(n.left).match(/^(.+?)\.(?:hidden|style\.display)$/) || [])[1]) ||
    (calls(n, 'remove') && !n.arguments.length && n.callee.object && text(n.callee.object));
  return all.filter((n) => gone(n) && shut.some(([name, at]) => name === gone(n) && at === home(n, name, all)) && !up(n, (p) => calls(p, 'motionHide'))).filter((n) => {
    const fn = up(n, isFn), own = fn ? inside(fn, all) : [];
    return !own.some((x) => calls(x, 'motionSettle') || (x.type === 'VariableDeclarator' && x.id.name === gone(n) && up(x, isFn) === fn));
  }).map((n) => file + ':' + n.loc.start.line + ' ' + text(n));
}

// A key heard on the whole page that a field could take: neither its handler nor a function it hands the event to asks uiTyping.
const FREE = /\.(?:key|code)\s*[!=]==?\s*(['"])(?:Escape|F\d+|Shift|Alt|Control|Meta)\1/g;
function deafToTyping(trees) {
  const fnsOf = new Map(trees.map((t) => [t, new Map(t.all.filter((n) => (n.type === 'FunctionDeclaration' || (n.type === 'VariableDeclarator' && n.init && isFn(n.init))) && n.id.name).map((n) => [n.id.name, { t, fn: n.init || n }]))]));
  // A name of the file itself, else of any other: the library's scripts share one scope.
  const named = (t, name) => fnsOf.get(t).get(name) || [...fnsOf.values()].map((m) => m.get(name)).find(Boolean);
  const reach = ({ t, fn }, seen = new Set()) => {
    if (seen.has(fn) || !fn.params.length) return '';
    seen.add(fn);
    const e = t.text(fn.params[0]);
    return t.text(fn) + inside(fn.body, t.all).filter((n) => n.type === 'CallExpression' && named(t, n.callee.name) && n.arguments.some((a) => [e, e + '.target'].includes(t.text(a)))).map((n) => reach(named(t, n.callee.name), seen)).join('\n');
  };
  return trees.flatMap((t) => t.all.filter((n) => calls(n, 'addEventListener') && /^(?:document|window)$/.test(n.callee.object ? t.text(n.callee.object) : '') && /^'key(?:down|press)'$/.test(t.text(n.arguments[0]))).filter((n) => {
    const h = n.arguments[1], at = isFn(h) ? { t, fn: h } : named(t, h.name), said = at ? reach(at) : '';
    // One that looks at what the key landed on is that element's alone.
    return !/\buiTyping\s*\(|\.target\.matches\(/.test(said) && /\.(?:key|code)\b/.test(said.replace(FREE, ''));
  }).map((n) => t.file + ':' + n.loc.start.line));
}

const SHEETS = files('.css').map(([f, css]) => [f, _cuRules(css).filter(([sel]) => !sel.startsWith('@')).flatMap(([sel, body]) => body.split(';').map((d) => [sel, ...d.split(/:([\s\S]*)/).slice(0, 2).map((x) => x.trim())]))]);
const said = (is, sheets = SHEETS) => sheets.flatMap(([f, decls]) => decls.filter(([sel, prop, value]) => value && is(prop, value, sel)).map((d) => f + ': ' + d[0] + ' { ' + d[1] + ': ' + d[2] + ' }'));

describe('the library: how a surface moves', () => {
  const TREES = files('.js').map(tree);
  it('hides what a motion shuts only as the motion ends', () => {
    assert.deepEqual(TREES.flatMap(cutShort), [], 'put it into the motion\'s `done`: motionHide(el, kind, { done: () => { el.hidden = true; } })');
  });
  it('moves from a script only through motion.js', () => {
    assert.deepEqual(TREES.filter((t) => t.file !== 'motion.js').flatMap((t) => t.all.filter((n) => calls(n, 'animate') && n.callee.type === 'MemberExpression').map((n) => t.file + ':' + n.loc.start.line)), []);
  });
  // What lies on the board, on the map and on the players' screen, drawn small or whole, moves in times of its own; everything else in the times of values.css.
  it('takes the time of a transition from the values of motion', () => {
    const timed = (prop, value) => prop === 'transition' && value !== 'none' && value.split(/,(?![^(]*\))/).some((one) => !/^\s*[\w-]+ var\(--m-[\w-]+\)(?: (?:var\(--m-[\w-]+\)|linear))?\s*$/.test(one));
    assert.deepEqual(said(timed, SHEETS.filter(([f]) => !/^(?:board\.css|minimap\.css|map\/|tv\/)/.test(f))), [], 'take a time of --m-* in values.css');
  });
  it('sees one cut short, not one started hidden, settled first or ended by its motion', () => {
    const at = (code) => cutShort(tree(['x.js', 'let el; function shut() { motionHide(el, "popup", { done: () => { el.hidden = true; } }); }\n' + code])).length;
    for (const bad of ['function off() { el.hidden = true; }', 'const off = () => el.remove();', "function off() { el.style.display = 'none'; }"]) assert.equal(at(bad), 1, bad);
    for (const ok of ['function off() { motionSettle(el); el.hidden = true; }', 'function make() { const el = node(); el.hidden = true; }', 'function off() { other.hidden = true; el.hidden = false; }']) assert.equal(at(ok), 0, ok);
  });
});

describe('the library: how it hears a key', () => {
  const TREES = files('.js').map(tree);
  it('keeps every key of the whole page off while a field is typed in', () => {
    assert.deepEqual(deafToTyping(TREES), [], 'ask uiTyping(e.target) first (field.js), or the letter typed in a field runs the shortcut');
  });
  it('answers Esc only in the shared parts of what it closes', () => {
    const heard = TREES.filter((t) => t.all.some((n) => n.type === 'Literal' && n.value === 'Escape')).map((t) => t.file);
    assert.deepEqual(heard, ['controls.js', 'escape.js', 'field.js', 'freeWindow.js', 'menu.js', 'tv/screen.js'], 'a drag, the map, a field, a free window, a menu or a window over a veil, the TV\'s full screen each closes in one place: hand it the step (uiEscSteps, fwEscape)');
  });
  it('sees a key that fires while typing, not one that asks, Esc, a modifier or a key inside one element', () => {
    const at = (code) => deafToTyping([tree(['x.js', code])]).length;
    for (const bad of ["document.addEventListener('keydown', e => { if (e.key === 's') stop(); });", "window.addEventListener('keydown', keys, true); function keys(e) { if (e.code === 'KeyS') stop(); }"]) assert.equal(at(bad), 1, bad);
    for (const ok of ["document.addEventListener('keydown', e => { if (uiTyping(e.target)) return; if (e.key === 's') stop(); });", "document.addEventListener('keydown', e => { if (mine(e) && e.key === 's') stop(); }); const mine = e => !uiTyping(e.target);",
      "document.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Shift') stop(); });", "area.addEventListener('keydown', e => { if (e.key === 's') stop(); });"]) assert.equal(at(ok), 0, ok);
  });
});

describe('the library: two looks it never takes', () => {
  it('writes no heading in capitals and no coloured stripe on the left edge of a block', () => {
    const grey = /^(?:none|0|(?:\S+ \S+ )?(?:var\(--g-[\w-]+\)|transparent))$/;
    assert.deepEqual(said((prop, value) => (prop === 'text-transform' && /uppercase/.test(value)) || (/^border-(?:left|inline-start)(?:-color)?$/.test(prop) && !grey.test(value))), []);
  });
});
