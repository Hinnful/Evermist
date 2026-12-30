#!/usr/bin/env node
'use strict';

// design-registry.js — writes what is written from the design system's data, each part between its two markers.
//
//   node tools/design-registry.js            writes every part that is stale
//   node tools/design-registry.js --check    names the stale parts and exits 1; writes nothing

const fs = require('fs');
const path = require('path');
const { ROOT, REGISTRY } = require('./coverage/registry');
const values = require('./design-registry/values');
const components = require('./design-registry/components');

const COMMAND = 'node tools/design-registry.js';

// The two data files, each with what it can hold wrong.
const SOURCES = [
  { from: values.FILE, faults: values.valueFaults },
  { from: components.FILE, faults: components.componentFaults },
];
// One generated block: the file it stands in, the data it is written from, the name its markers carry, and its text out of that data.
const PARTS = [
  { file: 'src/css/base.css', from: values.FILE, marker: ':root', render: values.rootCss },
  ...[values, components].flatMap((of) => of.TABLES.map((t) => ({ file: REGISTRY, from: of.FILE, marker: t + ' table', render: (data) => of.tableMd(data, t) }))),
];

const readFile = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readData = (file = values.FILE) => JSON.parse(readFile(file));
const readAll = () => Object.fromEntries(SOURCES.map(({ from }) => [from, readData(from)]));

// The two marker lines of a part, in its file's own comments.
function markers({ file, from, marker }) {
  const [open, close, pad] = file.endsWith('.css') ? ['/* ', ' */', '  '] : ['<!-- ', ' -->', ''];
  return [pad + open + marker + ': written from ' + from + ' by `' + COMMAND + '`, never by hand' + close, pad + open + marker + ': end' + close];
}

// `text` with the part's block as the data has it now; a file that lost a marker cannot be written or trusted.
function withPart(text, part, all) {
  const [open, close] = markers(part), from = text.indexOf(open + '\n'), to = text.indexOf('\n' + close, from);
  if (from < 0 || to < 0) throw new Error(part.file + ' has lost the markers of its ' + part.marker + ': put back the lines\n' + open + '\n' + close);
  return text.slice(0, from + open.length + 1) + part.render(all[part.from]) + text.slice(to);
}

// The parts whose block is not what the data says, as "file: part". `all` is each data file by its path.
function stale(all = readAll(), read = readFile, parts = PARTS) {
  return parts.filter((p) => { const text = read(p.file).replace(/\r\n/g, '\n'); return withPart(text, p, all) !== text; }).map((p) => p.file + ': ' + p.marker);
}

function write(all) {
  for (const file of new Set(PARTS.map((p) => p.file))) {
    const was = readFile(file), crlf = was.includes('\r\n');
    const now = PARTS.filter((p) => p.file === file).reduce((text, p) => withPart(text, p, all), was.replace(/\r\n/g, '\n'));
    fs.writeFileSync(path.join(ROOT, file), crlf ? now.replace(/\n/g, '\r\n') : now);
  }
}

function main(argv) {
  const all = readAll(), wrong = SOURCES.map(({ from, faults }) => [from, faults(all[from])]).filter(([, f]) => f.length);
  if (wrong.length) { console.error(wrong.map(([from, f]) => from + ':\n  ' + f.join('\n  ')).join('\n')); return 1; }
  const old = stale(all), check = argv.includes('--check');
  if (!old.length) { console.log('Everything written from ' + SOURCES.map((s) => s.from).join(' and ') + ' is fresh.'); return 0; }
  if (!check) write(all);
  console.log((check ? 'Stale, run `' + COMMAND + '`:' : 'Written:') + '\n  ' + old.join('\n  '));
  return check ? 1 : 0;
}
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}

module.exports = { PARTS, readData, markers, stale };
