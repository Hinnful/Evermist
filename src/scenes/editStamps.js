'use strict';
// editStamps.js — pure kernel: when each part of a stored record last changed. A save compares what
// is stored with what is about to be written and gives every changed part the save's time. Import
// reads these times to decide which copy of a part wins. Tested.

const ES_SCENE_PARTS = ['name', 'grid', 'map', 'fog', 'notes', 'fogSettings', 'weather', 'timeOfDay', 'lights', 'tvFit', 'place', 'order'];
const ES_ROOM_OWN = ['id', 'uid', 'name', 'desc', 'mode', 'modeWithHoles'];
// Deletion records kept per kind: several whole imported books. A trim drops only whole deletes, oldest first, and
// never the newest one, so one delete past the bound is kept whole.
const ES_GONE_MAX = 5000;

// A stable text of any JSON value: object keys sorted, so equal data compares equal.
function esCanon(v) {
  if (v === undefined) return 'u';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(esCanon).join(',') + ']';
  return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined)
    .map(k => JSON.stringify(k) + ':' + esCanon(v[k])).join(',') + '}';
}

function esRoomParts(r) {
  const shape = {};
  for (const k of Object.keys(r)) if (!ES_ROOM_OWN.includes(k)) shape[k] = r[k];
  return { shape: esCanon(shape), notes: esCanon([r.name, r.desc]), mode: esCanon(r.modeWithHoles || r.mode) };
}

function esEffectPart(e) {
  const rest = {};
  for (const k of Object.keys(e)) if (k !== 'id' && k !== 'uid') rest[k] = e[k];
  return esCanon(rest);
}

function esSceneParts(s) {
  return {
    name: esCanon(s.name),
    grid: esCanon(s.gridConfig || {}),
    notes: esCanon(typeof s.notes === 'string' ? s.notes : ''),
    // The fog look is the old settings and the theme together; Default is absent.
    fogSettings: esCanon([s.fogSettings, s.fogTheme && s.fogTheme !== 'default' ? s.fogTheme : null]),
    // Absent is none, so a scene saved before the field and one set back to No weather match.
    weather: esCanon(s.weather && s.weather !== 'none' ? s.weather : null),
    timeOfDay: esCanon(s.timeOfDay && s.timeOfDay !== 'none' ? s.timeOfDay : null),
    // Off is absent, so a scene saved before the field and one stepped back to Off match.
    tvFit: esCanon(s.tvFit && s.tvFit.step ? { step: s.tvFit.step, turn: s.tvFit.turn } : null),
    lights: esCanon([!!s.lightsHidden, s.lightShapes || []]),
    map: esCanon([s.mapType || 'image', s.mapPath || '', s.mapWidth || 0, s.mapHeight || 0, s.mapBlob && s.mapBlob.size ? s.mapBlob.size : 0]),
    // Its group and its spot on the Campaign.
    place: esCanon([s.group || '', s.worldPos ? { x: s.worldPos.x, y: s.worldPos.y } : null]),
    // The rooms' layer order, by uid. esStamp times it only when rooms both saves hold change places.
    order: esCanon(esWithUids(s.polygons).map(r => r.uid)),
  };
}

// True when the rooms both lists hold sit in a different order: a layer move, never an added or deleted room.
function esOrderMoved(a, b) {
  const inB = new Set(b), inA = new Set(a);
  const x = a.filter(u => inB.has(u)), y = b.filter(u => inA.has(u));
  return x.some((u, i) => u !== y[i]);
}

// A saved room or effect that carries no uid is one from before uids: `legacy-<id>` on every
// machine holding that scene, so the same room matches across machines.
function esLegacyUid(item) { return item.uid || 'legacy-' + item.id; }

function esWithUids(list) { return (list || []).map(x => (x.uid ? x : { ...x, uid: esLegacyUid(x) })); }

// A new record's own id: a map, a faction or lore entry.
function esMintId() {
  return (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function esRandomUid(rand) {
  const r = rand || Math.random;
  return Math.floor(r() * 0xffffffff).toString(36) + Date.now().toString(36).slice(-4);
}

// Live lists, edited in place: a room with no uid gets a random one, and the later of two rooms
// sharing one gets another (a paste or a split copies the uid along).
function esAssignUids(list, rand) {
  const seen = Object.create(null);
  for (const x of list) {
    if (!x.uid || seen[x.uid]) x.uid = esRandomUid(rand);
    seen[x.uid] = true;
  }
  return list;
}

// What a record looked like, in parts: the input a later stamp compares against.
function esSnapshot(rec) {
  const rooms = Object.create(null), effects = Object.create(null);
  for (const r of esWithUids(rec.polygons)) rooms[r.uid] = esRoomParts(r);
  for (const e of esWithUids(rec.effects)) effects[e.uid] = esEffectPart(e);
  return { scene: esSceneParts(rec), rooms, effects, edits: rec.edits || {} };
}

// The times of the parts that changed, kept where a part did not. `prev` null means all are new.
// A part this build does not know (a newer release's, after /rollback) keeps its time: the record keeps its data.
function esDiff(times, prev, next, now) {
  const out = {};
  if (times) for (const k of Object.keys(times)) if (!(k in next) && times[k] > 0) out[k] = times[k];
  for (const k of Object.keys(next)) {
    if (!prev || prev[k] !== next[k]) out[k] = now;
    else if (times && times[k] > 0) out[k] = times[k];
  }
  return out;
}

// The newest records up to ES_GONE_MAX, the ids one save deleted (one time) kept or dropped together.
function _esGoneKeep(gone, out) {
  const keys = Object.keys(gone);
  if (keys.length <= ES_GONE_MAX) return gone;
  keys.sort((a, b) => gone[b] - gone[a]);
  let n = ES_GONE_MAX;
  if (gone[keys[n]] === gone[keys[n - 1]]) {
    const t = gone[keys[n]];
    while (n > 0 && gone[keys[n - 1]] === t) n--;
    if (n === 0) while (n < keys.length && gone[keys[n]] === t) n++;
  }
  for (const k of keys.slice(0, n)) out[k] = gone[k];
  return out;
}

function _esTrim(gone) { return _esGoneKeep(gone, {}); }

function _esStampList(prevMap, nextMap, prevTimes, prevGone, now, one) {
  const times = {}, gone = { ...prevGone };
  for (const uid of Object.keys(nextMap)) {
    if (one) {
      const same = prevMap[uid] === nextMap[uid];
      const t = same ? (prevTimes && prevTimes[uid]) || 0 : now;
      if (t > 0) times[uid] = t;
    } else {
      times[uid] = esDiff(prevTimes && prevTimes[uid], prevMap[uid] || null, nextMap[uid], now);
    }
    delete gone[uid];
  }
  for (const uid of Object.keys(prevMap)) if (!nextMap[uid]) gone[uid] = now;
  return { times, gone: _esTrim(gone) };
}

// The record's `edits` after a save. `prev` is esSnapshot of what is stored (null for a new record),
// `next` the record being written, and `fogEdited` says the fog picture was painted since the last save.
function esStamp(prev, next, now, fogEdited) {
  const pe = prev ? prev.edits : {};
  const ns = esSnapshot(next);
  const scene = esDiff(pe.scene, prev && prev.scene, ns.scene, now);
  if (!prev || fogEdited) scene.fog = now;
  else if (pe.scene && pe.scene.fog > 0) scene.fog = pe.scene.fog;
  const old = pe.scene && pe.scene.order > 0 ? pe.scene.order : 0;
  if (prev && esOrderMoved(JSON.parse(prev.scene.order || '[]'), JSON.parse(ns.scene.order))) scene.order = now;
  else if (old) scene.order = old; else delete scene.order;
  const r = _esStampList(prev ? prev.rooms : {}, ns.rooms, pe.rooms, pe.goneRooms, now);
  const e = _esStampList(prev ? prev.effects : {}, ns.effects, pe.effects, pe.goneEffects, now, true);
  return { ...pe, scene, rooms: r.times, goneRooms: r.gone, effects: e.times, goneEffects: e.gone };
}

// Records that carry their own `edits` (places, roads). `seen` maps uid to the parts as last saved, and
// `partsOf(rec)` reads them; a stamp compares the two, times what differs, and moves `seen` on.
function esSeen(recs, partsOf) {
  const seen = Object.create(null);
  for (const r of recs) seen[r.uid] = partsOf(r);
  return seen;
}

function esStampRecords(recs, seen, partsOf, now) {
  for (const r of recs) {
    const parts = partsOf(r);
    r.edits = esDiff(r.edits, seen[r.uid] || null, parts, now);
    seen[r.uid] = parts;
  }
}

// ─── Deletions outside a scene ───────────────────────────────────────────────
// A kept record that has an id and an edit time (a monster, fight, faction, lore entry, picture) leaves a
// deletion record, `gone`: { id: time }. An import applies the later of the two times: a deletion at or after a
// record's last edit removes it, an edit after the deletion brings it back, and a record with no time is the oldest.
// Kept to the newest ES_GONE_MAX per kind, whole deletes only (_esGoneKeep). A record that is back is dropped from `gone`. An older build never reads it.

function _esGoneTrim(gone) { return _esGoneKeep(gone, Object.create(null)); }

// A parsed `gone` read safely: own keys only, a positive finite time each. Anything else reads as empty.
function esGoneClean(raw) {
  const out = Object.create(null);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of Object.keys(raw)) if (k && k.length <= 200 && Number.isFinite(raw[k]) && raw[k] > 0) out[k] = raw[k];
  return _esGoneTrim(out);
}

// The deletions after a save: what was in `before` and is not in `after` goes in at `now`, and what is in `after` comes out.
function esGoneNote(gone, before, after, now) {
  const out = esGoneClean(gone), here = new Set(after);
  for (const id of before) if (!here.has(id)) out[id] = now;
  for (const id of here) delete out[id];
  return _esGoneTrim(out);
}

function esGoneMerge(a, b) {
  const out = esGoneClean(a), inc = esGoneClean(b);
  for (const k of Object.keys(inc)) if (!(out[k] >= inc[k])) out[k] = inc[k];
  return _esGoneTrim(out);
}

// When `id` was deleted, a time past `moment` counting as `moment`; 0 for never.
function esGoneTime(gone, id, moment) {
  const t = gone && Object.prototype.hasOwnProperty.call(gone, id) ? gone[id] : 0;
  return Number.isFinite(t) && t > 0 ? Math.min(t, moment) : 0;
}

// True when the deletion is at or after the record's last edit `own` (0 for none).
function esGoneWins(gone, id, own, moment) {
  const g = esGoneTime(gone, id, moment);
  return g > 0 && g >= own;
}

// `alive` is { id: time } of what is kept: a record edited after its deletion is no longer deleted.
function esGoneLift(gone, alive) {
  const out = esGoneClean(gone);
  for (const id of Object.keys(alive)) if (id in out && alive[id] > out[id]) delete out[id];
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ES_SCENE_PARTS, ES_ROOM_OWN, esCanon, esRoomParts, esOrderMoved, esEffectPart, esSceneParts, esLegacyUid, esWithUids,
    esRandomUid, esAssignUids, esSnapshot, esDiff, esStamp, esSeen, esStampRecords,
    ES_GONE_MAX, esGoneClean, esGoneNote, esGoneMerge, esGoneTime, esGoneWins, esGoneLift,
  };
}
