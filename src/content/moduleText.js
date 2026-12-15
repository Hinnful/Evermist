'use strict';
// moduleText.js — the published module's text, put inside the room name field.
//
// Called once from initRoomPanel() (DM only). What it must never do, and every parser rule, are
// in the module-text skill; rejected designs in docs/DECISIONS.md.

// ─── Pure kernel: everything above "Storage" is argument-in / value-out, DOM-free ──

// Which lines are headings is moduleHeadings.js, loaded first in the browser and required here.
var mtHeadingCandidate, mtHeadingCandidates, mtPickHeadings, mtCanonPrefix, mtCanonLetter,
  mtJoinWrappedHeadings, mtSpacedCandidates, mtRoomParts;
if (typeof module !== 'undefined' && module.exports) {
  ({ mtHeadingCandidate, mtHeadingCandidates, mtPickHeadings, mtCanonPrefix, mtCanonLetter,
    mtJoinWrappedHeadings, mtSpacedCandidates, mtRoomParts } = require('./moduleHeadings.js'));
}

// A running header is SHORT — without this bound a repeated paragraph is dropped, losing data.
const MT_FURNITURE_MAX_LEN = 90;
// …and more than one word: "10 футов"/"12 футов" share a key and differ only in the number.
const MT_FURNITURE_MIN_WORDS = 2;

// Normalise to one line per line: CRLF, tabs, non-breaking spaces, runs of spaces.
//
// ⚠ THREE OF THE CHARACTERS BELOW ARE INVISIBLE and retyping the lines destroys them: the hyphen
// class holds U+00AD and U+2010, and the whitespace class holds a literal U+00A0 next to the \t.
// Losing the NBSP silently stops non-breaking spaces being normalised.
//
// The hyphens become '-' rather than being stripped, because mtReflow() keys a split word on a
// trailing hyphen. En and em dashes are punctuation, left alone.
function mtSplitLines(raw) {
  return String(raw == null ? '' : raw)
    .replace(/\r\n?/g, '\n')
    .replace(/[­‐]/g, '-')
    .split('\n')
    .map(l => l.replace(/[\t ]+/g, ' ').replace(/ {2,}/g, ' ').trim());
}


// Split a line into the page number a PDF extractor stuck on it and the text that remains, at
// either end. A line with no number can never be page furniture, which is most of the protection
// this pass needs.
//
// `fused` means digits ran STRAIGHT into a capital, which is page furniture in any language and the
// one signal strong enough to condemn a single sighting. ⚠ The capital matters: digits against a
// lowercase letter are prose.
function mtFurniturePart(line) {
  const s = String(line == null ? '' : line);
  let num = null, rest = s, fused = false;
  const lead = /^(\d+)[ ]*/.exec(rest);
  if (lead) {
    num = lead[1];
    fused = /^\p{Lu}\p{L}/u.test(s.slice(lead[1].length));
    rest = rest.slice(lead[0].length);
  }
  const tail = /[ ]*(\d+)$/.exec(rest);
  if (tail) {
    if (num == null) num = tail[1];
    rest = rest.slice(0, rest.length - tail[0].length);
  }
  return { num, fused, key: rest.trim().toLowerCase() };
}

// A running head's page numbers CLIMB through the document, one or two a sighting on facing pages.
// "Armor Class 16" under one room and "Armor Class 17" under the next is a stat line, not a head.
// Judged in document order, like the stat block finder's own head rule (docs/DECISIONS.md).
const MT_FURNITURE_STEP = 30;
function mtClimbs(nums) {
  if (nums.length === 2) return nums[1] - nums[0] >= 1 && nums[1] - nums[0] <= 2;
  let up = 0;
  for (let i = 1; i < nums.length; i++) if (nums[i] > nums[i - 1] && nums[i] - nums[i - 1] <= MT_FURNITURE_STEP) up++;
  return nums.length > 2 && up >= 0.8 * (nums.length - 1);
}

// Drop page furniture: bare page numbers and running headers.
//
// ⚠ THE RULE IS "the same text with a number that CLIMBS", never "seen three times" and never "any
// two different numbers": that deleted every "Класс Доспеха 12 / 13" and "Gold coins 120 / 35" line
// of a real book, and with a colon line left above a heading it glued two rooms together. A key
// with no number attached is untouchable however often it recurs.
//
// A number spaced off the END of a line with none at its start ("Чувства … Восприятие 12") is how a
// stat line reads, so it takes three climbing sightings, not two. A running head's number sits at
// the line's start or fused to its last word.
//
// KNOWN GAP: a ONE-WORD running header separated from its page number by a space survives as
// visible noise, and a lower bar starts eating real one-word sub-headings.
function mtDropFurniture(lines) {
  const keep = mtFurnitureKeep(lines);
  return lines.filter((_, i) => keep[i]);
}

// Which lines survive, by index, so the type sizes stay in step.
function mtFurnitureKeep(lines) {
  const seen = new Map();   // key → { nums: [page numbers in order], fused: boolean, spaced: boolean }
  const parts = lines.map(l => {
    if (!l || l.length > MT_FURNITURE_MAX_LEN || mtHeadingCandidate(l)) return null;
    const p = mtFurniturePart(l);
    if (!p.key || p.num == null) return p;
    if (p.key.split(' ').filter(Boolean).length < MT_FURNITURE_MIN_WORDS) return p;
    let e = seen.get(p.key);
    if (!e) { e = { nums: [], fused: false, spaced: true }; seen.set(p.key, e); }
    e.nums.push(+p.num);
    if (p.fused) e.fused = true;
    if (/^\d/.test(l) || /[^\s\d]\d+$/.test(l)) e.spaced = false;
    return p;
  });
  return lines.map((l, i) => {
    if (/^\d{1,4}$/.test(l)) return false;               // a page number alone on its line
    const p = parts[i];
    if (!p || !p.key || p.num == null) return true;
    const e = seen.get(p.key);
    // e.fused condemns every sighting of the key, so the spaced siblings go with it.
    return !(e && (e.fused || mtClimbs(e.nums) && !(e.spaced && e.nums.length < 3)));
  });
}

// The document's hard-wrap MARGIN — the 90th percentile of its non-blank line lengths.
//
// A high percentile, never the median: the wrap margin is where lines get CUT, so it lives at
// the top of the distribution. p90 is near the margin and survives one freak long line.
const MT_WRAP_PERCENTILE = 0.9;

function mtWrapWidth(lines) {
  const lens = (Array.isArray(lines) ? lines : [])
    .filter(l => l && String(l).trim())
    .map(l => String(l).trim().length)
    .sort((a, b) => a - b);
  if (!lens.length) return 0;
  return lens[Math.min(lens.length - 1, Math.floor(lens.length * MT_WRAP_PERCENTILE))];
}

// A line noticeably SHORTER than the wrap width, whose next line starts something new, ends a
// paragraph. The real book's extraction has no blank lines at all, so without this rule every room
// arrives as one wall of text.
//
// Hard wrapping fills every line to the margin, so a short line ended early, and a new paragraph
// opens with a capital, quote or digit. The length bound also stops an abbreviation splitting one.
//
// ⚠ Never require a full stop: that glues every sub-heading onto the paragraph below it.
//
// Err LOW on the fraction: under-splitting is invisible, over-splitting chops sentences apart.
const MT_PARA_LINE_FRACTION = 0.8;

function mtEndsParagraph(line, next, wrapWidth) {
  if (!wrapWidth) return false;
  const s = String(line == null ? '' : line).trim();
  if (!s || s.length >= wrapWidth * MT_PARA_LINE_FRACTION) return false;
  const n = String(next == null ? '' : next).trim();
  if (!n) return true;                                  // a blank line breaks it anyway
  return /^[\p{Lu}\d«"'(\[]/u.test(n);
}

// Undo the PDF's hard wrapping — the source is broken at ~60 characters with words split across
// lines, so raw it is unreadable in a 270px card.
//
//   "…нако-" + "нец"       → "…наконец"        hyphen + next line lowercase = split word
//   "…слово" + "дальше"    → "…слово дальше"   plain wrap = one space
//   ""                     → paragraph break
//
// The lowercase test is imperfect: a genuine compound wrapping at its own hyphen loses it. That
// leaves a wrong hyphen the DM can see, far cheaper than every long word glued to the next.
function mtReflow(lines, wrapWidth) {
  const src = Array.isArray(lines) ? lines : [];
  const paras = [];
  let cur = '';
  const flush = () => { const t = cur.trim(); if (t) paras.push(t); cur = ''; };
  for (let i = 0; i < src.length; i++) {
    const line = String(src[i] == null ? '' : src[i]).trim();
    if (!line) { flush(); continue; }
    if (!cur) cur = line;
    else if (/[-]$/.test(cur)) cur = /^\p{Ll}/u.test(line) ? cur.slice(0, -1) + line : cur + line;
    else cur += ' ' + line;
    // Tested on the LINE and its successor: its own length says whether it was wrapped.
    if (mtEndsParagraph(line, src[i + 1], wrapWidth)) flush();
  }
  flush();
  return paras.join('\n\n');
}

// The whole pipeline: raw text → the entries the dropdown offers.
//
// ⚠ Keep this order. Furniture first, so the reflow cannot glue a running header into the middle of
// a paragraph. Reflow last, per entry, so a heading is never absorbed into the paragraph above it.
//
// KNOWN AND ACCEPTED: a sidebar between two headings is absorbed into the preceding room, and there
// is deliberately no sidebar classifier — see DECISIONS.
//
// `sizes` is a PDF's type size per line. A room ends at the first line set larger than its own
// heading, or the last room of a chapter takes the appendix with it. A .txt has none.
const MT_SIZE_STEP = 0.5;
const MT_CHAPTER_SIZE = 2.5;
// A room's notes hold this much (ROOM_DESC_MAX, roomPanel.js); a longer room is split at its own numbered parts.
const MT_ROOM_CAP = 20000;

function parseModuleText(raw, sizes) {
  const all = mtSplitLines(raw);
  const keep = mtFurnitureKeep(all);
  const lines = all.filter((_, i) => keep[i]);
  const size = Array.isArray(sizes) && sizes.length === all.length ? sizes.filter((_, i) => keep[i]) : [];
  mtJoinWrappedHeadings(lines, size);
  // Measured over the WHOLE document: a short room would take its width from three lines.
  const wrap = mtWrapWidth(lines);
  // Type smaller than the body's is a footnote or a licence, never a heading ("15. COPYRIGHT NOTICE").
  const chars = new Map();
  size.forEach((z, i) => chars.set(z, (chars.get(z) || 0) + lines[i].length));
  const body = [...chars].sort((a, b) => b[1] - a[1]).map(e => e[0])[0];
  const cands = mtHeadingCandidates(lines, wrap).filter(c => !(size[c.i] < body)).concat(mtSpacedCandidates(lines, size, body));
  // A chapter title, set far larger than the text, starts a new part: a fortune-telling list "1-5" early in
  // the book no longer costs an appendix its rooms 1-5.
  let part = 0;
  const parts = lines.map((l, i) => (size[i] >= body * MT_CHAPTER_SIZE && /\p{L}{3}/u.test(l) ? ++part : part));
  cands.forEach(c => { c.part = parts[c.i]; });
  const heads = mtPickHeadings(cands.sort((a, b) => a.i - b.i));
  const entries = [];
  heads.forEach((h, k) => {
    let end = k + 1 < heads.length ? heads[k + 1].i : lines.length;
    for (let j = h.i + 1; size[h.i] && j < end; j++) {
      if (size[j] > size[h.i] + MT_SIZE_STEP && /\p{L}{3}/u.test(lines[j])) end = j;
    }
    // `num` is EXACTLY as the book writes it: the homoglyph fold is for sequencing only.
    const num = h.scene != null ? h.scene : (h.prefix || '') + (h.alpha ? '' : h.num + (h.letter || ''));
    const long = lines.slice(h.i + 1, end).join(' ').length > MT_ROOM_CAP;
    const pieces = [{ name: h.name, i: h.i }].concat(long ? mtRoomParts(lines, size, body, h.i + 1, end) : []);
    pieces.forEach((p, n) => entries.push({ num, name: p.name, title: mtTitle(num, p.name),
      body: mtReflow(lines.slice(p.i + 1, n + 1 < pieces.length ? pieces[n + 1].i : end), wrap) }));
  });
  // { entries } rather than a bare array, so a future field has somewhere to go.
  return { entries };
}

// An unkeyed scene has no key, so no ". " before its name.
const mtTitle = (num, name) => (num ? num + '. ' : '') + name;

// Case- and diacritic-insensitive fold for matching.
//
// ⚠ Keep the diacritic strip scoped to LATIN base letters. A blanket "NFD then drop combining
// marks" also decomposes Cyrillic, where й is и + breve, silently merging two letters that
// distinguish real words (мой / мои).
//
// ё → е is folded explicitly, because ё is routinely typed as е.
function mtFold(s) {
  return String(s == null ? '' : s)
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .replace(/[ёЁ]/g, 'е')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

// Filter + rank for the dropdown. Every query token must appear in the title, so "гл холл"
// finds "Главный холл". Returns entries, not indices — the caller has no business knowing the
// storage order.
function mtFilterEntries(entries, query) {
  const list = Array.isArray(entries) ? entries : [];
  const q = mtFold(query);
  if (!q) return list.slice();
  const toks = q.split(' ').filter(Boolean);
  const hits = [];
  list.forEach((e, i) => {
    // The key is FOLDED before comparing, or its capital prefix makes an exact match unrankable.
    const name = mtFold(e.name), title = mtFold(e.title), num = mtFold(e.num);
    if (!toks.every(t => title.includes(t) || num.startsWith(t))) return;
    let score = 3;
    if (num === q) score = 0;
    else if (name.startsWith(q) || title.startsWith(q)) score = 1;
    else if (name.includes(' ' + q)) score = 2;
    hits.push({ e, score, i });
  });
  hits.sort((a, b) => a.score - b.score || a.i - b.i);
  return hits.map(h => h.e);
}

// Which entries are already on the map, matched on the folded title. A placed entry stays
// SELECTABLE: one heading legitimately serves several polygons, so "already used" is
// information, not a lock.
function mtPlacedTitles(entries, roomNames) {
  const have = new Set((Array.isArray(roomNames) ? roomNames : []).map(mtFold).filter(Boolean));
  const placed = new Set();
  (Array.isArray(entries) ? entries : []).forEach(e => {
    if (have.has(mtFold(e.title))) placed.add(e.title);
  });
  return placed;
}

function mtProgress(entries, roomNames) {
  const total = Array.isArray(entries) ? entries.length : 0;
  return { placed: mtPlacedTitles(entries, roomNames).size, total };
}

// ─── Storage (localStorage, campaign-level) ───────────────────────────────────
// Why not sceneStore.js, and why only parsed entries: the module-text skill.

const MT_KEY = 'evermist.moduleText';
// A sanity check, NOT the quota guard — mtStore() catches the write rather than trusting this.
const MT_MAX_CHARS = 2 * 1024 * 1024;
const MT_FORMAT = 1;

// Arrays rather than objects: key names would be a fifth of the payload, and only this file reads it.
function mtSerialize(entries, sourceName) {
  return JSON.stringify({
    v: MT_FORMAT,
    src: String(sourceName || ''),
    at: Date.now(),
    e: (Array.isArray(entries) ? entries : []).map(x => [x.num, x.name, x.body]),
  });
}

// Anything unrecognised returns null: a corrupt key must never wedge the room card.
function mtDeserialize(json) {
  let o = null;
  try { o = JSON.parse(json); } catch (_) { return null; }
  if (!o || o.v !== MT_FORMAT || !Array.isArray(o.e)) return null;
  const entries = o.e
    .filter(a => Array.isArray(a) && a.length >= 3)
    .map(a => ({
      num: String(a[0]), name: String(a[1]), title: mtTitle(a[0], a[1]), body: String(a[2]),
    }));
  return { entries, sourceName: String(o.src || ''), savedAt: Number(o.at) || 0 };
}

// ─── Runtime state ────────────────────────────────────────────────────────────

let mtEntries = [];      // the loaded module's locations, in book order
let mtSourceName = '';   // the file's own name, shown in the panel

function mtLoadStored() {
  let raw = null;
  try { raw = localStorage.getItem(MT_KEY); } catch (_) { return; }
  const got = raw && mtDeserialize(raw);
  if (!got) return;
  mtEntries = got.entries;
  mtSourceName = got.sourceName;
}

// Returns { ok, error } rather than throwing: a failed write is normal when storage is full.
function mtStore(entries, sourceName) {
  const json = mtSerialize(entries, sourceName);
  if (json.length > MT_MAX_CHARS) {
    return { ok: false, error: t('That module text is too large to store ({kb} KB, limit {max} KB). ' +
      'Import one chapter at a time.', { kb: Math.round(json.length / 1024), max: Math.round(MT_MAX_CHARS / 1024) }) };
  }
  try {
    localStorage.setItem(MT_KEY, json);
    syncNoteLocal(MT_KEY);
  } catch (err) {
    return { ok: false, error: t('Browser storage is full, so nothing was saved. Free some space ' +
      'or import a smaller chapter.') + ' (' + (err && err.name ? err.name : 'error') + ')' };
  }
  mtEntries = entries;
  mtSourceName = sourceName;
  refreshRoomsControlUI();
  return { ok: true };
}

function mtClearStored() {
  try { localStorage.removeItem(MT_KEY); } catch (_) {}
  mtEntries = [];
  mtSourceName = '';
  refreshRoomsControlUI();
}

// ─── The backup bridge ────────────────────────────────────────────────────────
// These three functions are the whole contract with backup.js; the rules are in the skill.

// What mtStore() writes, or null. An absent zip entry means the backup carries no module text.
function mtBackupPayload() {
  if (!mtEntries.length) return null;
  return mtSerialize(mtEntries, mtSourceName);
}

// What is loaded, for a caller asking before it replaces. Null means adopt without asking.
function mtLoadedSourceName() {
  return mtEntries.length ? (mtSourceName || 'Module text') : null;
}

// Adopt a payload read out of a backup. Returns { ok, error } like mtStore.
//
// Replace or keep, never merge: two books share no key space, so a merged one would be neither.
function mtRestorePayload(json) {
  const got = mtDeserialize(json);
  if (!got || !got.entries.length) {
    return { ok: false, error: t('The module text in that file could not be read.') };
  }
  const st = mtStore(got.entries, got.sourceName || 'Module text');
  if (!st.ok) return st;
  // The same refresh an import does, so the panel and dropdown update without a reload.
  _mtRenderModal();
  return { ok: true };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    mtSplitLines, mtHeadingCandidate, mtHeadingCandidates, mtCanonPrefix, mtCanonLetter,
    mtPickHeadings,
    mtFurniturePart, mtDropFurniture,
    mtWrapWidth, mtEndsParagraph, mtReflow,
    parseModuleText, mtFold, mtFilterEntries, mtPlacedTitles, mtProgress,
    mtSerialize, mtDeserialize,
    MT_HEADING_MAX_NAME: require('./moduleHeadings.js').MT_HEADING_MAX_NAME, MT_FURNITURE_MIN_WORDS, MT_FURNITURE_MAX_LEN, MT_MAX_CHARS,
    MT_PARA_LINE_FRACTION, MT_WRAP_PERCENTILE,
  };
}
