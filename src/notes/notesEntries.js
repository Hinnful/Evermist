'use strict';
// notesEntries.js — factions and lore, kept under their own key. The previous release never reads it, so a
// rollback leaves them waiting. A save that fails keeps the list here and reports once (notesSaveFailed). A deleted
// entry goes to the Trash with everything inside it as one row (sceneTrash.js), and comes back from there.

const NOTES_ENTRIES_KEY = 'evermist.notesEntries';

let _neList = null;       // the list as last read or written; once held it is the truth, a failed write included
let _neGone = null;       // { id: time } of the entries deleted (editStamps.js), kept with the list

function _neMint() {
  return (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// ⚠ READ ONCE: every label and tree repaint asks for the list. Every write, a sync pull's too, goes through _neWrite.
function notesEntriesAll() {
  if (_neList) return _neList;
  try {
    const raw = JSON.parse(localStorage.getItem(NOTES_ENTRIES_KEY) || 'null');
    _neList = neClean(raw && raw.entries).entries;
    _neGone = esGoneClean(raw && raw.gone);
  } catch (_) { _neList = _neList || []; _neGone = _neGone || esGoneClean(null); }
  return _neList;
}

// The deletion records a backup carries.
function notesEntriesGone() {
  notesEntriesAll();
  return _neGone;
}

// `stamped` is the import's: its entries keep the times they arrived with, and `gone` is its merged deletion records.
// Every other write times its changes and notes what it deleted. An older build keeps the entries and drops `gone`.
function _neWrite(list, stamped, gone) {
  const before = notesEntriesAll(), now = Date.now();
  _neGone = stamped ? gone : neGone(_neGone, before, list, now);
  if (!stamped) list = neStamp(before, list, now);
  _neList = list;
  const saved = { v: 1, entries: list };
  if (Object.keys(_neGone).length) saved.gone = _neGone;
  mxBump();
  try { localStorage.setItem(NOTES_ENTRIES_KEY, JSON.stringify(saved)); } catch (err) { return notesSaveFailed('entries', err); }
  syncNoteLocal(NOTES_ENTRIES_KEY);
  return true;
}

function notesEntryGet(id) { return neById(notesEntriesAll(), id); }

function notesEntryAdd(kind, name, parent) {
  const r = neAdd(notesEntriesAll(), kind, name, parent, _neMint());
  _neWrite(r.entries);
  return r.entry;
}

function notesEntryRename(id, name) { _neWrite(neRename(notesEntriesAll(), id, name)); }
function notesEntrySetNote(id, text) { _neWrite(neSetNote(notesEntriesAll(), id, text)); }
function notesEntryMove(id, parent, before) { _neWrite(neMove(notesEntriesAll(), id, parent, before)); }

// Where the window goes after the entry is gone: its parent entry's id, or null for the campaign note.
function notesEntryDelete(id) {
  const to = neFallback(notesEntriesAll(), id);
  _neWrite(neDelete(notesEntriesAll(), id).entries);
  return to;
}

// No question: the entry and everything inside it go to the Trash whole first, then leave the list. Answers
// { to, ids, name } (`to` as notesEntryDelete), or null when it is not here.
async function notesEntryTrash(id) {
  const all = notesEntriesAll(), e = neById(all, id);
  if (!e) return null;
  const inside = new Set(neDescendants(all, id));
  const ids = await sceneTrash.putItems([{ kind: 'entry', key: id, name: e.name, rec: { entries: all.filter(x => x.id === id || inside.has(x.id)) } }], Date.now());
  if (!notesEntryGet(id)) return null;
  return { to: notesEntryDelete(id), ids, name: e.name };
}

// ⚠ STAMPED AN EDIT NOW, so the deletion record here and on every other computer gives way to it. The branch keeps its
// ids, parents and order, so it stands where it stood and the mentions of it link again.
sceneTrash.itemKind('entry', rec => {
  const list = Array.isArray(rec.entries) ? rec.entries : [];
  if (!list.length || notesEntryGet(list[0].id)) return false;
  const now = Date.now();
  notesEntriesAdopt(list.map(e => ({ ...e, edited: now })));
  if (typeof ntRefresh === 'function') ntRefresh();
  return true;
});

// A backup's entries, joined to the library's. `goneFile` is the file's deletion records (an import or a sync); without
// it (an undo putting entries back) nothing is removed. What the file's deletions took out goes to the Trash, each
// branch one row at its deletion time, and what came back leaves it. Answers how many came in.
function notesEntriesAdopt(raw, goneFile) {
  const before = notesEntriesAll();
  const r = neMerge(before, raw, Date.now(), goneFile ? { here: _neGone, file: goneFile } : undefined);
  if (r.added || r.updated || r.removed || JSON.stringify(r.gone) !== JSON.stringify(_neGone)) _neWrite(r.entries, true, r.gone);
  if (goneFile && (r.added || r.removed)) _neTrashMoves(before, r.entries, r.gone);
  return r.added;
}

function _neTrashMoves(before, after, gone) {
  const kept = new Set(after.map(e => e.id)), had = new Set(before.map(e => e.id));
  const out = before.filter(e => !kept.has(e.id) && gone[e.id]), outIds = new Set(out.map(e => e.id));
  const items = out.filter(e => !outIds.has(e.parent)).map(e => {
    const inside = new Set(neDescendants(before, e.id));
    return { kind: 'entry', key: e.id, name: e.name, at: gone[e.id], rec: { entries: out.filter(x => x.id === e.id || inside.has(x.id)) } };
  });
  const back = after.filter(e => !had.has(e.id)).map(e => 'entry:' + e.id);
  sceneTrash.putItems(items, Date.now()).then(() => sceneTrash.dropItems(back)).catch(err => console.error('[trash]', err));
}
