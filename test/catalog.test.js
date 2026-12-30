'use strict';

// The design system's catalog (tools/catalog.html) draws every component of components.json and names every value of values.json and
// every icon of icons.js in Russian, and its usage counter calls nothing unused that the source still mentions.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const N = require('../tools/catalog/names.js');
const { catalogUsage, _cuWinners } = require('../tools/catalog/usage.js');
const { CAT_BEHAVIOUR } = require('../tools/catalog/behaviour.js');
const { PERFORM } = require('../tools/behaviour-check.js');
const registry = require('../tools/coverage/registry');
const RULES = registry.registryText();
const BASE = read('src/css/base.css');
const ROOT_BLOCK = (BASE.match(/:root\s*\{([\s\S]*?)\n\s*\}/) || ['', ''])[1];
const VALUES = Object.keys(require('../tools/design-registry').readData().roles);

const table = (first) => registry.table(RULES, first), { ticks } = registry;
const RU = /[А-Яа-яЁё]/;
// What the DM never reads: a value's code name, a class, a file.
const TECH = /--[a-z]|\bui-[a-z]|\.[a-z][\w-]*\.(?:js|css|html)\b|\.(?:js|css|html)\b|`/;

// The drawings, run in Node on the real builders with a stand-in icon.
global.uiIcon = (k, n) => '<svg data-k="' + k + '" data-n="' + (n || 14) + '"></svg>';
global.uiWeatherIcon = (k) => '<svg data-wx="' + k + '"></svg>';
global.uiAction = (k) => '<svg data-act="' + k + '"></svg>';
Object.assign(global, require('../tools/coverage/uiParts'));
const D = require('../tools/catalog/draw.js');
// The examples read draw.js's helpers, so both run as the page runs them: plain scripts in one global scope.
const vm = require('vm');
for (const f of ['draw.js', 'examples.js']) vm.runInThisContext(read('tools/catalog/' + f), { filename: f });
const { CAT_EXAMPLES, CAT_TILES } = vm.runInThisContext('({ CAT_EXAMPLES, CAT_TILES })');
const { catEditsText } = require('../tools/catalog/edits.js');

describe('the catalog: everything in it, by its Russian name', () => {
  it('names every value of values.json and draws it in a section', () => {
    const groups = new Set(N.CAT_GROUPS.flatMap(([, , g]) => g.map(([k]) => k)));
    assert.deepEqual(VALUES.filter((t) => !N.CAT_TOKENS[t]), [], 'a role of docs/design-system/values.json has no Russian name in tools/catalog/names.js');
    assert.deepEqual(Object.keys(N.CAT_TOKENS).filter((t) => !VALUES.includes(t)), [], 'names.js names a value the data no longer has');
    assert.deepEqual(Object.entries(N.CAT_TOKENS).filter(([, r]) => !groups.has(r[2])).map(([t]) => t), [], 'a value whose group no section shows');
  });

  it('names every icon of icons.js', () => {
    const lib = read('src/ui/icons.js').match(/const UI_ICON_PATHS = \{([\s\S]*?)\n\};/)[1];
    const keys = [...lib.matchAll(/^\s*'?([\w-]+)'?\s*:/gm)].map((m) => m[1]);
    assert.deepEqual(keys.filter((k) => !N.CAT_ICONS[k]), [], 'an icon has no Russian name in names.js');
    assert.deepEqual(Object.keys(N.CAT_ICONS).filter((k) => !keys.includes(k)), [], 'names.js names an icon icons.js no longer has');
  });

  it('draws every atom in every sample of its record', () => {
    for (const [k, a] of Object.entries(N.CAT_ATOMS)) for (const v of Object.keys(a.variants)) {
      assert.ok(D.CAT_DRAW_ATOMS[k], k + ' is not drawn in tools/catalog/draw.js');
      const rest = D.CAT_DRAW_ATOMS[k](v, 'rest');
      assert.ok(typeof rest === 'string' && rest.length, k + ', ' + v + ': not drawn at rest');
      for (const [s] of D.CAT_STATES) { const h = D.CAT_DRAW_ATOMS[k](v, s); assert.ok(h === null || typeof h === 'string', k + ', ' + v + ', ' + s); }
    }
  });

  it('draws every molecule, and every one has marks its places are counted by', () => {
    assert.deepEqual(Object.keys(N.CAT_MOLECULES).filter((n) => !D.CAT_DRAW_MOLECULES[n]), [], 'a molecule is not drawn in tools/catalog/draw.js');
    for (const [n, m] of Object.entries(N.CAT_MOLECULES)) assert.ok(m.marks.length || m.builders.length, n + ' has nothing to count it by');
  });

  it('shows every component once, with an example from the app', () => {
    const shown = N.catItems().map((it) => it.key);
    assert.deepEqual(shown.slice().sort(), [...new Set([...Object.keys(N.CAT_ATOMS), ...Object.keys(N.CAT_MOLECULES)])].sort(), 'a component its section does not show: see `after` of its record');
    for (const it of N.catItems()) {
      assert.ok(CAT_EXAMPLES[it.key] && /<\w/.test(CAT_EXAMPLES[it.key]()), it.key + ' has no example from the app in tools/catalog/examples.js');
      assert.ok(it.atom || CAT_TILES[it.key] || D.CAT_DRAW_MOLECULES[it.key], it.key + ' has no tile');
    }
  });

  it('names every motion kind and loop', () => {
    assert.deepEqual(table('Motion').map((r) => ticks(r[0])[0]).filter((k) => !N.CAT_MOTION[k]), []);
    assert.deepEqual(table('Loop').flatMap((r) => ticks(r[1])).filter((k) => !N.CAT_LOOPS[k]), []);
  });

  it('shows only Russian words, never a code name', () => {
    const words = [
      ...Object.values(N.CAT_TOKENS).flatMap((r) => r.slice(0, 2)), ...Object.values(N.CAT_ICONS),
      ...Object.values(N.CAT_ATOMS).flatMap((a) => [a.ru, a.use, ...Object.values(a.variants)]),
      ...N.CAT_SECTIONS.flatMap(([, t, note]) => [t, note]),
      ...Object.values(N.CAT_MOLECULES).flatMap((m) => [m.ru, m.use]), ...Object.values(N.CAT_MOTION).flat(), ...N.CAT_OPACITY, ...Object.values(N.CAT_LOOPS),
      ...N.CAT_GROUPS.flatMap(([, t, g]) => [t, ...g.map(([, n]) => n)]), ...Object.values(CAT_BEHAVIOUR).flatMap((p) => p.rules.flatMap((r) => [r.do, r.see])),
    ];
    assert.deepEqual(words.filter((w) => w && (!RU.test(w) && !/^[\d ]+$/.test(w) || TECH.test(w))), [], 'a shown word is no Russian or carries a code name');
  });

  it('names the screen of every source file and page', () => {
    const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]));
    const files = walk('src').filter((f) => /\.(js|css)$/.test(f)).concat(['index.html', 'stage.html', 'splash.html']);
    assert.deepEqual(files.filter((f) => !N.catScreenOf(f)), [], 'a source file has no screen name in names.js');
    assert.deepEqual(files.map(N.catScreenOf).filter((s) => !RU.test(s) || TECH.test(s)), []);
  });
});

describe('the catalog: how it behaves', () => {
  it('performs every rule of the Behaviour section, on the page or in the app', () => {
    const written = registry.PROSE.flatMap((rel) => registry.behaviourIds(registry.readRules(rel)));
    assert.deepEqual(written.filter((id, i) => written.indexOf(id) !== i), [], 'a rule written in both files of the rules, or twice in one');
    const shown = Object.values(CAT_BEHAVIOUR).flatMap((p) => p.rules.map((r) => p.id + '.' + r.id));
    const pages = new Set(Object.values(CAT_BEHAVIOUR).map((p) => p.id));
    assert.deepEqual(written.filter((id) => pages.has(id.split('.')[0])).sort(), shown.slice().sort(), 'the rules\' "Behaviour" (design-method.md, design-evermist.md) and tools/catalog/behaviour.js name different rules');
    assert.deepEqual(Object.keys(PERFORM).sort(), shown.slice().sort(), 'a rule of tools/catalog/behaviour.js that tools/behaviour-check.js never performs, or one it performs that is gone');
    const held = table('Rule').flatMap((r) => [...r[1].matchAll(/"'?([a-z]+\.[a-z]+)'?"/g)].map((m) => m[1]));
    assert.deepEqual(written.filter((id) => !held.includes(id)), [], 'a rule of "Behaviour" with no check in "Held by"');
    for (const k of Object.keys(CAT_BEHAVIOUR)) assert.ok(N.catItems().some((it) => it.key === k), k + ' is no page of the catalog');
  });
});

describe('the catalog: usage', () => {
  // The files the catalog reads: the three pages and every script and stylesheet they list.
  const files = [];
  for (const page of ['index.html', 'stage.html', 'splash.html']) {
    const html = read(page);
    files.push([page, html]);
    for (const m of html.matchAll(/(?:src|href)="(src\/[^"]+\.(?:js|css))"/g)) if (!files.some((f) => f[0] === m[1])) files.push([m[1], read(m[1])]);
  }
  const use = catalogUsage(files, N);
  const n = (list) => list.reduce((a, p) => a + p.count, 0);

  it('calls a value unused only when nothing outside its own definition names it, a built name included', () => {
    const outside = files.map(([f, t]) => [f, f === 'src/css/base.css' ? t.replace(ROOT_BLOCK, ROOT_BLOCK.replace(/^\s*--[\w-]+\s*:/gm, '')) : t]);
    const faults = [];
    for (const [t, places] of Object.entries(use.tokens)) {
      if (n(places)) continue;
      for (const [f, text] of outside) {
        if (new RegExp('(?<![\\w-])' + t + '(?![\\w-])').test(text)) faults.push(t + ' is named in ' + f);
        for (const m of text.matchAll(/['"`](--[\w-]*-)['"`]\s*\+/g)) {
          const rest = t.slice(m[1].length);
          if (t.startsWith(m[1]) && (text.includes("'" + rest + "'") || /-(in|out)$/.test(rest) && /['"]-(in|out)['"]/.test(text))) faults.push(t + ' is built in ' + f);
        }
      }
    }
    assert.deepEqual(faults, [], 'the catalog calls a value unused that the source uses: teach tools/catalog/usage.js the way it is named');
  });

  it('calls an icon unused only when no file that draws icons quotes its key', () => {
    const faults = [];
    for (const [k, places] of Object.entries(use.icons)) {
      if (n(places)) continue;
      for (const [f, text] of files) {
        if (f !== 'src/ui/icons.js' && /uiIcon|data-icon|\bicon\b/.test(text) && new RegExp('[\'"]' + k + '[\'"]').test(text)) faults.push(k + ' in ' + f);
      }
    }
    assert.deepEqual(faults, [], 'the catalog calls an icon unused that a file still names');
  });

  it('finds a place for every atom and molecule, and a component place names its atom', () => {
    assert.deepEqual(Object.entries(use.atoms).filter(([, p]) => !n(p)).map(([a]) => a), []);
    assert.deepEqual(Object.entries(use.molecules).filter(([, p]) => !n(p)).map(([a]) => a), []);
    const comp = Object.values(use.tokens).flat().filter((p) => p.file === 'src/css/components.css'), placed = comp.filter((p) => p.atom || p.molecule);
    assert.ok(placed.every((p) => N.CAT_ATOMS[p.atom] || N.CAT_MOLECULES[p.molecule]), 'a component place names no atom or molecule of the catalog');
    assert.ok(placed.length >= comp.length * 0.9, 'most values used in components.css are placed on their atom: ' + placed.length + ' of ' + comp.length);
  });
});

describe('the catalog: what a component is made of', () => {
  it('lists the values that win, not the base ones a variant overrides', () => {
    const rule = (sel, ...decls) => ({ sel, decls }), plain = {}, blue = {};
    const hits = [[rule('.ui-btn', ['background', ['--g-field']], ['color', ['--g-text']]), [plain, blue]],
      [rule('.ui-btn.primary', ['background-color', ['--b-solid']]), [blue]],
      [rule(':where(.a, .b) .ui-btn', ['background', ['--g-bg']]), [blue]],
      [rule('.ui-btn:not(:disabled):is(.x, #y)', ['color', ['--g-dim']]), [plain]],
      [rule('.ui-btn::after', ['color', ['--live']]), [blue]]];
    assert.deepEqual(_cuWinners(hits).sort(), ['--b-solid', '--g-dim', '--g-field', '--g-text', '--live'].sort());
    assert.deepEqual(_cuWinners(hits.map(([r, els]) => [r, els.filter((e) => e === blue)])).sort(), ['--b-solid', '--g-text', '--live']);
  });
});

describe('the catalog: edits', () => {
  it('writes each edit as its Russian name, its code name, old and new, and each note under its component', () => {
    const text = catEditsText([{ tok: '--b-solid-h', from: '#0868ad', to: 'var(--b-solid)' }, { tok: '--sp-m', from: '8px', to: '10px' },
      { item: 'Primary button', note: 'Сделать ниже' }], N.CAT_TOKENS, { 'Primary button': 'Основная кнопка' });
    assert.equal(text, '# Правки из каталога\n\nЗначения (пишутся в `docs/design-system/values.json`, затем `node tools/design-registry.js`):\n- Синяя заливка, наведение (`--b-solid-h`): #0868ad → «Синяя заливка» (`var(--b-solid)`)\n' +
      '- Отступ 8 (`--sp-m`): 8px → 10px\n\nКомпоненты:\n- Основная кнопка (Primary button): Сделать ниже\n');
  });
});
