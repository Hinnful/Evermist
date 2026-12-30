'use strict';

// scan.js — the static half of the coverage check, run by test/designSystem.test.js: look written outside components.css,
// and markup that makes a painted or pressed element with no component.

const { _cuRules } = require('../catalog/usage');
const { readRegistry, UNSEEN } = require('./registry');
const { isLook } = require('./judge');
const { code, lineOf } = require('./surfaces');
const espree = require('espree');

const classesOf = (sel) => [...sel.matchAll(/\.(-?[a-z][\w-]*)/gi)].map((m) => m[1]);
// The classes and the tag of a selector's last part, its :not() and :has() arguments left out.
const subject = (sel) => sel.replace(/:(?:not|has)\((?:[^()]|\([^()]*\))*\)/g, '').split(/\s*[\s>+~]\s*/).filter(Boolean).pop() || '';
// What only the page's own ground says: the root's tokens and the body's face (the TV's pages have a ground of their own), no element's look.
const GROUND = /^(?::root|html|body(?:\.(?:player|stage)-mode)?|\*(?:::?[\w-]+)?|::(?:selection|backdrop))$/;

// What a scan found breaking `rule`: a count per file, and each place in words.
function tally(rule) {
  const found = {}, where = {};
  return { found, where, hit(file, what) { found[file] = (found[file] || 0) + 1; (where[rule + ' ' + file] = where[rule + ' ' + file] || []).push(what); } };
}

// Look outside components.css: one count a declaration that paints. Content and the brand mark draw their own.
function lookScan(sheets, reg = readRegistry()) {
  const names = (pass) => reg.content.filter((c) => c.pass === pass).flatMap((c) => c.sel.split(/,\s*/)).filter((s) => /^[.#]/.test(s));
  const within = (list, sel) => list.some((s) => new RegExp(s.replace(/[.#-]/g, '\\$&') + '(?![\\w-])').test(sel)), all = names('all'), own = names('own');
  const free = (sel) => GROUND.test(sel) || within(all, sel) || within(own, subject(sel));
  const { found, where, hit } = tally('looks');
  for (const [file, css] of sheets) {
    if (file === 'components.css') continue;
    for (const [pre, body] of _cuRules(css)) {
      if (pre.startsWith('@')) continue;
      const sels = pre.split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => s && !free(s));
      if (!sels.length) continue;
      for (const d of body.split(';')) {
        const [, prop, value] = /^\s*([\w-]+)\s*:\s*([\s\S]*)$/.exec(d) || [];
        if (!prop || !isLook(prop.toLowerCase(), value)) continue;
        hit(file, sels[0] + ' { ' + prop + ' }');
      }
    }
  }
  return { found, where };
}

// The classes some rule outside components.css paints as its subject, each with what must stand round it, and those components.css knows as parts.
function paintedClasses(sheets) {
  const painted = new Map(), known = new Set();
  for (const [file, css] of sheets) for (const [pre, body] of _cuRules(css)) {
    if (pre.startsWith('@')) continue;
    if (file === 'components.css') { classesOf(pre).forEach((c) => known.add(c)); continue; }
    if (!body.split(';').some((d) => { const m = /^\s*([\w-]+)\s*:\s*([\s\S]*)$/.exec(d); return m && isLook(m[1].toLowerCase(), m[2]); })) continue;
    for (const s of pre.split(/,(?![^(]*\))/).filter((x) => !GROUND.test(x.trim()))) {
      const last = subject(s), up = [...s.slice(0, s.lastIndexOf(last)).matchAll(/[.#]([a-z][\w-]*)/gi)].map((m) => m[1]);
      for (const c of classesOf(last)) painted.set(c, [...(painted.get(c) || []), up]);
    }
  }
  return { painted, known };
}

const PRESSED = /^(?:button|input|select|textarea|summary)$/;
// The elements a page or a script makes: a tag in markup, className = '…', and a tag-and-class pair handed to a helper.
function made(text) {
  const out = [];
  for (const m of text.matchAll(/<([a-z][\w]*)((?:\s+[\w:@-]+(?:\s*=\s*(?:\\?"[^"]*"|\\?'[^']*'|[^\s"'>]+))?|\s*\$\{[^}]*\})*)\s*\/?>/g)) {
    const attr = (n) => (new RegExp('(?:^|\\s)' + n + '\\s*=\\s*\\\\?["\']([^"\']*)').exec(m[2]) || [])[1];
    out.push({ at: m.index, tag: m[1], cls: attr('class') || '', type: attr('type') || '', role: attr('role') || '', typed: /\scontenteditable/.test(m[2]) });
  }
  for (const m of text.matchAll(/\.className\s*=\s*(['"`])([^'"`]*)\1/g)) out.push({ at: m.index, tag: '', cls: m[2], type: '', role: '' });
  for (const m of text.matchAll(/\(\s*(['"])(div|span|button|input|label|i|b|p|a|textarea|select|section|canvas)\1\s*,\s*(['"`])([^'"`]+)\3/g)) out.push({ at: m.index, tag: m[2], cls: m[4], type: '', role: '' });
  return out;
}

// A page with the blocks that are never on screen blanked, its lines kept.
const unseen = (page) => UNSEEN.reduce((p, id) => { const at = p.search(new RegExp('<div id="' + id + '"')); if (at < 0) return p;
  let depth = 0; for (const m of p.slice(at).matchAll(/<div\b|<\/div>/g)) { depth += m[0] === '</div>' ? -1 : 1; if (!depth) return p.slice(0, at) + p.slice(at, at + m.index).replace(/[^\n]/g, ' ') + p.slice(at + m.index); }
  return p; }, page);

function bareScan(files, sheets, reg = readRegistry()) {
  const { painted, known } = paintedClasses(sheets), drawn = new Set(reg.content.filter((c) => c.pass !== 'words').flatMap((c) => classesOf(c.sel)));
  const { found, where, hit } = tally('bare'), page = (files.find(([f]) => f === 'index.html') || ['', ''])[1];
  for (const [file, raw] of files) {
    // A rule under something neither this file nor the page writes paints another screen's element of the same class.
    const near = new Map(), here = (w) => { if (!near.has(w)) near.set(w, new RegExp('(?<![\\w-])' + w + '(?![\\w-])').test(raw + page)); return near.get(w); };
    const paints = (c) => painted.has(c) && !known.has(c) && painted.get(c).some((up) => up.every(here));
    const text = file.endsWith('.js') ? code(raw) : unseen(raw).replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, (m) => m.replace(/[^\n]/g, ' '));
    for (const e of made(text)) {
      const cls = e.cls.split(/\s+/).filter((c) => /^[a-z][\w-]*$/i.test(c));
      if (cls.some((c) => reg.components[c] || reg.parts.includes(c) || drawn.has(c))) continue;
      const why = (PRESSED.test(e.tag) && !/^(?:hidden|file)$/.test(e.type)) || e.typed || /^(?:button|switch|option|tab|checkbox)$/.test(e.role) ? 'a control'
        : cls.some(paints) ? 'painted' : '';
      if (!why) continue;
      // An input a component is drawn round is its part: the label or the box right before it says so.
      const round = e.type === 'range' ? /ui-slider(?![\w-])[^>]*>$/ : /ui-(?:field|stepper|cell)(?![\w-])/;
      if (e.tag === 'input' && e.type !== 'checkbox' && !cls.some(paints) && round.test(text.slice(Math.max(0, e.at - 420), e.at))) continue;
      hit(file, lineOf(raw, e.at) + ': ' + (e.tag || 'element') + (cls.length ? '.' + cls.slice(0, 3).join('.') : '') + ' (' + why + ')');
    }
  }
  return { found, where };
}

// A component's class written in a script's string: by file, and by component. The file that holds the component's own
// function writes it there; a selector (`.ui-btn`) and a question (classList.contains) only read one.
function handScan(files, reg = readRegistry()) {
  const { found, where, hit } = tally('handmade'), by = {};
  for (const [file, raw] of files) {
    if (!file.endsWith('.js') || /^src\/ui\/(?:components|controls|pageParts)\.js$/.test(file)) continue;
    const text = code(raw);
    // Read over the whole code: a name with a hyphen stands nowhere in a script but in a string, nested ones included.
    for (const m of text.matchAll(/(?<![.\w-])ui-[a-z]+(?:-[a-z]+)*(?![\w-])/g)) {
      const name = reg.components[m[0]], maker = reg.makers[m[0]];
      if (!name || (maker && maker[1] === file) || /classList\.contains\(\s*['"]$/.test(text.slice(Math.max(0, m.index - 24), m.index))) continue;
      by[m[0]] = (by[m[0]] || 0) + 1;
      hit(file, lineOf(raw, m.index) + ': ' + m[0] + (maker ? ' (call ' + maker[0] + ')' : ' (no function yet)'));
    }
  }
  return { found, where, by };
}

// ─── A script read as a tree ─────────────────────────────────────────────────

const FN = /^(?:FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/;
// Each script as { file, raw, ast }, every node knowing its `parent`. A page is its own inline scripts, its lines kept.
function trees(files) {
  return files.map(([file, raw]) => {
    const text = file.endsWith('.js') ? raw : raw.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
      .split(/(<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?<\/script>)/).map((p, i) => i % 2 ? p.replace(/^<script[^>]*>|<\/script>$/g, (m) => ' '.repeat(m.length)) : p.replace(/[^\n]/g, ' ')).join('');
    const ast = espree.parse(text, { ecmaVersion: 'latest', sourceType: 'script', range: true });
    each(ast, (n, parent) => { n.parent = parent; });
    return { file, raw: text, ast };
  });
}
function each(node, see, parent = null) {
  see(node, parent);
  for (const k in node) {
    if (k === 'parent') continue;
    for (const c of Array.isArray(node[k]) ? node[k] : [node[k]]) if (c && typeof c.type === 'string') each(c, see, node);
  }
}
const find = (node, test) => { const out = []; each(node, (n) => { if (test(n)) out.push(n); }, node.parent); return out; };
const above = (node, test) => { for (let n = node.parent; n; n = n.parent) if (test(n)) return n; return null; };
const isFn = (n) => !!n && FN.test(n.type);
const textOf = (tree, n) => tree.raw.slice(n.range[0], n.range[1]);
// The last name of what is called or read: `b` of a.b, `f` of f, and '' for a computed one that is no string.
const nameOf = (n) => !n ? '' : n.type === 'Identifier' ? n.name : n.type === 'ChainExpression' ? nameOf(n.expression) : n.type !== 'MemberExpression' ? ''
  : n.computed ? stringOf(n.property) || '' : n.property.name;
const isCall = (n, name) => n.type === 'CallExpression' && (name instanceof RegExp ? name.test(nameOf(n.callee)) : nameOf(n.callee) === name);
// The words of a string: a literal, a template with nothing in it, or t('…') and t.plural(n, '…') round one. Else null.
function stringOf(n) {
  if (!n) return null;
  if (n.type === 'Literal') return typeof n.value === 'string' ? n.value : null;
  if (n.type === 'TemplateLiteral') return n.expressions.length ? null : n.quasis[0].value.cooked;
  if (n.type === 'CallExpression') return n.callee.name === 't' ? stringOf(n.arguments[0]) : nameOf(n.callee) === 'plural' ? stringOf(n.arguments[1]) : null;
  return null;
}

module.exports = { tally, lookScan, bareScan, handScan, trees, find, above, isFn, textOf, nameOf, isCall, stringOf };
