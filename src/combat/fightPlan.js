'use strict';

// fightPlan.js — pure kernel for the list of fights: open, add, duplicate, rename, delete, and a
// backup merged in. No DOM. Unit-tested; see test/fightPlan.test.js.

const FP = (typeof module !== 'undefined' && module.exports) ? Object.assign({}, require('./combatPlan.js'), require('../scenes/editStamps.js'), require('./gameSystemPlan.js'))
  : { combatAddEntry, combatSnapshot, combatCleanBlock, combatCleanRow, esCanon, esGoneClean, esGoneNote, esGoneMerge, esGoneTime, esGoneWins, esGoneLift,
    gsStamp, gsFightOf, GS_PF2 };

// A fight's id, name and system, as a record built by hand carries them: a D&D fight has no `system` key.
const _fpHead = (f, extra) => Object.assign({ id: f.id, name: f.name }, f.system === FP.GS_PF2 ? { system: f.system } : {}, extra);

// ── The list of fights ───────────────────────────────────────────────────────
// The open fight's rows are `rows` beside the bestiary, the shape saved before there was a list,
// so an older build still opens the open fight. Only the fights not open carry `rows` of their own.

function combatFightId() {
  return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// A save from before the list, or none at all, is one fight named "Fight" holding what was open, in the picked `system`.
// `combatOpenId` is the fight the saved `rows` belong to. When it is another fight, a switch wrote the list and then
// failed to write `rows`, and the list's own copy of the open fight's rows is the one to take.
function combatFightsFrom(saved, newId, combatOpenId, system) {
  if (!saved || !Array.isArray(saved.fights) || !saved.fights.length) {
    const id = newId();
    return { openId: id, fights: [FP.gsStamp({ id, name: 'Fight' }, system)] };
  }
  const fights = saved.fights.map(f => Object.assign({}, f));
  const open = fights.find(f => f.id === saved.openId) || fights[0], rows = open.rows;
  delete open.rows;
  return Object.assign({ openId: open.id, fights }, combatOpenId && combatOpenId !== open.id && Array.isArray(rows) ? { rows } : {});
}

function combatFightRows(st, f) {
  return f.id === st.openId ? st.rows : (f.rows || []);
}

// On load and after a merge: a fight with no `system` key whose creatures are all Pathfinder takes it back, as the
// previous release's re-save drops a fight's key and keeps its creatures'. Answers how many changed.
function combatFightSystems(st) {
  let n = 0;
  for (const f of st.fights) {
    if (Object.prototype.hasOwnProperty.call(f, 'system') || FP.gsFightOf(f, combatFightRows(st, f)) !== FP.GS_PF2) continue;
    f.system = FP.GS_PF2;
    n++;
  }
  return n;
}

function combatOpenFight(st, id) {
  const cur = st.fights.find(f => f.id === st.openId), next = st.fights.find(f => f.id === id);
  if (!next || next === cur) return st;
  if (cur) cur.rows = st.rows;
  st.rows = next.rows || [];
  delete next.rows;
  st.openId = id;
  return st;
}

// The one fight a fresh install starts with, still empty and unnamed.
function _fpLoneEmpty(st) {
  return st.fights.length === 1 && !st.rows.length && st.fights[0].name === 'Fight';
}

// A ready-made fight added and opened. The untouched empty "Fight" of a fresh install gives way to it; a fight the
// DM named or filled stays.
// A switch of the game system takes the untouched empty "Fight" of a fresh install with it. Answers whether it moved.
function combatLoneSystem(st, system) {
  if (!_fpLoneEmpty(st)) return false;
  const f = st.fights[0], was = f.system;
  FP.gsStamp(f, system);
  return was !== f.system;
}

function combatTakeFight(st, fight) {
  const empty = _fpLoneEmpty(st) && st.fights[0].id;
  st.fights.push(fight);
  combatOpenFight(st, fight.id);
  if (empty) st.fights = st.fights.filter(f => f.id !== empty);
  return st;
}

function combatAddFight(st, newId, system) {
  const f = FP.gsStamp({ id: newId(), name: 'New fight', rows: [] }, system);
  st.fights.push(f);
  return combatOpenFight(st, f.id);
}

function combatDuplicateFight(st, id, newId) {
  const f = st.fights.find(x => x.id === id);
  // A copied fight starts with every spell crystal back.
  const rows = combatFightRows(st, f).map(r => { const c = Object.assign(JSON.parse(JSON.stringify(r)), { id: st.nextId++ }); delete c.spent; return c; });
  st.fights.splice(st.fights.indexOf(f) + 1, 0, _fpHead({ id: newId(), name: f.name + ' copy', system: f.system }, { rows }));
  return st;
}

// The names this file gives a fight stay English in the save; the screen asks for them through `tr` (t()).
// A copy's name is its original's plus a suffix, so each part is translated on its own.
function combatFightLabel(name, tr) {
  if (name === 'Fight' || name === 'New fight' || name === 'Imported fight') return tr(name);
  const copy = /^([\s\S]*) copy$/.exec(name);
  return copy ? tr('{name} copy', { name: combatFightLabel(copy[1], tr) }) : name;
}

// A name left as the screen showed it keeps the stored one, so an app-given name stays the app's and follows the language.
function combatRenameFight(st, id, name, tr) {
  const f = st.fights.find(x => x.id === id), n = String(name || '').trim();
  if (f && n && n !== combatFightLabel(f.name, tr)) f.name = n;
  return st;
}

// Deleting the open fight opens its neighbour; deleting the last one leaves an empty "Fight" in the picked `system`.
function combatDeleteFight(st, id, newId, system) {
  const i = st.fights.findIndex(f => f.id === id);
  if (i < 0) return st;
  const wasOpen = id === st.openId;
  st.fights.splice(i, 1);
  if (!st.fights.length) st.fights.push(FP.gsStamp({ id: newId(), name: 'Fight', rows: [] }, system));
  if (wasOpen) { st.openId = null; combatOpenFight(st, st.fights[Math.min(i, st.fights.length - 1)].id); }
  return st;
}

// A fight from the Trash back on the list at its old place, not opened, its id and rows' ids kept and `nextId` moved
// past them. Null when the fight is already here (it came back by sync).
function combatRestoreFight(st, rec, place) {
  if (st.fights.some(f => f.id === rec.id)) return null;
  const rows = Array.isArray(rec.rows) ? rec.rows : [];
  for (const r of rows) if (Number.isFinite(r.id) && r.id >= st.nextId) st.nextId = r.id + 1;
  const f = _fpHead(rec, { rows });
  st.fights.splice(Math.min(Number.isFinite(place) ? place : st.fights.length, st.fights.length), 0, f);
  return f;
}

// What a merge took out because another computer deleted it, each with its deletion time, for this computer's Trash;
// and the fight ids and monster uids it brought in, whose Trash rows leave quietly. A fight that gave way to an
// import (the lone empty one) carries no deletion record and stays out of the Trash.
function combatMergeMoves(cur, next) {
  const e = next.edits || {}, gf = e.goneFights || {}, gb = e.goneBlocks || {};
  const fightsNext = new Set(next.fights.map(f => f.id)), fightsCur = new Set(cur.fights.map(f => f.id));
  const uidsOf = st => new Set(Object.values(st.blocks).map(b => b && b.uid).filter(Boolean));
  const uidsNext = uidsOf(next), uidsCur = uidsOf(cur);
  return {
    fights: cur.fights.filter(f => !fightsNext.has(f.id) && gf[f.id])
      .map(f => ({ rec: _fpHead(f, { rows: combatFightRows(cur, f) }), place: cur.fights.indexOf(f), at: gf[f.id] })),
    blocks: Object.values(cur.blocks).filter(b => b && b.uid && !uidsNext.has(b.uid) && gb[b.uid]).map(b => ({ rec: b, at: gb[b.uid] })),
    back: { fights: [...fightsNext].filter(id => !fightsCur.has(id)), uids: [...uidsNext].filter(u => !uidsCur.has(u)) },
  };
}

// ── Edit times ───────────────────────────────────────────────────────────────
// `edits` is { blocks: { uid: { k, t } }, fights: { id: { k, t } } }: a hash of what was last saved and when it
// changed. One seen for the first time has t 0, the oldest: it came from before times or is new here, and a new
// one has no copy elsewhere to lose to. `goneBlocks` and `goneFights` are { id: time } of what was deleted
// (esGoneNote), so a backup carries a deletion; a record that comes back after one is an edit at that moment.
// An older build never reads or writes any of it.

function _fpHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

function combatBlockKey(b) {
  const c = Object.assign({}, b);
  delete c.id; delete c.uid;
  return _fpHash(FP.esCanon(c));
}

function combatFightKey(name, rows) {
  // A row's stat block copy is attached by the table once it is drawn, so it counts only once the DM has changed it.
  return _fpHash(FP.esCanon({ name, rows: (rows || []).map(r => Object.assign({}, r, { id: undefined }, r.sbChanged ? {} : { sb: undefined })) }));
}

// `seen` is each block's JSON and key as last saved, by its id: a block whose JSON did not move keeps its key, so a
// save hashes only the blocks that changed. Answers whether any block was added, changed or removed.
function combatBlocksSeen(blocks, seen) {
  let changed = false;
  const ids = Object.keys(blocks);
  for (const id of ids) {
    const b = blocks[id], json = JSON.stringify(b), s = seen.get(id);
    if (s && s.json === json) continue;
    seen.set(id, { json, k: b && b.uid ? combatBlockKey(b) : null });
    changed = true;
  }
  if (seen.size !== ids.length) {
    for (const id of seen.keys()) if (!(id in blocks)) seen.delete(id);
    changed = true;
  }
  return changed;
}

// Run before every save: a monster or fight whose hash moved takes `now`. With `seen`, block keys come from it.
function combatStampEdits(st, now, seen) {
  const prev = st.edits || {}, out = { blocks: {}, fights: {} };
  const gone = { blocks: FP.esGoneClean(prev.goneBlocks), fights: FP.esGoneClean(prev.goneFights) };
  const stamp = (kind, id, k) => {
    const p = (prev[kind] || {})[id];
    out[kind][id] = { k, t: !p ? (id in gone[kind] ? now : 0) : p.k === k ? p.t : now };
  };
  for (const [id, b] of Object.entries(st.blocks)) if (b && b.uid) stamp('blocks', b.uid, seen && seen.has(id) ? seen.get(id).k : combatBlockKey(b));
  for (const f of st.fights) stamp('fights', f.id, combatFightKey(f.name, combatFightRows(st, f)));
  const next = Object.assign({}, prev, out);
  for (const [kind, key] of [['blocks', 'goneBlocks'], ['fights', 'goneFights']]) {
    const g = FP.esGoneNote(gone[kind], Object.keys(prev[kind] || {}), Object.keys(out[kind]), now);
    if (Object.keys(g).length) next[key] = g; else delete next[key];
  }
  st.edits = next;
  return st;
}

// A backup's bestiary merges in without doubling an entry already here, and its fights join the ones here; a
// backup from before the list carries one. Rows are renumbered. A monster or fight both hold takes the copy
// edited later. When neither copy has a time, a differing monster is added as a copy, so no edit is lost, and a
// differing fight stays as it is here. `system` is the picked one, for the empty fight a deletion of the last leaves.
function combatMerge(cur, incoming, newId, now, system) {
  const moment = now || Date.now();
  // A deletion in the file removes what here was last edited before it; one made here keeps the file's older copy out.
  const goneHere = { blocks: FP.esGoneClean(cur.edits && cur.edits.goneBlocks), fights: FP.esGoneClean(cur.edits && cur.edits.goneFights) };
  const goneIn = { blocks: FP.esGoneClean(incoming.edits && incoming.edits.goneBlocks), fights: FP.esGoneClean(incoming.edits && incoming.edits.goneFights) };
  const time = (kind, src, id) => { const e = src && src[kind] && src[kind][id], t = e && e.t; return Number.isFinite(t) && t > 0 ? Math.min(t, moment) : 0; };
  const edits = { blocks: Object.assign({}, cur.edits && cur.edits.blocks), fights: Object.assign({}, cur.edits && cur.edits.fights) };
  const blocks = Object.assign({}, cur.blocks);
  const key = b => `${b.name}\u0000${b.source || ''}`;
  // The uid is left out of the comparison, so an older backup of an entry that has one since adds no copy.
  const same = b => { const c = FP.combatSnapshot(FP.combatCleanBlock(b) || b); delete c.uid; return JSON.stringify(c); };
  const seen = new Map(), byUid = new Map();
  const note = b => { const k = key(b); seen.set(k, (seen.get(k) || new Set()).add(same(b))); if (b.uid) byUid.set(b.uid, b); };
  Object.values(blocks).forEach(note);
  // A backup may be hand-made or foreign: every block and row is cleaned before it lands.
  for (const b of Object.values(incoming.blocks || {}).map(FP.combatCleanBlock).filter(Boolean)) {
    const mine = b.uid && byUid.get(b.uid);
    if (mine ? same(mine) === same(b) : (seen.get(key(b)) || new Set()).has(same(b))) continue;
    const ti = time('blocks', incoming.edits, b.uid);
    if (!mine && b.uid && FP.esGoneWins(goneHere.blocks, b.uid, ti, moment)) continue;
    if (mine) {
      const tl = time('blocks', cur.edits, b.uid);
      if (ti > 0 && ti >= tl) {
        const c = Object.assign(FP.combatSnapshot(b), { id: mine.id, uid: mine.uid });
        blocks[mine.id] = c;
        edits.blocks[c.uid] = { k: combatBlockKey(c), t: ti };
        note(c);
        continue;
      }
      if (tl > 0 || ti > 0) continue;
    }
    // An entry no local one shares a uid with keeps its own, so the notes that mention it in the same file still find it.
    const added = FP.combatAddEntry(blocks, b);
    if (b.uid && !byUid.has(b.uid)) {
      added.uid = b.uid;
      if (ti > 0) edits.blocks[b.uid] = { k: combatBlockKey(added), t: ti };
    }
    note(added);
  }
  for (const uid of Object.keys(goneIn.blocks)) {
    const mine = byUid.get(uid);
    if (!mine || !blocks[mine.id] || blocks[mine.id].uid !== uid || !FP.esGoneWins(goneIn.blocks, uid, time('blocks', edits, uid), moment)) continue;
    delete blocks[mine.id];
    delete edits.blocks[uid];
  }
  let nextId = cur.nextId;
  const renumber = rs => (Array.isArray(rs) ? rs : []).map(FP.combatCleanRow).filter(Boolean).map(r => Object.assign(r, { id: nextId++ }));
  const inFights = Array.isArray(incoming.fights) && incoming.fights.length
    ? incoming.fights.filter(f => f && typeof f === 'object').map(f => Object.assign({}, f, { rows: f.id === incoming.openId ? incoming.rows : f.rows }))
    : ((incoming.rows || []).length ? [{ id: newId(), name: 'Imported fight', rows: incoming.rows }] : []);
  const have = new Set(cur.fights.map(f => f.id));
  const st = Object.assign({}, cur, { blocks, fights: cur.fights.map(f => Object.assign({}, f)), rows: cur.rows, edits });
  for (const f of inFights.filter(x => have.has(x.id))) {
    const mine = st.fights.find(x => x.id === f.id), rows = (Array.isArray(f.rows) ? f.rows : []).map(FP.combatCleanRow).filter(Boolean);
    const ti = time('fights', incoming.edits, f.id);
    if (!(ti > 0 && ti >= time('fights', cur.edits, f.id)) || combatFightKey(f.name, rows) === combatFightKey(mine.name, combatFightRows(st, mine))) continue;
    if (typeof f.name === 'string' && f.name.trim()) mine.name = f.name;
    const taken = renumber(rows);
    if (mine.id === st.openId) st.rows = taken; else mine.rows = taken;
    edits.fights[f.id] = { k: combatFightKey(mine.name, taken), t: ti };
  }
  for (const f of cur.fights) {
    if (!FP.esGoneWins(goneIn.fights, f.id, time('fights', edits, f.id), moment)) continue;
    combatDeleteFight(st, f.id, newId, system);
    delete edits.fights[f.id];
  }
  const added = inFights.filter(f => !have.has(f.id) && !FP.esGoneWins(goneHere.fights, f.id, time('fights', incoming.edits, f.id), moment)).map(f => _fpHead(f, { rows: renumber(f.rows) }));
  for (const f of added) { const ti = time('fights', incoming.edits, f.id); if (ti > 0) edits.fights[f.id] = { k: combatFightKey(f.name, f.rows), t: ti }; }
  // On a fresh install the one empty fight gives way, so the restore opens on a real fight.
  const lone = _fpLoneEmpty(st);
  st.fights.push(...added);
  combatFightSystems({ fights: added, openId: null });
  st.nextId = nextId;
  if (lone && added.length) {
    const empty = st.fights[0].id;
    combatOpenFight(st, (added.find(f => f.id === incoming.openId) || added[0]).id);
    st.fights = st.fights.filter(f => f.id !== empty);
  }
  for (const [kind, key] of [['blocks', 'goneBlocks'], ['fights', 'goneFights']]) {
    const alive = {};
    for (const id of Object.keys(edits[kind])) alive[id] = edits[kind][id].t;
    const g = FP.esGoneLift(FP.esGoneMerge(goneHere[kind], goneIn[kind]), alive);
    if (Object.keys(g).length) edits[key] = g; else delete edits[key];
  }
  return st;
}

// What is written to disk: `combat` in the shape saved before the list (the open fight and the
// bestiary), and `fights` under a key an older build never reads, so its saves erase no fight.
// `combat.openId` names whose rows it holds. `moving` is the list with the open fight's rows in it too, written first
// when the open fight changed, so a failed write of `combat` after it loses no fight's rows.
function combatSavedParts(st) {
  return {
    combat: Object.assign({ rows: st.rows, blocks: st.blocks, nextId: st.nextId, openId: st.openId }, st.edits ? { edits: st.edits } : {}),
    fights: { openId: st.openId, fights: st.fights.map(f => (f.id === st.openId ? _fpHead(f) : f)) },
    moving: { openId: st.openId, fights: st.fights.map(f => (f.id === st.openId ? _fpHead(f, { rows: st.rows }) : f)) },
  };
}

// What a save writes, so one fight edit costs about what the edit is. The list, written every save, holds every
// fight's rows, the open one's too, and the fights' edit times. `combat` (the bestiary) is written only when a block,
// `nextId` or a deletion record changed since `mem.sig`, the last one written; else it is null. Its `openId` names no
// fight, so the previous release takes the open fight's rows from the list (combatFightsFrom), as after a switch.
// `mem` is { seen, sig }: the caller keeps it, and sets `mem.sig = sig` only once `combat` is on disk. `rowsOnly`
// promises no block changed since the last save, and skips looking at them once one full save is on disk.
const COMBAT_ROWS_IN_LIST = 'rows-in-list';
function combatSaveTexts(st, now, mem, rowsOnly) {
  const changed = rowsOnly && mem.sig !== null ? false : combatBlocksSeen(st.blocks, mem.seen);
  combatStampEdits(st, now, mem.seen);
  const e = st.edits || {};
  const sig = JSON.stringify([st.nextId, e.blocks, e.goneBlocks, e.goneFights]);
  const p = combatSavedParts(st);
  const list = Object.assign(p.moving, st.edits ? { edits: Object.assign({ fights: e.fights }, e.goneFights ? { goneFights: e.goneFights } : {}) } : {});
  const combat = changed || sig !== mem.sig ? JSON.stringify(Object.assign(p.combat, { openId: COMBAT_ROWS_IN_LIST })) : null;
  return { list: JSON.stringify(list), combat, sig };
}

// The edit times on load: the list's fight times are newer than the bestiary key's, which a fight edit leaves alone.
// A list the previous release wrote carries none, and the bestiary key's are then current.
function combatEditsFrom(combatEdits, listEdits) {
  if (!listEdits || typeof listEdits !== 'object') return combatEdits;
  const out = Object.assign({}, combatEdits, { fights: listEdits.fights || {} });
  if (listEdits.goneFights) out.goneFights = listEdits.goneFights; else delete out.goneFights;
  return out;
}

// A backup's combat.json: the old shape at the top, so an older build restores the open fight, and
// every fight beside it. `layout`, the fight list's order and groups, `party` and `gameSystem` ride as fields the
// previous release ignores.
function combatBackupData(st, layout, party, gameSystem) {
  const p = combatSavedParts(st);
  return Object.assign({}, p.combat, p.fights, layout ? { fightsLayout: layout } : {}, party ? { party } : {}, gameSystem ? { gameSystem } : {});
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { combatFightId, combatFightsFrom, combatFightRows, combatFightSystems, combatOpenFight, combatLoneSystem, combatTakeFight, combatAddFight,
    combatDuplicateFight, combatFightLabel, combatRenameFight, combatDeleteFight, combatRestoreFight, combatMergeMoves, combatBlockKey, combatFightKey, combatBlocksSeen, combatStampEdits, combatMerge,
    combatSavedParts, combatSaveTexts, combatEditsFrom, combatBackupData };
}
