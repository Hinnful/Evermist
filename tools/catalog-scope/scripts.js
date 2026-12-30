'use strict';

// scripts.js — a browser script as the names it declares, so a change is read function by function: a comment or a line break
// is no change.

const espree = require('espree');

const EXPORTS = /^if \( typeof module\b/;

// Every top-level name with its code, one entry a property where it holds an object literal (`CAT_TILES` and `Menu`), and what
// stands loose in the file under no name. A script that does not parse throws.
function units(text) {
  const ast = espree.parse(text, { ecmaVersion: 'latest', sourceType: 'script', range: true, tokens: true }), out = new Map();
  const code = ([from, to]) => ast.tokens.filter((t) => t.range[0] >= from && t.range[1] <= to).map((t) => t.value).join(' ');
  const put = (name, key, range) => { const at = key === undefined ? name : name + '\0' + key; out.set(at, { name, key, code: (out.has(at) ? out.get(at).code + ' ' : '') + code(range) }); };
  for (const s of ast.body) {
    if (s.type === 'FunctionDeclaration') put(s.id.name, undefined, s.range);
    else if (s.type === 'VariableDeclaration' && s.declarations.every((d) => d.id.type === 'Identifier')) {
      for (const d of s.declarations) {
        const props = d.init && d.init.type === 'ObjectExpression' && d.init.properties;
        if (props && props.length && props.every((p) => p.type === 'Property' && !p.computed)) for (const p of props) put(d.id.name, String(p.key.name || p.key.value), p.range);
        else put(d.id.name, undefined, d.range);
      }
    } else if (!EXPORTS.test(code(s.range))) put('', undefined, s.range);
  }
  return out;
}

// The entries that differ between two versions, as { name, key }.
function changedUnits(was, now) {
  const [a, b] = [was, now].map(units);
  return [...new Set([...a.keys(), ...b.keys()])].filter((k) => (a.get(k) || {}).code !== (b.get(k) || {}).code).map((k) => b.get(k) || a.get(k));
}

module.exports = { changedUnits };
