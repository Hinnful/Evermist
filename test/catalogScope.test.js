'use strict';

// What of the catalog a change can have moved (tools/catalog-scope.js). A component it misses is a component the release
// gate does not read, and nothing else would say so. The records and the values are the real ones, the sheets pieces of them.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { catalogScope, isEmpty, behaviourFiles } = require('../tools/catalog-scope.js');
const { rootCss } = require('../tools/design-registry/values');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const DRAWN = 'src/css/components.css', RECORDS = 'docs/design-system/components.json', VALUES = 'docs/design-system/values.json';
const DATA = JSON.parse(read(RECORDS)), RAW = JSON.parse(read(VALUES));
const LOADS = {
  'tools/catalog.html': ['src/css/base.css', DRAWN, 'src/css/dock.css', 'src/ui/icons.js', 'src/ui/components.js', 'src/ui/controls.js', 'tools/catalog/draw.js', 'tools/catalog/views.js'],
  'tools/catalog/stage.html': ['src/ui/components.js', 'src/ui/menu.js'],
  'tools/catalog/turns.html': ['src/fog/themes/fogThemes.js', 'src/player/initiativePanel.js'],
};
const SHEET = `.ui-btn { height: var(--h-control); background: var(--g-field); }
.ui-btn.primary { background: var(--b-solid); color: #fff; }
.ui-btn.large { height: var(--h-large); }
.ui-btn.dense { height: var(--h-dense); }
.ui-row .ui-btn.icon:not(.danger, .over):hover { background: var(--g-lay-field); }
.ui-gems > i .f { fill: var(--crystal); }
.ui-thing.recharge { color: var(--recharge); }
.ui-plate { padding: var(--plate-pad-y) var(--plate-pad-x); }
@keyframes plBar { 50% { height: 10px; } }
.ui-level > i { animation: plBar 1s infinite; }`;

const scope = (change, { sheet = SHEET, data = DATA } = {}) => catalogScope(change, { data, sheets: { [DRAWN]: sheet, 'src/css/base.css': rootCss(RAW) }, loads: LOADS, tools: ['tools/board-check.js', 'tools/rig/lines.js'] });
const css = (from, to, sheet = SHEET) => { assert.ok(sheet.includes(from), from); const now = sheet.replace(from, to); return scope({ [DRAWN]: [sheet, now] }, { sheet: now }); };
const names = (s) => { assert.deepEqual(s.whole, []); return Object.keys(s.components).sort(); };
const TIERS = ['Destructive button', 'Icon button', 'Link', 'Primary button', 'Secondary button', 'Tertiary button'];
const builtIn = (file) => new Set(DATA.components.filter((r) => Object.values(r.builder).some(([, at]) => at === file)).map((r) => r.name));

describe('the catalog scope: a rule', () => {
  it('moves the one component whose variant it draws, and says why', () => {
    const s = css('.ui-btn.large { height: var(--h-large)', '.ui-btn.large { height: 40px');
    assert.deepEqual(names(s), ['Primary button']);
    assert.match(s.components['Primary button'][0], /components\.css \.ui-btn\.large changed/);
    assert.deepEqual(names(css('.ui-btn.primary { background: var(--b-solid); color: #fff', '.ui-btn.primary { background: var(--b-solid); color: #eee')), ['Primary button']);
  });
  it('asks the page for the rule itself, at rest, so another component that wears the variant is found', () => {
    assert.ok(css('.ui-btn.dense { height', '.ui-btn.dense:hover { height').marks.some((m) => m.sel === '.ui-btn.dense'));
  });
  it('moves every component its selector names, and none that a :not() leaves out', () => {
    // A group heading is a row by class.
    assert.deepEqual(names(css('var(--g-lay-field)', 'red')), ['Icon button', 'List group heading', 'List row']);
  });
  it('moves every tier with the rule they all stand on', () => {
    assert.deepEqual(names(css('.ui-btn { height: var(--h-control)', '.ui-btn { height: 30px')), TIERS);
  });
  it('sees a rule taken out, and one that only moved past another', () => {
    assert.deepEqual(names(css('.ui-gems > i .f { fill: var(--crystal); }\n', '')), ['Crystals']);
    const moved = SHEET.replace('.ui-btn.large { height: var(--h-large); }\n', '').replace('.ui-row .ui-btn', '.ui-btn.large { height: var(--h-large); }\n.ui-row .ui-btn');
    assert.notDeepEqual(names(scope({ [DRAWN]: [SHEET, moved] }, { sheet: moved })), []);
  });
  it('moves who plays the keyframes that changed', () => {
    assert.deepEqual(names(css('50% { height: 10px; }', '50% { height: 8px; }')), ['Player']);
  });
  it('is no change when a comment alone is', () => {
    assert.ok(isEmpty(css('.ui-gems', '/* a word */ .ui-gems')));
  });
  it('reads a screen\'s own class off the page, and names the component it places', () => {
    const s = scope({ 'src/css/dock.css': ['', '.dk-list { gap: 8px; }\n.dk-foot .ui-key { margin-left: 4px; }'] });
    assert.deepEqual(names(s), ['Key']);
    assert.ok(s.marks.some((m) => m.sel === '.dk-list'));
  });
  it('reads everything for a rule on bare elements, or a component with no record', () => {
    assert.match(scope({ 'src/css/base.css': [rootCss(RAW), rootCss(RAW) + '\nbody { color: red; }'] }).whole[0], /base\.css: body names no component/);
    assert.match(css('.ui-gems', '.ui-nobody { color: red; }\n.ui-gems').whole[0], /components\.css: \.ui-nobody names no component/);
  });
});

describe('the catalog scope: a value', () => {
  // As the generator leaves it: the data and base.css changed together.
  const values = (edit, sheet = SHEET) => { const now = structuredClone(RAW); edit(now);
    return scope({ [VALUES]: [JSON.stringify(RAW), JSON.stringify(now)], 'src/css/base.css': [rootCss(RAW), rootCss(now)] }, { sheet }); };

  it('moves the components of every rule that reads it, and no other', () => {
    const sheet = SHEET + '\n.ui-key { color: var(--recharge); }\n.ui-status { color: var(--recharge); }';
    const s = values((v) => { v.raw.colour[v.roles['--recharge'].raw] = '#ff8a4e'; }, sheet);
    assert.deepEqual(names(s), ['Key', 'Status word', 'Thing']);
    assert.match(s.components.Thing[0], /--recharge changed, read by components\.css \.ui-thing\.recharge/);
  });
  it('moves the readers of both roles that share a raw value', () => {
    const [a, b] = ['--enemy', '--g-hover'], raw = structuredClone(RAW);
    raw.roles[b] = { ...raw.roles[b], raw: raw.roles[a].raw };
    const now = structuredClone(raw), sheet = '.ui-key { color: var(' + a + '); }\n.ui-status { color: var(' + b + '); }\n.ui-sub { color: var(--g-dim); }';
    now.raw.colour[now.roles[a].raw] = '#f0937e';
    assert.deepEqual(names(scope({ [VALUES]: [JSON.stringify(raw), JSON.stringify(now)] }, { sheet })), ['Key', 'Status word']);
  });
  it('follows a value read through another', () => {
    const sheet = '.ui-key { font: var(--t-meta); }';
    assert.deepEqual(names(values((v) => { v.raw.face[v.roles['--t-face'].raw] = ['serif']; }, sheet)), ['Key']);
  });
  it('is no change when only its words are', () => {
    assert.ok(isEmpty(values((v) => { v.roles['--recharge'].for = 'other words'; })));
  });
});

describe('the catalog scope: a record and a script', () => {
  it('moves a new component alone', () => {
    const rec = { name: 'Badge', kind: 'atom', of: 'core', selectors: ['.ui-badge'], hooks: [], builder: { 'ui-badge': ['uiBadgeHtml', 'src/ui/badge.js'] }, variants: {}, states: [], catalog: { ru: 'x', use: 'x', section: 'marks' } };
    const data = { ...DATA, components: DATA.components.concat(rec) }, now = SHEET + '\n.ui-badge { height: 20px; }\n.ui-badge > svg { flex: none; }';
    assert.deepEqual(names(scope({ [RECORDS]: [JSON.stringify(DATA), JSON.stringify(data)], [DRAWN]: [SHEET, now] }, { sheet: now, data })), ['Badge']);
  });
  it('moves the component whose record changed', () => {
    const data = structuredClone(DATA);
    data.components.find((r) => r.name === 'Key').plate = [];
    assert.deepEqual(names(scope({ [RECORDS]: [JSON.stringify(DATA), JSON.stringify(data)] }, { data })), ['Key']);
  });

  const FILE = 'src/ui/components.js', SCRIPT = `const uiKeyHtml = o => _uiPart('ui-key', o, 'kbd');
function uiToastHtml(o) { return _uiPart('ui-toast', o, 'div'); }
function uiToastSide(el, side) { el.classList.add(side); }
function _uiPart(name, o, tag) { return '<' + tag + ' class="' + name + '">'; }`;
  const script = (from, to) => { assert.ok(SCRIPT.includes(from)); return scope({ [FILE]: [SCRIPT, SCRIPT.replace(from, to)] }); };
  it('moves the component whose builder changed, or a function named after it', () => {
    assert.deepEqual(names(script("o, 'kbd'", "o, 'span'")), ['Key']);
    assert.deepEqual(names(script('classList.add(side)', 'classList.toggle(side)')), ['Toast']);
  });
  it('moves all that is built in the file with a helper they share', () => {
    const got = names(script("' class=\"'", "' data-x class=\"'")), built = builtIn(FILE);
    assert.ok(built.size > 40);
    for (const n of built) assert.ok(got.includes(n), n);
    assert.ok(!got.includes('Switch'), 'built in another file');
  });
  it('is no change when a comment alone is', () => {
    assert.ok(isEmpty(script('function _uiPart', '// a word\nfunction _uiPart')));
  });
  it('moves the component whose drawing changed, and reads everything for a part they share', () => {
    const draw = "const _cdB = (o) => uiButtonHtml(o);\nconst CAT_DRAW_ATOMS = {\n  'Key': () => uiKeyHtml({}),\n  'Toast': () => uiToastHtml({}),\n};", at = 'tools/catalog/draw.js';
    assert.deepEqual(names(scope({ [at]: [draw, draw.replace('uiKeyHtml({})', "uiKeyHtml({ label: 'A' })")] })), ['Key']);
    assert.match(scope({ [at]: [draw, draw.replace('uiButtonHtml(o)', 'uiButtonHtml({ ...o })')] }).whole[0], /draw\.js: _cdB changed/);
  });
  it('moves the component a framed page of its own draws', () => {
    assert.deepEqual(names(scope({ 'src/fog/themes/fogThemes.js': ['a', 'b'] })), ['Turn order']);
  });
});

describe('the catalog scope: everything, or nothing', () => {
  it('reads the whole catalog for a change of the check or of the catalog\'s own page', () => {
    for (const f of ['tools/rig/lines.js', 'tools/board-check.js', 'tools/catalog.html', 'tools/catalog/views.js', 'tools/design-registry.js', 'tools/design-registry/values.js']) assert.ok(scope({ [f]: ['a', 'b'] }).whole[0].startsWith(f + ': '), f);
  });
  it('reads the whole catalog for a file it cannot map, and names it', () => {
    assert.match(scope({ 'docs/design-system/other.json': [null, '{}'] }).whole[0], /^docs\/design-system\/other\.json: /);
    assert.match(scope({ 'src/ui/icons.js': ['const A = 1;', 'const A = 2;'] }).whole[0], /^src\/ui\/icons\.js: /);
    assert.match(scope({ 'src/ui/components.js': ['const A = 1;', 'const A = ;'] }).whole[0], /^src\/ui\/components\.js: could not be read/);
  });
  it('reads nothing for a change of no interface', () => {
    for (const f of ['src/fog/fogGeometry.js', 'src/ui/menu.js', 'tools/catalog/stage.js', 'src/css/CLAUDE.md', 'docs/design-system/registry.md']) assert.ok(isEmpty(scope({ [f]: ['a', 'b'] })), f);
    assert.ok(isEmpty(scope({})));
  });
});

describe('what the rules of behaviour are performed on', () => {
  it('is the live example, the parts it loads and the check, and no stylesheet of the app', () => {
    const files = behaviourFiles(ROOT);
    for (const f of ['menu', 'freeWindow', 'field', 'controls', 'escape', 'confirmDialog', 'libraryList', 'motion', 'motionPlan', 'colorPicker']) assert.ok(files.has('src/ui/' + f + '.js'), f);
    for (const f of ['tools/catalog/stage.js', 'tools/catalog/stage.html', 'tools/catalog/behaviour.js', 'tools/behaviour-check.js', 'tools/rig/user.js', 'tools/headless.js']) assert.ok(files.has(f), f);
    assert.deepEqual([...files].filter((f) => f.startsWith('src/css/')), []);
  });
});
