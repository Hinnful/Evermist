'use strict';
// trashPlan.js — the pure rules of Recently deleted on this computer: the days an entry has left, which entries are
// due, the one list with the Drive's rows, and the road ends a map held when it went, put back on Restore.

const TRASH_DAYS = 30;
const TRASH_DAY_MS = 86400000;

// Whole days left in the window, counted up, never below 1 and never past the window (a clock set back).
function trashDaysLeft(at, now) {
  const left = Math.ceil((at + TRASH_DAYS * TRASH_DAY_MS - now) / TRASH_DAY_MS);
  return Math.max(1, Math.min(TRASH_DAYS, left));
}

function trashIsDue(at, now) { return now - at >= TRASH_DAYS * TRASH_DAY_MS; }

// The ids of the entries [{ id, at }] whose 30 days are up.
function trashDue(entries, now) { return entries.filter(e => trashIsDue(e.at, now)).map(e => e.id); }

// The one list, newest first: this computer's entries (a track's carrying its `hash`), then the Drive's rows not held
// here - a map by its id, a track (`music:<hash>`) by its hash.
function trashRows(local, drive) {
  const mine = new Set(local.map(e => (e.hash ? (e.kind || 'music') + ':' + e.hash : e.id)));
  const onDrive = new Set((drive || []).map(e => e.id));
  return local.map(e => ({ ...e, local: true, drive: onDrive.has(e.id) }))
    .concat((drive || []).filter(e => !mine.has(e.id)).map(e => ({ ...e, local: false, drive: true })))
    .sort((a, b) => b.at - a.at);
}

// The kinds kept whole in `evermist-trash-kinds`, each entry's id `<kind>:<its own id>`.
const TRASH_ITEM_KINDS = ['fight', 'monster', 'entry', 'group', 'road'];

// What a Trash entry holds, by its id: a map, a music track or one of the DM's own sounds, a picture, a built-in
// sound, a spell or an article (kept in stores of their own, recordStore.js), or one of TRASH_ITEM_KINDS.
function trashKindOf(id) {
  const s = String(id || ''), item = TRASH_ITEM_KINDS.find(k => s.startsWith(k + ':'));
  if (item) return item;
  return s.startsWith('track:') ? 'track' : s.startsWith('pic:') ? 'picture' : s.startsWith('builtin:') ? 'builtin'
    : s.startsWith('spell:') ? 'spell' : s.startsWith('article:') ? 'article' : 'map';
}

// The Trash's section for a row: where it comes back to. A Drive-only track's id is `music:<hash>` or `sounds:<hash>`.
function trashSectionOf(row) {
  const id = String(row.id || ''), k = trashKindOf(id);
  if (k === 'track') return row.kind === 'sounds' ? 'sound' : 'music';
  if (k === 'builtin') return 'sound';
  if (k === 'map') return id.startsWith('music:') ? 'music' : id.startsWith('sounds:') ? 'sound' : 'map';
  return k === 'group' || k === 'road' ? 'campaign' : k;
}

// The rows [newest first] as [{ id, rows }], one per section, in the order of each section's newest row.
function trashSections(rows) {
  const out = [], by = {};
  for (const r of rows) {
    const id = trashSectionOf(r);
    if (!by[id]) out.push(by[id] = { id, rows: [] });
    by[id].rows.push(r);
  }
  return out;
}

// What the map `id` (or with `kind` 'place' the group so named) held on the roads, read before its ends open:
// [{ uid, ends: [index], scene }], `scene` a map's entry on the road's list or null.
function trashRoadEnds(roads, id, kind = 'scene') {
  const out = [];
  for (const r of roads) {
    const ends = [], at = {};
    r.ends.forEach((e, i) => { if (e && e.kind === kind && e.ref === id) { ends.push(i); at[i] = { ...e }; } });
    const s = kind === 'scene' ? r.scenes.find(x => x.id === id) : null;
    if (ends.length || s) out.push({ uid: r.uid, ends, at, scene: s ? { ...s } : null });
  }
  return out;
}

// A road the map (or group) comes back to: each end it held that is still open sticks to it again, and a map is back on
// the road's list. An end attached elsewhere since stays where it is.
function trashReattach(road, id, held, kind = 'scene') {
  // ⚠ THE END WHOLE: a group's end carries its offset (dx, dy), and an end without it is dropped as open on load.
  const ends = road.ends.map((e, i) => (held.ends.includes(i) && e && e.kind === null ? { ...(held.at && held.at[i]), kind, ref: id } : e));
  const scenes = held.scene && !road.scenes.some(s => s.id === id) ? road.scenes.concat([{ ...held.scene }]) : road.scenes;
  return { ends, scenes };
}

// A road back from the Trash, `has` saying what is still here: an end on a map or group gone since comes back open, and
// a map gone, or held by a group or another road since, is off its list.
function trashRoadBack(road, has) {
  const ends = road.ends.map(e => (e && ((e.kind === 'scene' && !has.scene(e.ref)) || (e.kind === 'place' && !has.place(e.ref))) ? { kind: null } : e));
  return { ...road, ends, scenes: road.scenes.filter(s => has.free(s.id)) };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TRASH_ITEM_KINDS, trashKindOf, TRASH_DAYS, TRASH_DAY_MS, trashDaysLeft, trashIsDue, trashDue, trashRows, trashRoadEnds, trashReattach, trashRoadBack, trashSectionOf, trashSections };
}
