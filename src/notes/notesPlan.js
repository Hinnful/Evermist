'use strict';
// notesPlan.js — the pure rules behind the Notes pane's notes: the cleaning of a notes string,
// the merge of a restored campaign note into the one the DM has, and the Notes window's stored place.

const NOTES_SEPARATOR = '\n\n---\n\n';

// The room cap, read from roomPanel.js so there is one number. Lazy: that file loads after this one.
function _notesCap() {
  return typeof ROOM_DESC_MAX !== 'undefined' ? ROOM_DESC_MAX : require('../rooms/roomPanel.js').ROOM_DESC_MAX;
}

// editStamps.js, which loads before this file in the app and is required by path in a test.
function _notesEs() {
  return typeof esGoneClean === 'function' ? { esGoneClean } : require('../scenes/editStamps.js');
}

// Missing is a normal empty note. Any other non-string is dropped and reported, so the caller can
// name the scene it came from.
function notesSanitize(raw) {
  if (raw == null) return { text: '', dropped: false };
  if (typeof raw !== 'string') return { text: '', dropped: true };
  return { text: raw.slice(0, _notesCap()).trim(), dropped: false };
}

// The restored text never replaces what the DM has. It joins below a separator, once, and only
// when it fits; otherwise the DM's text stays untouched and `tooLong` says so.
function notesMergeCampaign(existing, incoming) {
  const cur = typeof existing === 'string' ? existing : '';
  const add = notesSanitize(incoming).text;
  if (!add || !cur.trim()) return { text: cur.trim() ? cur : add, tooLong: false };
  if (cur.includes(add)) return { text: cur, tooLong: false };
  const joined = cur + NOTES_SEPARATOR + add;
  if (joined.length > _notesCap()) return { text: cur, tooLong: true };
  return { text: joined, tooLong: false };
}

// An import's campaign note against the one here. `at` is when each was last edited, 0 for none. The note edited later
// wins whole, and clearing the note is an edit: a file whose note was cleared after the text here was last edited
// empties it. With no time on either side the old rule holds: the file's text joins below, once, when it fits.
// `replaced` says text written here was given up, `tooLong` that a join did not fit.
function notesPickCampaign(cur, curAt, inc, incAt, moment) {
  const at = v => (Number.isFinite(v) && v > 0 ? Math.min(v, moment) : 0);
  const tl = at(curAt), ti = at(incAt), text = typeof cur === 'string' ? cur : '';
  const add = notesSanitize(inc).text;
  const keep = { text, at: Math.max(tl, ti), replaced: false, tooLong: false };
  if (!add && ti > 0 && ti >= tl && text.trim()) return { text: '', at: ti, replaced: true, tooLong: false };
  if (!add || add === text) return keep;
  if (!text.trim()) return tl > ti ? keep : { text: add, at: ti, replaced: false, tooLong: false };
  if (ti > 0 && ti >= tl) return { text: add, at: ti, replaced: true, tooLong: false };
  if (tl > 0 || ti > 0) return keep;
  const j = notesMergeCampaign(text, add);
  return { text: j.text, at: j.text !== text ? moment : 0, replaced: false, tooLong: j.tooLong };
}

// Place notes are a map of place name to text. ⚠ NULL-PROTOTYPE, and only ever read with an own-key
// test: a place named "constructor" or "__proto__" is an ordinary name.
function notesPlacesNew() { return Object.create(null); }

function _notesOwn(map, key) { return !!map && Object.prototype.hasOwnProperty.call(map, key); }

function notesPlacesCopy(map) {
  const out = notesPlacesNew();
  for (const k of Object.keys(map || {})) if (typeof map[k] === 'string') out[k] = map[k];
  return out;
}

// What is kept of a parsed `places`: own string keys with string values, each cleaned. Anything that
// is not a plain object is dropped whole, and any value that is not a string is dropped and reported.
function notesPlacesClean(raw) {
  const places = notesPlacesNew();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { places, dropped: true };
  let dropped = false;
  for (const k of Object.keys(raw)) {
    const v = raw[k];
    if (typeof v !== 'string') { dropped = true; continue; }
    const text = notesSanitize(v).text;
    if (text) places[k] = text;
  }
  return { places, dropped };
}

// The campaign.json at a backup's root. Null when there is nothing to carry, so the zip looks as it
// always did.
// One object, every part optional: text, textAt, places, shapes, roads, roadNotes, party, entries, groupUids, gone, order.
// `gone` is { entries, pictures, places, roads }: { id: time } of what was deleted, so an import deletes it too. A note cleared
// after it was written is carried by its time alone. `order` is the Notes tree's evermist.notesOrder, null for none.
function notesCampaignPayload(parts) {
  const { text, places, shapes, roads, roadNotes, party, entries, groupUids, gone, order } = parts || {};
  const textAt = parts && parts.textAt;
  const hasText = typeof text === 'string' && !!text.trim();
  const named = notesPlacesNew();
  for (const k of Object.keys(places || {})) if (typeof places[k] === 'string' && places[k].trim()) named[k] = places[k];
  const hasPlaces = Object.keys(named).length > 0;
  const drawn = shapes && Object.keys(shapes).length > 0;
  const laid = roads && Object.keys(roads).length > 0;
  const marked = !!party && typeof party === 'object' && Number.isFinite(party.x) && Number.isFinite(party.y);
  const listed = Array.isArray(entries) && entries.length > 0;
  const uided = !!groupUids && Object.keys(groupUids).length > 0;
  const cleared = !hasText && textAt > 0;
  const deleted = {};
  for (const k of ['entries', 'pictures', 'places', 'roads', 'spells']) if (gone && gone[k] && Object.keys(gone[k]).length) deleted[k] = gone[k];
  const hasGone = Object.keys(deleted).length > 0;
  const ordered = !!order && !!order.lists && Object.keys(order.lists).length > 0;
  if (!hasText && !cleared && !hasPlaces && !drawn && !laid && !marked && !listed && !uided && !hasGone && !ordered) return null;
  const out = {};
  if (hasText) out.notes = text;
  if (textAt > 0 && (hasText || cleared)) out.notesAt = textAt;
  if (hasGone) out.gone = deleted;
  if (hasPlaces) out.places = named;
  if (drawn) out.placeShapes = shapes;
  if (marked) out.party = party;
  if (listed) out.entries = entries;
  if (uided) out.groupUids = groupUids;
  if (ordered) out.notesOrder = order;
  if (laid) {
    out.roads = roads;
    // Only a road that is in the file carries notes, so a deleted road's note does not ride along.
    const said = notesPlacesNew();
    for (const k of Object.keys(roadNotes || {})) if (_notesOwn(roads, k) && typeof roadNotes[k] === 'string' && roadNotes[k].trim()) said[k] = roadNotes[k];
    if (Object.keys(said).length) out.roadNotes = said;
  }
  return JSON.stringify(out);
}

// The place notes of a campaign.json. A file that does not parse is the campaign notes' to report, so
// this answers nothing for it; a `places` that is not a plain object, or holds a non-string, is broken.
function notesParsePlaces(raw) {
  if (raw == null) return { places: notesPlacesNew(), broken: false };
  let obj = null;
  try { obj = JSON.parse(raw); } catch (_) { return { places: notesPlacesNew(), broken: false }; }
  if (!obj || typeof obj !== 'object' || !_notesOwn(obj, 'places')) return { places: notesPlacesNew(), broken: false };
  const c = notesPlacesClean(obj.places);
  return { places: c.places, broken: c.dropped };
}

// The road notes of a campaign.json, keyed by road. Read like the place notes: a `roadNotes` that is not a
// plain object, or holds a non-string, is broken.
function notesParseRoadNotes(raw) {
  if (raw == null) return { notes: notesPlacesNew(), broken: false };
  let obj = null;
  try { obj = JSON.parse(raw); } catch (_) { return { notes: notesPlacesNew(), broken: false }; }
  if (!obj || typeof obj !== 'object' || !_notesOwn(obj, 'roadNotes')) return { notes: notesPlacesNew(), broken: false };
  const c = notesPlacesClean(obj.roadNotes);
  return { notes: c.places, broken: c.dropped };
}

// A rename moves a place's notes to its new name, or joins them below the notes already there. A join
// that would pass the cap leaves them under the old name, so nothing is lost.
function notesRenamePlace(map, from, to) {
  const out = notesPlacesCopy(map);
  if (from === to || !_notesOwn(out, from)) return { map: out, kept: false };
  const target = _notesOwn(out, to) ? out[to] : '';
  const r = notesMergeCampaign(target, out[from]);
  if (r.tooLong) return { map: out, kept: true };
  out[to] = r.text;
  delete out[from];
  return { map: out, kept: false };
}

// The factions and lore of a campaign.json. Older readers read by field and never see `entries`; a value that is
// not a list is broken.
function notesParseEntries(raw) {
  if (raw == null) return { entries: [], broken: false };
  let obj = null;
  try { obj = JSON.parse(raw); } catch (_) { return { entries: [], broken: false }; }
  if (!obj || typeof obj !== 'object' || !_notesOwn(obj, 'entries')) return { entries: [], broken: false };
  return { entries: Array.isArray(obj.entries) ? obj.entries : [], broken: !Array.isArray(obj.entries) };
}

// The deletion records of a campaign.json: { entries, pictures, places, roads, spells }, each { id: time }. A file without them, or with
// ones that are not, has none.
function notesParseGone(raw) {
  const kinds = ['entries', 'pictures', 'places', 'roads', 'spells'];
  const none = () => Object.fromEntries(kinds.map(k => [k, _notesEs().esGoneClean(null)]));
  if (raw == null) return none();
  let obj = null;
  try { obj = JSON.parse(raw); } catch (_) { return none(); }
  const g = obj && typeof obj === 'object' && _notesOwn(obj, 'gone') ? obj.gone : null;
  if (!g || typeof g !== 'object') return none();
  return Object.fromEntries(kinds.map(k => [k, _notesEs().esGoneClean(g[k])]));
}

// A failed save of one kind of campaign data is reported once per launch: `reported` is the set of kinds already told.
function notesSaveReportDue(kind, reported) { return !reported.has(kind); }

// A missing file is normal. A file that does not parse, or whose notes are not a string, is broken
// and says so, so the caller can name it.
function notesParseCampaign(raw) {
  if (raw == null) return { text: '', broken: false };
  let obj = null;
  try { obj = JSON.parse(raw); } catch (_) { return { text: '', broken: true }; }
  if (!obj || typeof obj !== 'object') return { text: '', broken: true };
  const s = notesSanitize(obj.notes);
  // `at`, when the file says when its note was last edited.
  // ⚠ Never for a note that did not read: an unreadable note is not a cleared one.
  return !s.dropped && Number.isFinite(obj.notesAt) && obj.notesAt > 0 ? { text: s.text, broken: s.dropped, at: obj.notesAt } : { text: s.text, broken: s.dropped };
}

// ─── The Notes window's place ────────────────────────────────────────────────

// One width for every list column (the fight column's, the Bestiary list's): at less, the head's buttons squeeze.
const NOTES_TREE_MIN = 240;

// The record under `evermist.notesWin`. ⚠ The previous release reads it too: a field keeps its name and its meaning.
// A place never set is null.
function notesWinRead(raw) {
  let g = null;
  try { g = JSON.parse(raw || 'null'); } catch (_) {}
  if (!g || typeof g !== 'object') g = {};
  const n = v => (Number.isFinite(v) ? v : null);
  return { left: n(g.left), top: n(g.top), width: n(g.width), height: n(g.height), treeW: Math.max(NOTES_TREE_MIN, n(g.treeW) || 0),
    treeHidden: g.treeHidden === true, appearsShut: g.appearsShut === true, followShut: g.followShut === true };
}

// `now` over what is stored; a place or size it does not have (the window was never opened) stays as stored.
function notesWinWrite(raw, now) {
  const g = notesWinRead(raw);
  for (const k of Object.keys(g)) if (typeof now[k] === 'boolean' || Number.isFinite(now[k])) g[k] = now[k];
  return JSON.stringify(g);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    NOTES_SEPARATOR, notesSanitize, notesMergeCampaign, notesPickCampaign, notesCampaignPayload, notesParseCampaign,
    notesPlacesNew, notesPlacesCopy, notesPlacesClean, notesParsePlaces, notesRenamePlace,
    notesParseRoadNotes, notesParseEntries, notesParseGone, notesSaveReportDue,
    NOTES_TREE_MIN, notesWinRead, notesWinWrite,
  };
}
