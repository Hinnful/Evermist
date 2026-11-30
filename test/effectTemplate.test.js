'use strict';
// The effect template: every template material draws with its base's one program, so the number of programs, and the
// build at start-up, does not grow with the materials (BACKLOG 324).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const R = path.join(__dirname, '..', 'src', 'render');
const FILES = ['effectMaterials.js', 'effectShaderKinds.js', 'effectKinds/web.js', 'effectKinds/tentacles.js',
  'effectKinds/thorns.js', 'effectFlame.js', 'effectTemplate.js', 'effectTemplateUniforms.js'];
// The browser files share one global scope, as their <script> tags do.
function load() {
  const ctx = vm.createContext({ Math, Float32Array, Int32Array, Number, Object, Array, Error, Set, Map });
  const code = FILES.map(f => fs.readFileSync(path.join(R, f), 'utf8')).join('\n;\n') +
    '\n;({ EFFECT_MATERIALS, fxtPrograms, fxtUniforms, fxtSource, FXT_BASES, _FX_KIND_FRAG, _FX_PRE_FRAG })';
  return vm.runInContext(code, ctx);
}

test('every template material maps to its base\'s one program, and only a layer adds another', () => {
  const T = load();
  const bases = new Set(T.FXT_BASES.map(b => 'template-' + b));
  for (const [name, m] of Object.entries(T.EFFECT_MATERIALS)) {
    const progs = T.fxtPrograms(m);
    if (m.kind !== 'template') { assert.deepStrictEqual(Array.from(progs), [m.kind], name); continue; }
    assert.ok(bases.has(progs[0]), name + ' draws with ' + progs[0]);
    assert.deepStrictEqual(Array.from(progs.slice(1)), m.layer ? [m.layer] : [], name);
    if (m.layer) assert.ok(T._FX_KIND_FRAG[m.layer], name + ' layer ' + m.layer);
  }
});

test('a new material made of existing steps adds no program and leaves every source as it was', () => {
  const T = load();
  const programs = () => new Set(Object.values(T.EFFECT_MATERIALS).flatMap(T.fxtPrograms));
  const before = programs(), sources = [...before].filter(p => p.startsWith('template-')).map(T.fxtSource);
  const g = T.EFFECT_MATERIALS.grease;
  T.EFFECT_MATERIALS.coldground = { ...g, label: 'Cold ground',
    steps: { ...g.steps, fill: { FillA: 0.9, FillC: [0.3, 0.5, 0.72], FillC2: [0.62, 0.8, 0.95], FillE: [0.35, 0.7] } } };
  assert.deepStrictEqual([...programs()], [...before]);
  assert.deepStrictEqual([...before].filter(p => p.startsWith('template-')).map(T.fxtSource), sources);
  assert.strictEqual(T.fxtUniforms(T.EFFECT_MATERIALS.coldground).uFillC2[0], Math.fround(0.62));
  assert.strictEqual(before.size, T.FXT_BASES.length + Object.keys(T._FX_KIND_FRAG).length);
});

test('every setting a record lists names a uniform of the template', () => {
  const T = load();
  for (const [name, m] of Object.entries(T.EFFECT_MATERIALS)) {
    if (m.kind === 'template') assert.doesNotThrow(() => T.fxtUniforms(m), name);
  }
  assert.throws(() => T.fxtUniforms({ kind: 'template', base: 'surface', steps: { rim: { RimNope: 1 } } }), /RimNope/);
});

// The code a program compiles, in characters: comments gone, #ifdef/#ifndef/#else/#endif resolved for the defines at
// its top, blanks squeezed. Build time follows it on every runner, where a time measured there swings almost twofold
// between machines (docs/decisions/map-effects.md).
function compiledSize(src) {
  src = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const defs = new Set(), out = [], stack = [];
  for (const raw of src.split('\n')) {
    const l = raw.trim();
    let m;
    const live = stack.every(Boolean);
    if ((m = l.match(/^#define\s+(\w+)\s*$/))) { if (live) defs.add(m[1]); continue; }
    if ((m = l.match(/^#ifdef\s+(\w+)/))) { stack.push(defs.has(m[1])); continue; }
    if ((m = l.match(/^#ifndef\s+(\w+)/))) { stack.push(!defs.has(m[1])); continue; }
    if (/^#else/.test(l)) { stack.push(!stack.pop()); continue; }
    if (/^#endif/.test(l)) { stack.pop(); continue; }
    if (live && l) out.push(l.replace(/\s+/g, ' '));
  }
  return out.join('\n').length;
}

// ⚠ A STEP MAKES EVERY START AFTER AN UPDATE SLOWER, ONCE. A base past its limit is split (surfaces, clouds), never
// given a higher limit; a program of its own stays under Thorns', the heaviest when the template shipped.
const TEMPLATE_MAX = 32000, OWN_MAX = 13500;

test('every effect program stays inside its build budget', () => {
  const T = load();
  for (const b of T.FXT_BASES) {
    const n = compiledSize(T.fxtSource('template-' + b));
    assert.ok(n <= TEMPLATE_MAX, 'template-' + b + ' compiles ' + n + ' characters, past ' + TEMPLATE_MAX + ': split its base');
  }
  for (const [k, src] of Object.entries(T._FX_KIND_FRAG)) {
    const n = compiledSize((T._FX_PRE_FRAG[k] ? '#define FX_PRE\n' : '') + src);
    assert.ok(n <= OWN_MAX, k + ' compiles ' + n + ' characters, past ' + OWN_MAX);
  }
  for (const [k, src] of Object.entries(T._FX_PRE_FRAG)) {
    const n = compiledSize(src);
    assert.ok(n <= OWN_MAX, k + ' pre-pass compiles ' + n + ' characters, past ' + OWN_MAX);
  }
});
