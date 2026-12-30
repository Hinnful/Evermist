'use strict';

// The components of the design system stand in one file, docs/design-system/components.json, one record each. The registry's component
// tables are written from it by `node tools/design-registry.js`; a table edited by hand, a record that lacks a field its kind needs, or
// one that names a function that is not there, fails here. What components.css draws is held to the records by designGrowth.test.js.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { ROOT, readRules, ticks } = require('../tools/coverage/registry');
const { PARTS: ALL, markers, stale } = require('../tools/design-registry');
const { FILE, readComponents, format, componentFaults, namesByClass, makers, tableMd } = require('../tools/design-registry/components');
const { CAT_SECTIONS } = require('../tools/catalog/names');

const DATA = readComponents(), PARTS = ALL.filter((p) => p.from === FILE);
const staleIn = (data, read, parts = PARTS) => stale({ [FILE]: data }, read, parts);

// The classes with no function of their own yet, so each script writes them by hand. It only shrinks.
const NO_BUILDER = ['ui-stepper', 'ui-screen', 'ui-screen-in', 'ui-split', 'ui-list'];

const makes = (text, fn) => new RegExp('(?:function ' + fn + '\\(|const ' + fn + ' = |class ' + fn + '\\b)').test(text);
function builderFaults(data, read) {
  const made = makers(data);
  return [...Object.entries(made).filter(([, [fn, file]]) => !makes(read(file), fn)).map(([c, [fn, file]]) => c + ': ' + file + ' has no ' + fn),
    ...Object.keys(namesByClass(data)).filter((c) => !made[c] && !NO_BUILDER.includes(c)).map((c) => c + ': its record names no builder'),
    ...NO_BUILDER.filter((c) => made[c]).map((c) => c + ': has a builder now, drop it from NO_BUILDER')];
}

describe('design system: its components are records', () => {
  it('writes the component tables from the records', () => {
    assert.deepEqual(staleIn(DATA), [], 'a table was edited by hand, or a record changed and nothing was written: change ' + FILE + ' and run `node tools/design-registry.js`');
  });
  it('gives every record the fields its kind needs, and no other', () => {
    assert.deepEqual(componentFaults(DATA), []);
    assert.deepEqual(DATA.components.filter((r) => !CAT_SECTIONS.some(([id]) => id === r.catalog.section)).map((r) => r.name), [], 'its `section` is none of CAT_SECTIONS (tools/catalog/names.js)');
  });
  it('keeps the records one field a line, in their order', () => {
    assert.ok(readRules(FILE) === format(DATA), FILE + ': one field a line, laid out as its neighbours are, and no name twice');
  });
  it('names for each component a function its file still has', () => {
    assert.deepEqual(builderFaults(DATA, readRules), [], 'the `builder` of a record is the function that makes it and its file');
    const src = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n');
    const named = DATA.components.flatMap((r) => [r.catalog, r.whole || {}, r].flatMap((o) => (o.calls || []).concat(ticks(o.built).filter((t) => /^[a-z]+[A-Z]\w*$/.test(t)))).map((fn) => [r.name, fn]));
    assert.ok(named.length > 40);
    assert.deepEqual(named.filter(([, fn]) => !makes(src, fn)), [], '`calls` and `built` name functions of src/');
  });
});

describe('design system: the checks of its records bite', () => {
  const base = () => ({ about: ['x'], components: [
    { name: 'Button', kind: 'atom', of: 'core', selectors: ['.ui-btn'], hooks: [], builder: { 'ui-btn': ['uiButton', 'a.js'] }, variants: { '.ui-btn.large': { for: '36', why: 'one' } }, states: ['.ui-btn.on'],
      whole: { with: { '.ui-bar': 'on a bar' }, use: 'x' }, catalog: { ru: 'К', use: 'x', section: 'a', samples: { base: 'x' } } },
    { name: 'Bar', kind: 'molecule', of: 'domain', selectors: ['.ui-bar'], says: { '.ui-bar': 'a strip' }, builder: {}, cell: '40 tall; `.ui-bar.head`: {head}', variants: { '.ui-bar.head': { for: 'over it' }, '.ui-bar.foot': { for: 'under it' } },
      states: [], onePlace: 'one bar', catalog: { ru: 'П', use: 'x', section: 'a', after: 'Button' } }],
  parts: [{ selectors: ['.ui-ic'], what: 'an icon', variants: { '.ui-ic.big': { for: '16', why: 'one' } }, states: [] }] });
  const faults = (change) => { const d = base(); change(d.components[0], d.components[1], d); return componentFaults(d); };
  it('sees a field that is missing, odd, out of order or of the other kind', () => {
    assert.deepEqual(faults(() => {}), []);
    assert.deepEqual(faults((a) => { delete a.states; delete a.hooks; delete a.catalog.ru; }), ['Button: has no hooks', 'Button: has no states', 'Button: its catalog has no ru']);
    assert.deepEqual(faults((a, b) => { a.colour = 'red'; b.hooks = []; b.of = 'mine'; }), ['Button: holds colour, which no record has', 'Bar: its fields stand out of order: ' +
      'name, kind, of, selectors, says, builder, cell, variants, states, onePlace, catalog, hooks', 'Bar: a molecule holds no hooks', 'Bar: says neither core nor domain']);
    assert.deepEqual(faults((a) => { a.catalog.samples = {}; a.builder['ui-row'] = ['uiRow', 'a.js']; }), ['Button: its builder is of ui-row: a class of its own, the function and its file', 'Button: its catalog has no samples']);
  });
  it('sees a variant of another class, with no use, with an empty reason or a field of no record', () => {
    assert.deepEqual(faults((a) => { a.variants = { '.ui-row.x': { for: 'x' }, '.ui-btn.y': {}, '.ui-btn.z': { for: 'x', why: '' }, '.ui-btn.w': { for: 'x', why: 'y', open: 'x' } }; }), ['Button: .ui-row.x: is no variant of ui-btn',
      'Button: .ui-btn.y: says nothing of what it is for', 'Button: .ui-btn.z: an empty reason', 'Button: .ui-btn.w: holds open, which no record has']);
  });
  it('sees a state of another class or of none', () => {
    assert.deepEqual(faults((a, b) => { a.states.push('.ui-bar.on'); b.states = ['on']; }), ['Button: .ui-bar.on: is no state of ui-btn', 'Bar: on: is no state of ui-bar']);
  });
  it('sees two records of one name or one selector, one made with nothing known, one out of its place', () => {
    assert.deepEqual(faults((a, b) => { b.name = 'Button'; delete b.catalog.after; }), ['Button: two records of one name']);
    assert.deepEqual(faults((a, b, d) => { d.parts[0].selectors = ['.ui-bar']; d.parts[0].variants = {}; }), ['.ui-bar: .ui-bar is Bar already']);
    assert.deepEqual(faults((a, b) => { a.whole.with = { '.ui-row': '' }; b.catalog.section = 'b'; }), ['Button: is made with .ui-row, which no record has', 'Bar: stands after Button, which is not in its section']);
    assert.deepEqual(faults((a, b, d) => { d.components.reverse(); }), ['the atoms stand first, then the molecules']);
  });
  it('sees a builder that is gone and a component with none', () => {
    const d = base();
    assert.deepEqual(builderFaults(d, () => 'const uiButton = 1;').filter((f) => !NO_BUILDER.some((c) => f.startsWith(c + ':'))), ['ui-bar: its record names no builder']);
    assert.deepEqual(builderFaults(d, () => 'uiButton()').slice(0, 1), ['ui-btn: a.js has no uiButton']);
  });
  it('tells a variant by its use, in the record\'s words or after them, and one reason in one row', () => {
    const rows = (t) => tableMd(base(), t).split('\n').slice(2);
    assert.deepEqual(rows('Atom'), ['| Button | `.ui-btn` | | | | `large` (36) |']);
    assert.deepEqual(rows('Molecule'), ['| Button | `.ui-btn`; on a bar `.ui-bar` | `uiButton` | |', '| Bar | a strip `.ui-bar` | | 40 tall; `.ui-bar.head`: over it; `.ui-bar.foot`: under it |']);
    assert.deepEqual(rows('One-place variant'), ['| `.ui-btn.large` `.ui-ic.big` | one |']);
  });
  it('sees a word changed in a record, in its own table alone, and a table edited by hand', () => {
    const files = Object.fromEntries(PARTS.map((p) => { const [open, close] = markers(p); return [p.marker, open + '\n' + p.render(base()) + '\n' + close]; })), text = Object.values(files).join('\n');
    assert.deepEqual(staleIn(base(), () => text), []);
    const d = base();
    d.components[1].onePlace = 'the one bar';
    assert.deepEqual(staleIn(d, () => text), ['docs/design-system/registry.md: One place table']);
    assert.deepEqual(staleIn(base(), () => text.replace('an icon', 'a picture')), ['docs/design-system/registry.md: Part table']);
  });
});
