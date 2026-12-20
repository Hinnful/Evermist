#!/usr/bin/env node
'use strict';

/*
 * How the spell readers do on real saved pages.
 *
 *   node tools/spell-quality.js [file.html=url ...]
 *
 * With no arguments it reads every .html under the private folders below (the DM's saved pages, never committed),
 * each as a spell page and as a spell list, and prints counts and reasons only: no site text reaches the terminal.
 * A saved file's own link can be given as `file=url`; without one the file reads at a pf2.ru or dnd.su address.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spellPageRead, spellUnclean } = require('../src/spells/spellParse.js');
const { spellListOfPage } = require('../src/spells/spellList.js');

const DIRS = [path.join(__dirname, '..', '.claude/private/fixtures/spells'), path.join(os.homedir(), 'Downloads/pf2e-samples/ru-pages')];

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : e.name.endsWith('.html') ? [p] : [];
  });
}

const guess = f => (/pf2e-samples/.test(f) ? 'https://pf2.ru/' + (/list/.test(f) ? 'spells' : 'spells/x') : 'https://dnd.su/spells/1-x/');
const jobs = process.argv.slice(2).length
  ? process.argv.slice(2).map(a => { const [f, u] = a.split('='); return { f, u: u || guess(f) }; })
  : DIRS.flatMap(files).map(f => ({ f, u: guess(f) }));

let spells = 0, lists = 0;
for (const { f, u } of jobs) {
  const html = fs.readFileSync(f, 'utf8');
  const list = spellListOfPage(html, u);
  const rec = spellPageRead(html, u);
  const what = list ? `list of ${list.items.length} (${list.items.filter(i => i.book).length} with a book, ` +
    `${new Set(list.items.map(i => i.url)).size} links)` : rec ? `spell, level ${rec.level}, ` + (spellUnclean(rec) || 'clean') +
    `, ${rec.text.length} chars, ${rec.aliases.length} alias(es)` : 'nothing';
  if (list) lists++;
  if (rec) spells++;
  console.log(path.basename(f).padEnd(48), what);
}
console.log(`\n${jobs.length} files: ${spells} read as a spell, ${lists} as a list.`);
