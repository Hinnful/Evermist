#!/usr/bin/env node
// Closed screens. A screen is put together from the library and has nothing to draw with: no page, no markup, no class, no style, no
// package. This check refuses the rest. It runs ESLint with its own rule alone, so neither a comment nor the project's lint settings lift
// it; a TypeScript project is also type-checked with a JSX that knows no HTML tag and a browser that has no page.
//   node closed-screens/check.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Linter } from 'eslint';

// The library: the one place that draws. Screens reach it through its index file alone, or, where scripts share one scope, by `kit`. A
// project whose library still lies in several places names them all: ['src/library', 'src/controls'].
const LIBRARY = 'src/kit';
// What is closed: the whole app but the library. A project on its way here lists what has moved, and the list only grows.
const SCREENS = ['index.html', 'splash.html', 'stage.html', 'src'];
// Short names of folders in imports: { '@/': 'src/' }.
const ALIASES = {};
// What the shell hands the page, which draws nothing: files, the updater, the music folder.
const OUTSIDE = new Set(['electronAPI']);
// A package that reckons and draws nothing, by the name its script gives it: areas put together and cut.
const RECKONS = new Map([['polygonClipping', 'polygon-clipping']]);
// Files that run in a process of their own, with no page to draw on.
const NO_PAGE = /^src\/content\/(pdfExtract|bookPages)\.js$/;

// What a browser has that draws nothing. Everything else of its own is refused, also what the next browser adds.
const BROWSER = new Set(('console fetch Headers Request Response URL URLSearchParams AbortController AbortSignal FormData Blob File FileReader TextEncoder '
  + 'TextDecoder setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone crypto performance localStorage sessionStorage indexedDB '
  + 'WebSocket EventSource BroadcastChannel navigator location history atob btoa Intl').split(' '));
const REACT = /^(use[A-Z]\w*|use|createContext|memo|lazy|Fragment|Suspense|StrictMode|startTransition)$/;
// What only an element of the page has. `style`, `dataset` and a few more are plain words too: data on a screen needs another name for them.
const PAGE = new RegExp('^(' + ('(inner|outer)HTML|(inner|outer)Text|textContent|insertAdjacent\\w+|style|attributeStyleMap|cssText|classList|className|dataset|animate|createElement\\w*|appendChild|prepend|'
  + 'insertBefore|replaceWith|replaceChild\\w*|removeChild|cloneNode|attachShadow|shadowRoot|adoptedStyleSheets|querySelector\\w*|closest|getElement\\w+|(set|get|remove|toggle)Attribute\\w*|setHTML\\w*|'
  + 'ownerDocument|documentElement|defaultView|content(Window|Document)|parent(Node|Element)|childNodes|(first|last)(Element)?Child|(next|previous)(Element)?Sibling|currentTarget|srcElement|'
  + 'constructor|prototype|__proto__|\\$\\$typeof') + ')$');
const LOOK = /^(class|className|cls|style|css|sx|html|attrs|ref|dangerouslySetInnerHTML)$/;
const MARKUP = /<\/?[a-z][^<]*>|<[a-z][\w-]*\s+[\w-]+=|^\s*javascript:/i;
const CODE = /\.[cm]?[jt]sx?$/;
const ASIDE = /\.(test|spec)\.|\.d\.ts$/;
const TO_LIBRARY = ' A screen draws nothing of its own: use a part of the library, or add one there first.';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = f => path.relative(ROOT, f).split(path.sep).join('/');
const under = (f, dir) => rel(f) === dir || rel(f).startsWith(dir + '/');
const walk = f => (!fs.existsSync(f) ? [] : fs.statSync(f).isDirectory() ? fs.readdirSync(f).filter(n => n !== 'node_modules').flatMap(n => walk(path.join(f, n))) : [f]);
const read = f => fs.readFileSync(f, 'utf8');
const isModule = body => /(^|;)\s*(import|export)\b/m.test(body);

const HOMES = [LIBRARY].flat(), inLibrary = f => HOMES.some(h => under(f, h));
const library = HOMES.flatMap(h => walk(path.join(ROOT, h)));
const screens = SCREENS.flatMap(s => walk(path.join(ROOT, s))).filter(f => !inLibrary(f) && !NO_PAGE.test(rel(f)));
const closed = new Set(screens.filter(f => CODE.test(f) && !ASIDE.test(f)));
const faults = [];
const open = new Set();
const made = new Set(), used = [];   // components closed files export, and the ones imported as tags
const refused = new Set();
const say = (file, line, text) => { refused.add(`${rel(file)}:${line}`); faults.push(`${rel(file)}:${line}  ${text}`); };

// ── where an import leads: 'library', 'closed', 'open' (code nobody closed yet), or why it is refused ──
function leads(from, spec, at) {
  if (spec === 'react') return 'react';
  const alias = Object.keys(ALIASES).find(a => spec.startsWith(a));
  const base = alias ? path.join(ROOT, ALIASES[alias], spec.slice(alias.length)) : /^\.\.?(\/|$)/.test(spec) ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return `The package "${spec}".`;
  const bare = base.replace(/\.[cm]?jsx?$/, '');
  const file = [base, ...['.ts', '.tsx', '.js', '.jsx', '.mjs'].flatMap(x => [base + x, bare + x, path.join(base, `index${x}`)])].find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  if (!file) return `"${spec}" leads nowhere.`;
  if (file.endsWith('.json')) return 'closed';
  if (!CODE.test(file)) return `"${spec}" is not code.`;
  if (inLibrary(file)) return HOMES.some(h => /^index\.\w+$/.test(path.relative(path.join(ROOT, h), file))) ? 'library' : `The inside of the library, "${spec}".`;
  if (ASIDE.test(file)) return `A test, "${spec}", which nobody checks.`;
  if (at) at.file = file;
  if (closed.has(file)) return 'closed';
  open.add(rel(file));
  return 'open';
}

// ── the rule ──
// What a piece of code says, put together from its strings; `see` finds what a constant holds.
const text = (n, see) => (!n ? null : n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateLiteral' ? n.quasis.map((q, i) => q.value.cooked + (text(n.expressions[i], see) ?? '')).join('')
  : n.type === 'BinaryExpression' && n.operator === '+' ? (text(n.left, see) ?? '') + (text(n.right, see) ?? '') : n.type === 'Identifier' && see ? text(see(n)) : /^TS(As|Satisfies)Expression$/.test(n.type) ? text(n.expression, see) : null);
const rootOf = n => { while (n.type === 'MemberExpression' || n.type === 'CallExpression') n = n.object || n.callee; return n; };
const shared = new Map();   // names of scripts that share one scope -> the file that declares them

const rule = { create(context) {
  const file = context.physicalFilename, code = context.sourceCode;
  const no = (node, what) => context.report({ node, message: what + TO_LIBRARY });
  const find = (node, name) => { for (let s = code.getScope(node); s; s = s.upper) if (s.set.has(name)) return s.set.get(name); return null; };
  const see = id => { const d = (find(id, id.name) || { defs: [] }).defs[0]; return d && d.type === 'Variable' && d.parent.kind === 'const' && d.node.id.type === 'Identifier' ? d.node.init : null; };
  const nameOf = (key, computed) => (computed ? text(key, see) : key.name ?? text(key));
  const source = def => def.parent && def.parent.source && leads(file, def.parent.source.value);
  const fromLibrary = id => { if (id.type !== 'Identifier') return false; const v = find(id, id.name), d = v && v.defs[0]; return d ? d.type === 'ImportBinding' && source(d) === 'library' : id.name === 'kit'; };

  function imported(node) {
    if (!node.source) return;
    if (node.type === 'ImportExpression' && node.source.type !== 'Literal') return no(node, 'An import put together.');
    if (node.importKind === 'type' || node.exportKind === 'type') return;
    const to = leads(file, node.source.value), names = (node.specifiers || []).filter(s => s.importKind !== 'type' && s.exportKind !== 'type');
    if (!['react', 'library', 'closed', 'open'].includes(to)) return no(node, to);
    if (to === 'open' && /^Export/.test(node.type)) return no(node, 'Code that is not closed, handed on.');
    if (to === 'react' && !names.length) return no(node, 'React whole.');
    for (const s of names) {
      const name = s.imported ? s.imported.name ?? s.imported.value : s.local.name;
      if (to === 'react' && (!s.imported || !REACT.test(name))) no(s, `React's "${name}".`);
      if (to === 'library' && (name === 'part' || s.type === 'ImportNamespaceSpecifier')) no(s, 'The means of making a part.');
    }
  }

  // A function written here, or React's own wrapper round one.
  const isMade = def => !!def && (def.type === 'FunctionName' || (def.type === 'Variable' && def.parent.kind === 'const' && !!def.node.init && def.node.id.type === 'Identifier'
    && (/Function/.test(def.node.init.type) || (def.node.init.type === 'CallExpression' && def.node.init.callee.type === 'Identifier' && /^(createContext|memo|lazy)$/.test(def.node.init.callee.name)))));

  // A tag is a component of the library, or one put together in closed code.
  function tag(node) {
    const id = node.name;
    if (id.type !== 'JSXIdentifier' || /^[a-z]/.test(id.name)) return no(node, `The tag <${code.getText(id)}>.`);
    const v = find(node, id.name), def = v && v.defs[0], at = {};
    const to = def && def.type === 'ImportBinding' ? leads(file, def.parent.source.value, at) : null;
    if (to === 'closed') used.push({ file, line: node.loc.start.line, tag: id.name, from: `${at.file}#${def.node.type === 'ImportDefaultSpecifier' ? 'default' : def.node.imported?.name}` });
    else if (to ? to === 'open' : !isMade(def)) no(node, `<${id.name}>, which is not a component of the library.`);
  }

  // What is no page: `require` of the app's own file and `module` are the tests' alone, since the page has neither, and `var { a, b } =
  // typeof module !== 'undefined' ? require('./b.js') : window` looks its names up as if they stood here bare. OUTSIDE is the shell's.
  function tail(id, name) {
    if (name === 'module') return true;
    if (name === 'require') { const c = id.parent; return c.type === 'CallExpression' && c.callee === id && c.arguments.length === 1 && c.arguments[0].type === 'Literal' && (/^\.\.?\//.test(c.arguments[0].value) || [...RECKONS.values()].includes(c.arguments[0].value)); }
    if (RECKONS.has(name)) return true;
    if (name !== 'window') return false;
    if (id.parent.type === 'MemberExpression' && id.parent.object === id && !id.parent.computed && OUTSIDE.has(id.parent.property.name)) return true;
    const pull = id.parent, d = pull.parent;
    if (pull.type !== 'ConditionalExpression' || pull.alternate !== id || d.type !== 'VariableDeclarator' || d.id.type !== 'ObjectPattern' || d.parent.parent.type !== 'Program') return false;
    for (const p of d.id.properties) {
      const k = p.type === 'Property' && !p.computed && (p.key.name ?? p.key.value), home = shared.get(k);
      if (!k || !home || p.value.type !== 'Identifier' || p.value.name !== k) no(p, `"${k || '...'}", taken off the window.`);
      else if (inLibrary(home)) no(p, `"${k}", the inside of the library.`);
    }
    return true;
  }

  const markup = (node, value) => { if (typeof value === 'string' && MARKUP.test(value)) no(node, 'Markup.'); };
  const member = (node, name) => { if (name && PAGE.test(name)) no(node, `"${name}", a name of the page's own elements. A field of data needs another name.`); };
  // A name of an element in words, wherever they go next: only one that is no plain word.
  const named = (node, value) => { if (typeof value === 'string' && /[a-z][A-Z]|__|\$\$/.test(value)) member(node, value); };
  const patched = (node, left) => { if (left.type === 'MemberExpression' && fromLibrary(rootOf(left))) no(node, 'The library changed from a screen.'); };
  return {
    Program(node) {
      const all = code.scopeManager.globalScope;
      const refs = new Set([...all.through, ...all.variables.filter(v => !v.defs.length).flatMap(v => v.references)]);
      for (const r of refs) {
        const { name } = r.identifier;
        if (tail(r.identifier, name)) continue;
        if (r.isValueReference === false || /^JSX/.test(r.identifier.type)) continue;
        if (r.resolved && !/^(eval|Function|globalThis|Reflect)$/.test(name)) continue;   // the language's own
        const home = shared.get(name);
        if (BROWSER.has(name) || (home && !inLibrary(home)) || (home && name === 'kit')) { if (home && !closed.has(home) && name !== 'kit') open.add(rel(home)); continue; }
        no(r.identifier, home ? `"${name}", the inside of the library.` : `"${name}".`);
      }
      for (const c of code.getAllComments()) if (/@ts-(ignore|nocheck|expect-error)|@jsx/.test(c.value)) no(c, 'A comment that lifts a check.');
    },
    ImportDeclaration: imported, ImportExpression: imported, ExportNamedDeclaration(node) {
      imported(node);
      const top = name => isMade((find(node, name) || { defs: [] }).defs[0]);
      if (node.declaration) for (const v of code.getDeclaredVariables(node.declaration).concat((node.declaration.declarations || []).flatMap(d => code.getDeclaredVariables(d)))) { if (top(v.name)) made.add(`${file}#${v.name}`); }
      if (!node.source) for (const x of node.specifiers) if (top(x.local.name)) made.add(`${file}#${x.exported.name}`);
    },
    ExportDefaultDeclaration({ declaration: d }) { if (/Function/.test(d.type) || (d.type === 'Identifier' && isMade((find(d, d.name) || { defs: [] }).defs[0]))) made.add(`${file}#default`); },
    ExportAllDeclaration: imported,
    JSXOpeningElement: tag,
    JSXClosingElement(node) { if (/^[a-z]/.test(node.name.name)) refused.add(`${rel(file)}:${node.loc.start.line}`); },   // told at its opening
    JSXAttribute(node) { if (LOOK.test(node.name.name)) no(node, `A look of its own, "${node.name.name}".`); },
    JSXSpreadAttribute(node) { no(node, 'Properties nobody can read, "{...}".'); },
    Literal(node) { markup(node, node.value); named(node, node.value); },
    TemplateLiteral(node) { markup(node, text(node)); named(node, text(node, see)); },
    BinaryExpression(node) { if (node.parent.type !== 'BinaryExpression') { if (node.left.type !== 'Literal') markup(node, text(node)); named(node, text(node, see)); } },
    MemberExpression(node) { member(node, nameOf(node.property, node.computed)); },
    'ObjectPattern > Property'(node) { member(node, nameOf(node.key, node.computed)); },
    'ObjectExpression > Property'(node) {
      const name = nameOf(node.key, node.computed), call = code.getAncestors(node).findLast(a => a.type === 'CallExpression');
      if (name && LOOK.test(name) && call && fromLibrary(rootOf(call))) no(node, `A look of its own, "${name}".`);
      else member(node, name);
    },
    CallExpression({ callee, arguments: args }) {
      const [first] = args, name = callee.type === 'MemberExpression' && nameOf(callee.property, callee.computed);
      // What puts something on the page or takes it off. A form's data and an address have an `append` too.
      const data = name === 'append' && callee.object.type === 'Identifier' && see(callee.object);
      if (/^(before|after|append)$/.test(name) ? !(data && data.type === 'NewExpression' && /^(FormData|URLSearchParams|Headers)$/.test(data.callee.name)) : name === 'remove' && !args.length) no(callee.property, `"${name}()", which changes the page.`);
      // A plain word handed to Object.defineProperty and its like as a name.
      if (callee.type === 'MemberExpression' && callee.object.name === 'Object') for (const a of args) { const said = text(a, see); if (said && !/[a-z][A-Z]|__|\$\$/.test(said)) member(a, said); }
      if (!/^set(Timeout|Interval)$/.test(callee.name) || !first || /Function/.test(first.type)) return;
      const def = first.type === 'Identifier' && (find(first, first.name) || { defs: [] }).defs[0];
      if (!def || !(isMade(def) || def.type === 'Parameter')) no(first, 'A timer that is not given a function: it runs words as code. Write () => ... .');
    },
    AssignmentExpression(node) {
      patched(node, node.left);
      if (node.left.type === 'MemberExpression' && nameOf(node.left.property, node.left.computed) === 'hidden') no(node, '"hidden" set, which takes an element off the page. A field of data needs another name.');
    },
    TSAnyKeyword(node) { no(node, 'The type "any", which switches the checks off.'); },
    TSAsExpression(node) { if (node.expression.type === 'TSAsExpression' || node.typeAnnotation.type === 'TSNeverKeyword') no(node, 'A type forced on a value.'); },
    ':matches(VariableDeclaration, FunctionDeclaration, ClassDeclaration, TSDeclareFunction, TSModuleDeclaration)[declare=true]'(node) { no(node, 'A name declared, not made.'); },
  };
} };

// ── the runs ──
const typed = [...closed].some(f => /\.tsx?$/.test(f));
const parser = typed ? createRequire(import.meta.url)('@typescript-eslint/parser') : undefined;
const linter = new Linter({ cwd: ROOT, configType: 'flat' });
const lint = (file, body, create) => linter.verify(body, [{
  files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
  languageOptions: { ...(parser && { parser }), ecmaVersion: 'latest', sourceType: isModule(body) ? 'module' : 'script', parserOptions: { ecmaFeatures: { jsx: !/\.[cm]?ts$/.test(file) } } },
  linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
  plugins: { closed: { rules: { screen: { create } } } },
  rules: { 'closed/screen': 'error' },
}], { filename: file });

// Scripts that share one scope: who declares which name.
const tops = [...new Set([...HOMES, ...SCREENS].map(p => p.split('/')[0]))];
for (const file of tops.flatMap(t => walk(path.join(ROOT, t))).filter(f => /\.js$/.test(f) && !ASIDE.test(f) && !NO_PAGE.test(rel(f)))) {
  const body = read(file);
  if (!isModule(body)) lint(file, body, c => ({ Program() { for (const v of c.sourceCode.scopeManager.globalScope.variables) if (v.defs.length) shared.set(v.name, file); } }));
}
for (const file of closed) for (const m of lint(file, read(file), rule.create)) if (m.ruleId || m.fatal) say(file, m.line, m.message);
for (const u of used) if (!made.has(u.from)) say(u.file, u.line, `<${u.tag}>, which is not a component made in the file it comes from.${TO_LIBRARY}`);

// Style sheets and pages: a sheet lives in the library, a page holds an empty place and the scripts.
for (const file of screens) {
  if (/\.(css|s[ac]ss|less)$/.test(file)) say(file, 1, 'A style sheet outside the library.' + TO_LIBRARY);
  if (!/\.html?$/.test(file)) continue;
  const page = read(file).replace(/<!--[\s\S]*?-->/g, '');
  const body = (page.match(/<body[\s\S]*<\/body>/i) || [''])[0].replace(/<body>|<\/body>|<script\b[^>]*\bsrc=[^>]*><\/script>|<(div|main) id="[\w-]+"><\/\1>/gi, '');
  const sheets = [...page.matchAll(/<link\b[^>]*stylesheet[^>]*>/gi)].filter(([l]) => !HOMES.some(h => l.includes(h + '/')));
  if (/<\w/.test(body) || /<style\b/i.test(page) || sheets.length || /<script(?![^>]*\bsrc=)|src="(https?:)?\/\//i.test(page)) say(file, 1, 'A page that holds more than an empty place, the library\'s sheets and the app\'s scripts.' + TO_LIBRARY);
}

// The library itself: its colours and sizes come from values.css.
const VALUE = /#[0-9a-f]{3,8}\b|\b(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(|\b\d*\.?\d+(px|rem|pt)\b|\b(color|background|border|fill|stroke|shadow)[\w-]*\s*:[^;{}]*\b(white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink)\b/i;
for (const file of library.filter(f => /\.([cm]?[jt]sx?|css)$/.test(f) && path.basename(f) !== 'values.css' && !ASIDE.test(f))) {
  read(file).replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, c => c.replace(/[^\n]/g, ' ')).split('\n').forEach((l, i) => { const v = l.match(VALUE); if (v) say(file, i + 1, `"${v[0].trim()}": a colour or a size is a value of values.css.`); });
}

// The library knows nothing of the app: it reads the browser, itself, what it is handed and pure reckoning. Pure is a file with no fault of its
// own that keeps nothing, stores nothing and reads only files like it.
const refsOf = new Map(), keeps = new Set();
const STORES = /^(localStorage|sessionStorage|indexedDB|fetch|navigator|location|history|WebSocket|BroadcastChannel)$/;
for (const file of [...closed, ...library].filter(f => /\.js$/.test(f) && !isModule(read(f)))) {
  const names = [];
  refsOf.set(file, names);
  lint(file, read(file), c => ({ Program(node) {
    const all = c.sourceCode.scopeManager.globalScope;
    for (const v of all.variables) for (const d of v.defs) {
      const init = d.node.init, pulled = init && init.type === 'ConditionalExpression' && /^typeof module/.test(c.sourceCode.getText(init.test));
      if (pulled) names.push([v.name, d.node.loc.start.line]);
      else if (d.type === 'Variable' && (d.parent.kind !== 'const' || (init && init.type === 'NewExpression'))) keeps.add(file);
    }
    for (const r of [...all.through, ...all.variables.filter(v => !v.defs.length).flatMap(v => v.references)]) {
      if (STORES.test(r.identifier.name)) keeps.add(file);
      names.push([r.identifier.name, r.identifier.loc.start.line]);
    }
  } }));
}
const faulty = new Set([...refused].map(x => x.replace(/:\d+$/, '')));
const pure = new Map();
function isPure(file) {
  if (pure.has(file)) return pure.get(file);
  pure.set(file, true);   // a ring of pure files is pure
  const ok = !inLibrary(file) && refsOf.has(file) && !keeps.has(file) && !faulty.has(rel(file)) && refsOf.get(file).every(([n]) => { const h = shared.get(n); return !h || h === file || isPure(h); });
  pure.set(file, ok);
  return ok;
}
for (const file of library) for (const [name, line] of refsOf.get(file) || []) {
  const home = shared.get(name);
  if (home && !inLibrary(home) && !isPure(home)) say(file, line, `"${name}", of ${rel(home)}: the library knows nothing of the app. Hand it what it needs.`);
  if (/^(localStorage|sessionStorage|indexedDB)$/.test(name)) say(file, line, `"${name}": the library stores nothing.`);
}
// One name, one part: a second one given to `kit` under the same name would take the first one's place without a word.
const parts = new Map();
for (const file of library.filter(f => /\.js$/.test(f))) lint(file, read(file), () => {
  const give = (key, node) => { const name = key.name ?? key.value, at = `${rel(file)}:${node.loc.start.line}`; if (parts.has(name)) say(file, node.loc.start.line, `kit.${name}, which ${parts.get(name)} has made already.`); else parts.set(name, at); };
  const all = o => { if (o && o.type === 'ObjectExpression') for (const p of o.properties) if (p.key) give(p.key, p); };
  return {
    'Program > VariableDeclaration > VariableDeclarator[id.name="kit"]'(n) { all(n.init); },
    'Program > ExpressionStatement > AssignmentExpression[left.object.name="kit"]'(n) { give(n.left.property, n); },
    'Program > ExpressionStatement > CallExpression[callee.object.name="Object"][callee.property.name="assign"][arguments.0.name="kit"]'(n) { n.arguments.slice(1).forEach(all); },
  };
});
// A role, not a screen: a sheet of the library names no id.
for (const file of library.filter(f => /\.css$/.test(f))) read(file).replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')).replace(/\{[^{}]*\}/g, c => c.replace(/[^\n]/g, ' ')).split('\n').forEach((l, i) => { const m = l.match(/#[a-z][\w-]*/i); if (m) say(file, i + 1, `"${m[0]}": an id is a screen's name, and a part of the library has a role.`); });

if (typed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'closed-screens-')), config = path.join(dir, 'tsconfig.json'), own = path.join(ROOT, 'tsconfig.json');
  fs.writeFileSync(config, JSON.stringify({
    ...(fs.existsSync(own) && { extends: own }),
    compilerOptions: {
      ...(!fs.existsSync(own) && { strict: true, target: 'esnext', module: 'esnext', moduleResolution: 'bundler', allowImportingTsExtensions: true, resolveJsonModule: true }),
      noEmit: true, composite: false, incremental: false, skipLibCheck: true, types: [], lib: ['ESNext', 'WebWorker'], jsx: 'react-jsx', jsxImportSource: path.join(ROOT, 'closed-screens').split(path.sep).join('/'),
    },
    include: [], files: screens.filter(f => /\.tsx?$/.test(f) && !/\.(test|spec)\./.test(f)),
  }));
  const at = createRequire(import.meta.url).resolve('typescript/package.json'), tsc = path.join(path.dirname(at), Object.values(JSON.parse(read(at)).bin)[0]);
  const known = new Set(refused);   // a line the rule refused already is not told twice
  const run = spawnSync(process.execPath, [tsc, '-p', config, '--pretty', 'false'], { cwd: ROOT, encoding: 'utf8' });
  for (const line of (run.stdout + run.stderr).split('\n')) {
    const m = line.match(/^(.+?)\((\d+),\d+\): error (TS\d+: .+)$/);
    if (m ? closed.has(path.resolve(ROOT, m[1])) : /^error|^\S*Error:/.test(line)) {
      if (!m) faults.push(line);
      else if (!known.has(`${rel(path.resolve(ROOT, m[1]))}:${m[2]}`)) say(path.resolve(ROOT, m[1]), m[2], m[3]);
    }
  }
  fs.rmSync(dir, { recursive: true });
}

if (!closed.size || !library.length) faults.push(`Nothing to read: ${closed.size} screens, ${library.length} files of the library. Set LIBRARY and SCREENS.`);
if (faults.length) console.error(faults.join('\n'));
if (open.size) console.log(`Not closed yet, reached from the screens: ${[...open].sort().join(', ')}`);
console.log(`closed screens: ${closed.size} files of screens and ${library.length} of the library read, ${faults.length} refused`);
process.exitCode = faults.length ? 1 : 0;
