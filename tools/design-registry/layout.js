'use strict';

// layout.js — how the design system's data files are laid out, one thing a line, and a row of a table in Markdown.

function inline(v) {
  if (Array.isArray(v)) return '[' + v.map(inline).join(', ') + ']';
  if (v && typeof v === 'object' && !Object.keys(v).length) return '{}';
  if (v && typeof v === 'object') return '{ ' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + inline(x)).join(', ') + ' }';
  return JSON.stringify(v);
}
// `v` opened `depth` levels deep, a line for each thing there.
function laidOut(v, depth, pad) {
  if (!depth) return inline(v);
  const list = Array.isArray(v), rows = list ? v.map((x) => laidOut(x, depth - 1, pad + '  ')) : Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + laidOut(x, depth - 1, pad + '  '));
  return (list ? '[' : '{') + '\n' + rows.map((r) => pad + '  ' + r).join(',\n') + '\n' + pad + (list ? ']' : '}');
}
const line = (cells) => ('|' + cells.map((c) => (c ? ' ' + c + ' ' : ' ') + '|').join(''));

module.exports = { inline, laidOut, line };
