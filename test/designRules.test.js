'use strict';

// The rules themselves (.claude/rules/design-method.md, .claude/rules/design-evermist.md): the method
// stays free of this app, so it can be lifted into another; a session loads the two files of prose only for code that draws
// something; and a pointer to a section of any document names one that is there.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
// What holds in any application, and what is this one's own.
const PROSE = ['.claude/rules/design-method.md', '.claude/rules/design-evermist.md'], [METHOD] = PROSE;
const readRules = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const ticks = (text) => [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

// What only this app has. The domain set's names are here but the colour picker, a control of any app.
const OWN_WORDS = ['the DM', 'DMs?', 'Evermist', 'maps?', 'minimap', 'fog', 'TV', 'players?', 'party', 'fights?', 'Campaign', 'Bestiary', 'Spell Book', 'spells?', 'creatures?', 'monsters?',
  'hazards?', 'rooms?', 'doors?', 'Pathfinder', 'crystals?', 'dock', 'rail', 'floor plan', 'splash', 'enem(?:y|ies)', 'ally', 'allies', 'clouds?', 'damage', 'recharge', 'Effects?', 'mode frame', 'brand mark',
  'dice', 'initiative', 'turn order', 'stat blocks?', 'Notes', 'Music', 'Sounds', 'Pictures', 'Brush'];
// Every word is matched as written, but one that opens a sentence is the same word.
const either = (w) => (/^[a-z]/.test(w) ? '[' + w[0].toUpperCase() + w[0] + ']' + w.slice(1) : w);
const WORDS = new RegExp('(?<![\\w-])(?:' + OWN_WORDS.map(either).join('|') + ')(?![\\w-])', 'g');
// A selector, a component's class, a token, a file, a function or a constant of the code. A rule's id (`menu.out`) is none of them.
const codeName = (t) => /^[.#[]|\bui-|--[a-z]|\/\w|\.(?:js|css|html|md)\b|\(|^_?[a-z]+[A-Z]\w*$|^[A-Z][a-z]+[A-Z]\w*$|^[A-Z]+_[A-Z_]+$/.test(t);

function ownFaults(md) {
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
  return [...[...body.matchAll(WORDS)].map((m) => m[0]), ...ticks(body).filter(codeName), ...(body.replace(/`[^`\n]*`/g, '').match(/\.?\bui-[a-z][\w-]*|--[a-z][\w-]*|\b[\w-]+\.(?:js|css|html|md)\b/g) || [])];
}

const loads = (rel) => (readRules(rel).match(/^---\npaths:\n((?: {2}- .*\n)+)---\n/) || ['', ''])[1].split('\n').filter(Boolean).map((l) => l.replace(/^ {2}- "(.*)"$/, '$1'));
// `{a,b}.js` as each file it names.
const each = (g) => { const m = /\{([^}]*)\}/.exec(g); return m ? m[1].split(',').flatMap((one) => each(g.replace(m[0], one))) : [g]; };
const covered = (globs, file) => globs.some((g) => path.posix.matchesGlob(file, g));

function walk(dir, re, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir ? dir + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!['node_modules', 'private', 'lib'].includes(e.name)) walk(rel, re, out); } else if (re.test(e.name)) out.push(rel);
  }
  return out;
}

// Each `file.md, "Section"` of a text, a line broken inside a comment or a string joined, as [file, section]; more than one section may
// follow one file.
function pointers(text) {
  const flat = text.replace(/['"`] \+\n\s*['"`]/g, '').replace(/\n[ \t]*(?:\/\/|\*(?!\*))?[ \t]*/g, ' ');
  return [...flat.matchAll(/([\w-]+\.md)(?:`|\]\([^)]*\))*,((?: (?:and )?"[^"]+",?)+)/g)].flatMap(([, file, names]) => [...names.matchAll(/"([^"]+)"/g)].map((m) => [file, m[1]]));
}
// A section is a heading, a bold lead or a table's first header.
const sectionsOf = (md) => [...md.replace(/^---\n[\s\S]*?\n---\n/, '').matchAll(/^#+ (.+)$|\*\*([^*]+)\*\*|^\| ([^|]+) \|.*\n\|---/gm)].map((m) => (m[1] || m[2] || m[3]).replace(/`/g, '').replace(/[.:]$/, '').trim());
function deadPointers(files, docs) {
  return files.flatMap(([rel, text]) => pointers(text).filter(([file, name]) => !(docs[file] || []).some((s) => s === name.replace(/`/g, '') || s.startsWith(name + ':')))
    .map(([file, name]) => rel + ': ' + file + ', "' + name + '"'));
}

describe('the rules of the design system', () => {
  it('keeps the method clean of this app', () => {
    assert.deepEqual(ownFaults(readRules(METHOD)), [], METHOD + ' holds in any application: say the rule in general words, "the user" and "the work", and put the example, the ' +
      'class or the function in ' + PROSE[1]);
  });

  it('loads the rules for code that draws the interface, and for no other', () => {
    const [method, own] = PROSE.map(loads), closed = loads('.claude/rules/closed-screens.md');
    assert.deepEqual(method, own, 'the two files load together');
    assert.deepEqual([...walk('src', /\.js$/), ...walk('src/kit', /\.css$/), 'index.html', 'stage.html', 'splash.html'].filter((f) => !covered(closed, f)), [], 'the short rule of closed screens loads for every screen and part');
    const draws = /(?<![\w$.])kit\.(?:view|window|popout|toast|float|list|board|dock|toolBar|table)\(/;
    const drawing = walk('src', /\.js$/).filter((f) => draws.test(readRules(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''))).concat(walk('src/kit', /\.css$/), ['index.html', 'stage.html', 'splash.html']);
    assert.ok(drawing.length > 30);
    assert.deepEqual(drawing.filter((f) => !covered(method, f)), [], 'a file that draws the interface: name it in `paths` of both files');
    const plain = [...walk('electron', /\.js$/), ...walk('src/fog', /(?:Plan|Geometry)\.js$/), ...walk('src/scenes', /^sync(?!Settings).*\.js$/), 'main.js', 'preload.js', 'src/state.js', 'src/undo.js'];
    assert.deepEqual(plain.filter((f) => covered(method, f)), [], 'a file with no interface in it');
    assert.deepEqual(method.flatMap(each).filter((g) => !g.includes('*') && !fs.existsSync(path.join(ROOT, g))), [], 'a path that is gone');
  });

  it('points only at a file and a section that exist', () => {
    const docs = {};
    for (const rel of [...walk('docs', /\.md$/), ...walk('.claude', /\.md$/), ...walk('src', /\.md$/), 'CLAUDE.md']) (docs[path.basename(rel)] = docs[path.basename(rel)] || []).push(...sectionsOf(readRules(rel)));
    const files = ['src', 'test', 'tools', 'docs', '.claude'].flatMap((d) => walk(d, /\.(?:js|css|html|md)$/)).concat(['CLAUDE.md', 'index.html', 'stage.html', 'splash.html'])
      .filter((f) => f !== 'test/designRules.test.js').map((f) => [f, readRules(f)]);
    assert.ok(files.flatMap(([, text]) => pointers(text)).length > 25);
    assert.deepEqual(deadPointers(files, docs), [], 'the section moved or was renamed: name the file that holds it now');
  });

  it('sees this app in a method, and leaves a rule\'s id alone', () => {
    assert.deepEqual(ownFaults('---\npaths:\n  - "src/**"\n---\n\nThe user rolls. `menu.out`: Esc, `@`, `?`, "the room left" is mushroom.\n'), ['room']);
    assert.deepEqual(ownFaults('It asks the DM.'), ['the DM']);
    assert.deepEqual(ownFaults('Fog and `.ui-btn`, `uiTyping`, `FreeWindow`, `UI_ESC_ORDER`, `src/x.js`, ui-row, --g-text.'), ['Fog', '.ui-btn', 'uiTyping', 'FreeWindow', 'UI_ESC_ORDER', 'src/x.js', 'ui-row', '--g-text']);
  });

  it('sees a pointer to a section or a file that is gone', () => {
    const docs = { 'a.md': sectionsOf('# A\n\n## Motion\n\n**Alignment: one row.** x\n\n| Gap | For |\n|---|---|\n') };
    const of = (text) => deadPointers([['f.js', text]], docs);
    assert.deepEqual(of('// (a.md, "Motion"), a.md,\n// "Gap", and `a.md`, "Alignment".'), []);
    assert.deepEqual(of('// a.md, "Moved", b.md, "Motion"\n x(\'a.md, "Mot\' +\n  \'ive"\')'), ['f.js: a.md, "Moved"', 'f.js: b.md, "Motion"', 'f.js: a.md, "Motive"']);
  });
});
