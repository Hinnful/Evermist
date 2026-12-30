'use strict';

// spellPlan.js — pure rules for the Reference's records and its list (filters, sort, the names a search finds): a spell cleaned as it comes from a backup or another
// computer, and the one text sync and a backup carry. What it shares with an article is reference/recordPlan.js. No DOM,
// no storage. Tested.

const _SPN_NODE = typeof module !== 'undefined' && module.exports;
const _SPN_RC = _SPN_NODE ? require('../reference/recordPlan.js') : { recordClean, recordGoneClean, recordsCanon };
const _SPN_GS = _SPN_NODE ? require('../combat/gameSystemPlan.js') : { gsStamp, gsOf };
const _SPN_A = _SPN_NODE ? require('../reference/articlePlan.js') : { articleIs };
const _SPN_F = _SPN_NODE ? require('../ui/find.js') : { uiFold, uiFind };
const _SPN_SC = _SPN_NODE ? require('../combat/spellcasting.js') : { spellcastingRead };

// The deletion records, this computer's and synced in the Campaign record: { uid: when deleted }. The previous release
// never reads it.
const SPELLS_GONE_KEY = 'evermist.spellsGone';
const SPELLS_FORMAT = 1;

// A stored spell, every field a plain value kept as it is and anything else dropped; Pathfinder's stamped as
// gameSystemPlan.js stamps a creature. Null for what is no spell.
function spellClean(rec) {
  const out = _SPN_RC.recordClean(rec);
  return out && _SPN_GS.gsStamp(out, rec.system);
}

// The spells and their deletion records as one text, the same bytes for the same content: what sync hashes and sends
// and a backup's spells.json holds.
function spellsPayload(spells, gone) {
  return JSON.stringify({ format: SPELLS_FORMAT, spells: _SPN_RC.recordsCanon(Object.values(spells || {}), spellClean), gone: _SPN_RC.recordGoneClean(gone) });
}

// That text read back as { recs: { uid: spell }, gone }, a spell that does not clean left out; null for text that is
// no spells payload, or comes from a newer format.
function spellsParse(text) {
  let d;
  try { d = JSON.parse(text); } catch (_) { return null; }
  if (!d || typeof d !== 'object' || !Array.isArray(d.spells) || !(d.format <= SPELLS_FORMAT)) return null;
  const recs = {};
  for (const r of d.spells.map(spellClean)) if (r) recs[r.uid] = r;
  return { recs, gone: _SPN_RC.recordGoneClean(d.gone) };
}

// ── The Book's list ─────────────────────────────────────────────────────────

// Each system's filters, in the row's order: `of(spell)` its values; Traits keep the spells with every ticked one.
const _spnList = v => (Array.isArray(v) ? v : String(v || '').split(/\s*,\s*/)).map(x => String(x).trim()).filter(Boolean);
const _spnCap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
// The kind every spell has in the filter; an article's is its own word.
const SPELL_KIND = 'spell';
const _spnKind = r => (_SPN_A.articleIs(r) ? _spnList([r.kind]) : [SPELL_KIND]);
const _spnSource = { k: 'source', of: r => _spnList([r.source]) }, _spnLevel = { k: 'level', of: r => (r.level == null ? [] : [String(r.level)]) };
// `spells`: only while the list shows nothing but spells.
const SPELL_FILTERS = {
  dnd: [_spnLevel, { k: 'kind', of: _spnKind }, { k: 'school', spells: true, of: r => _spnList(r.school).map(_spnCap) }, _spnSource],
  pf2: [_spnLevel, { k: 'kind', of: _spnKind }, { k: 'tradition', spells: true, of: r => _spnList(r.traditions).map(_spnCap) },
    { k: 'trait', spells: true, of: r => _spnList(r.traits).map(_spnCap), all: true, search: true }, _spnSource],
};
const _spnAll = system => SPELL_FILTERS[system === 'pf2' ? 'pf2' : 'dnd'];
// The filters in the row for the picks `f`; one that is not in the row filters nothing.
function spellFilters(system, f) {
  const only = !!f && f.kind.length === 1 && f.kind[0] === SPELL_KIND;
  return _spnAll(system).filter(F => !F.spells || only);
}

function spellNoFilter(system) {
  const f = { system: system === 'pf2' ? 'pf2' : 'dnd', q: '' };
  for (const F of _spnAll(f.system)) f[F.k] = [];
  return f;
}
const spellFiltered = f => spellFilters(f.system, f).some(F => f[F.k].length);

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
    out.set(r, [...new Set(names.map(_SPN_F.uiFold).filter(Boolean))]);
  }
  return out;
}

// `names` from spellSearchNames; `skip` leaves one filter out, so its own list can count what picking each would show.
function spellMatches(r, f, names, skip) {
  if (!(names.get(r) || [r.name]).some(_SPN_F.uiFind(f.q))) return false;
  for (const F of spellFilters(f.system, f)) {
    if (F.k === skip || !f[F.k].length) continue;
    const vals = F.of(r);
    if (F.all ? !f[F.k].every(v => vals.includes(v)) : !vals.some(v => f[F.k].includes(v))) return false;
  }
  return true;
}

// A filter's values among the spells the other filters leave, with their counts; a picked one stays at 0. Levels in
// order, the rest A to Z.
function spellOptions(spells, f, k, names) {
  const F = spellFilters(f.system, f).find(x => x.k === k), counts = new Map();
  for (const r of spells) {
    if (!spellMatches(r, f, names, k)) continue;
    const vals = F.of(r);
    if (F.all && !f[k].every(v => vals.includes(v))) continue;
    for (const v of vals) counts.set(v, (counts.get(v) || 0) + 1);
  }
  for (const v of f[k]) if (!counts.has(v)) counts.set(v, 0);
  const cmp = k === 'level' ? (a, b) => +a - +b : (a, b) => (b === SPELL_KIND) - (a === SPELL_KIND) || a.localeCompare(b, undefined, { numeric: true });
  return [...counts.entries()].sort((a, b) => cmp(a[0], b[0])).map(([value, count]) => ({ value, count }));
}

const SPELL_SORT = { level: r => (Number.isInteger(r.level) ? r.level : 99), name: r => _SPN_F.uiFold(r.name),
  kind: r => (_SPN_A.articleIs(r) ? _SPN_F.uiFold(r.kind) : ''), source: r => _SPN_F.uiFold(r.source) };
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

const _spnKey = s => _SPN_F.uiFold(s).replace(/\*/g, '').trim();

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
  module.exports = { SPELLS_GONE_KEY, SPELLS_FORMAT, spellClean, spellsPayload, spellsParse,
    SPELL_KIND, spellFilters, spellNoFilter, spellFiltered, spellSearchNames, spellMatches, spellOptions, spellSorted,
    SPELL_EDITIONS, spellEditionOf, spellLinkIndex, spellFind };
}
