'use strict';

// spellPdf.js — a PDF book's spells, from its lines as "font\u0001lead\u0001text" (plDocumentBlockText): D&D's by a
// level line with the casting time under it, Pathfinder's by a "NAME SPELL n" head in capitals. Page furniture and
// broken words go through the Bestiary's book reader first (statBlockBook.js), the fields through spellParse.js's.

const SPF = (typeof module !== 'undefined' && module.exports)
  ? Object.assign({}, require('./spellParse.js'), (({ _bkLines, statBlockHeadAt }) => ({ _bkLines, statBlockHeadAt }))(require('../combat/statBlockBook.js')))
  : { _sprLevel, _sprComponents, SPR_DND_FIELDS, SPR_DND_HIGHER, SPR_PF_FIELDS, _sprPfRecord, _sprPfFinish, spellUnclean, _bkLines, statBlockHeadAt };

// A cantrip's upgrade as the 2024 Russian book prints it, on top of the sites' labels.
const SPF_HIGHER = /^(?:Улучшение заговора|Использование ячейки более высокого уровня)\s*[.:]\s*/i;
const SPF_RITUAL = /^(?:ritual|ритуал)$/i;
const SPF_PF_HEAD = /^([A-Z][A-Z0-9'’,:\- ]*?[A-Z0-9'’)])\s*((?:\[[a-z-]+\]\s*(?:(?:TO|OR)\s*)?)*)\s*(SPELL|CANTRIP|FOCUS|RITUAL)\s+(\d{1,2})$/;
const SPF_PF_LABELS = ['Traditions', 'Tradition', 'Cast', 'Range', 'Area', 'Targets', 'Target', 'Defense', 'Saving Throw',
  'Duration', 'Trigger', 'Requirements', 'Requirement', 'Cost'];
const SPF_PF_LABEL = new RegExp('^(' + SPF_PF_LABELS.join('|') + ')\\s+(?=\\S)');
const SPF_PF_HEIGHT = /^Heightened\s*\((?:\+\d+|\d+(?:st|nd|rd|th))\)/;
// Illusion is still a trait after the remaster; the other schools are gone.
const SPF_PF_SCHOOL = /\b(?:ABJURATION|CONJURATION|DIVINATION|ENCHANTMENT|EVOCATION|NECROMANCY|TRANSMUTATION)\b/;
// A thumb tab in the page's margin, "N–R", alone or fused onto the line beside it.
const SPF_TAB = /^\p{Lu}(?:[–-]\p{Lu})?$/u;
// A page number alone, or printed twice over ("331331"), on its line or after a sentence's end.
const SPF_PAGE = /^(?:\d{2,3}|(\d{2,3})\1)$/;
const SPF_PAGE_FUSED = /(?<=[.)])\s+(\d{2,3})\1$/;
const SPF_FURNITURE_LEN = 24;
const SPF_FURNITURE_SEEN = 10;
const SPF_TAB_FUSED = /(?<=[\p{Ll}\d][.,;]?)\p{Lu}[–-]\p{Lu}$/u;
const SPF_SMALL = new Set(['of', 'the', 'and', 'to', 'in', 'on', 'with', 'for', 'or', 'a', 'an', 'from']);
// A paragraph ends on a line this much shorter than the column's long lines.
const SPF_PARA = 0.8;
// A D&D spell's own table or sub-heading ("Знамения", "Исходы телепортации") sits in the name font this close above the
// next spell; a summon's stat block boxed beside the text belongs to another spell and still ends it.
const SPF_TABLE_REACH = 80;
// A boxed stat block runs no longer than this to the next spell.
const SPF_BOX_REACH = 120;

// Soft hyphens and the run of hyphens SRD 5.1 prints in "3rd-­‐‑level": one hyphen, kept at a line's end so the break
// still joins.
const _spfDehyphen = text => String(text || '').replace(/­(?=\n|$)/g, '-').replace(/­/g, '')
  .replace(/[-‐‑]{2,}/g, '-').replace(/‐/g, '-');

// Latin letters inside a Russian word, as a text layer sets them: "cоматический".
const _spfCyr = s => s.replace(/[cCoOaAeEpPxX](?=[а-яё])|(?<=[а-яё])[cCoOaAeEpPxX]/g, c => 'сСоОаАеЕрРхХ'['cCoOaAeEpPxX'.indexOf(c)]);

// The column's long-line length: the 90th percentile of the lines in the book's text font.
function _spfWrap(lines) {
  const n = new Map();
  for (const l of lines) n.set(l.f, (n.get(l.f) || 0) + 1);
  const font = [...n].sort((a, b) => b[1] - a[1])[0];
  const ls = lines.filter(l => font && l.f === font[0]).map(l => l.t.length).sort((a, b) => a - b);
  return ls.length ? ls[Math.floor(ls.length * 0.9)] : 0;
}

// Wrapped lines into paragraphs: a short line after a finished sentence ends one, a line opening in another font than
// the line above (a bold run-in label) opens one.
function _spfParas(lines, wrap) {
  const out = [];
  let prev = null;
  for (const l of lines) {
    const opens = !prev || (/[.!?:»)]$/.test(prev.t) && prev.t.length < wrap * SPF_PARA) || (l.lead && l.lead !== prev.f && /^\p{Lu}/u.test(l.t));
    if (opens) out.push(l.t);
    else out[out.length - 1] += (/[-‑]$/.test(out[out.length - 1]) ? '' : ' ') + l.t;
    prev = l;
  }
  return out;
}

// ── D&D ─────────────────────────────────────────────────────────────────────

const _spfField = t => SPF.SPR_DND_FIELDS.find(([, re]) => re.test(t));
const _spfCast = t => SPF.SPR_DND_FIELDS[0][1].test(t) && /\S/.test(t.replace(SPF.SPR_DND_FIELDS[0][1], ''));

// A parenthesis from line `i` on, wrapped over at most two more lines: [inner text, the line after it].
function _spfParen(lines, i, from) {
  let s = from;
  let j = i;
  while (!s.includes(')') && j < i + 2 && lines[j + 1]) s += ' ' + lines[++j].t;
  const m = s.match(/^\(?([^)]*)\)?\s*$/);
  return m ? [m[1].replace(/\s+/g, ' ').trim(), j + 1] : null;
}

// The head at line `i`, a level line with the casting time under it: { level, school, classes, cast } or null.
function _spfLevelAt(lines, i) {
  const t = lines[i].t, open = t.indexOf('(');
  const lv = SPF._sprLevel(open > 0 ? t.slice(0, open).trim() : t);
  if (!lv) return null;
  const head = { level: lv.level, school: lv.school.trim(), classes: '', cast: i + 1 };
  if (open > 0) {
    const p = _spfParen(lines, i, t.slice(open));
    if (!p) return null;
    if (SPF_RITUAL.test(p[0])) head.school += ' (' + p[0] + ')';
    else head.classes = p[0];
    head.cast = p[1];
  }
  // The classes on a line of their own under the level: "(Бард, волшебник, …)".
  if (!head.classes && lines[head.cast] && lines[head.cast].t.startsWith('(')) {
    const p = _spfParen(lines, head.cast, lines[head.cast].t);
    if (p && !SPF_RITUAL.test(p[0])) { head.classes = p[0]; head.cast = p[1]; }
  }
  return head.cast <= i + 4 && lines[head.cast] && _spfCast(lines[head.cast].t) ? head : null;
}

// The name above the level line, and the English one in brackets between them; a name wrapped onto a second line in
// its own font joins it. Index of its first line, or -1 when the line above is no name.
function _spfName(lines, i, rec) {
  let k = i - 1;
  const br = lines[k] && lines[k].t.match(/^\[([^\]]+)\]$/);
  if (br) { rec.nameEn = br[1].trim(); k--; }
  const l = lines[k];
  if (!l || l.t.length > 60 || /[.:;,]$/.test(l.t) || _spfField(l.t)) return -1;
  rec.name = l.t;
  if (/^\p{Ll}/u.test(l.t) && lines[k - 1] && lines[k - 1].f === l.f) rec.name = lines[--k].t + ' ' + l.t;
  const inline = rec.name.match(/^(.*?)\s*\[([^\]]+)\]$/);
  if (inline) { rec.name = inline[1]; rec.nameEn = rec.nameEn || inline[2].trim(); }
  return k;
}

// The fields from the casting time on, a wrapped value carried onto its next line; the index after them.
function _spfFields(lines, from, rec) {
  let i = from, key = null;
  for (; i < lines.length; i++) {
    const t = lines[i].t, f = _spfField(t);
    if (f) { key = f[0]; rec[key] = t.replace(f[1], '').trim(); continue; }
    const v = rec[key] || '';
    const open = (v.match(/\(/g) || []).length > (v.match(/\)/g) || []).length;
    if (!open && !(key !== 'duration' && /^[\p{Ll}\d]/u.test(t)) && !(/[,-]$/.test(v))) break;
    rec[key] = (v + (/-$/.test(v) ? '' : ' ') + t).trim();
  }
  return i;
}

function _spfDndHeads(lines) {
  const heads = [];
  for (let i = 1; i < lines.length; i++) {
    const head = _spfLevelAt(lines, i);
    if (!head) continue;
    const rec = { system: 'dnd', name: '', nameEn: '', level: head.level, school: head.school, castTime: '', range: '',
      components: '', material: '', duration: '', classes: head.classes, text: '', higher: '', edition: head.classes ? '2024' : '2014' };
    const start = _spfName(lines, i, rec);
    if (start < 0) continue;
    heads.push({ start, rec, body: _spfFields(lines, head.cast, rec) });
    i = head.cast;
  }
  return heads;
}

function _spfDndFinish(rec, body, wrap) {
  const text = [], higher = [];
  let into = text;
  for (const p of _spfParas(body, wrap)) {
    const label = SPF.SPR_DND_HIGHER.test(p) ? SPF.SPR_DND_HIGHER : SPF_HIGHER.test(p) ? SPF_HIGHER : null;
    if (label) { into = higher; const rest = p.replace(label, ''); if (rest) higher.push(rest); continue; }
    into.push(p);
  }
  Object.assign(rec, SPF._sprComponents(_spfCyr(rec.components)));
  rec.classes = rec.classes.replace(/\s*,\s*/g, ', ');
  rec.text = text.join('\n');
  rec.higher = higher.join('\n');
  return rec;
}

// ── Pathfinder 2e ───────────────────────────────────────────────────────────

// A line in capitals, a word fused onto its start from elsewhere cut ("toAUDITORY CONCENTRATE"); '' for any other.
const _spfCaps = t => { const c = t.replace(/^\p{Ll}{1,3}(?=\p{Lu}{2})/u, ''); return /\p{Ll}/u.test(c) ? '' : c; };

const _spfTitle = s => s.toLowerCase().split(/\s+/).map((w, i) => (i && SPF_SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');

function _spfPfHeads(lines) {
  const heads = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].t.match(SPF_PF_HEAD);
    if (!m) continue;
    // An artist's-credit cut in the Bestiary's reader can leave only a word fused onto the traits line: "to".
    let j = lines[i + 1] && /^\p{Ll}{1,3}$/u.test(lines[i + 1].t) ? i + 2 : i + 1;
    // The traits or the fields sit under the head: a head with neither is a table row or a contents line.
    if (!lines[j] || !_spfCaps(lines[j].t) && !SPF_PF_LABEL.test(lines[j].t)) continue;
    const rec = SPF._sprPfRecord();
    rec.name = rec.nameEn = _spfTitle(m[1]);
    rec.level = +m[4];
    rec.kind = m[3].toLowerCase();
    rec.actions = (m[2].match(/\[([a-z-]+)\]/g) || []).map(g => g.slice(1, -1)).join(' to ');
    const traits = [];
    while (lines[j] && _spfCaps(lines[j].t) && !SPF_PF_HEAD.test(lines[j].t) && j < i + 4) traits.push(_spfCaps(lines[j++].t));
    rec.traits = traits.join(' ').split(/\s+/).filter(Boolean).map(_spfTitle);
    heads.push({ start: i, rec, body: _spfPfFields(lines, j, rec), legacy: SPF_PF_SCHOOL.test(traits.join(' ')) });
    i = j - 1;
  }
  return heads;
}

// The label lines, "Range 120 feet; Targets 1 creature" cut at each label; a value wrapped onto a lowercase line
// carries on. The index after them.
function _spfPfFields(lines, from, rec) {
  let i = from, key = null;
  for (; i < lines.length; i++) {
    const t = lines[i].t;
    if (!SPF_PF_LABEL.test(t)) {
      if (key && /^\p{Ll}/u.test(t)) { rec[key] += ' ' + t; continue; }
      break;
    }
    for (const seg of t.split(new RegExp(';\\s*(?=(?:' + SPF_PF_LABELS.join('|') + ')\\s)'))) {
      const m = seg.match(SPF_PF_LABEL);
      key = m && Object.keys(SPF.SPR_PF_FIELDS).find(k => SPF.SPR_PF_FIELDS[k].test(m[1]));
      if (key) rec[key] = seg.slice(m[0].length).replace(/;\s*$/, '').trim();
    }
  }
  return i;
}

function _spfPfFinish(head, body, wrap) {
  const rec = head.rec, text = [], higher = [];
  // From the first Heightened entry on, everything is heightened.
  for (const p of _spfParas(body, wrap)) (SPF_PF_HEIGHT.test(p) || higher.length ? higher : text).push(p);
  // A legacy book's Cast holds the actions and the components: "[two-actions] somatic, verbal".
  const glyph = rec.cast.match(/^((?:\[[a-z-]+\]\s*(?:to\s*)?)+)\s*/i);
  if (glyph) {
    if (!rec.actions) rec.actions = (glyph[1].match(/\[([a-z-]+)\]/g) || []).map(g => g.slice(1, -1)).join(' to ');
    rec.cast = rec.cast.slice(glyph[0].length);
  }
  rec.text = text.join('\n');
  rec.higher = higher.join('\n');
  rec.edition = head.legacy || /\b(?:somatic|verbal|material)\b/i.test(rec.cast) ? 'legacy' : 'remaster';
  return SPF._sprPfFinish(rec);
}

// ── The book ────────────────────────────────────────────────────────────────

// A body ends at the next spell, or at a line in a heading font: the font the spells' names are set in, or one no
// spell's text between two spells uses. A chapter title, an appendix, a section such as "Заговоры" or a sidebar closes
// the spell before it. The last spell's text runs on into what follows, so only a lone spell's is counted.
function _spfHeadFonts(lines, heads) {
  const named = new Set(heads.map(h => lines[h.start].f));
  const inBody = new Set();
  heads.forEach((h, n) => {
    const end = n + 1 < heads.length ? heads[n + 1].start : heads.length === 1 ? lines.length : h.body;
    for (let k = h.body; k < end; k++) if (!lines[k].furn) inBody.add(lines[k].f);
  });
  return f => named.has(f) || !inBody.has(f);
}

// The margin's furniture the Bestiary's reader leaves: a thumb tab ("N–R") goes; a short line printed page after page in
// a font the text is not set in ("Player Core", a chapter's tab "Spells" and "77") is marked `furn` and kept out of a
// spell's text, and cut where it is fused into a line. Only marked: a level line ("Заговор, воплощение") repeats as
// often and has to stay to be found.
function _spfUnfurnish(raw) {
  const tally = new Map(), byFont = new Map();
  for (const l of raw) {
    byFont.set(l.f, (byFont.get(l.f) || 0) + 1);
    if (l.t.length <= SPF_FURNITURE_LEN) tally.set(l.f + '\u0001' + l.t, (tally.get(l.f + '\u0001' + l.t) || 0) + 1);
  }
  const text = new Set([...byFont].sort((a, b) => b[1] - a[1]).slice(0, 2).map(e => e[0]));
  const furniture = new Set([...tally].filter(([k, n]) => n >= SPF_FURNITURE_SEEN && !text.has(k.split('\u0001')[0])).map(([k]) => k));
  const caps = [...new Set([...furniture].map(k => k.split('\u0001')[1]).filter(t => /^\p{Lu}{4,}$/u.test(t)))];
  const fused = caps.length && new RegExp('\\s?\\b(?:' + caps.join('|') + ') \\d{1,3}(?=\\s|$)', 'gu');
  const lines = raw.filter(l => !SPF_TAB.test(l.t));
  for (const l of lines) {
    l.furn = furniture.has(l.f + '\u0001' + l.t) || SPF_PAGE.test(l.t);
    l.t = l.t.replace(SPF_TAB_FUSED, '').replace(SPF_PAGE_FUSED, '');
    if (fused && !l.furn) l.t = l.t.replace(fused, '').trim() || l.t;
  }
  return lines;
}

// Every spell in a book: `spells` the records that read clean, `unread` the rest, named, their records kept for
// Import anyway.
function spellsOfBook(blockText) {
  const lines = _spfUnfurnish(SPF._bkLines(_spfDehyphen(blockText)));
  const dnd = _spfDndHeads(lines), pf = _spfPfHeads(lines);
  const heads = (pf.length > dnd.length ? pf : dnd).sort((a, b) => a.start - b.start);
  const isHead = _spfHeadFonts(lines, heads), wrap = _spfWrap(lines.filter(l => !l.furn));
  const texts = lines.map(l => l.t);
  const inSpell = (k, h, next) => h.rec.system === 'dnd' && next - k <= SPF_TABLE_REACH && next < lines.length && !SPF.statBlockHeadAt(texts, k);
  const parts = heads.map((h, n) => {
    const next = n + 1 < heads.length ? heads[n + 1].start : lines.length;
    let end = h.body;
    while (end < next && (lines[end].furn || !isHead(lines[end].f) || inSpell(end, h, next))) end++;
    const box = h.rec.system === 'dnd' && next < lines.length && next - end <= SPF_BOX_REACH && SPF.statBlockHeadAt(texts, end);
    return { h, n, body: lines.slice(h.body, end).filter(l => !l.furn), box: box ? lines.slice(end, next).filter(l => !l.furn) : null };
  });
  // A summon's stat block is boxed wherever the page had room; it joins the spell that names it.
  for (const p of parts.filter(x => x.box)) {
    const to = _spfBoxOwner(parts, p);
    if (to) (to.boxes = to.boxes || []).push(p.box);
  }
  const spells = [], unread = [];
  for (const { h, body, boxes } of parts) {
    const rec = h.rec.system === 'pf2' ? _spfPfFinish(h, body, wrap) : _spfDndFinish(h.rec, body, wrap);
    // The creature it summons is the Bestiary's; the spell names it (reference/bookParts.js).
    if (boxes) rec.creatures = boxes.map(b => b[0].t.replace(/\s*\[[^\]]*\]\s*/g, ' ').trim());
    (SPF.spellUnclean(rec) ? unread : spells).push(rec);
  }
  return { spells, unread };
}

// The spell a boxed stat block belongs to: the one of its name, else one whose text names it, else one whose text holds
// each of its words' stems ("Оживлённый предмет" in "оживлённых предметов"); the nearest when several do. Null when
// none does: the block is left out.
function _spfBoxOwner(parts, p) {
  const name = p.box[0].t.toLowerCase().trim();
  const stems = name.split(/[\s-]+/).filter(w => w.length >= 4).map(w => w.slice(0, 5));
  const said = q => (q.h.rec.name + ' ' + q.body.map(l => l.t).join(' ')).toLowerCase();
  const tests = [q => q.h.rec.name.toLowerCase() === name, q => said(q).includes(name),
    q => stems.length && stems.every(s => new RegExp('(?:^|[^\\p{L}])' + s, 'u').test(said(q)))];
  for (const test of tests) {
    const hit = parts.filter(test).sort((a, b) => Math.abs(a.n - p.n) - Math.abs(b.n - p.n));
    if (hit.length) return hit[0];
  }
  return null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { spellsOfBook };
}
