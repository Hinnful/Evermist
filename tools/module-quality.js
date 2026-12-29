#!/usr/bin/env node
'use strict';

/*
 * How well module text import reads real books, and what a parser change moved.
 *
 *   node tools/module-quality.js           report every book, and the change since the saved snapshot
 *   node tools/module-quality.js --save    the same, then save this run as the snapshot
 *
 * The books are paid and stay on this machine: their list and the snapshots live in BOOKS_DIR,
 * outside the repo, and the report goes to the terminal only. books.json is [{ "id", "path" }].
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { extractPdfText } = require('../src/content/pdfExtract.js');
const { parseModuleText, mtCanonPrefix } = require('../src/content/moduleText.js');
const { uiFold } = require('../src/ui/find.js');

const BOOKS_DIR = path.join(os.homedir(), '.local/share/evermist-module-books');
// The app cuts a room's notes past this length without a word (ROOM_DESC_MAX in roomPanel.js).
const ROOM_DESC_MAX = 20000;
// A room text that grew or shrank by more than this share since the snapshot is listed.
const BODY_SHIFT = 0.2;
const KEY_RE = /^(\p{Lu}?\d{1,3}\p{L}?|\p{Lu}|\d{1,3})\.? (.+)$/u;
const THREAT_TAIL = / *\((?:trivial|low|moderate|severe|extreme)[^)]*\)$/i;

// pdfjs-dist lives in the main checkout when this runs from a worktree.
function pdfjsBuild() {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: __dirname }).toString().trim();
  for (const root of [path.join(__dirname, '..'), path.dirname(common)]) {
    const dir = path.join(root, 'node_modules/pdfjs-dist/legacy/build');
    if (fs.existsSync(dir)) return dir;
  }
  throw new Error('pdfjs-dist not found: run npm install');
}

// The book's own bookmarks that name a place: a key, or a threat in brackets. An Adventure Path has
// one per place; a book with none has no truth to compare with, and the report says so.
async function placeMarks(bytes, build) {
  const pdfjs = await import(require('url').pathToFileURL(path.join(build, 'pdf.min.mjs')).href);
  const doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, useSystemFonts: false }).promise;
  const out = [];
  const walk = items => (items || []).forEach(it => {
    const t = String(it.title).trim();
    if (!/^(map|sidebar|encounter|appendix)\b/i.test(t) && (KEY_RE.test(t) || THREAT_TAIL.test(t))) out.push(t.replace(THREAT_TAIL, ''));
    walk(it.items);
  });
  walk(await doc.getOutline());
  await doc.destroy();
  return [...new Set(out)];
}

const keyOf = t => { const m = KEY_RE.exec(t); return m ? m[1] : ''; };
const nameOf = t => { const m = KEY_RE.exec(t); return uiFold(m ? m[2] : t).replace(/[’']/g, "'"); };

// Keys missing inside a run: K1, K2, K4 lacks K3. Only runs of three or more, keyed from 1 or A.
function keyGaps(entries) {
  const runs = new Map();
  for (const e of entries) {
    const m = /^(\p{Lu}?)(\d{1,3})\p{L}?$/u.exec(e.num);
    const p = mtCanonPrefix(m && m[1]);
    if (m) (runs.get(p) || runs.set(p, []).get(p)).push(+m[2]);
  }
  const gaps = [];
  for (const [p, nums] of runs) {
    if (nums.length < 3) continue;
    for (let n = 1; n < Math.max(...nums); n++) if (!nums.includes(n)) gaps.push(p + n);
  }
  return gaps;
}

async function readBook(book, build) {
  const bytes = new Uint8Array(fs.readFileSync(book.path));
  const res = await extractPdfText(bytes.slice(), build);
  if (!res.ok) return { error: res.error };
  const { entries } = parseModuleText(res.text, res.sizes);
  return { entries, marks: await placeMarks(bytes, build), left: leftOut(res.text.split('\n'), res.sizes, entries) };
}

// Lines set in the type of this book's place headings, shaped like a key or ending in a threat, that
// did not become a place. The check for a book with no bookmarks.
function leftOut(lines, sizes, entries) {
  const isHead = l => entries.some(e => uiFold(l).startsWith(uiFold(e.title)) ||
    (uiFold(l).includes(uiFold(e.name)) && l.length < e.name.length + 25));
  const chars = new Map();
  lines.forEach((l, i) => chars.set(sizes[i], (chars.get(sizes[i]) || 0) + l.length));
  const body = [...chars].sort((a, b) => b[1] - a[1])[0][0];
  const headSizes = new Set(lines.map((l, i) => isHead(l) && sizes[i] !== body && sizes[i]).filter(Boolean));
  const shaped = l => (KEY_RE.test(l) && /^\S+\. /.test(l)) || /(trivial|low|moderate|severe|extreme) -?\d{1,2}$/i.test(l);
  return lines.filter((l, i) => headSizes.has(sizes[i]) && l.length < 70 && shaped(l) && !isHead(l));
}

function report(book, got, snap) {
  const lines = [`\n${book.id}: ${got.entries.length} places`];
  const say = (label, list) => { if (list.length) lines.push(`  ${label} (${list.length}): ${list.join(' | ')}`); };
  if (got.marks.length) {
    const byKey = new Map(got.entries.filter(e => e.num).map(e => [e.num, e]));
    const names = new Set(got.entries.map(e => nameOf(e.name)));
    const found = got.marks.filter(t => (keyOf(t) && byKey.has(keyOf(t))) || names.has(nameOf(t)));
    lines.push(`  bookmarks name ${got.marks.length} places, ${found.length} found (${Math.round(100 * found.length / got.marks.length)}%)`);
    say('missed', got.marks.filter(t => !found.includes(t)));
    say('name differs from the bookmark', found.filter(t => keyOf(t) && byKey.has(keyOf(t)) && nameOf(byKey.get(keyOf(t)).name) !== nameOf(t))
      .map(t => `${t} -> ${byKey.get(keyOf(t)).name}`));
    const marked = new Set(got.marks.map(keyOf).filter(Boolean)), markedNames = new Set(got.marks.map(nameOf));
    say('not in the bookmarks', got.entries.filter(e => !(e.num && marked.has(e.num)) && !markedNames.has(nameOf(e.name))).map(e => e.title));
  } else lines.push('  no place bookmarks: checked by key runs, lengths and the snapshot only');
  say('heading-shaped lines in heading type left out', got.left);
  say('keys missing inside a run', keyGaps(got.entries));
  say(`text over ${ROOM_DESC_MAX} chars, cut in the app`, got.entries.filter(e => e.body.length > ROOM_DESC_MAX).map(e => `${e.title} (${e.body.length})`));
  say('empty text', got.entries.filter(e => !e.body).map(e => e.title));
  if (snap) {
    const was = new Map(snap.map(e => [e.title, e.len]));
    const now = new Map(got.entries.map(e => [e.title, e.body.length]));
    say('lost since the snapshot', snap.filter(e => !now.has(e.title)).map(e => e.title));
    say('new since the snapshot', got.entries.filter(e => !was.has(e.title)).map(e => e.title));
    say('text moved more than ' + BODY_SHIFT * 100 + '%', got.entries.filter(e => was.has(e.title) &&
      Math.abs(e.body.length - was.get(e.title)) > BODY_SHIFT * Math.max(1, was.get(e.title))).map(e => `${e.title} ${was.get(e.title)} -> ${e.body.length}`));
  } else lines.push('  no snapshot yet: run with --save');
  return lines.join('\n');
}

(async () => {
  const books = JSON.parse(fs.readFileSync(path.join(BOOKS_DIR, 'books.json'), 'utf8'));
  const build = pdfjsBuild();
  const snapDir = path.join(BOOKS_DIR, 'snapshots');
  for (const book of books) {
    const got = await readBook(book, build);
    if (got.error) { console.log(`\n${book.id}: could not read (${got.error})`); continue; }
    const file = path.join(snapDir, book.id + '.json');
    console.log(report(book, got, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null));
    if (process.argv.includes('--save')) {
      fs.mkdirSync(snapDir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(got.entries.map(e => ({ title: e.title, len: e.body.length }))));
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
