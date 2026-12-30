'use strict';

// Every rule of the design system is held by a check that can stop a release (the Rule table, docs/design-system/registry.md),
// or stands in its list of accepted gaps. What a check can do is read from where it runs, never from what the table says
// of it: the steps of the local gate (.claude/commit/gateStamp.js) and its scenarios (tools/rig/run.js). An audit's walk is
// run by hand, so it reports and holds nothing.
//
// Read from the source, so it goes as far as reading can: a check that sends input and compares something that has
// nothing to do with its rule passes here. Only breaking the app and seeing red proves that one.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const { gateSteps } = require('../.claude/commit/gateStamp.js');
const { BLOCKERS, WALKS } = require('../tools/rig/run.js');
const { registryText, table } = require('../tools/coverage/registry');
const { code } = require('../tools/coverage/surfaces');

const ROOT = path.join(__dirname, '..');
const read = (rel) => { try { return fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n'); } catch (_) { return null; } };
const REPORTER = 'tools/rig/look.js';        // run.js prints its lines and fails nothing on them
const BEHAVIOUR = 'tools/behaviour-check.js';
const TWINS = 'tools/rig/scenarios/twins.js';
const HANDS = new Set(['click', 'dblclick', 'rightClick', 'type', 'press', 'keyDown', 'drag', 'wheel']);

// ── A script, read ──
const isFn = (n) => /^(?:Arrow)?Function(?:Expression|Declaration)?$/.test(n.type);
const held = new WeakMap();
const kids = (n) => { if (!held.has(n)) held.set(n, parts(n)); return held.get(n); };
const parts = (n) => Object.entries(n).filter(([k]) => k !== 'parent').flatMap(([, v]) => (Array.isArray(v) ? v : [v])).filter((v) => v && typeof v.type === 'string');
const walk = (n, see) => { see(n); for (const k of kids(n)) walk(k, see); };
const keyOf = (p) => (p.key ? p.key.name || String(p.key.value) : null);

const once = (f) => { const had = new Map(); return (...a) => { const k = a.join('\0'); if (!had.has(k)) had.set(k, f(...a)); return had.get(k); }; };
const parsed = new Map();
function script(rel, text = read(rel)) {
  if (parsed.has(text)) return parsed.get(text);
  const ast = espree.parse(text, { ecmaVersion: 'latest', sourceType: 'commonjs', range: true, comment: true });
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  let bare = text;
  const put = ([a, b], s) => { bare = bare.slice(0, a) + s + bare.slice(b); };
  for (const c of ast.comments) put(c.range, blank(text.slice(...c.range)));
  const fns = new Map(), tops = new Map();
  walk(ast, (n) => {
    for (const k of kids(n)) k.parent = n;
    // Code a script hands to the page is a template, and a comment in it is a comment too.
    if (n.type === 'TemplateElement') put(n.range, code(text.slice(...n.range)));
    if (n.type === 'FunctionDeclaration') fns.set(n.id.name, n);
    if (n.type === 'VariableDeclarator' && n.init && isFn(n.init) && n.id.type === 'Identifier') fns.set(n.id.name, n.init);
  });
  for (const s of ast.body) {
    if (s.type === 'FunctionDeclaration') tops.set(s.id.name, s);
    if (s.type === 'VariableDeclaration') for (const d of s.declarations) if (d.id.type === 'Identifier') tops.set(d.id.name, d);
  }
  const out = { ast, bare, fns, tops };
  parsed.set(text, out);
  return out;
}

// The scripts of ours a file requires, each with the names it uses of it.
const uses = once((rel) => {
  const { ast } = script(rel), out = new Map();
  walk(ast, (n) => {
    if (n.type !== 'VariableDeclarator' || !n.init || n.init.type !== 'CallExpression' || n.init.callee.name !== 'require') return;
    const at = String(n.init.arguments[0].value);
    if (!at.startsWith('.')) return;
    const file = path.posix.join(path.posix.dirname(rel), at).replace(/(?:\.js)?$/, '.js'), names = new Set();
    if (n.id.type === 'ObjectPattern') n.id.properties.forEach((p) => names.add(keyOf(p)));
    else walk(ast, (m) => { if (m.type === 'MemberExpression' && m.object.name === n.id.name) names.add(m.property.name); });
    out.set(file, names);
  });
  return out;
});
// Whether `phrase` stands in the part of `rel` that one of `names` runs.
function inUse(rel, names, phrase) {
  const { bare, tops } = script(rel), seen = new Set(), next = [...names];
  while (next.length) {
    const name = next.pop(), node = tops.get(name);
    if (!node || seen.has(name)) continue;
    seen.add(name);
    if (bare.slice(...node.range).includes(phrase)) return true;
    walk(node, (n) => { if (n.type === 'Identifier') next.push(n.name); });
  }
  return false;
}

// ── Where a check runs ──
const scenarioFile = (name) => (BLOCKERS.includes(name) ? 'tools/rig/scenarios/blockers/' : 'tools/rig/scenarios/') + name + '.js';
// What an audit runs by hand: a rule named here alone is an accepted gap.
const AUDIT = WALKS.map(scenarioFile);
// The scripts a full gate runs itself, its scenarios among them.
function gateFiles(steps = gateSteps([], true), blockers = BLOCKERS) {
  return steps.flatMap(({ args }) => {
    if (args[1] === 'rig') return args[3] === 'blockers' ? blockers.map(scenarioFile) : [scenarioFile(args[3])];
    return path.isAbsolute(args[0]) ? [path.relative(ROOT, args[0]).replace(/\\/g, '/')] : [];
  });
}
const RULE_ID = /^'?([a-z]+\.[a-z]+)'?$/;
const inObject = (node) => node.properties.filter((p) => p.type === 'Property').map(keyOf);
function constant(rel, name, text) {
  let out = null;
  walk(script(rel, text).ast, (n) => { if (!out && n.type === 'VariableDeclarator' && n.id.name === name && n.init && n.init.type === 'ObjectExpression') out = n.init; });
  return out;
}
const performs = (rel, text) => ['PERFORM', 'FOLLOWS'].flatMap((name) => inObject(constant(rel, name, text)));

// What a pair of the table can do: it stops a release, it only reports, or the fault that makes it neither.
function force(rel, phrase, gate) {
  if (read(rel) === null) return { fault: 'does not exist' };
  const id = (RULE_ID.exec(phrase) || [])[1];
  // A look-alike rule is a group of twins.js, by the group's own key.
  if (!script(rel).bare.includes(rel === TWINS && id ? id.split('.')[1] : phrase)) return { fault: 'has no "' + phrase + '" in its code' };
  if (/^test\/[^/]+\.test\.js$/.test(rel)) return { stops: true };
  if (rel === REPORTER) return {};
  const usedBy = (files) => files.some((g) => { const names = uses(g).get(rel); return names && inUse(rel, names, phrase); });
  const gated = gate.includes(rel);
  if (gated || AUDIT.includes(rel)) {
    if (rel === BEHAVIOUR) return performs(rel).includes(id) ? { stops: true } : { fault: 'performs no rule ' + phrase };
    const why = id && /^tools\/rig\/scenarios\//.test(rel) ? ruleFault(rel, id) : '';
    return why ? { fault: why } : gated ? { stops: true } : {};
  }
  if (usedBy(gate)) return { stops: true };
  if (usedBy(AUDIT)) return {};
  return { fault: 'runs in no step of the gate: "' + phrase + '" holds nothing' };
}

// ── A check that sends no input, or compares nothing ──
// What a piece of a check does, in order: `input` for a hand's own action, `sees` for a comparison that can fail (rig.check,
// until, a throw under a condition). A function of the same file is followed to its body; one from another file is not.
const steady = (n) => !n || n.type === 'Literal' || n.type === 'UnaryExpression' && steady(n.argument) || isFn(n) && steady(n.body);
function acts(node, fns, on = []) {
  const out = [];
  const go = (n) => {
    if (n.type === 'IfStatement' && !steady(n.test)) {
      let throws = false;
      walk(n.consequent, (m) => { throws = throws || m.type === 'ThrowStatement'; });
      if (throws) { go(n.test); out.push(['sees', n]); return; }
    }
    if (n.type !== 'CallExpression') { kids(n).forEach(go); return; }
    const { callee } = n, name = callee.name || (callee.property && callee.property.name);
    if (callee.type === 'MemberExpression') go(callee.object);
    // A function handed on by its name is followed too.
    for (const a of n.arguments) { if (a.type === 'Identifier' && fns.has(a.name) && !on.includes(a.name)) out.push(...acts(fns.get(a.name).body, fns, [...on, a.name])); else go(a); }
    if (callee.type === 'MemberExpression') {
      const whose = callee.object.name || (callee.object.property && callee.object.property.name) || (callee.object.callee && callee.object.callee.name);
      if (HANDS.has(name) && /^(?:u|user)$/.test(whose)) out.push(['input', n]);
      if (name === 'check' && whose === 'rig' && !steady(n.arguments[0])) out.push(['sees', n]);
      if (name === 'until' && !steady(n.arguments[1])) out.push(['sees', n]);
    } else if (fns.has(name) && !on.includes(name)) {
      // A throw on the function's own parameter alone sees nothing when it is handed a constant: need(true, …).
      const f = fns.get(name), given = (id) => n.arguments[f.params.findIndex((p) => p.name === id)];
      const blind = (t) => { const ids = []; walk(t, (m) => { if (m.type === 'Identifier') ids.push(m.name); }); return ids.every((id) => f.params.some((p) => p.name === id) && steady(given(id))); };
      out.push(...acts(f.body, fns, [...on, name]).filter(([what, at]) => what !== 'sees' || at.type !== 'IfStatement' || !blind(at.test)).map(([what]) => [what, n]));
    } else if (callee.type !== 'Identifier') go(callee);
  };
  go(node);
  return out;
}
// Why a list of acts proves nothing: with `last`, a comparison must come after the last input, or that input's result went unseen.
function idle(list, last) {
  const what = list.map(([w]) => w), first = what.indexOf('input');
  if (first < 0) return 'sends no input';
  return what.indexOf('sees', last ? what.lastIndexOf('input') : first) < 0 ? 'compares nothing after its ' + (last ? 'last ' : '') + 'input' : '';
}

function performFaults(rel = BEHAVIOUR, text) {
  const { fns } = script(rel, text);
  return constant(rel, 'PERFORM', text).properties.map((p) => {
    const run = p.value.properties.find((q) => keyOf(q) === 'run').value, why = idle(acts(run.type === 'Identifier' ? fns.get(run.name).body : run, fns), true);
    return why && keyOf(p) + ' ' + why;
  }).filter(Boolean);
}

// The groups of twins.js, each with the parts of it that press: every function written for one member, or the one for all.
function twinGroups(text = read(TWINS)) {
  const { ast, fns } = script(TWINS, text), out = new Map();
  const add = (name, node) => out.set(name, node.type !== 'ObjectExpression' ? [node]
    : node.properties.filter((p) => keyOf(p) !== 'apart').map((p) => (p.type === 'SpreadElement' ? p.argument : p.value)));
  for (const p of constant(TWINS, 'GROUPS', text).properties) add(keyOf(p), p.value);
  walk(ast, (n) => { if (n.type === 'AssignmentExpression' && n.left.object && n.left.object.name === 'GROUPS') add(n.left.property.name, n.right); });
  return { groups: out, fns };
}
function twinFault(group, text) {
  const { groups, fns } = twinGroups(text), parts = groups.get(group);
  if (!parts || !parts.length) return 'has no group ' + group;
  return parts.map((p) => idle(acts(p, fns), false)).find(Boolean) || '';
}

// A rule of a blocker: its id stands in the words of a check that can fail, with input before it.
const ruleFault = once((rel, id, text) => {
  if (rel === TWINS) { const why = twinFault(id.split('.')[1], text); return why && id + ' ' + why; }
  const { ast, fns } = script(rel, text), calls = [];
  walk(ast, (n) => {
    const words = n.type === 'Literal' ? n.value : n.type === 'TemplateElement' ? n.value.cooked : '';
    if (typeof words !== 'string' || !words.includes(id)) return;
    let call = n.parent;
    while (call && !isFn(call) && !(call.type === 'CallExpression' && acts(call, fns).some(([w]) => w === 'sees'))) call = call.parent;
    if (call && !isFn(call)) calls.push(call);
  });
  if (!calls.length) return id + ' stands in no check';
  const inOf = (call) => { let f = call.parent; while (f && !isFn(f)) f = f.parent; return f ? f.body : ast; };
  const proves = (call) => { const own = acts(call, fns), all = acts(inOf(call), fns), end = all.findIndex(([, n]) => n === call);
    return !idle(own, false) || all.slice(0, end + 1).some(([w]) => w === 'input'); };
  return calls.some(proves) ? '' : id + ' is checked with no input before it';
});

// ── The table ──
function heldByFaults(rows, gaps, gate) {
  const faults = [], reasons = new Map(gaps);
  for (const [rule, cell] of rows) {
    let stops = false;
    for (const [, rel, phrase] of cell.matchAll(/`([^`]+)`\s*"([^"]+)"/g)) {
      if (rel.startsWith('axiom:')) continue;                 // a decision in the brain says why, and checks nothing
      const f = force(rel, phrase, gate);
      if (f.fault) faults.push(rule + ': ' + rel + ' ' + f.fault);
      stops = stops || !!f.stops;
    }
    if (!stops && !reasons.has(rule)) faults.push(rule + ': no check that can stop a release, and no accepted gap');
    if (stops && reasons.has(rule)) faults.push(rule + ': an accepted gap that a check holds now: take it off the list');
  }
  for (const [rule, why] of gaps) {
    if (!rows.some((r) => r[0] === rule)) faults.push(rule + ': an accepted gap of no rule in the table');
    if (String(why || '').split(/\s+/).length < 8) faults.push(rule + ': an accepted gap with no reason in words');
  }
  return faults;
}

describe('the "Held by" table', () => {
  const RULES = registryText(), rows = table(RULES, 'Rule'), gaps = table(RULES, 'Accepted gap'), gate = gateFiles();

  it('holds every rule by a check that can stop a release, or by an accepted gap with its reason', () => {
    assert.deepEqual(heldByFaults(rows, gaps, gate), [], 'each "Held by" cell names a file and a phrase of its code, and one of them ' +
      'runs where a release waits for it (.claude/commit/gateStamp.js, tools/rig/run.js)');
  });

  it('reads the gate\'s own list: a scenario or a step taken out of it holds nothing', () => {
    assert.deepEqual(AUDIT.filter((f) => gate.includes(f)), [], 'a sweep of the whole app in the gate: it grows with the app (.claude/rules/process.md)');
    const without = (name) => heldByFaults(rows, gaps, gateFiles(gateSteps([], true), BLOCKERS.filter((b) => b !== name)));
    assert.ok(without('keeps-work').some((f) => /^Typing keeps the shortcuts off/.test(f)));
    assert.ok(without('prep').length > 5);
    assert.ok(heldByFaults(rows, gaps, gateFiles(gateSteps([], true).filter((s) => s.name !== 'behaviour'))).some((f) => /^How a menu closes/.test(f)));
  });

  it('lets a walk alone hold no rule: with no accepted gap, the row is a fault', () => {
    for (const rule of ['Look-alikes answer alike', 'Every control answers its press', 'Nothing is drawn as a control it is not'])
      assert.deepEqual(heldByFaults(rows, gaps.filter((g) => g[0] !== rule), gate), [rule + ': no check that can stop a release, and no accepted gap']);
  });

  it('takes a phrase from code alone, in a script\'s own text or in the code it hands the page', () => {
    const { bare } = script('x.js', "// 'a.one'\nconst P = `(() => { // cut one\n  say('kept'); /* cut two */ })()`; const u = 'http://kept';\n");
    for (const gone of ['a.one', 'cut one', 'cut two']) assert.ok(!bare.includes(gone), gone);
    assert.ok(bare.includes("say('kept')") && bare.includes('http://kept'));
  });
});

describe('a check of behaviour does something and sees something', () => {
  it('every rule of behaviour-check.js acts by real input and reads what came of the last of it', () => {
    assert.deepEqual(performFaults(), [], 'a rule with no input, or whose last input nothing is read after, passes on any page');
  });

  it('every group of twins.js, for the audit that runs it', () => {
    assert.deepEqual([...twinGroups().groups.keys()].map((g) => [g, twinFault(g)]).filter(([, why]) => why), []);
  });

  it('names a check gutted, blind or empty', () => {
    const file = (run) => "const need = (ok, w) => { if (!ok) throw new Error(w); };\nconst PERFORM = { 'a.b': { run: async (c) => { " + run + ' } } };\n';
    const of = (run) => performFaults(BEHAVIOUR, file(run)).join();
    assert.equal(of(''), 'a.b sends no input');
    assert.equal(of("await c.until(S, (s) => s.x, 'w');"), 'a.b sends no input');
    assert.equal(of("await c.u.press('Escape');"), 'a.b compares nothing after its last input');
    assert.equal(of("await c.u.press('Escape'); need(true, 'w'); await c.until(S, () => true, 'w');"), 'a.b compares nothing after its last input');
    assert.equal(of("await c.u.press('Escape'); need((await c.see(S)).x, 'w');"), '');
    const scene = (body) => ruleFault('tools/rig/scenarios/blockers/prep.js', 'esc.one', 'module.exports = async (rig) => { const u = user(rig.dm); ' + body + ' };\n');
    assert.match(scene("rig.note('esc.one');"), /stands in no check/);
    assert.match(scene("rig.check(await up(), 'esc.one: w');"), /no input before it/);
    assert.match(scene("await u.press('Escape'); rig.check(true, 'esc.one: w');"), /stands in no check/);
    assert.equal(scene("await u.press('Escape'); rig.check(await up(), 'esc.one: w');"), '');
  });
});
