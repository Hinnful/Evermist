#!/usr/bin/env node
'use strict';

/*
 * How well the article reader reads real books.
 *
 *   node tools/book-quality.js <book.pdf> [...]          one line a book
 *   node tools/book-quality.js --faults <book.pdf>       where each kind of fault is: the article's page, never its text
 *   node tools/book-quality.js --page 32 <book.pdf>      the articles on a page, for reading beside the page itself
 *
 * The books are paid and stay on this machine: only counts and pages are printed, except with --page, which is for the
 * eye beside the book. The marks a book has to reach are in the module-text skill.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { extractPdfText } = require('../src/content/pdfExtract.js');
const { articlesLeft } = require('../src/reference/articlePlan.js');
const { spellsOfBook } = require('../src/spells/spellPdf.js');
const { statBlocksOfBook } = require('../src/combat/statBlockBook.js');
const { parseModuleText } = require('../src/content/moduleText.js');
const { emParse, emPlain, emInlineText } = require('../src/combat/entryMarks.js');

function pdfjsBuild() {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: __dirname }).toString().trim();
  for (const root of [path.join(__dirname, '..'), path.dirname(common)]) {
    const dir = path.join(root, 'node_modules/pdfjs-dist/legacy/build');
    if (fs.existsSync(dir)) return dir;
  }
  throw new Error('pdfjs-dist not found: run npm install');
}

const words = b => (b.lines || b.items || b.rows.flat()).map(r => emPlain(emInlineText(r)));

// What a program can see wrong with a paragraph.
const FAULTS = {
  hyphen: t => /\p{Ll}{2}- (?!and|to|or|и |или )\p{Ll}{2}/u.test(t),
  glued: t => /\p{Ll}{2}[.!?;:]\p{Lu}?\p{Ll}{3}|\p{Ll}{3}\p{Lu}\p{Ll}{2}/u.test(t.replace(/\S*(\.(com|ru|org|club)|www)\S*/gi, '')),
  doubled: t => /(\b[\p{L} ]{12,40}\b)\1/u.test(t),
  // A row of ability scores is numbers and reads as it should.
  loose: t => { if (/\b(Str|Сил)\b.*\b(Dex|Лов)\b/.test(t)) return false; const w = t.split(/\s+/); return w.length > 7 && w.filter(x => /^[+–\-—\d.,%°]+$/.test(x)).length > w.length * 0.45; },
};

function faultsOf(article) {
  const out = new Set(), blocks = emParse(article.text);
  blocks.forEach((b, i) => {
    const lines = words(b), next = blocks[i + 1];
    if (b.k !== 'table') for (const t of lines) for (const [k, bad] of Object.entries(FAULTS)) if (bad(t)) out.add(k);
    if (b.k === 'p') {
      lines.forEach(t => { if (/^\p{Ll}/u.test(t.trim())) out.add('split'); });
      lines.forEach((t, n) => {
        const after = b.lines[n + 1] || (next && next.k === 'p' && next.lines[0]);
        if (after && t.length > 60 && /[\p{L},–-]$/u.test(t.trim()) && !(after.find(r => r.s && r.s.trim()) || {}).b) out.add('cut');
      });
    }
    if (b.k !== 'table') return;
    const cells = b.rows.filter(r => r.length > 1).flat().map(r => emInlineText(r));
    if (cells.filter(c => !c.trim()).length > cells.length * 0.6 || cells.some(c => c.length > 420)) out.add('cell');
    if (b.rows.some(r => /^\d{1,2} \d{1,2}$/.test(emInlineText(r[0]).trim()))) out.add('rows');
  });
  return out;
}

// The share of the book's words that stand in no article, room, monster or spell aside.
const letters = s => (s.match(/\p{L}/gu) || []).length;

async function report(file, build, show) {
  const res = await extractPdfText(new Uint8Array(fs.readFileSync(file)), build), name = path.basename(file, '.pdf');
  const spells = spellsOfBook(res.blockText || res.text), beasts = statBlocksOfBook(res.blockText || res.text, res.boxText).blocks;
  const rooms = parseModuleText(res.text, res.sizes).entries, rulebook = spells.spells.length > 0;
  res.articles = articlesLeft(res.articles, [...spells.spells, ...spells.unread].flatMap(s => [s.name, s.nameEn]).concat(beasts.map(b => b.name), rulebook ? [] : rooms.map(r => r.title)));
  const bad = new Map();
  let clean = 0;
  for (const a of res.articles) {
    const f = faultsOf(a);
    if (!f.size) clean++;
    for (const k of f) bad.set(k, (bad.get(k) || []).concat(a.page));
  }
  const all = res.articles, tables = all.reduce((n, a) => n + emParse(a.text).filter(b => b.k === 'table').length, 0);
  const got = all.reduce((n, a) => n + letters(a.name + a.nameEn + emPlain(a.text)), 0);
  console.log(`${name}: ${spells.spells.length} spells, ${beasts.length} creatures, ${rooms.length} rooms, ${all.length} articles, ${tables} tables, ${(clean / all.length * 100).toFixed(1)}% with no fault, ` +
    `${(got / letters(res.text) * 100).toFixed(1)}% of the letters; ` + [...bad].map(([k, v]) => k + ' ' + v.length).join(', '));
  if (show.faults) for (const [k, v] of bad) console.log(`  ${k}: ${v.join(' ')}`);
  if (show.page) for (const a of all.filter(x => x.page === show.page)) console.log(`\n## ${a.name} [${a.nameEn}] ${a.kind} ${a.level || ''}\n${a.text}`);
}

(async () => {
  const args = process.argv.slice(2), show = {};
  if (args[0] === '--faults') show.faults = args.shift();
  if (args[0] === '--page') { args.shift(); show.page = +args.shift(); }
  if (!args.length) { console.log('Usage: node tools/book-quality.js [--faults | --page N] <book.pdf> [...]'); process.exit(1); }
  const build = pdfjsBuild();
  for (const f of args) await report(f, build, show);
})();
