'use strict';

// The design system's own growth: a component, a variant or a state that components.css gains with no word of it in the component's
// record (docs/design-system/components.json), a value that docs/design-system/values.json gains with no row, and a variant one screen
// alone uses with no reason, fail here. The screens' side is designSystem.test.js's; the readings are tools/design-growth.js's. The
// records themselves are held by designComponents.test.js.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { drawnParts, rootTokens, tokenRows, variantUse, systemOf, growth } = require('../tools/design-growth');
const { readRegistry, readParts, readStates, readVariants, registryText } = require('../tools/coverage/registry');
const { readComponents, statesByClass } = require('../tools/design-registry/components');
const { reuse } = require('../tools/coverage/report');
const { readData } = require('../tools/design-registry');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const MD = registryText();
const RECORDS = readComponents();
const regOf = (data, md) => ({ components: Object.keys(readRegistry(data, md).components), parts: readParts(data), variants: readVariants(data), states: readStates(md), worn: statesByClass(data) });
const REG = regOf(RECORDS, MD);
const CSS = read('src/css/components.css'), DRAWN = drawnParts(CSS);
// Painted on a canvas (initiativePanel.js), and the books' table by its old class, whose cells are drawn as the table row's.
const ELSEWHERE = ['.ui-turns', '.bs-t td', '.bs-t th'];

const VARIANTS = RECORDS.components.concat(RECORDS.parts).flatMap((r) => Object.entries(r.variants));
const WHY = VARIANTS.filter(([, v]) => v.why !== undefined).map(([k, v]) => [k, v.why]);

const undrawnSelectors = (data, css) => { const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return data.components.concat(data.parts, data.components.flatMap((r) => r.parts || [])).flatMap((r) => r.selectors).filter((s) => !new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])').test(text)); };
const unknownParts = (drawn, reg) => Object.keys(drawn).filter((c) => !reg.components.includes(c) && !reg.parts.includes(c)).map((c) => '.' + c);
function variantFaults(drawn, reg) {
  const knows = (c, w) => (reg.variants[c] || []).includes(w);
  return [...Object.entries(drawn).flatMap(([c, words]) => words.filter((w) => !knows(c, w) && !reg.states.includes(w)).map((w) => '.' + c + '.' + w + ': in no record')),
    ...Object.entries(reg.variants).flatMap(([c, words]) => words.filter((w) => !(drawn[c] || []).includes(w)).map((w) => '.' + c + '.' + w + ': components.css draws none')),
    ...Object.entries(reg.variants).flatMap(([c, words]) => words.filter((w) => reg.states.includes(w)).map((w) => '.' + c + '.' + w + ': a variant and a state'))];
}
// A state is a word of the closed list, and each component wears its own few.
function stateFaults(drawn, reg) {
  const wears = (c, w) => (reg.worn[c] || []).includes(w);
  return [...Object.entries(drawn).flatMap(([c, words]) => words.filter((w) => reg.states.includes(w) && !wears(c, w)).map((w) => '.' + c + '.' + w + ': its record lists no such state')),
    ...Object.entries(reg.worn).flatMap(([c, words]) => words.filter((w) => !(drawn[c] || []).includes(w)).map((w) => '.' + c + '.' + w + ': components.css draws none')),
    ...Object.entries(reg.worn).flatMap(([c, words]) => words.filter((w) => !reg.states.includes(w)).map((w) => '.' + c + '.' + w + ': no state of the State table')),
    ...reg.states.filter((w) => !Object.values(drawn).some((words) => words.includes(w))).map((w) => w + ': a state no component wears')];
}
const tokenFaults = (tokens, rows) => [...tokens.filter((t) => !rows.includes(t)).map((t) => t + ': no row'), ...rows.filter((t) => !tokens.includes(t)).map((t) => t + ': no such value')];
// `use` is where each variant is used, `told` the reason of each that has one.
function reasonFaults(use, told) {
  const alone = Object.keys(use).filter((k) => use[k].length === 1).map((k) => '.' + k);
  return [...Object.keys(use).filter((k) => !use[k].length).map((k) => '.' + k + ': no screen uses it - delete it'),
    ...alone.filter((v) => !(told.get(v) || '').trim()).map((v) => v + ': used by ' + use[v.slice(1)][0] + ' alone, and no reason is written'),
    ...[...told.keys()].filter((v) => !alone.includes(v)).map((v) => v + ': no longer used by one screen alone, or gone - drop its reason')];
}
// The classes a drawing puts beside each ui- class.
function worn(html) {
  const out = {};
  for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
    const words = cls.split(/\s+/);
    for (const c of words) if (c.startsWith('ui-')) out[c] = new Set([...(out[c] || []), ...words]);
  }
  return out;
}
const undrawn = (variants, html) => { const on = worn(html); return Object.entries(variants).flatMap(([c, words]) => words.filter((w) => !on[c] || !on[c].has(w)).map((w) => '.' + c + '.' + w)).sort(); };

describe('design system: its own growth', () => {
  it('draws no component without a row', () => {
    assert.deepEqual(unknownParts(DRAWN, REG), [], 'a class of components.css that docs/design-system/components.json does not know: use the component that has its role; a new one is a ' +
      'decision and gets its record, or, drawn only inside a component, stands in the `parts` of that one');
  });
  it('gains no component by a record alone', () => {
    assert.deepEqual(undrawnSelectors(RECORDS, CSS).filter((s) => !ELSEWHERE.includes(s)), [], 'a selector of docs/design-system/components.json that ' +
      'components.css never draws: draw it there, or drop it');
  });
  it('draws no variant without a row', () => {
    assert.deepEqual(variantFaults(DRAWN, REG), [], 'a word on a component is one of its record\'s `variants` (docs/design-system/components.json) or a state of the ' +
      'State table (registry.md, "Atoms"): use a variant that is there, or decide on a new one and write it there; one nothing draws any more goes');
  });
  it('wears no state its record does not list', () => {
    assert.deepEqual(stateFaults(DRAWN, REG), [], 'the `states` of a record are what components.css writes on it, out of the State table\'s closed list (registry.md, "Atoms"): ' +
      'a state new to a component is a decision and joins its record; one nothing draws any more goes');
  });
  it('gives every token of base.css a row', () => {
    assert.deepEqual(tokenFaults(Object.keys(readData().roles), tokenRows(MD)), [], 'a role of docs/design-system/values.json stands in one of its `tables` (Token, Height, ' +
      'Radius, Style, Gap, Icon size, Motion, Curve, Domain, Other token): take the step that is there; a new one is a decision and gets its row, and a row with no role goes');
  });
  it('draws every variant in the catalog', () => {
    global.uiIcon = () => '<svg></svg>';
    global.uiWeatherIcon = () => '<svg class="ui-icon i-wx"></svg>';
    global.uiAction = global.uiIcon;
    Object.assign(global, require('../tools/coverage/uiParts'));
    const { CAT_ATOMS } = require('../tools/catalog/names.js');
    for (const f of ['draw.js', 'examples.js']) vm.runInThisContext(read('tools/catalog/' + f), { filename: f });
    const C = vm.runInThisContext('({ atoms: CAT_DRAW_ATOMS, molecules: CAT_DRAW_MOLECULES, examples: CAT_EXAMPLES })');
    const html = Object.entries(CAT_ATOMS).flatMap(([k, a]) => Object.keys(a.variants).map((v) => C.atoms[k](v, 'rest'))).concat(Object.values(C.molecules).map((d) => d()), Object.values(C.examples).map((d) => d()));
    assert.deepEqual(undrawn(REG.variants, html.join('')), [], 'a record names a variant the catalog never shows: give it a sample there (`catalog.samples`) and draw it in ' +
      'tools/catalog/draw.js');
  });
  it('writes a reason for each variant one screen alone uses', () => {
    assert.deepEqual(reasonFaults(variantUse(reuse.screens(), REG.variants), new Map(WHY)), [], 'use the variant that has this role already, or write in its record ' +
      '(docs/design-system/components.json, `why`) why the role is met on one screen');
  });
});

describe('design system: the growth scans bite', () => {
  const reg = { components: ['ui-btn', 'ui-row'], parts: ['ui-ic'], variants: { 'ui-btn': ['primary'], 'ui-row': ['edge'] }, states: ['on'], worn: { 'ui-btn': ['on'], 'ui-row': [] } };
  it('sees a new component class, not a known one, a part or a screen\'s own class', () => {
    assert.deepEqual(unknownParts(drawnParts('.ui-btn { a: b } .ui-row > .ui-ic, .mine { a: b } @media (x) { .ui-badge { height: 1px } }'), reg), ['.ui-badge']);
  });
  it('sees a record whose selector nothing draws, not one named in a comment or by a longer class', () => {
    const data = { components: [{ selectors: ['.ui-btn', '.ui-btn.primary'], parts: [{ selectors: ['.ui-mk'] }] }, { selectors: ['.ui-row'] }], parts: [{ selectors: ['.ui-ic'] }] };
    assert.deepEqual(undrawnSelectors(data, '.ui-btn.primary { } /* .ui-row */ .ui-rows > .ui-ic { }'), ['.ui-row', '.ui-mk']);
  });
  it('sees a new variant however its selector is written, not a state, a part or another element\'s class', () => {
    const css = '.ui-btn.primary:hover { } .ui-row.edge:is(.on, :hover) > .nm { } .gone .ui-btn { } .ui-btn > span:not(.mt) { } .ui-row:has(.far) { }';
    assert.deepEqual(variantFaults(drawnParts(css), reg), []);
    const bad = css + ' .ui-btn.loud { } .ui-btn:is(.a, .b):not(.c) { } :is(.ui-btn, .ui-row).d { } .x:has(.ui-row.e) { }';
    assert.deepEqual(variantFaults(drawnParts(bad), reg).map((f) => f.split(':')[0]).sort(), ['.ui-btn.a', '.ui-btn.b', '.ui-btn.c', '.ui-btn.d', '.ui-btn.loud', '.ui-row.d', '.ui-row.e']);
    assert.deepEqual(variantFaults({ 'ui-btn': [], 'ui-row': ['edge'] }, reg), ['.ui-btn.primary: components.css draws none']);
    assert.deepEqual(variantFaults({ 'ui-btn': ['primary', 'on'], 'ui-row': ['edge'] }, Object.assign({}, reg, { variants: { 'ui-btn': ['primary', 'on'], 'ui-row': ['edge'] } })), ['.ui-btn.on: a variant and a state']);
  });
  it('sees a state its component never wears, one listed and never drawn, and one of no list, not the component\'s own', () => {
    const drawn = drawnParts('.ui-btn:is(.on, :hover) { } .ui-row > .nm { }'), of = (worn, css = drawn) => stateFaults(css, Object.assign({}, reg, { worn }));
    assert.deepEqual(of(reg.worn), []);
    assert.deepEqual(of(reg.worn, drawnParts('.ui-btn.on { } .ui-row.on { }')), ['.ui-row.on: its record lists no such state']);
    assert.deepEqual(of({ 'ui-btn': ['on'], 'ui-row': ['on', 'lit'] }), ['.ui-row.on: components.css draws none', '.ui-row.lit: components.css draws none', '.ui-row.lit: no state of the State table']);
    assert.deepEqual(of({}, {}), ['on: a state no component wears']);
  });
  it('reads a variant from its record, its selector and its part, and the states of every tier of one class together', () => {
    const own = (selectors, variants, states = []) => ({ selectors, variants: Object.fromEntries(variants.map((v) => [v, {}])), states });
    const data = { components: [own(['.ui-btn.primary'], ['.ui-btn.large'], ['.ui-btn.on']), own(['.ui-btn'], [], ['.ui-btn.open']), own(['.ui-bar', '.ui-bit'], ['.ui-bar.head'], ['.ui-bit.on'])], parts: [own(['.ui-chev'], ['.ui-chev.fold'])] };
    assert.deepEqual(readVariants(data), { 'ui-btn': ['primary', 'large'], 'ui-chev': ['fold'], 'ui-bar': ['head'] });
    assert.deepEqual(statesByClass(data), { 'ui-btn': ['on', 'open'], 'ui-bit': ['on'] });
  });
  it('sees a value with no row and a row with no value', () => {
    const tokens = rootTokens(':root { --sp-m: 8px; /* --sp-old: 1px; */ --sp-ten: 10px; } .a { --own: 1px; }');
    assert.deepEqual(tokens, ['--sp-m', '--sp-ten']);
    assert.deepEqual(tokenFaults(tokens, ['--sp-m', '--sp-l']), ['--sp-ten: no row', '--sp-l: no such value']);
    assert.deepEqual(tokenFaults(tokens, ['--sp-m', '--sp-ten']), []);
  });
  it('finds a variant in a class list, a builder, a wrapper, an option handed on and a class put on later, not what a builder gives itself', () => {
    const v = { 'ui-btn': ['large', 'round'], 'ui-row': ['edge', 'two'], 'ui-whead': ['dock', 'list'], 'ui-status': ['live'], 'ui-tile': ['live'] };
    const use = variantUse([['page.html', '<i class="ui-row edge"></i><b class="ui-status" id="line"></b>'], ['src/a.js', 'uiRowHtml({ edge: true, end: uiButtonHtml({ large: true }) }); // uiRow({ two: true })'],
      ['src/b.js', 'const mk = (o) => wrap(uiButton(o));\nmk({ round: true }); uiWinHtml({ head: { kind: \'dock\' } })'], ['src/c.js', '$(\'line\').classList.toggle(\'live\', on)'], ['src/ui/components.js', 'uiRowHtml({ two: 1 }); uiHeadHtml({ kind: \'list\' })']], v);
    assert.deepEqual(use, { 'ui-btn.large': ['src/a.js'], 'ui-btn.round': ['src/b.js'], 'ui-row.edge': ['page.html', 'src/a.js'], 'ui-row.two': [], 'ui-whead.dock': ['src/b.js'], 'ui-status.live': ['src/c.js'], 'ui-tile.live': [] });
  });
  it('asks a reason of a variant one screen uses, and drops one that is stale', () => {
    const use = { 'ui-a.x': ['1'], 'ui-a.y': ['1'], 'ui-a.z': ['1', '2'], 'ui-a.w': [] };
    assert.deepEqual(reasonFaults(use, new Map([['.ui-a.x', 'one TV'], ['.ui-a.y', 'one TV']])), ['.ui-a.w: no screen uses it - delete it']);
    assert.equal(reasonFaults(use, new Map([['.ui-a.x', ''], ['.ui-a.z', 'why']])).length, 4);
  });
  it('sees a variant the catalog does not draw', () => {
    assert.deepEqual(undrawn({ 'ui-a': ['x', 'y'], 'ui-b': ['x'] }, '<i class="ui-a x"></i>'), ['.ui-a.y', '.ui-b.x']);
  });
  it('tells what grew and what went by name', () => {
    assert.deepEqual(growth({ variant: ['Button old'], value: ['--a'] }, { variant: ['Button loud'], value: ['--a', '--b', '--c'] }), ['+1 variant: Button loud', '-1 variant: Button old', '+2 values: --b, --c']);
    assert.deepEqual(growth({ atom: ['A'] }, { atom: ['A'] }), ['no change']);
  });
  it('counts what the records gained by name, over a commit from before them too', () => {
    const css = { 'src/css/components.css': '.ui-btn.primary.on { } .ui-chev.fold { }', 'docs/design-system/values.json': '{"raw":{},"roles":{}}' }, md = '| Atom | Selectors |\n|---|---|\n| Primary button | `.ui-btn.primary` |\n\n| Molecule |\n|---|\n';
    const at = (files) => systemOf((rel) => { if (!(rel in files)) throw new Error('no ' + rel); return files[rel]; }, ['on']);
    const prose = { '.claude/rules/design-method.md': '', '.claude/rules/design-evermist.md': '', 'docs/design-system/registry.md': md };
    const record = (name, selectors, variants = {}) => ({ name, kind: 'atom', selectors, variants, states: [] });
    const data = (...more) => JSON.stringify({ components: [record('Primary button', ['.ui-btn.primary']), ...more], parts: [record('', ['.ui-chev'], { '.ui-chev.fold': {} })] });
    const was = at(Object.assign({}, prose, css)), now = at(Object.assign({ 'docs/design-system/components.json': data() }, prose, css));
    for (const v of [was, now]) assert.deepEqual(v.variant.sort(), ['Button primary', 'ui-chev fold']);
    const next = at(Object.assign({ 'docs/design-system/components.json': data(record('Badge', ['.ui-badge'], { '.ui-badge.loud': {} })) }, prose, css));
    assert.deepEqual([growth(was, next), growth(now, next)].map((l) => l.filter((x) => /Badge|badge/.test(x))), Array(2).fill(['+1 atom: Badge', '+1 component class: .ui-badge', '+1 variant: Badge loud']));
  });
  it('counts a new value over a commit from before the data, and takes no raw value of the first data for growth', () => {
    const css = { 'src/css/components.css': '.ui-btn { }', 'src/css/base.css': ':root { --a: 1px; }' }, rules = '| Atom | Selectors |\n|---|---|\n| Main | `.ui-btn` |\n';
    const at = (files) => systemOf((rel) => { if (!(rel in files)) throw new Error('no ' + rel); return files[rel]; }, []);
    const was = at(Object.assign({ '.claude/rules/design-system.md': rules }, css)), prose = { '.claude/rules/design-method.md': '', '.claude/rules/design-evermist.md': '', 'docs/design-system/registry.md': rules + '\n| Molecule |\n|---|\n' };
    const data = (space, roles) => JSON.stringify({ raw: { space }, roles });
    const now = at(Object.assign({ 'docs/design-system/values.json': data({ 's-1': 1, 's-2': 2 }, { '--a': {}, '--b': {} }) }, prose, css));
    assert.deepEqual(growth(was, now), ['+1 value: --b', 'raw values: 2, counted from now on']);
    const next = at(Object.assign({ 'docs/design-system/values.json': data({ 's-1': 1, 's-2': 2, 's-3': 3 }, { '--a': {}, '--b': {} }) }, prose, css));
    assert.deepEqual(growth(now, next), ['+1 raw value: s-3']);
  });
});
