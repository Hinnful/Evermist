#!/usr/bin/env node
// Closed screens. A screen is put together from the library and has nothing to draw with: no page, no markup, no class, no style, no
// package. This check refuses the rest. It runs ESLint with its own rule alone, so neither a comment nor the project's lint settings lift
// it; a TypeScript project is also type-checked with a JSX that knows no HTML tag and a browser that has no page.
//   node closed-screens/check.mjs
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Linter } from 'eslint';

// This file is the core's, the same in every project; what a project sets stands in settings.json beside it:
//   library    the one place that draws, 'src/library'. Screens reach it through its index file alone, or, where scripts share one scope,
//              by `kit`. A library that still lies in several places is a list of them.
//   screens    what is closed: the whole app but the library. A project on its way here lists what has moved, and the list only grows.
//   values     the file of colours and sizes, 'src/library/values.css'.
//   aliases    short names of folders in imports, { "@/": "src/" }.
// Three technical lists name what the ban cannot look into. An entry says "looked at, and it draws nothing": whoever writes it, Claude as a rule,
// has checked that. A package that draws an interface belongs in none of them: the library draws, and a project that cannot do without such a
// package asks the owner. The lists are printed at every run.
//   outside    what the shell round the page hands it: ["shell"] for `shell.open()` or `window.shell.open()`.
//   reckons    a package that only reckons, by the name its script gives it on the page: { "clipAreas": "clip-areas" }.
//   noPage     a file that runs in a process of its own, with no page to draw on: ["src/reader.worker.js"].
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const given = JSON.parse(fs.readFileSync(path.join(HERE, 'settings.json'), 'utf8'));
const { library: LIBRARY, screens: SCREENS, values: VALUES, aliases: ALIASES = {}, outside: OUTSIDE = [], reckons: RECKONS = {}, noPage: NO_PAGE = [] } = given;
const PACKAGES = Object.values(RECKONS);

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

const rel = f => path.relative(ROOT, f).split(path.sep).join('/');
const under = (f, dir) => rel(f) === dir || rel(f).startsWith(dir + '/');
const walk = f => (!fs.existsSync(f) ? [] : fs.statSync(f).isDirectory() ? fs.readdirSync(f).filter(n => n !== 'node_modules').flatMap(n => walk(path.join(f, n))) : [f]);
const read = f => fs.readFileSync(f, 'utf8');
const isModule = body => /(^|;)\s*(import|export)\b/m.test(body);

const HOMES = [LIBRARY].flat(), inLibrary = f => HOMES.some(h => under(f, h));
const library = HOMES.flatMap(h => walk(path.join(ROOT, h)));
const screens = SCREENS.flatMap(s => walk(path.join(ROOT, s))).filter(f => !inLibrary(f) && !NO_PAGE.includes(rel(f)));
// Scripts a page loads by a plain <script src>. There is no `module` and no `require` on a page, so in these the two are for the tests, which load
// the file in Node. In a file no page loads so, a packer may give it both, and they are refused as anything else.
const loads = (page, plain) => [...read(page).replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b([^>]*)>/gi)].filter(([, a]) => !plain || !/\btype\s*=\s*["']?module/i.test(a))
  .map(([, a]) => a.match(/\bsrc\s*=\s*["']?([^"'\s>?#]+)/i)).filter(m => m && !/^(\w+:)?\/\//.test(m[1])).map(([, src]) => path.resolve(src[0] === '/' ? ROOT + src : path.join(path.dirname(page), src)));
const BY_PAGE = new Set(screens.filter(f => /\.html?$/.test(f)).flatMap(f => loads(f, true)));
const closed = new Set(screens.filter(f => CODE.test(f) && !ASIDE.test(f)));
const faults = [];
const open = new Set();
const made = new Set(), used = [];   // components closed files export, and the ones imported as tags
const refused = new Set();
const say = (file, line, text) => { refused.add(`${rel(file)}:${line}`); faults.push(`${rel(file)}:${line}  ${text}`); };

// ── where an import leads: the file; '' for a file that is not there; null for a package ──
function locate(from, spec) {
  const alias = Object.keys(ALIASES).find(a => spec.startsWith(a));
  const base = alias ? path.join(ROOT, ALIASES[alias], spec.slice(alias.length)) : /^\.\.?(\/|$)/.test(spec) ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  const bare = base.replace(/\.[cm]?jsx?$/, '');
  return [base, ...['.ts', '.tsx', '.js', '.jsx', '.mjs'].flatMap(x => [base + x, bare + x, path.join(base, `index${x}`)])].find(f => fs.existsSync(f) && fs.statSync(f).isFile()) || '';
}
// 'react', 'reckons', 'library', 'closed', 'open' (code nobody closed yet), or why it is refused.
function leads(from, spec) {
  if (spec === 'react') return 'react';
  const file = locate(from, spec);
  if (file === null) return PACKAGES.includes(spec) ? 'reckons' : `The package "${spec}".`;
  if (!file) return `"${spec}" leads nowhere.`;
  if (file.endsWith('.json')) return 'closed';
  if (!CODE.test(file)) return `"${spec}" is not code.`;
  if (inLibrary(file)) return HOMES.some(h => /^index\.\w+$/.test(path.relative(path.join(ROOT, h), file))) ? 'library' : `The inside of the library, "${spec}".`;
  if (ASIDE.test(file)) return `A test, "${spec}", which nobody checks.`;
  if (NO_PAGE.includes(rel(file))) return `"${spec}", which was said to run with no page.`;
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
// `var { a, b } = typeof module !== 'undefined' ? require('./b.js') : window` at the top of such a script makes nothing: on the page `a` and
// `b` are the names another script has declared, and here they are looked up as if they stood bare.
const pulls = (d, code, file) => BY_PAGE.has(file) && d.type === 'VariableDeclarator' && d.id.type === 'ObjectPattern' && d.parent.kind === 'var' && d.parent.parent.type === 'Program' && !isModule(code.text)
  && !!d.init && d.init.type === 'ConditionalExpression' && /^typeof module\b/.test(code.getText(d.init.test)) && d.init.alternate.type === 'Identifier' && d.init.alternate.name === 'window';

const rule = { create(context) {
  const file = context.physicalFilename, code = context.sourceCode;
  const no = (node, what) => context.report({ node, message: what + TO_LIBRARY });
  const find = (node, name) => { for (let s = code.getScope(node); s; s = s.upper) if (s.set.has(name)) return s.set.get(name); return null; };
  const see = id => { const d = (find(id, id.name) || { defs: [] }).defs[0]; return d && d.type === 'Variable' && d.parent.kind === 'const' && d.node.id.type === 'Identifier' ? d.node.init : null; };
  const nameOf = (key, computed) => (computed ? text(key, see) : key.name ?? text(key));
  const source = def => def.parent && def.parent.source && leads(file, def.parent.source.value);
  const fromLibrary = id => { if (id.type !== 'Identifier') return false; const v = find(id, id.name), d = v && v.defs[0]; return d ? d.type === 'ImportBinding' && source(d) === 'library' : id.name === 'kit'; };

  // What only Node has: `module` to ask for it and to export by, `require` of a file of the app or of a package that reckons, by its name in
  // words. The page has neither, so nothing behind them draws there. And the window, when names are pulled off it.
  function forNode(id) {
    const { name, parent: up } = id;
    if (!BY_PAGE.has(file) || isModule(code.text)) return false;
    if (name === 'module') return up.operator === 'typeof' || (up.type === 'MemberExpression' && up.object === id && !up.computed && up.property.name === 'exports');
    if (name === 'require') {
      const spec = up.type === 'CallExpression' && up.callee === id && up.arguments.length === 1 && text(up.arguments[0]), to = spec && locate(file, spec);
      return PACKAGES.includes(spec) || (!!to && /\.(json|[cm]?js)$/.test(to) && !ASIDE.test(to));
    }
    if (name !== 'window' || !pulls(up.parent, code, file) || up.alternate !== id) return false;
    for (const p of up.parent.id.properties) {
      const k = p.type === 'Property' && !p.computed && p.value.type === 'Identifier' && p.value.name === p.key.name && p.key.name, home = shared.get(k);
      if (!home) no(p, `"${k || code.getText(p)}", taken off the window.`);
      else if (inLibrary(home)) no(p, `"${k}", the inside of the library.`);
      else if (!closed.has(home)) open.add(rel(home));
    }
    return true;
  }

  function imported(node) {
    if (!node.source) return;
    if (node.type === 'ImportExpression' && node.source.type !== 'Literal') return no(node, 'An import put together.');
    if (node.importKind === 'type' || node.exportKind === 'type') return;
    const to = leads(file, node.source.value), names = (node.specifiers || []).filter(s => s.importKind !== 'type' && s.exportKind !== 'type');
    if (!['react', 'reckons', 'library', 'closed', 'open'].includes(to)) return no(node, to);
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
    const v = find(node, id.name), def = v && v.defs[0];
    const to = def && def.type === 'ImportBinding' ? leads(file, def.parent.source.value) : null;
    if (to === 'closed') used.push({ file, line: node.loc.start.line, tag: id.name, from: `${locate(file, def.parent.source.value)}#${def.node.type === 'ImportDefaultSpecifier' ? 'default' : def.node.imported?.name}` });
    else if (to ? to === 'open' || to === 'reckons' : !isMade(def)) no(node, `<${id.name}>, which is not a component of the library.`);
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
        if (r.isValueReference === false || /^JSX/.test(r.identifier.type)) continue;
        if (r.resolved && !/^(eval|Function|globalThis|Reflect)$/.test(name)) continue;   // the language's own
        const up = r.identifier.parent, home = shared.get(name);
        if (OUTSIDE.includes(name) || Object.hasOwn(RECKONS, name) || forNode(r.identifier) || (name === 'window' && up.type === 'MemberExpression' && up.object === r.identifier && OUTSIDE.includes(nameOf(up.property, up.computed)))) continue;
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
for (const file of tops.flatMap(t => walk(path.join(ROOT, t))).filter(f => /\.js$/.test(f) && !ASIDE.test(f) && !NO_PAGE.includes(rel(f)))) {
  const body = read(file);
  if (!isModule(body)) lint(file, body, c => ({ Program() { for (const v of c.sourceCode.scopeManager.globalScope.variables) if (v.defs.length && !pulls(v.defs[0].node, c.sourceCode, file)) {
    if (inLibrary(file) && shared.has(v.name) && inLibrary(shared.get(v.name))) say(file, v.defs[0].node.loc.start.line, `"${v.name}", which ${rel(shared.get(v.name))} has made already: the later one takes its place without a word.`);
    shared.set(v.name, file);
  } } }));
}
for (const file of closed) for (const m of lint(file, read(file), rule.create)) if (m.ruleId || m.fatal) say(file, m.line, m.message);
for (const u of used) if (!made.has(u.from)) say(u.file, u.line, `<${u.tag}>, which is not a component made in the file it comes from.${TO_LIBRARY}`);

// Style sheets and pages: a sheet lives in the library, a page holds an empty place and the scripts.
for (const file of screens) {
  if (/\.(css|s[ac]ss|less)$/.test(file)) say(file, 1, 'A style sheet outside the library.' + TO_LIBRARY);
  if (!/\.html?$/.test(file)) continue;
  const page = read(file).replace(/<!--[\s\S]*?-->/g, '');
  const body = (page.match(/<body[\s\S]*<\/body>/i) || [''])[0].replace(/<body>|<\/body>|<script\b[^>]*\bsrc=[^>]*><\/script>|<(div|main) id="[\w-]+"><\/\1>/gi, '');
  const away = loads(file).some(f => NO_PAGE.includes(rel(f)));
  const sheets = [...page.matchAll(/<link\b[^>]*stylesheet[^>]*>/gi)].filter(([l]) => !HOMES.some(h => l.includes(h + '/')));
  if (/<\w/.test(body) || /<style\b/i.test(page) || sheets.length || away || /<script(?![^>]*\bsrc=)|src="(https?:)?\/\//i.test(page)) say(file, 1, 'A page that holds more than an empty place, the library\'s sheets and the app\'s scripts.' + TO_LIBRARY);
}

// The library itself. It knows nothing of the app: it reads itself, the browser, what it is handed, and code that only reckons.
const STORE = /^(localStorage|sessionStorage|indexedDB)$/, WORLD = /^(localStorage|sessionStorage|indexedDB|fetch|navigator|location|history|WebSocket|EventSource|BroadcastChannel|set(Timeout|Interval))$/;
const facts = new Map(), wrote = new Set();   // file -> what it needs, keeps and exports; what is written to after it is made
const topOf = n => { while (n && n.type === 'MemberExpression') n = n.object; return n; };
for (const file of [...closed, ...library.filter(f => CODE.test(f) && !ASIDE.test(f))]) {
  const f = { needs: [], made: [], names: new Map(), stars: [], keeps: false };
  facts.set(file, f);
  lint(file, read(file), c => {
    const code = c.sourceCode, line = n => n.loc.start.line;
    const need = n => { if (n.source && n.source.type === 'Literal') { const to = locate(file, n.source.value); if (to) f.needs.push({ what: n.source.value, line: line(n), home: to }); else if (n.source.value === 'react' && n.importKind !== 'type') f.keeps = true; } };
    const write = n => {
      const id = topOf(n);
      if (!id || id.type !== 'Identifier') return;
      let v = null;
      for (let s = code.getScope(id); s && !v; s = s.upper) v = s.set.get(id.name);
      const d = v && v.defs[0];
      if (d && d.type === 'ImportBinding') wrote.add(`${locate(file, d.parent.source.value)}#${d.node.imported?.name}`);
      else if (d && !pulls(d.node, code, file) ? /^(global|module)$/.test(v.scope.type) : shared.has(id.name)) wrote.add(`${d && !pulls(d.node, code, file) ? file : shared.get(id.name)}#${id.name}`);
    };
    return {
      Program() {
        const all = code.scopeManager.globalScope, top = all.childScopes.find(s => s.type === 'module') || all;
        for (const v of top.variables) for (const d of v.defs) if (pulls(d.node, code, file)) f.needs.push({ what: v.name, line: line(d.node), home: shared.get(v.name) }); else if (d.type === 'Variable') { f.made.push(v.name); if (d.parent.kind !== 'const' || (d.node.init && d.node.init.type === 'NewExpression')) f.keeps = true; }
        for (const { identifier: id } of new Set([...all.through, ...all.variables.filter(v => !v.defs.length).flatMap(v => v.references)])) {
          if (WORLD.test(id.name)) f.keeps = true;
          f.needs.push({ what: id.name, line: line(id), home: shared.get(id.name) });
        }
      },
      ImportDeclaration: need, ImportExpression: need,
      ExportAllDeclaration(n) { need(n); if (!n.exported) f.stars.push({ to: locate(file, n.source.value), line: line(n) }); },
      ExportNamedDeclaration(n) {
        need(n);
        const d = n.declaration;
        for (const v of d ? [...code.getDeclaredVariables(d), ...(d.declarations || []).flatMap(x => code.getDeclaredVariables(x))] : []) f.names.set(v.name, line(n));
        for (const x of n.specifiers) f.names.set(x.exported.name, line(x));
      },
      JSXOpeningElement() { f.keeps = true; }, JSXOpeningFragment() { f.keeps = true; },
      AssignmentExpression(n) { write(n.left); }, UpdateExpression(n) { write(n.argument); }, 'UnaryExpression[operator="delete"]'(n) { write(n.argument); },
      CallExpression({ callee, arguments: [first] }) {
        if (callee.type !== 'MemberExpression') return;
        if (/^(push|pop|shift|unshift|splice|sort|reverse|fill)$/.test(callee.property.name)) write(callee.object);
        if (callee.object.name === 'Object' && /^(assign|define)/.test(callee.property.name)) write(first);
      },
      MemberExpression(n) { if (inLibrary(file) && !n.computed && STORE.test(n.property.name)) say(file, line(n), `"${n.property.name}": the library stores nothing.`); },
    };
  });
}
// Code that only reckons: closed, without a fault, it draws nothing, keeps nothing, asks nobody, and needs only code like it.
const faulty = new Set([...refused].map(x => x.replace(/:\d+$/, ''))), pure = new Map(), old = new Set();
function isPure(file) {
  if (pure.has(file)) return pure.get(file);
  pure.set(file, true);   // a ring of such files is one too
  const f = facts.get(file);
  const ok = file.endsWith('.json') || /\.d\.ts$/.test(file) || (!!f && !inLibrary(file) && !f.keeps && !faulty.has(rel(file)) && !f.made.some(n => wrote.has(`${file}#${n}`)) && f.needs.every(n => !n.home || n.home === file || isPure(n.home)));
  pure.set(file, ok);
  return ok;
}
for (const file of library) for (const { what, line, home } of (facts.get(file) || { needs: [] }).needs) {
  if (STORE.test(what)) say(file, line, `"${what}": the library stores nothing.`);
  if (!home || inLibrary(home) || isPure(home)) continue;
  if (CODE.test(home) && !closed.has(home) && !NO_PAGE.includes(rel(home)) && !ASIDE.test(home)) old.add(rel(home));
  else say(file, line, `"${what}", of ${rel(home)}: the library knows nothing of the app. Hand it what it needs.`);
}

// One name, one part: a second one under a taken name takes the first one's place without a word.
const parts = new Map();
const give = (file, line, name, whole) => { if (parts.has(name)) say(file, line, `${whole}, which ${parts.get(name)} has made already. One name, one part.`); else parts.set(name, `${rel(file)}:${line}`); };
for (const file of library.filter(f => facts.has(f))) lint(file, read(file), () => {
  const all = o => {
    if (o && o.type === 'CallExpression' && o.callee.type === 'MemberExpression' && o.callee.object.name === 'Object') o = o.arguments[0];
    if (!o || o.type !== 'ObjectExpression') return;
    for (const p of o.properties) if (p.key) give(file, p.loc.start.line, p.key.name ?? p.key.value, `kit.${p.key.name ?? p.key.value}`); else say(file, p.loc.start.line, 'Parts given to `kit` in a heap, "...": nobody sees one take the place of another. Name each.');
  };
  const made = n => { if (n.id.name === 'kit') all(n.init); };
  return {
    'Program > VariableDeclaration > VariableDeclarator': made, 'Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator': made,
    'Program > ExpressionStatement > AssignmentExpression[left.object.name="kit"]'(n) { const name = n.left.property.name ?? n.left.property.value; give(file, n.loc.start.line, name, `kit.${name}`); },
    'Program > ExpressionStatement > CallExpression[callee.object.name="Object"][callee.property.name="assign"][arguments.0.name="kit"]'(n) { n.arguments.slice(1).forEach(all); },
  };
});
for (const index of library.filter(f => HOMES.some(h => /^index\.\w+$/.test(path.relative(path.join(ROOT, h), f))) && facts.has(f))) {
  const from = new Map();
  const take = (file, line, seen) => {
    if (seen.has(file) || !facts.has(file)) return;
    seen.add(file);
    for (const [name, at] of facts.get(file).names) if (from.has(name) && from.get(name) !== file) say(index, line || at, `"${name}" of ${rel(file)}, which ${rel(from.get(name))} has made already. One name, one part.`); else from.set(name, file);
    for (const s of facts.get(file).stars) take(s.to, line || s.line, seen);
  };
  take(index, 0, new Set());
}

// A sheet names a role by a class. An id is one place on one screen.
for (const file of library.filter(f => /\.(css|s[ac]ss|less)$/.test(f))) {
  const sheet = read(file).replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '));
  for (const m of sheet.matchAll(/([^{};]+)\{/g)) for (const id of m[1].matchAll(/#[a-z_][\w-]*|\[id\b[^\]]*\]/gi)) say(file, sheet.slice(0, m.index + id.index).split('\n').length, `"${id[0]}": an id is a place on a screen, and a part of the library has a role. Name it by a class.`);
}

// Its colours and sizes come from the file of values.
const VALUE = /#[0-9a-f]{3,8}\b|\b(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(|\b\d*\.?\d+(px|rem|pt)\b|\b(color|background|border|fill|stroke|shadow)[\w-]*\s*:[^;{}]*\b(white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink)\b/i;
for (const file of library.filter(f => /\.([cm]?[jt]sx?|css)$/.test(f) && rel(f) !== VALUES && !ASIDE.test(f))) {
  read(file).replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, c => c.replace(/[^\n]/g, ' ')).split('\n').forEach((l, i) => { const v = l.match(VALUE); if (v) say(file, i + 1, `"${v[0].trim()}": a colour or a size is a value of ${VALUES}.`); });
}

if (typed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'closed-screens-')), config = path.join(dir, 'tsconfig.json'), own = path.join(ROOT, 'tsconfig.json');
  fs.writeFileSync(config, JSON.stringify({
    ...(fs.existsSync(own) && { extends: own }),
    compilerOptions: {
      ...(!fs.existsSync(own) && { strict: true, target: 'esnext', module: 'esnext', moduleResolution: 'bundler', allowImportingTsExtensions: true, resolveJsonModule: true }),
      noEmit: true, composite: false, incremental: false, skipLibCheck: true, types: [], lib: ['ESNext', 'WebWorker'], jsx: 'react-jsx', jsxImportSource: HERE.split(path.sep).join('/'),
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

if (!closed.size || !library.length) faults.push(`Nothing to read: ${closed.size} screens, ${library.length} files of the library. Set "library" and "screens" in closed-screens/settings.json.`);
const KNOWN = ['technology', 'library', 'screens', 'values', 'aliases', 'outside', 'reckons', 'noPage', 'nodeTests', 'contrast', 'action', 'moving'];
for (const k of Object.keys(given)) if (!KNOWN.includes(k)) faults.push(`settings.json sets "${k}", which the core does not know: ${KNOWN.join(', ')}.`);
if (!fs.existsSync(path.join(ROOT, VALUES || '-'))) faults.push(`"values" of settings.json names ${VALUES}, which is not there.`);
// The core's own files are the ones it came with. A shared repository may keep the rules out of it.
const core = JSON.parse(read(path.join(HERE, 'core.json')));
for (const [f, sum] of Object.entries(core.files)) {
  const at = path.join(ROOT, f), there = fs.existsSync(at);
  if (there ? createHash('sha256').update(read(at).replace(/\r\n/g, '\n')).digest('hex') !== sum : !f.startsWith('.claude/')) faults.push(`${f}:1  ${there ? 'Changed' : 'Gone'} in this project, and it is a file of the core. Take it back from git: a change of the core is made in Playbook, a setting in settings.json.`);
}
for (const f of NO_PAGE) if (!fs.existsSync(path.join(ROOT, f))) faults.push(`"noPage" of settings.json names ${f}, which is not there.`);
if (faults.length) console.error([...new Set(faults)].join('\n'));
for (const [name, what, list] of [['outside', 'the shell hands the page', OUTSIDE], ['reckons', 'packages said to draw nothing', Object.entries(RECKONS).map(([k, v]) => (k === v ? k : `${k} (${v})`))], ['noPage', 'files said to have no page', NO_PAGE]]) if (list.length) console.log(`Not looked into, ${name}, ${what}: ${list.join(', ')}`);
if ('nodeTests' in given) console.log('"nodeTests" of settings.json is no longer needed: the core knows such scripts by itself. Take it out.');
if (given.contrast?.apca === false) console.log('Eased in the contrast test, contrast.apca: APCA is switched off, WCAG alone');
if (open.size) console.log(`Not closed yet, reached from the screens: ${[...open].sort().join(', ')}`);
if (old.size) console.log(`Not closed yet, reached from the library: ${[...old].sort().join(', ')}`);
console.log(`closed screens: ${closed.size} files of screens and ${library.length} of the library read, ${new Set(faults).size} refused`);
process.exitCode = faults.length ? 1 : 0;
