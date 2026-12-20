'use strict';

// spellPlan.js — pure rules for the Spell Book's records and its list (filters, sort, the names a search finds): a spell cleaned as it comes from a backup or another
// computer, the deletion records, the one text sync and a backup carry, and two copies merged per spell, the later of
// its edit and its deletion winning. No DOM, no storage. Tested.

const _SPN_NODE = typeof module !== 'undefined' && module.exports;
const _SPN_GS = _SPN_NODE ? require('../combat/gameSystemPlan.js') : { gsStamp, gsOf };
const _SPN_SC = _SPN_NODE ? require('../combat/spellcasting.js') : { spellcastingRead };

// The deletion records, this computer's and synced in the Campaign record: { uid: when deleted }. The previous release
// never reads it.
const SPELLS_GONE_KEY = 'evermist.spellsGone';
// As sync's SY_ID_RE: a uid is safe in a file name and a record key.
const SPELL_UID_RE = /^[0-9a-zA-Z_-]{1,80}$/;
const SPELLS_FORMAT = 1;

const _spnTime = v => (Number.isFinite(v) && v > 0 ? v : 0);
const _spnValue = v => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))
  || (Array.isArray(v) && v.every(x => typeof x === 'string'));

// A stored spell, every field a plain value kept as it is and anything else dropped; Pathfinder's stamped as
// gameSystemPlan.js stamps a creature. Null for what is no spell.
function spellClean(rec) {
  if (!rec || typeof rec !== 'object' || !SPELL_UID_RE.test(rec.uid) || typeof rec.name !== 'string' || !rec.name.trim()) return null;
  const out = {};
  for (const [k, v] of Object.entries(rec)) if (_spnValue(v)) out[k] = Array.isArray(v) ? v.slice() : v;
  out.edited = _spnTime(rec.edited);
  return _SPN_GS.gsStamp(out, rec.system);
}

function spellsGoneClean(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const uid of Object.keys(raw).sort()) if (SPELL_UID_RE.test(uid) && _spnTime(raw[uid])) out[uid] = raw[uid];
  return out;
}

// The spells and their deletion records as one text, the same bytes for the same content: what sync hashes and sends
// and a backup's spells.json holds.
function spellsPayload(spells, gone) {
  const list = Object.values(spells || {}).map(spellClean).filter(Boolean).sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  const canon = r => Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]]));
  return JSON.stringify({ format: SPELLS_FORMAT, spells: list.map(canon), gone: spellsGoneClean(gone) });
}

// That text read back as { spells: { uid: spell }, gone }, a spell that does not clean left out; null for text that is
// no spells payload, or comes from a newer format.
function spellsParse(text) {
  let d;
  try { d = JSON.parse(text); } catch (_) { return null; }
  if (!d || typeof d !== 'object' || !Array.isArray(d.spells) || !(d.format <= SPELLS_FORMAT)) return null;
  const spells = {};
  for (const r of d.spells.map(spellClean)) if (r) spells[r.uid] = r;
  return { spells, gone: spellsGoneClean(d.gone) };
}

// Two copies merged spell by spell. A spell's later edit, wherever it was made, is its content; its deletion wins when
// it came after every edit of it. `mine` and `theirs` are { spells, gone }. Answers the merged copy and what changes
// here: `put` the spells to write, `remove` the ones to take out (into this computer's trash), `back` the ones a later
// edit elsewhere brings back while they sit in this computer's trash.
function spellsMerge(mine, theirs) {
  const a = { spells: (mine && mine.spells) || {}, gone: (mine && mine.gone) || {} };
  const b = { spells: (theirs && theirs.spells) || {}, gone: (theirs && theirs.gone) || {} };
  const spells = { ...a.spells }, gone = { ...a.gone }, put = [], remove = [], back = [];
  const uids = new Set([...Object.keys(a.spells), ...Object.keys(a.gone), ...Object.keys(b.spells), ...Object.keys(b.gone)]);
  for (const uid of [...uids].sort()) {
    const here = a.spells[uid], there = b.spells[uid];
    const deleted = Math.max(_spnTime(a.gone[uid]), _spnTime(b.gone[uid]));
    const edit = [here, there].filter(Boolean).sort((x, y) => _spnTime(y.edited) - _spnTime(x.edited))[0];
    if (deleted && (!edit || deleted >= _spnTime(edit.edited))) {
      gone[uid] = deleted;
      if (here) { delete spells[uid]; remove.push(uid); }
      continue;
    }
    if (!edit) continue;
    delete gone[uid];
    if (here !== edit) { spells[uid] = edit; put.push(edit); }
    if (!here && a.gone[uid]) back.push(uid);
  }
  return { spells, gone, put, remove, back };
}

// ── The Book's list ─────────────────────────────────────────────────────────

// Each system's filters, in the row's order: `of(spell)` its values; Traits keep the spells with every ticked one.
const _spnList = v => (Array.isArray(v) ? v : String(v || '').split(/\s*,\s*/)).map(x => String(x).trim()).filter(Boolean);
const _spnCap = s => s.charAt(0).toUpperCase() + s.slice(1);
const SPELL_FILTERS = {
  dnd: [{ k: 'level', of: r => [String(r.level)] }, { k: 'school', of: r => _spnList(r.school).map(_spnCap) }, { k: 'source', of: r => _spnList([r.source]) }],
  pf2: [{ k: 'level', of: r => [String(r.level)] }, { k: 'tradition', of: r => _spnList(r.traditions).map(_spnCap) },
    { k: 'trait', of: r => _spnList(r.traits).map(_spnCap), all: true, search: true }, { k: 'source', of: r => _spnList([r.source]) }],
};
const spellFilters = system => SPELL_FILTERS[system === 'pf2' ? 'pf2' : 'dnd'];

function spellNoFilter(system) {
  const f = { system: system === 'pf2' ? 'pf2' : 'dnd', q: '' };
  for (const F of spellFilters(f.system)) f[F.k] = [];
  return f;
}
const spellFiltered = f => spellFilters(f.system).some(F => f[F.k].length);

const _spnFold = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
// An alias that names a page (a link key) points at another version of the spell; any other alias is an old name.
const _spnIsLink = a => /^[^\s/]+\.[^\s/]+\//.test(a);

// Every name a spell answers a search by: its own two, its old names, and the names of the versions it and they link
// (a renamed spell's old page names it, or it names the old page).
function spellSearchNames(spells) {
  const byUrl = new Map(), out = new Map();
  for (const r of spells) if (r.url) byUrl.set(r.url, r);
  const linked = new Map(spells.map(r => [r, new Set()]));
  for (const r of spells) {
    for (const a of r.aliases || []) {
      const o = _spnIsLink(a) && byUrl.get(a);
      if (o && o !== r) { linked.get(r).add(o); linked.get(o).add(r); }
    }
  }
  for (const r of spells) {
    const names = [r.name, r.nameEn, ...(r.aliases || []).filter(a => !_spnIsLink(a))];
    for (const o of linked.get(r)) names.push(o.name, o.nameEn);
    out.set(r, [...new Set(names.map(_spnFold).filter(Boolean))]);
  }
  return out;
}

// `names` from spellSearchNames; `skip` leaves one filter out, so its own list can count what picking each would show.
function spellMatches(r, f, names, skip) {
  const q = _spnFold(f.q);
  if (q && !(names.get(r) || [_spnFold(r.name)]).some(n => n.includes(q))) return false;
  for (const F of spellFilters(f.system)) {
    if (F.k === skip || !f[F.k].length) continue;
    const vals = F.of(r);
    if (F.all ? !f[F.k].every(v => vals.includes(v)) : !vals.some(v => f[F.k].includes(v))) return false;
  }
  return true;
}

// A filter's values among the spells the other filters leave, with their counts; a picked one stays at 0. Levels in
// order, the rest A to Z.
function spellOptions(spells, f, k, names) {
  const F = spellFilters(f.system).find(x => x.k === k), counts = new Map();
  for (const r of spells) {
    if (!spellMatches(r, f, names, k)) continue;
    const vals = F.of(r);
    if (F.all && !f[k].every(v => vals.includes(v))) continue;
    for (const v of vals) counts.set(v, (counts.get(v) || 0) + 1);
  }
  for (const v of f[k]) if (!counts.has(v)) counts.set(v, 0);
  const cmp = k === 'level' ? (a, b) => +a - +b : (a, b) => a.localeCompare(b);
  return [...counts.entries()].sort((a, b) => cmp(a[0], b[0])).map(([value, count]) => ({ value, count }));
}

const SPELL_SORT = { level: r => (Number.isInteger(r.level) ? r.level : 99), name: r => _spnFold(r.name),
  school: r => _spnFold(r.school), tradition: r => _spnFold(_spnList(r.traditions).join(', ')), source: r => _spnFold(r.source) };
function spellSorted(spells, key, dir) {
  const val = SPELL_SORT[key] || SPELL_SORT.name;
  return spells.slice().sort((a, b) => {
    const x = val(a), y = val(b);
    return ((x > y) - (x < y)) * dir || String(a.name).localeCompare(String(b.name)) || String(a.source || '').localeCompare(String(b.source || ''));
  });
}

// ── A creature's spell found in the Book ─────────────────────────────────────

// Newest first: a creature of unknown edition opens the newest version.
const SPELL_EDITIONS = { dnd: ['2024', '2014'], pf2: ['remaster', 'legacy'] };
// Pathfinder's books by the side of the 2023 remaster they were printed on.
const _SPN_PF_REMASTER = /\b(?:Player Core|GM Core|Monster Core|NPC Core|Howl of the Wild|Rage of Elements|War of Immortals|Divine Mysteries|Battlecry)\b/i;
const _SPN_PF_LEGACY = /\b(?:Bestiary|Core Rulebook|Advanced Player'?s Guide|Secrets of Magic|Gamemastery Guide|Book of the Dead|Dark Archive|Guns (?:&|and) Gears|Treasure Vault)\b|Бестиари|Основная книга/i;

// The edition a creature was printed in, '' when nothing says. D&D: its book, else where its spellcasting sits (an
// action in 2024, a trait in 2014). Pathfinder: its book, else what its reader saw (an alignment is legacy).
function spellEditionOf(b) {
  if (!b || typeof b !== 'object') return '';
  const src = String(b.source || '');
  if (_SPN_GS.gsOf(b) === 'pf2') {
    if (_SPN_PF_REMASTER.test(src)) return 'remaster';
    if (_SPN_PF_LEGACY.test(src)) return 'legacy';
    return b.edition === 'legacy' || b.edition === 'remaster' ? b.edition : '';
  }
  // ⚠ next.dnd.su before dnd.su: the one host holds the other's name.
  if (/\b202[45]\b|next\.dnd\.su|new\.ttg\.club/i.test(src)) return '2024';
  if (/\b2014\b|(?:^|[\s/])dnd\.su|5e14\.ttg\.club/i.test(src)) return '2014';
  const casts = s => ((b.secs && b.secs[s]) || []).some(e => e && _SPN_SC.spellcastingRead(e.n, e.t));
  return casts('Actions') ? '2024' : casts('Traits') ? '2014' : '';
}

const _spnKey = s => _spnFold(s).replace(/\*/g, '').trim();

// The Book's spells by the names a creature's label is matched on: English, Russian, and every other name a search
// finds the spell by (`names` from spellSearchNames). Built once per read of the store.
function spellLinkIndex(spells, names) {
  const idx = { en: new Map(), ru: new Map(), alias: new Map() };
  const put = (m, k, r) => { if (!k) return; if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(r)) m.get(k).push(r); };
  for (const r of spells) {
    put(idx.en, _spnKey(r.nameEn), r);
    put(idx.ru, _spnKey(r.name), r);
    for (const n of (names && names.get(r)) || []) put(idx.alias, _spnKey(n), r);
  }
  return idx;
}

// The spell a creature's label opens: `ref` is { name, en } as the page shows it, `system` and `edition` the
// creature's. English name first, then Russian, then the other names; among the versions found the creature's
// edition, else the newest. Null when the Book has none.
function spellFind(idx, ref, system, edition) {
  const sys = system === 'pf2' ? 'pf2' : 'dnd', order = SPELL_EDITIONS[sys];
  const name = _spnKey(ref && ref.name), en = _spnKey(ref && ref.en) || (/[а-яё]/i.test(name) ? '' : name);
  const tiers = [[idx.en, en], [idx.ru, name], [idx.alias, en], [idx.alias, name]];
  for (const [m, k] of tiers) {
    const found = (k && m.get(k) || []).filter(r => _SPN_GS.gsOf(r) === sys);
    if (!found.length) continue;
    const rank = r => (r.edition === edition && edition ? -1 : order.includes(r.edition) ? order.indexOf(r.edition) : order.length);
    return found.slice().sort((a, b) => rank(a) - rank(b) || (b.edited || 0) - (a.edited || 0))[0];
  }
  return null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SPELLS_GONE_KEY, SPELL_UID_RE, SPELLS_FORMAT, spellClean, spellsGoneClean, spellsPayload, spellsParse, spellsMerge,
    spellFilters, spellNoFilter, spellFiltered, spellSearchNames, spellMatches, spellOptions, spellSorted,
    SPELL_EDITIONS, spellEditionOf, spellLinkIndex, spellFind };
}
