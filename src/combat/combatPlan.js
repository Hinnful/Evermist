'use strict';

// combatPlan.js — pure kernel for the fight table and the bestiary: the HP line's arithmetic, a
// row's copy of an entry, initiative order, ability modifiers. No DOM. Unit-tested; see
// test/combatPlan.test.js.

// The HP cell holds what the DM typed, "45 - 9 - 12", and the table shows what it adds up to.
// null = nothing typed; NaN = something that is not a sum, which the cell shows as "?".
function combatHpSum(expr) {
  const s = String(expr || '').replace(/\s+/g, '');
  if (!s) return null;
  if (!/^[+-]?\d+([+-]\d+)*$/.test(s)) return NaN;
  return s.match(/[+-]?\d+/g).reduce((a, t) => a + Number(t), 0);
}

// The first number typed is the creature's maximum, so a heal past it still reads as a share of it.
function combatHpState(expr) {
  const value = combatHpSum(expr);
  const max = parseInt((String(expr || '').match(/\d+/) || [])[0], 10);
  if (value === null || Number.isNaN(value) || !max) return { value, share: null, bloodied: false, down: false };
  const share = Math.max(0, Math.min(1, value / max));
  return { value, share, bloodied: share < 0.5, down: value <= 0 };
}

// A row's name without its copy number: "Skeleton 3" is a "Skeleton".
function combatBaseName(name) {
  return String(name || '').trim().replace(/\s+\d+$/, '');
}

// Highest first; a row with no initiative sinks to the bottom; ties keep the order they had.
function combatSortByInit(rows) {
  const key = r => {
    const n = parseInt(r.init, 10);
    return Number.isNaN(n) ? -Infinity : n;
  };
  return rows.map((r, i) => ({ r, i }))
    .sort((a, b) => (key(b.r) - key(a.r)) || (a.i - b.i))
    .map(x => x.r);
}

// Rows already as a sort would leave them: Sort has nothing to do.
function combatIsSortedByInit(rows) {
  return combatSortByInit(rows).every((r, i) => r === rows[i]);
}

function combatAbilityMod(score) {
  const n = parseInt(score, 10);
  if (Number.isNaN(n)) return '';
  const m = Math.floor((n - 10) / 2);
  return (m >= 0 ? '+' : '') + m;
}

// Initiative: the Dex modifier plus what a printed 2024 Initiative adds on top of it (`initExtra`, statBlockParse.js).
function combatInitMod(b) {
  // A Pathfinder creature rolls its Perception; a hazard its Stealth, and a simple one nothing (pf2Hazard.js).
  if (b.system === 'pf2' && b.kind === 'hazard') return (typeof pf2HazardInit === 'function' ? pf2HazardInit : require('./pf2Hazard.js').pf2HazardInit)(b);
  if (b.system === 'pf2') { const p = (String(b.perception || '').match(/^[+-]?\d+/) || [''])[0]; return p && !/^[+-]/.test(p) ? '+' + p : p; }
  const m = combatAbilityMod(b.abil[1]), x = Math.trunc(Number(b.initExtra)) || 0;
  if (m === '' || !x) return m;
  return (+m + x >= 0 ? '+' : '') + (+m + x);
}

function combatBlankBlock(id, name) {
  return { id, name, source: '', meta: '', ac: '', hp: '', speed: '', abil: ['10', '10', '10', '10', '10', '10'],
    saves: '', skills: '', vuln: '', resist: '', immune: '', senses: '', languages: '', cr: '', secs: {}, lore: '', notes: '' };
}

// The first number in a stat block line: "15 (leather armor)" is AC 15, "45 (6d8+18)" is 45 HP.
function combatFirstNum(s) {
  return (String(s || '').match(/\d+/) || [''])[0];
}

// A row's AC or max HP written back into its stat block line, keeping the rest of the line.
function combatSetFirstNum(s, n) {
  const line = String(s || '');
  if (!n) return line.replace(/\d+\s*/, '').trim();
  return /\d+/.test(line) ? line.replace(/\d+/, n) : n;
}

// AC and HP as the read page shows them: the large number and the note under it, outer brackets dropped. A line with
// no leading number stays whole in the number.
function combatSplitBig(v) {
  const s = String(v == null ? '' : v), m = s.match(/^\s*(\d+)\s*(.*)$/);
  return m ? { n: m[1], note: m[2].replace(/^\((.*)\)$/, '$1') } : { n: s, note: '' };
}

// The two values back into one line: "11 (hide)", "11" alone, or the raw text when there is no number to lead it.
function combatJoinBig(n, note) {
  const a = String(n || '').trim(), b = String(note || '').trim();
  if (!/^\d+$/.test(a)) return [a, b].filter(Boolean).join(' ');
  if (!b) return a;
  return b[0] === '(' ? `${a} ${b}` : `${a} (${b})`;
}

// Two entries may share a name when their sources or game systems differ; a third with the same pair is "Goblin (1)".
// `system` is 'pf2' or anything else for D&D, as a record's own `system` key reads.
function combatUniqueName(blocks, name, source, system) {
  const sys = s => (s === 'pf2' ? 'pf2' : 'dnd');
  const taken = new Set(Object.values(blocks).filter(b => (b.source || '') === (source || '') && sys(b.system) === sys(system)).map(b => b.name));
  if (!taken.has(name)) return name;
  let n = 1;
  while (taken.has(`${name} (${n})`)) n++;
  return `${name} (${n})`;
}

function combatNextBlockId(blocks) {
  let n = 1;
  while (blocks['b' + n]) n++;
  return 'b' + n;
}

// A copy that shares nothing with what it was copied from, so neither side's edits reach the other.
function combatSnapshot(b) {
  const c = JSON.parse(JSON.stringify(b));
  delete c.id;
  return c;
}

// A monster's uid is what a mention in a note points at. Unlike its `b<n>` id it is never reused, and every copy
// takes a fresh one.
function combatMintUid() {
  return (typeof esRandomUid === 'function' ? esRandomUid : require('../scenes/editStamps.js').esRandomUid)();
}

// A bestiary entry added as a new bestiary entry: a fresh id and uid, and a name that does not clash.
function combatAddEntry(blocks, b) {
  const id = combatNextBlockId(blocks);
  const e = Object.assign(combatSnapshot(b), { id, uid: combatMintUid() });
  e.name = combatUniqueName(blocks, e.name, e.source, e.system);
  blocks[id] = e;
  return e;
}

// A deleted entry back under its old id, or the next free one when another monster took it since; its uid, which
// mentions point at, stays. Null when a monster with its uid is already here (it came back by sync).
function combatRestoreEntry(blocks, entry) {
  if (entry.uid && Object.values(blocks).some(b => b && b.uid === entry.uid)) return null;
  const e = blocks[entry.id] ? Object.assign({}, entry, { id: combatNextBlockId(blocks) }) : entry;
  blocks[e.id] = e;
  return e;
}

// The next copy of a creature takes the highest number in the fight plus one, so a number freed
// by a removed copy is never handed out twice: "Wolf" and "Wolf 3" make the next one "Wolf 4".
function combatNextName(base, rows) {
  let top = 0;
  for (const r of rows) {
    const n = String(r.name || '').trim();
    if (n === base) top = Math.max(top, 1);
    else if (combatBaseName(n) === base) top = Math.max(top, parseInt(n.slice(base.length), 10) || 0);
  }
  return top ? `${base} ${top + 1}` : base;
}

// A picked entry becomes the row: the row owns a copy of the stat block, and its AC and max HP
// are that copy's.
function combatRowFromEntry(entry, rows) {
  return { name: combatNextName(entry.name, rows), ac: combatFirstNum(entry.ac),
    hp: '', conds: [], sb: combatSnapshot(entry), sbChanged: false };
}

// A row with no damage, conditions or stat edits loses nothing when a pick replaces it. A blank
// copy edited only in its name counts as fresh: typing the name is what opens the list.
function combatRowIsFresh(row) {
  if (String(row.hp || '').trim() || (row.conds || []).length || row.adj) return false;
  if (!row.sbChanged) return true;
  if (!row.sb) return false;
  const blank = combatSnapshot(combatBlankBlock('', row.sb.name));
  if (row.sb.system !== undefined) blank.system = row.sb.system;   // a Pathfinder fight's own blank copy
  const keys = new Set([...Object.keys(blank), ...Object.keys(row.sb)]);
  keys.delete('page');   // the same facts as blocks (pageSync.js)
  return [...keys].every(k => JSON.stringify(row.sb[k]) === JSON.stringify(blank[k]));
}

// A monster from a file or a backup laid over the blank shape, so a part missing or of the wrong
// type reads as empty instead of breaking the page and the table. Null for what has no name.
const CB_TEXT_KEYS = ['name', 'source', 'meta', 'ac', 'hp', 'speed', 'saves', 'skills', 'vuln', 'resist', 'immune',
  'senses', 'languages', 'cr', 'lore', 'notes'];
function combatCleanBlock(b) {
  if (!b || typeof b !== 'object' || typeof b.name !== 'string') return null;
  const c = Object.assign(combatBlankBlock(b.id, ''), b);
  if (c.id === undefined) delete c.id;
  for (const k of CB_TEXT_KEYS) if (typeof c[k] !== 'string') c[k] = c[k] == null ? '' : String(c[k]);
  if (c.quick !== undefined && typeof c.quick !== 'string') c.quick = String(c.quick);
  if (c.page !== undefined) { c.page = (typeof pgClean === 'function' ? pgClean : require('./pageSync.js').pgClean)(c.page); if (!c.page) delete c.page; }
  const abil = Array.isArray(b.abil) ? b.abil : [];
  c.abil = [0, 1, 2, 3, 4, 5].map(i => (abil[i] == null ? '10' : String(abil[i])));
  c.secs = {};
  for (const [s, v] of Object.entries(b.secs && typeof b.secs === 'object' ? b.secs : {})) {
    if (Array.isArray(v)) c.secs[s] = v.filter(e => e && typeof e === 'object').map(e => Object.assign({}, e, { n: String(e.n == null ? '' : e.n), t: String(e.t == null ? '' : e.t) }));
  }
  return c;
}

// A fight row from a backup, cleaned the same way; its copy of the stat block too.
function combatCleanRow(r) {
  if (!r || typeof r !== 'object') return null;
  const c = Object.assign({}, r);
  for (const k of ['init', 'name', 'hp', 'ac']) c[k] = c[k] == null ? '' : String(c[k]);
  c.conds = Array.isArray(r.conds) ? r.conds.filter(x => typeof x === 'string') : [];
  // A Pathfinder row's condition values (pf2Conditions.js) and its elite or weak version (pf2Adjust.js).
  const vals = {};
  for (const k of c.conds) { const v = parseInt(r.condVals && r.condVals[k], 10); if (v >= 1) vals[k] = Math.min(4, v); }
  if (Object.keys(vals).length) c.condVals = vals; else delete c.condVals;
  if (c.adj !== 'elite' && c.adj !== 'weak') delete c.adj;
  if (c.sb !== undefined) { c.sb = combatCleanBlock(c.sb); if (!c.sb) delete c.sb; }
  return c;
}

// A row's copy with full HP, no conditions and every spell crystal back, meant to sit straight after it.
function combatDuplicateRow(row, rows, id) {
  const c = Object.assign(JSON.parse(JSON.stringify(row)), { id, hp: '', conds: [] });
  delete c.cleaned;
  delete c.spent;
  delete c.condVals;
  c.name = combatNextName(combatBaseName(row.name), rows);
  return c;
}

// A row's HP is its stat block's max, then the damage and healing typed after it: max 45 and
// "- 9 - 12" is 24. With no max yet, the typed line stands alone, its first number the max; a line that opens with
// a sign, "-5", holds damage and no max, so it has no share.
function combatRowHpState(max, rest) {
  const r = String(rest || '').trim();
  if (!max && /^[+-]/.test(r)) return { value: combatHpSum(r), share: null, bloodied: false, down: false };
  if (!max) return combatHpState(r);
  if (r && !/^[+-]/.test(r)) return { value: NaN, share: null, bloodied: false, down: false };
  return combatHpState(max + r);
}

// ── The Defeated line ──
// `cleaned` marks a defeated enemy the DM put away with Clean up. It is a render grouping only: the row keeps its
// place in the array, and the previous release, which never reads the flag, shows it as an ordinary row.

// What the row's cells read: its copy, or a Pathfinder copy made elite or weak (pf2Adjust.js) by `row.adj`.
function combatRowView(row) {
  if (!row || !row.sb || !row.adj || row.sb.system !== 'pf2') return row && row.sb;
  return (typeof pf2Adjust === 'function' ? pf2Adjust : require('./pf2Adjust.js').pf2Adjust)(row.sb, row.adj);
}

// A creature with a max HP at 0 HP or below. With no max, a line such as "-5" would read its own 5 as the max.
function combatIsDown(row) {
  const max = combatFirstNum(row.sb && combatRowView(row).hp);
  return !!max && combatRowHpState(max, row.hp).down;
}

// The one rule for a dead monster, read by the row's colour, Clean up and the TV: an enemy that is down. An ally
// never is, it rolls death saves.
function combatIsDefeated(row) {
  return row.side !== 'ally' && combatIsDown(row);
}

function combatIsCleaned(row) {
  return !!row.cleaned && combatIsDefeated(row);
}

// How many defeated enemies Clean up would put away.
function combatToClean(rows) {
  return rows.filter(r => combatIsDefeated(r) && !r.cleaned).length;
}

function combatCleanUp(rows) {
  let n = 0;
  for (const r of rows) if (combatIsDefeated(r) && !r.cleaned) { r.cleaned = true; n++; }
  return n;
}

function combatRenderOrder(rows) {
  return { live: rows.filter(r => !combatIsCleaned(r)), gone: rows.filter(combatIsCleaned) };
}

// A row back above 0 HP or made an ally, however it got there (the table, Claude, sync, the previous release),
// drops the flag. Returns how many did.
function combatReviveRows(rows) {
  let n = 0;
  for (const r of rows) if ('cleaned' in r && !combatIsCleaned(r)) { delete r.cleaned; n++; }
  return n;
}

function combatReturnRow(row) {
  delete row.cleaned;
}

// A suggestion pick replaces the row with a fresh copy of the entry, dropping whatever the row held.
function combatPickInto(row, entry, rows) {
  Object.assign(row, combatRowFromEntry(entry, rows));
  delete row.cleaned;
  delete row.spent;
  delete row.adj;
  delete row.acOwn;
  delete row.condVals;
  return row;
}

function combatLiveSorted(rows) {
  return combatIsSortedByInit(combatRenderOrder(rows).live);
}

// The live rows sorted into the places live rows held; a cleaned row keeps its own.
function combatSortLive(rows) {
  const sorted = combatSortByInit(combatRenderOrder(rows).live);
  let i = 0;
  return rows.map(r => (combatIsCleaned(r) ? r : sorted[i++]));
}

// Every add lands right after the last live row, above the Defeated line.
function combatAddIndex(rows) {
  for (let i = rows.length - 1; i >= 0; i--) if (!combatIsCleaned(rows[i])) return i + 1;
  return 0;
}

// The HP line's hits, "- 18 - 4 + 5" as ["- 18", "- 4", "+ 5"], and the form a cell too narrow for them shows:
// "…" and the last `k` hits.
function combatHpHits(hp) {
  return (String(hp || '').match(/[+-][^+-]*/g) || []).map(h => h.trim()).filter(h => h.length > 1);
}

function combatHpTail(hp, k) {
  return '… ' + combatHpHits(hp).slice(-k).join(' ');
}

// The fight table's widths. A width saved under the old key belonged to six columns, so the new key starts at the
// new defaults; only the list's height and the stat block's size carry over from the old one.
function combatReadCols(raw, oldRaw) {
  const read = s => { try { const v = JSON.parse(s || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (_) { return null; } };
  const now = read(raw);
  if (now) return now;
  const old = read(oldRaw) || {}, out = {};
  for (const k of ['listH', 'statW', 'statH']) if (Number(old[k]) > 0) out[k] = Number(old[k]);
  return out;
}

// A book or module's file name without its extension, so both imports of one file share a source.
function combatSourceName(fileName) {
  return String(fileName || '').replace(/\.[^./\\]{1,5}$/, '').trim();
}

// The blocks an import adds: none already stored under this source, and a name printed twice once.
function combatNewBlocks(blocks, existing, source) {
  const taken = new Set(Object.values(existing).filter(b => (b.source || '') === source).map(b => b.name));
  // A name printed twice keeps the later block: a book's introduction shows a sample before the monster's own.
  const last = new Map(blocks.map((b, i) => [b.name, i]));
  return blocks.filter((b, i) => last.get(b.name) === i && !taken.has(b.name));
}

// Name matches first, then names that merely contain the query; each group alphabetical.
function combatSearchBlocks(blocks, query) {
  const all = Object.values(blocks).sort((a, b) => a.name.localeCompare(b.name) || (a.source || '').localeCompare(b.source || ''));
  return (typeof uiFindFirst === 'function' ? uiFindFirst : require('../ui/find.js').uiFindFirst)(all, query);
}

// The entry a fight row's copy came from: by uid, else by base name and source for a copy older than uids. Null for a
// row typed by hand or an entry since deleted. ⚠ A copy with no source never falls back: a row typed by hand has a blank
// one, and a hand-made entry of the same name would take its book and its notes.
function combatEntryOf(blocks, copy) {
  if (!copy) return null;
  const all = Object.values(blocks);
  if (copy.uid) return all.find(b => b.uid === copy.uid) || null;
  if (!copy.source) return null;
  const name = combatBaseName(copy.name);
  return all.find(b => b.name === name && (b.source || '') === (copy.source || '')) || null;
}

// The copy's AC and HP that no longer match its entry's, as { ac: [copy, entry] } and the same for hp.
function combatCopyDiffs(copy, entry) {
  const out = {};
  if (!copy || !entry) return out;
  for (const k of ['ac', 'hp']) {
    const a = combatFirstNum(copy[k]), b = combatFirstNum(entry[k]);
    if (a !== b) out[k] = [a, b];
  }
  return out;
}

// An entry made before uids existed takes one at load, so a fight's copy of it can point back at it.
function combatBackfillUids(blocks, mint) {
  const all = Object.values(blocks), taken = new Set(all.map(b => b.uid).filter(Boolean));
  let n = 0;
  for (const b of all) {
    if (b.uid) continue;
    let u;
    do u = mint(); while (taken.has(u));
    taken.add(u);
    b.uid = u;
    n++;
  }
  return n;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { combatHpSum, combatHpState, combatBaseName, combatSortByInit, combatIsSortedByInit, combatAbilityMod, combatInitMod,
    combatBlankBlock, combatFirstNum, combatSetFirstNum, combatUniqueName, combatNextBlockId, combatSnapshot, combatMintUid,
    combatAddEntry, combatRestoreEntry, combatRowFromEntry, combatRowIsFresh, combatCleanBlock, combatCleanRow, combatRowView, combatRowHpState, combatSourceName, combatNewBlocks,
    combatSearchBlocks, combatNextName, combatDuplicateRow, combatIsDown, combatIsDefeated, combatIsCleaned, combatToClean, combatCleanUp,
    combatRenderOrder, combatReviveRows, combatReturnRow, combatPickInto, combatLiveSorted, combatSortLive, combatAddIndex,
    combatHpHits, combatHpTail, combatReadCols, combatEntryOf, combatCopyDiffs, combatBackfillUids, combatSplitBig, combatJoinBig };
}
