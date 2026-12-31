#!/usr/bin/env node
'use strict';

// design-registry.js — writes what is written from the design system's data, each part between its two markers.
//
//   node tools/design-registry.js            writes every part that is stale
//   node tools/design-registry.js --check    names the stale parts and exits 1; writes nothing

const fs = require('fs');
const path = require('path');
const { ROOT, REGISTRY } = require('./design-registry/registry');
const values = require('./design-registry/values');

const COMMAND = 'node tools/design-registry.js';

// One generated block: the file it stands in, the name its markers carry, and its text out of the data.
const PARTS = [
  { file: 'src/kit/values.css', marker: ':root', render: values.rootCss },
  ...values.TABLES.map((t) => ({ file: REGISTRY, marker: t + ' table', render: (data) => values.tableMd(data, t) })),
];

const readFile = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readData = () => JSON.parse(readFile(values.FILE));

// The two marker lines of a part, in its file's own comments.
function markers({ file, marker }) {
  const [open, close, pad] = file.endsWith('.css') ? ['/* ', ' */', '  '] : ['<!-- ', ' -->', ''];
  return [pad + open + marker + ': written from ' + values.FILE + ' by `' + COMMAND + '`, never by hand' + close, pad + open + marker + ': end' + close];
}

// `text` with the part's block as the data has it now; a file that lost a marker cannot be written or trusted.
function withPart(text, part, data) {
  const [open, close] = markers(part), from = text.indexOf(open + '\n'), to = text.indexOf('\n' + close, from);
  if (from < 0 || to < 0) throw new Error(part.file + ' has lost the markers of its ' + part.marker + ': put back the lines\n' + open + '\n' + close);
  return text.slice(0, from + open.length + 1) + part.render(data) + text.slice(to);
}

// The parts whose block is not what the data says, as "file: part".
function stale(data = readData(), read = readFile, parts = PARTS) {
  return parts.filter((p) => { const text = read(p.file).replace(/\r\n/g, '\n'); return withPart(text, p, data) !== text; }).map((p) => p.file + ': ' + p.marker);
}

function write(data) {
  for (const file of new Set(PARTS.map((p) => p.file))) {
    const was = readFile(file), crlf = was.includes('\r\n');
    const now = PARTS.filter((p) => p.file === file).reduce((text, p) => withPart(text, p, data), was.replace(/\r\n/g, '\n'));
    fs.writeFileSync(path.join(ROOT, file), crlf ? now.replace(/\n/g, '\r\n') : now);
  }
}

function main(argv) {
  const data = readData(), wrong = values.valueFaults(data);
  if (wrong.length) { console.error(values.FILE + ':\n  ' + wrong.join('\n  ')); return 1; }
  const old = stale(data), check = argv.includes('--check');
  if (!old.length) { console.log('Everything written from ' + values.FILE + ' is fresh.'); return 0; }
  if (!check) write(data);
  console.log((check ? 'Stale, run `' + COMMAND + '`:' : 'Written:') + '\n  ' + old.join('\n  '));
  return check ? 1 : 0;
}
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}

module.exports = { PARTS, readData, markers, stale };
