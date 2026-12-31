'use strict';

// registry.js — the tables of docs/design-system/registry.md and the rules' files, read: `table` finds one by the first cell of its header.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const REGISTRY = 'docs/design-system/registry.md';
// The rules themselves, in prose: what holds in any application, and what is this one's own.
const PROSE = ['.claude/rules/design-method.md', '.claude/rules/design-evermist.md'];

const ticks = (cell) => [...String(cell || '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
// Each row of the table whose header's first cell is `first`, as its cells.
function table(md, first) {
  const lines = md.split('\n'), at = lines.findIndex((l) => l.startsWith('| ' + first + ' |')), rows = [];
  if (at < 0) throw new Error(REGISTRY + ' has no table headed "' + first + '"');
  for (let i = at + 2; lines[i] && lines[i].startsWith('|'); i++) rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim()));
  return rows;
}

const readRules = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const registryText = () => readRules(REGISTRY);

// The pairs of a text and its ground as [text token, ground token, minimum].
const readPairs = (md = registryText()) => table(md, 'Text').map(([t, on, min]) => [ticks(t)[0], ticks(on)[0], +min]);
// What is kept dim on purpose, as { marks, mute }: `mute`, it may take the muted grey.
const readDim = (md = registryText()) => table(md, 'Kept dim').map((r) => ({ marks: ticks(r[1]), mute: r[2] === 'yes' }));

// The ids of the rules of behaviour one file of prose holds: what its "Behaviour" section writes before the colon.
const behaviourIds = (md) => (md.split('\n## Behaviour\n')[1] || '').split('\n## ')[0].split('\n').filter((l) => l.startsWith('- `')).flatMap((l) => ticks(l.slice(0, l.indexOf(':'))));

module.exports = { ROOT, REGISTRY, PROSE, registryText, readRules, behaviourIds, readPairs, readDim, table, ticks };
