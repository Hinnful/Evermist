'use strict';
// moduleHeadings.js — which lines of a module's text are its places' headings: the shapes a key takes,
// an encounter's threat, list items, and the sequence that tells a heading from a cross-reference.
// Pure; moduleText.js runs it. Every rule is in the module-text skill.

// A heading's NAME, not the line: the bound stops wrapped prose passing the shape test.
const MT_HEADING_MAX_NAME = 48;

// Does this line have the SHAPE of a heading? mtPickHeadings() decides whether it really is one.
//
// ⚠ \p{Lu}, never [A-Z]: one shop's six rooms come out of the book as Cyrillic А, В, С, Е mixed
// with Latin D and F.
//
// The number may carry ONE CAPITAL PREFIX ("К12.") and ONE TRAILING LETTER, a SUB-LOCATION ("N6А"
// is a room inside "N6"). Both reach the room's name, because that is what the DM says out loud.
//
// TWO patterns, because a prefixed key is itself evidence of a heading, so it is allowed a
// lowercase name where a bare-numbered one is not.
// ⚠ A DASH separator only where a PREFIX vouches for the key. Allowing "1 - Clockwork Rats" hands
// the sequence to the first random-encounter table in the book and costs every room after it.
const MT_HEADING_RE      = /^(\p{Lu})(\d{1,3})(\p{L})?(?:[.:]|[ ]?[–—-])[ ](\p{L}.*)$/u;
const MT_HEADING_RE_BARE = /^()(\d{1,3})(\p{L})?[.:][ ](\p{L}.*)$/u;

// ⚠ KEEP THIS LIST CLOSED. "Глава 1:" and "Карта 1:" carry the identical shape, so a rule open
// enough to admit one more place word admits a book's whole contents page as rooms.
const MT_AREA_WORDS = /^(area|room|location|область|помещение|комната|локация|зона)$/i;
const MT_HEADING_RE_WORD = /^(\p{Lu}\p{L}+)[ ](\d{1,3})(\p{L})?(?:[.:]|[ ]?[–—-])[ ](\p{L}.*)$/u;
// A letter alone keys an overland place ("E. The Old Fort" holds E1-E6). Fewer than MT_LETTER_RUN
// from A is a lettered list.
const MT_HEADING_RE_LETTER = /^(\p{Lu})()()\.[ ](\p{L}.*)$/u;
const MT_LETTER_RUN = 3;

// A Pathfinder encounter's threat closes its heading, maybe fused on ("HallModerate 9"), or with no
// level in a scenario ("A. Local Wildlife Moderate"). It belongs to the fight, so it is cut off; a
// threat line with a level and no key is a scene of its own. Title or capitals only, so "Below 3" stays.
const MT_THREAT_WORD = '(?:Trivial|Low|Moderate|Severe|Extreme|TRIVIAL|LOW|MODERATE|SEVERE|EXTREME)';
const MT_THREAT = MT_THREAT_WORD + '(?: (?:to|TO) ' + MT_THREAT_WORD + ')?';
const MT_THREAT_RE = new RegExp('^(.*?\\S)(?:[ ]?' + MT_THREAT + ' (-?\\d{1,2})| ' + MT_THREAT + ')$', 'u');
const MT_SCENE_RE = /^(?:(\d{1,3}) )?(\p{Lu}.*)$/u;
const MT_HEADING_RE_SPACED = /^(\d{1,3}) (\p{Lu}\p{Ll}+(?: [\p{L}’']+)*)$/u;

function mtHeadingCandidate(line) {
  const raw = String(line == null ? '' : line);
  const threat = MT_THREAT_RE.exec(raw);
  const s = threat ? threat[1] : raw;
  let m = MT_HEADING_RE.exec(s) || MT_HEADING_RE_BARE.exec(s);
  if (!m) {
    m = MT_HEADING_RE_WORD.exec(s);
    // The space rides in the prefix so the key reads "Area 1" the way the book writes it.
    if (m) m = MT_AREA_WORDS.test(m[1]) ? [m[0], m[1] + ' ', m[2], m[3], m[4]] : null;
  }
  const alpha = !m && MT_HEADING_RE_LETTER.exec(s);
  if (alpha && /\p{Lu}/u.test(alpha[4])) m = alpha;
  if (!m) {
    const sc = threat && threat[2] != null && MT_SCENE_RE.exec(s);
    return sc && sc[2].length <= MT_HEADING_MAX_NAME ? { prefix: '', num: 0, letter: '', name: sc[2], scene: sc[1] || '' } : null;
  }
  // A single TRAILING PERIOD is allowed and stripped — the book has headings like "К43. Ванная
  // комната." and rejecting them lost real rooms. Mid-clause endings still disqualify a line.
  const name = m[4].trim().replace(/\.$/, '').trim();
  if (!name || name.length > MT_HEADING_MAX_NAME) return null;
  // A bare number is no evidence, so its name must carry a capital somewhere - prose that opens
  // lower-case does not. Small caps extract lower: "14. theChronometer of Harmony" is a room.
  if (!m[1] && !/\p{Lu}/u.test(name)) return null;
  if (/[,;:!?-]$/.test(name)) return null;   // ends mid-clause or mid-word, so it is prose
  // Two sentences sharing a line. A period after THREE letters or fewer is an abbreviation
  // instead - "Mrs. Peal's Bakery" is one room and rejecting it lost one.
  if (/\p{L}{4,}\.[ ]/u.test(name)) return null;
  return { prefix: m[1], num: m === alpha ? 0 : parseInt(m[2], 10), letter: m[3] || '', name,
    ...m === alpha && { alpha: true }, ...threat && { threat: true } };
}

// Every shape-matching line, MINUS the ones local context exposes as list items.
//
// A numbered list in prose is shaped exactly like a heading. Two language-neutral signals separate
// them: the previous non-blank line ends with a COLON, and the line above is itself a flagged list
// item numbered one lower. ⚠ Rooted in the colon, never in any adjacent pair, which would eat an
// ordinary run of headings.
//
// KNOWN LIMITATION: a numbered list before the first real heading, not introduced by a colon, is
// indistinguishable from the room sequence. The import panel's list shows the DM that.
//
// A third signal, and the strongest: a heading is typeset on its own line and stops short, while
// wrapped prose FILLS THE COLUMN. A candidate reaching the wrap margin is a numbered sentence,
// and one of those costs every room after it by pushing the sequence past them.
//
// ⚠ wrapWidth is the CALLER'S, like mtEndsParagraph's, and the rule is OFF below MT_WRAP_MIN:
// a document of nothing but headings measures its margin off the longest of them, and would then
// reject it. Real books here wrap between 49 and 66 characters; narrower is not a typeset column.
const MT_HEADING_LINE_FRACTION = 0.85;
const MT_WRAP_MIN = 40;

function mtHeadingCandidates(lines, wrapWidth) {
  const out = [];
  const isList = new Array(lines.length).fill(false);
  const full = wrapWidth >= MT_WRAP_MIN ? wrapWidth * MT_HEADING_LINE_FRACTION : Infinity;
  for (let i = 0; i < lines.length; i++) {
    const c = mtHeadingCandidate(lines[i]);
    if (!c) continue;
    // ⚠ FLAG it, never merely skip it: a numbered sentence IS a list item, and dropping it
    // silently breaks the chain below, so the short items after it read as headings.
    if (lines[i].length >= full) { isList[i] = true; continue; }

    let prev = i - 1;
    while (prev >= 0 && !lines[prev]) prev--;      // skip blanks to the last line with text
    const introduced = prev >= 0 && /:$/.test(lines[prev]);
    // A bare number inside a wrapped sentence: "or fall asleep" / "2. A sleeper wakes" / "when shaken".
    let next = i + 1;
    while (next < lines.length && !lines[next]) next++;
    const wrapped = !c.prefix && c.scene == null && prev >= 0 && /[\p{Ll}-]$/u.test(lines[prev]) && /^\p{Ll}/u.test(lines[next] || '');
    const above = prev >= 0 ? mtHeadingCandidate(lines[prev]) : null;
    const continues = !!(above && isList[prev] && above.prefix === c.prefix &&
                         above.letter === c.letter && above.num === c.num - 1);

    if (introduced || continues || wrapped) { isList[i] = true; continue; }
    out.push({ ...c, i });
  }
  return out;
}

// Which candidates are ACTUALLY headings: each one continuing the sequence FOR ITS OWN PREFIX.
//
// ⚠ Greedy continuation, never longest-increasing-subsequence: a list restarting at 1 between rooms
// 12 and 13 forms a longer chain than the rooms, so LIS picks the list. A number that does not
// exceed the last heading is a restart, and a restart is never a heading.
//
// Per-prefix, because a module keys each area separately and one shared counter would reject К1 and
// lose the chapter. Two UNPREFIXED chapters still collide — import one chapter at a time.
//
// The prefix is CANONICALISED for sequencing, never for display, or the same chapter keyed with
// both Cyrillic К and Latin K becomes two sequences that reject each other's numbers.

// Lookahead for the sequence's successor. Small: the false heading sits in the current room.
const MT_SUCCESSOR_LOOKAHEAD = 5;

// A bare-numbered run starts again in each part of the book (`part`, from parseModuleText's type sizes).
const mtSeqKey = c => mtCanonPrefix(c.prefix) + (c.prefix ? '' : '\u0002' + (c.part || 0));

function mtSuccessorAhead(list, i, p, want) {
  for (let j = i + 1, seen = 0; j < list.length && seen < MT_SUCCESSOR_LOOKAHEAD; j++) {
    if (mtSeqKey(list[j]) !== p) continue;
    seen++;
    if (list[j].num === want) return true;
  }
  return false;
}

function mtPickHeadings(cands) {
  const list = Array.isArray(cands) ? cands : [];
  const out = [];
  const last = new Map();
  const subs = new Map();                            // "prefix#number" → the letters already taken
  list.forEach((c, i) => {
    if (c.scene != null) { out.push(c); return; }
    // Off the letter run, a threat still makes it a place: "F. Old Mill Severe 6" stands alone.
    const L = c.alpha && mtCanonLetter(c.prefix).codePointAt(0), at = last.get('\u0001');
    if (c.alpha && (at == null ? L === 65 : L > at && L <= at + MT_SUCCESSOR_LOOKAHEAD)) last.set('\u0001', L);
    else if (c.alpha && !c.threat) return;
    if (c.alpha) { out.push(c); return; }
    const p = mtSeqKey(c);
    const prev = last.has(p) ? last.get(p) : 0;

    // ⚠ A SUB-LOCATION sequences on UNIQUENESS of its letter under its parent number, never on
    // letter order, which cannot work across mixed alphabets: folding Cyrillic А/Б/В onto the Latin
    // scale lands В below Б and the room vanishes.
    //
    // The parent bounds it instead: a sub may sit on the number the sequence has reached, or open
    // the next one. A sub numbered BELOW the current room is a body-text cross-reference.
    if (c.letter) {
      if (c.num < prev) return;
      if (c.num > prev) {
        if (prev > 0 && c.num > prev + 1 && mtSuccessorAhead(list, i, p, prev + 1)) return;
        last.set(p, c.num);
      }
      const key = p + '#' + c.num;
      let taken = subs.get(key);
      if (!taken) { taken = new Set(); subs.set(key, taken); }
      const L = mtCanonLetter(c.letter);
      if (taken.has(L)) return;
      taken.add(L);
      out.push(c);
      return;
    }

    if (c.num <= prev) return;                       // a restart is never a heading

    // PREFER THE IMMEDIATE SUCCESSOR, but only once the sequence has STARTED. A cross-reference
    // inside a room's text is shaped exactly like a heading, and a stray "К7." inside К1 pushes
    // the sequence to 7 and costs six rooms. So a forward JUMP is only taken when nothing just
    // ahead continues properly; plain gaps still work, since "1, 4, 9" has no 2 to prefer.
    //
    // ⚠ Keep the prev > 0 guard. Without it the FIRST candidate means "prefer whatever starts at
    // 1", so a numbered list beats rooms keyed from 11 and the chapter is lost.
    if (prev > 0 && c.num > prev + 1 && mtSuccessorAhead(list, i, p, prev + 1)) return;
    last.set(p, c.num);
    out.push(c);
  });

  // ⚠ "proceed to Area 6: Storeroom." is a sentence, and it opens a sequence of its own where
  // nothing can contradict it. A keyed chapter RUNS and it is KEYED FROM 1; two references to the
  // same book make a run on their own, so the count alone lets both in. Letter prefixes need
  // neither check - prose does not write "K12." at the start of a line.
  const runs = new Map();
  out.forEach(c => {
    const p = mtCanonPrefix(c.prefix);
    const r = runs.get(p) || { n: 0, first: Infinity };
    runs.set(p, { n: r.n + 1, first: Math.min(r.first, c.num) });
  });
  const letters = out.filter(c => c.alpha).length;
  return out.filter(c => {
    if (c.alpha) return letters >= MT_LETTER_RUN || c.threat;
    if (!MT_AREA_WORDS.test(String(c.prefix).trim())) return true;
    const r = runs.get(mtCanonPrefix(c.prefix));
    return r.n > 1 && r.first === 1;
  });
}

// Cyrillic capitals a reader cannot tell from a Latin one, folded onto the Latin. Only these.
const MT_HOMOGLYPHS = { 'А':'A','В':'B','Е':'E','К':'K','М':'M','Н':'H','О':'O','Р':'P','С':'C','Т':'T','У':'Y','Х':'X' };

function mtCanonPrefix(prefix) {
  const p = String(prefix == null ? '' : prefix);
  return MT_HOMOGLYPHS[p] || p;
}

// Same fold plus a case fold: a sub-letter may be written either way, so "N6e" is "N6Е".
function mtCanonLetter(letter) {
  return mtCanonPrefix(String(letter == null ? '' : letter).toUpperCase());
}

// A scenario wraps a keyed heading onto the line with its threat: "B. Muddy" / "Crossing Moderate".
// Joined in place, with the type sizes kept in step.
function mtJoinWrappedHeadings(lines, size) {
  for (let i = lines.length - 2; i >= 0; i--) {
    const t = MT_THREAT_RE.exec(lines[i + 1]);
    if (!t || t[2] != null || t[1].length > MT_HEADING_MAX_NAME / 2 || !/^\p{Lu}/u.test(t[1])) continue;
    if (!mtHeadingCandidate(lines[i]) || MT_THREAT_RE.test(lines[i])) continue;
    lines.splice(i, 2, lines[i] + ' ' + lines[i + 1]);
    size.splice(i + 1, 1);
  }
}

// A key with no period ("1 Store Room") counts only in heading type, and a name seen twice is a
// running head ("6 Introduction", "8 Introduction"); "1 SQUARE = 5 FEET" labels a map.
const MT_SPACED_SIZE = 1.25;
function mtSpacedCandidates(lines, size, body) {
  const spaced = lines.map((l, i) => size[i] >= body * MT_SPACED_SIZE && MT_HEADING_RE_SPACED.exec(l));
  return spaced.map((m, i) => m && spaced.filter(x => x && x[2] === m[2]).length === 1 &&
    { prefix: '', num: +m[1], letter: '', name: m[2], i }).filter(Boolean);
}

// A room's own numbered parts: a word and a number alone on a line in heading type ("Crypt 1", "Crypt 2"), the
// longest run of one word from 1. parseModuleText asks only for a room too long for its notes, because "Round 1"
// in a fight's text has the same shape and belongs to its room.
const MT_PART_RE = /^(\p{Lu}\p{L}+) (\d{1,3})$/u;
function mtRoomParts(lines, size, body, from, to) {
  const runs = new Map();
  for (let i = from; i < to; i++) {
    const m = size[i] > body && MT_PART_RE.exec(lines[i]);
    if (!m) continue;
    const run = runs.get(m[1]) || runs.set(m[1], []).get(m[1]);
    const n = +m[2], last = run.length ? run[run.length - 1].n : 0;
    if (last ? n > last : n === 1) run.push({ n, name: lines[i], i });
  }
  const best = [...runs.values()].sort((a, b) => b.length - a.length)[0] || [];
  return best.length >= MT_LETTER_RUN ? best : [];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    mtHeadingCandidate, mtHeadingCandidates, mtPickHeadings, mtCanonPrefix, mtCanonLetter,
    mtJoinWrappedHeadings, mtSpacedCandidates, mtRoomParts, MT_HEADING_MAX_NAME,
  };
}
