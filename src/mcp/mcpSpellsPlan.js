'use strict';
// mcpSpellsPlan.js — pure rules behind Claude's Spell Book tools: a spell found by name, a list row, a new spell built
// from Claude's fields and a patch to one, each checked as an import checks a page (spellParse.js), what an undo would
// erase, and the delete and long-list questions. No DOM, no storage. Tested.

const _MSL = (typeof module !== 'undefined' && module.exports)
  ? Object.assign({}, require('../spells/spellParse.js'), require('../combat/gameSystemPlan.js'))
  : { spellUnclean, gsOf };

const _mslFold = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const _mslWho = r => (r.source || '(no source)') + ' (' + _MSL.gsOf(r) + (r.edition ? ', ' + r.edition : '') + ')';

// One spell by its Russian or English name, narrowed by source and system: { spell } or { error }.
function mcpFindSpell(spells, name, source, system) {
  const q = _mslFold(name);
  if (!q) return { error: 'Name the spell.' };
  const hits = (spells || []).filter(r => (_mslFold(r.name) === q || _mslFold(r.nameEn) === q)
    && (!source || _mslFold(r.source) === _mslFold(source)) && (!system || _MSL.gsOf(r) === system));
  if (!hits.length) return { error: 'No spell is called "' + name + '" in the Spell Book' + (source ? ' with the source "' + source + '"' : '') + '. list_spells searches it.' };
  if (hits.length > 1) return { error: 'More than one spell is called "' + name + '". Give its source or system: ' + hits.map(_mslWho).join(', ') + '.' };
  return { spell: hits[0] };
}

function mcpSpellRow(r) {
  const pf = _MSL.gsOf(r) === 'pf2';
  return Object.assign({ name: r.name, nameEn: r.nameEn || null, level: Number.isInteger(r.level) ? r.level : null },
    pf ? { traditions: [].concat(r.traditions || []) } : { school: r.school || null },
    { source: r.source || null, edition: r.edition || null, system: _MSL.gsOf(r) });
}

// What each system's spell holds that Claude may write. `classes` stays one text, as the parser leaves it.
const MCP_SPELL_FIELDS = {
  dnd: ['name', 'nameEn', 'level', 'school', 'castTime', 'range', 'components', 'duration', 'material', 'classes', 'text', 'higher', 'source', 'edition'],
  pf2: ['name', 'nameEn', 'level', 'kind', 'actions', 'traits', 'traditions', 'range', 'area', 'targets', 'defense', 'duration', 'cast', 'trigger',
    'requirements', 'cost', 'text', 'higher', 'source', 'edition'],
};
const _MSL_KEPT = { uid: 'its id', url: 'its page link', aliases: 'its other names', edited: 'its edit time',
  system: 'its game system (add it anew in the other system instead)', notes: 'its note (use set_notes or add_notes with level spell)' };
const _MSL_EDITIONS = { dnd: ['2014', '2024'], pf2: ['legacy', 'remaster'] };
const _MSL_KINDS = ['spell', 'cantrip', 'focus', 'ritual'];
const _MSL_ACT = { 1: 'one-action', 2: 'two-actions', 3: 'three-actions', free: 'free-action', reaction: 'reaction' };
const _mslList = v => (Array.isArray(v) ? v : String(v == null ? '' : v).split(/\s*,\s*/)).map(x => String(x).trim()).filter(Boolean);

// "2", "1-3", "free", "reaction", or the record's own words, into the record's form; null when it is none of them.
function _mslActions(v) {
  const keys = String(v).toLowerCase().split(/\s*(?:–|-|\bto\b)\s*/).map(s => s.trim()).filter(Boolean)
    .map(s => _MSL_ACT[s.replace(/-actions?$/, '').replace(/^one$/, '1').replace(/^two$/, '2').replace(/^three$/, '3')] || null);
  return keys.length && !keys.includes(null) ? keys.join(' to ') : null;
}

// One field's value as the store keeps it: { v } or { error }.
function _mslValue(sys, k, v) {
  if (k === 'level') {
    const n = typeof v === 'string' && /^\s*\d+\s*$/.test(v) ? Number(v) : v;
    const [lo, hi] = sys === 'pf2' ? [1, 10] : [0, 9];
    return Number.isInteger(n) && n >= lo && n <= hi ? { v: n } : { error: 'level is a whole number from ' + lo + ' to ' + hi + (sys === 'pf2' ? ' (the rank)' : ' (0 a cantrip)') + '.' };
  }
  if (k === 'traits' || k === 'traditions') return { v: _mslList(v) };
  if (k === 'classes') return { v: _mslList(v).join(', ') };
  if (v != null && typeof v !== 'string' && typeof v !== 'number') return { error: k + ' is text.' };
  const s = String(v == null ? '' : v).trim();
  if (k === 'kind' && !_MSL_KINDS.includes(s)) return { error: 'kind is ' + _MSL_KINDS.join(', ') + '.' };
  if (k === 'edition' && s && !_MSL_EDITIONS[sys].includes(s)) return { error: 'edition is ' + _MSL_EDITIONS[sys].join(' or ') + ' for this system.' };
  if (k === 'actions' && s) {
    const a = _mslActions(s);
    return a ? { v: a } : { error: 'actions is 1, 2, 3, a range like 1-3, free or reaction; a longer cast ("1 minute") goes in cast.' };
  }
  return { v: s };
}

// Claude's fields written over `rec` for system `sys`: { rec } or { error } naming the first field refused.
function _mslApply(rec, fields, sys) {
  const out = Object.assign({}, rec);
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    if (_MSL_KEPT[k]) return { error: 'Claude never changes a spell\'s ' + k + ': ' + _MSL_KEPT[k] + '.' };
    if (!MCP_SPELL_FIELDS[sys].includes(k)) return { error: 'A ' + (sys === 'pf2' ? 'Pathfinder 2e' : 'D&D 5e') + ' spell has no field "' + k + '". Its fields: ' + MCP_SPELL_FIELDS[sys].join(', ') + '.' };
    const got = _mslValue(sys, k, v);
    if (got.error) return got;
    out[k] = got.v;
  }
  return { rec: out };
}

// A new spell from add_spell's fields (`system` and the bridge's `_call` aside), refused as an unclean page would be.
function mcpSpellNew(args, system) {
  const sys = system === 'pf2' ? 'pf2' : 'dnd';
  const fields = Object.assign({}, args);
  delete fields.system;
  delete fields._call;
  const made = _mslApply(sys === 'pf2' ? { system: sys, kind: 'spell' } : { system: sys }, fields, sys);
  if (made.error) return { error: 'Nothing was added: ' + made.error };
  const rec = made.rec;
  if (!rec.source) rec.source = 'Claude';
  const unclean = _MSL.spellUnclean(rec);
  return unclean ? { error: 'Nothing was added: the spell has ' + unclean + '. Send name, level' + (sys === 'dnd' ? ', castTime' : '') + ' and text at least.' } : { rec };
}

// `fields` written over a stored spell: { rec } or { error }, the record re-checked as a new one is.
function mcpSpellPatch(old, fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields) || !Object.keys(fields).length) return { error: 'Nothing was changed: give fields, the values to change.' };
  const sys = _MSL.gsOf(old);
  const made = _mslApply(old, fields, sys);
  if (made.error) return { error: 'Nothing was changed: ' + made.error };
  const unclean = _MSL.spellUnclean(made.rec);
  return unclean ? { error: 'Nothing was changed: the spell would have ' + unclean + '.' } : { rec: made.rec };
}

// What Claude left, by uid, for an undo to compare with: any later save changes `edited`.
const mcpSpellsLeft = recs => Object.fromEntries(recs.map(r => [r.uid, r.edited]));
// The names of those the DM changed since; a spell already gone counts as untouched.
const mcpSpellsChanged = (now, left) => now.filter(r => r.uid in left && r.edited !== left[r.uid]).map(r => r.name);

function mcpWouldDeleteSpell(r) {
  return 'Would delete the spell "' + r.name + '" (' + _mslWho(r) + ') from the Spell Book; it goes to Recently deleted. Nothing was deleted. Tell the DM and, on their yes, call again with confirmed: true.';
}

// A list's pages read one at a time: the Book's own question in import_spells' words, the same sum as its dialog's.
const mcpSpellListMinutes = (n, pace) => Math.max(1, Math.round(n * (pace + 3000) / 60000));
function mcpSpellListAsk(n, pace) {
  const m = mcpSpellListMinutes(n, pace);
  return n + ' new spells, about ' + m + ' minute' + (m === 1 ? '' : 's') + ' to read. Nothing was read. Tell the DM how many and how long, and on their yes call import_spells again with the same urls and confirmed: true.';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MCP_SPELL_FIELDS, mcpFindSpell, mcpSpellRow, mcpSpellNew, mcpSpellPatch, mcpSpellsLeft, mcpSpellsChanged, mcpWouldDeleteSpell,
    mcpSpellListMinutes, mcpSpellListAsk };
}
