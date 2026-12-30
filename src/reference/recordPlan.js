'use strict';
// recordPlan.js — pure rules the reference's records share, a spell's and an article's alike: which uid is safe, the
// deletion records, two copies merged record by record with the later of an edit and a deletion winning, the id of the
// book a record came from, and a book's worth of deleted records as one row of Recently deleted. No DOM. Tested.

// As sync's SY_ID_RE: a uid is safe in a file name and a record key.
const RECORD_UID_RE = /^[0-9a-zA-Z_-]{1,80}$/;

const recordTime = v => (Number.isFinite(v) && v > 0 ? v : 0);
const _rcpValue = v => typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))
  || (Array.isArray(v) && v.every(x => typeof x === 'string'));

// A stored record's plain values, anything else dropped; null for what has no safe uid or no name.
function recordClean(rec) {
  if (!rec || typeof rec !== 'object' || !RECORD_UID_RE.test(rec.uid) || typeof rec.name !== 'string' || !rec.name.trim()) return null;
  const out = {};
  for (const [k, v] of Object.entries(rec)) if (_rcpValue(v)) out[k] = Array.isArray(v) ? v.slice() : v;
  out.edited = recordTime(rec.edited);
  return out;
}

// { uid: when deleted }, in the uids' order.
function recordGoneClean(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const uid of Object.keys(raw).sort()) if (RECORD_UID_RE.test(uid) && recordTime(raw[uid])) out[uid] = raw[uid];
  return out;
}

// Records as a text's list: by uid, each one's keys in order, so the same content is the same bytes.
const recordsCanon = (recs, clean) => recs.map(clean).filter(Boolean).sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0))
  .map(r => Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]])));

// Two copies merged record by record. A record's later edit, wherever it was made, is its content; its deletion wins when
// it came after every edit of it. `mine` and `theirs` are { recs: { uid: record }, gone }. Answers the merged copy and what
// changes here: `put` the records to write, `remove` the ones to take out (into this computer's trash), `back` the ones a
// later edit elsewhere brings back while they sit in this computer's trash.
function recordsMerge(mine, theirs) {
  const a = { recs: (mine && mine.recs) || {}, gone: (mine && mine.gone) || {} };
  const b = { recs: (theirs && theirs.recs) || {}, gone: (theirs && theirs.gone) || {} };
  const recs = { ...a.recs }, gone = { ...a.gone }, put = [], remove = [], back = [];
  // Only what the other copy names can change here: one book's record never walks the whole library.
  for (const uid of [...new Set([...Object.keys(b.recs), ...Object.keys(b.gone)])].sort()) {
    const here = a.recs[uid], there = b.recs[uid];
    const deleted = Math.max(recordTime(a.gone[uid]), recordTime(b.gone[uid]));
    const edit = [here, there].filter(Boolean).sort((x, y) => recordTime(y.edited) - recordTime(x.edited))[0];
    if (deleted && (!edit || deleted >= recordTime(edit.edited))) {
      gone[uid] = deleted;
      if (here) { delete recs[uid]; remove.push(uid); }
      continue;
    }
    if (!edit) continue;
    delete gone[uid];
    if (here !== edit) { recs[uid] = edit; put.push(edit); }
    if (!here && a.gone[uid]) back.push(uid);
  }
  return { recs, gone, put, remove, back };
}

// A 53-bit string hash (cyrb53): steady across releases, since it names a sync record.
function _rcpHash(str, seed) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

// The book a record belongs to, by its source and game system. Two books on one id would only share a sync record.
function recordBookId(rec) {
  const key = (rec.system === 'pf2' ? 'pf2' : 'dnd') + '\u0001' + String(rec.source || '').normalize('NFC').trim().toLowerCase();
  return _rcpHash(key, 0) + _rcpHash(key, 1);
}

const _RCP_SET = /^set:(\d+):([0-9a-f]+)$/;

// Recently deleted's rows for trash entries [{ uid, at, rec }]: the ones of a book that went in one deletion are one row
// under the book's name with their count, `n`; the rest a row each. An id is `prefix` and the uid, or the set.
function recordTrashRows(entries, prefix, kind) {
  const sets = new Map();
  for (const e of entries) {
    const id = 'set:' + e.at + ':' + recordBookId(e.rec);
    sets.set(id, (sets.get(id) || []).concat(e));
  }
  return [...sets].flatMap(([id, list]) => (list.length > 1 && list[0].rec.source
    ? [{ id: prefix + id, at: list[0].at, name: list[0].rec.source, kind, n: list.length }]
    : list.map(e => ({ id: prefix + e.uid, at: e.at, name: e.rec.name, kind }))));
}

// The uids behind one of those rows' ids, its prefix taken off.
function recordTrashUids(entries, id) {
  const m = _RCP_SET.exec(id);
  return m ? entries.filter(e => String(e.at) === m[1] && recordBookId(e.rec) === m[2]).map(e => e.uid) : [id];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RECORD_UID_RE, recordTime, recordClean, recordGoneClean, recordsCanon, recordsMerge, recordBookId, recordTrashRows, recordTrashUids };
}
