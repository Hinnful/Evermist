'use strict';

// pf2Book.js — pure: a book's Pathfinder 2e boxes, or pasted text, cut into one creature's lines each for
// pf2Parse.js. A box (plDocumentBoxText) runs from a head down its width, past the creature's last line into
// lore or the next family's heading; \u0002 marks where a box cut by a foot goes on.

const PFB = (typeof module !== 'undefined' && module.exports) ? Object.assign({}, require('./pf2Parse.js'), require('./pf2Hazard.js'))
  : { pf2FromLines, pf2Unclean, PF_HEAD, PF_WRAP, PF_HAZARD_HEAD };

const PFB_CONT = '\u0002';
// The run that heads a creature's or a hazard's box: "CREATURE 6", "HAZARD 4", or the whole head when the name shares its run.
const pf2LevelRun = s => /(?:^|\s)(?:CREATURE|HAZARD)\s+-?\d+$/.test(s);
const PFB_HEADER = 12;

function _pfbLine(raw) {
  const p = String(raw).split('\u0001');
  const fonts = p.length > 2 ? p[0].split('|') : [''];
  return { raw, fonts, f: fonts[0], lead: p.length > 2 ? p[1] : '', t: p[p.length - 1].trim() };
}
const _pfbHead = t => { const s = t.replace(/\u0003/g, ' '); return PFB.PF_HEAD.test(s) || PFB.PF_HAZARD_HEAD.test(s); };

// One creature's lines from a box: from its head to the first line that is not its own. Null when the head
// heads no stat block: an encounter's line pointing at a creature printed elsewhere.
function pf2BoxLines(raws) {
  const lines = raws.map(_pfbLine).filter(l => l.t && !/^\d{1,4}$/.test(l.t));
  // A hazard prints Stealth where a creature prints Perception, and may print no AC or HP: its box's own fonts are
  // gathered down to its Disable then.
  const hazard = PFB.PF_HAZARD_HEAD.test(lines.length ? lines[0].t.replace(/\u0003/g, ' ') : '');
  const per = lines.findIndex((l, k) => k <= PFB_HEADER && (hazard ? /^(?:Stealth|Description|Disable)\b/ : /^Perception\b/).test(l.t));
  const acAt = lines.findIndex(l => /^AC\u0003?\s*\d/.test(l.t));
  const ac = acAt >= 0 || !hazard ? acAt : lines.findIndex(l => /^Disable\b/.test(l.t));
  if (per < 0 || ac < 0) return null;
  const fonted = !!lines[0].f;
  const label = lines[per].lead, headFont = lines[0].f;
  const hp = lines.findIndex((l, k) => k > ac && (hazard ? /^(?:[\p{L}’'-]+\s+){0,2}(?:HP|Hardness)\b/u : /^HP\b/).test(l.t));
  const own = new Set();
  for (const l of lines.slice(0, (hp > 0 ? hp : ac) + 1)) l.fonts.concat(l.lead).forEach(f => own.add(f));
  const foreign = l => !l || l.t !== PFB_CONT && !own.has(l.lead) && !l.fonts.some(f => own.has(f));
  const out = [lines[0].raw];
  let cont = false, astray = false;
  for (let k = 1; k < lines.length; k++) {
    const l = lines[k];
    if (l.t === PFB_CONT) { cont = true; continue; }
    if (_pfbHead(l.t)) break;
    // Past a foot, a hazard field the box already printed is another hazard's: the box goes on somewhere else.
    const field = hazard && cont && (l.t.match(/^(Stealth|Description|Disable)\u0003/) || [])[1];
    if (field && out.some(r => _pfbLine(r).t.startsWith(field + '\u0003'))) { astray = true; break; }
    if (!fonted || k <= per) { out.push(l.raw); continue; }
    if (foreign(l)) break;
    // A caption or a tab in capitals set in the box's own font: "CROCODILE".
    if (l.f !== headFont && !/\u0003/.test(l.t) && /^[^\p{Ll}]{3,30}$/u.test(l.t) && /\p{Lu}{3}/u.test(l.t)) continue;
    // A family's heading over its lore, set in the label font with nothing after it.
    const next = lines[k + 1];
    if (l.lead === label && l.fonts.length === 1 && !/\u0003/.test(l.t) && (foreign(next) || next.f === headFont)) break;
    // An aside boxed inside the creature's box, under a heading in the head's font: the creature goes on at its
    // Speed. Past its Speed, such a heading (an animal companion's, a variant's) ends it.
    if (k > ac && l.f === headFont && l.lead === headFont) {
      if (out.some(r => /^Speed\b/.test(_pfbLine(r).t))) break;
      let m = k + 1;
      while (m < lines.length && !(lines[m].lead === label && /^Speed\b/.test(lines[m].t)) && !_pfbHead(lines[m].t) && !/^Perception\b/.test(lines[m].t)) m++;
      if (m >= lines.length || !/^Speed\b/.test(lines[m].t)) break;
      k = m - 1;
      continue;
    }
    // Past a foot, the next column starts with this creature's own line or not at all.
    if (cont && out.length && k === lines.findIndex(x => x.t === PFB_CONT) + 1 && l.lead !== label && !/^\p{Ll}/u.test(l.t)) break;
    out.push(l.raw);
  }
  // A sentence left open where the box was cut goes on somewhere this reader did not follow. A Strike, a spell
  // list or a list item ends without a full stop.
  let at = out.length - 1;
  while (at > 0 && (_pfbLine(out[at]).lead !== label || PFB.PF_WRAP.test(_pfbLine(out[at]).t))) at--;
  const last = _pfbLine(out[out.length - 1]), opener = _pfbLine(out[at]).t;
  const foot = lines.findIndex(x => x.t === PFB_CONT);
  const ends = [lines[lines.length - 1].raw].concat(foot > 0 ? lines[foot - 1].raw : []);
  // A rule printed elsewhere is cited by its numbers: "Trample [three-actions] Huge or smaller, foot, DC 36".
  const prose = /\u0003/.test(opener) && !/^(?:Melee|Ranged|Speed|HP|AC|Rituals|•)|^[^\u0003]* Spells\b/.test(opener) &&
    !/\bDC \d+$|Rupture \d+$|\bStage \d+ [^.]*$/.test(last.t);
  const cut = fonted && prose && !/[.)\]:!?]$/.test(last.t) && (ends.includes(last.raw) || foot >= 0 && !out.slice(1).some(r => lines.findIndex(x => x.raw === r) > foot));
  return Object.defineProperty(out, 'cut', { value: cut || astray });
}

// Every creature in a book's box text or a paste, read and judged; `unclean` says why one cannot be trusted.
function pf2BlocksInText(text) {
  const chunks = [];
  const all = String(text || '').split('\n');
  // A book's boxes are apart by a blank line, and a head further down a box is another box's, read there.
  const boxed = all.some(raw => raw.includes('\u0001'));
  let open = false;
  for (const raw of all) {
    const t = _pfbLine(raw).t;
    if (!t) { open = false; continue; }
    if (_pfbHead(t) && !(boxed && open)) { chunks.push([raw]); open = true; } else if (chunks.length && open) chunks[chunks.length - 1].push(raw);
  }
  const out = [];
  for (const c of chunks) {
    const lines = pf2BoxLines(c);
    if (!lines) continue;
    const b = PFB.pf2FromLines(lines);
    if (b) out.push(Object.defineProperty(b, 'unclean', { value: lines.cut ? 'cut off at the foot of a page' : PFB.pf2Unclean(b) }));
  }
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { pf2BlocksInText, pf2BoxLines, pf2LevelRun };
}
