// moduleTextPanel.js — the module text a DM can see and touch. The parsing, the storage and the
// backup bridge are moduleText.js.

// Which controls it may hold, and what makes importing on choose safe: the module-text skill.
//
// No drag-and-drop: the drop handler belongs to map loading, and a second meaning for the same
// gesture would make dropping a file ambiguous.

// A character count, not a snippet: the number says whether a room came through empty, which is what a bad parse produces.
const _mtRow = e => kit.row({ kind: ['still', 'ink'], num: e.num, label: e.name, own: true, status: !e.body && { say: t('Empty') }, meta: e.body ? t.plural(e.body.length, '{n} char', '{n} chars') : undefined });

const _mtWin = kit.window('mt-modal', { size: 'm',
  show: () => {
    const n = mtEntries.length;
    return { title: ['Module text', n > 0 && kit.dim(t.plural(n, '{n} room', '{n} rooms'))], closeName: 'btn-mt-close',
      under: kit.body([
        kit.fileRow({ name: 'mt-file-name', named: n > 0, label: n ? (mtSourceName || t('Module text')) : t('No module text loaded.'),
          press: { name: 'btn-mt-file', kind: n ? undefined : 'primary', label: n ? t('Choose another file') : t('Choose file'), act: 'choose' } }),
        n > 0 && kit.labelled(t('Rooms found'), kit.stacked(mtEntries.map(_mtRow))),
        // ⚠ Its own, never the map loader's, which is a silent way to feed the parser a .webm. A PDF is first: that is what a published module
        // ships as, and the app reads it rather than asking for its text.
        kit.files({ name: 'mt-file-input', accept: '.pdf,.txt,.md,application/pdf,text/plain,text/markdown', act: 'file' })], { name: 'mt-body', blocks: true, fill: true }),
      foot: n > 0 && [{ name: 'btn-mt-remove', kind: 'danger', icon: 'trash', label: 'Remove module text', act: 'remove' }] };
  },
  acts: {
    choose: () => kit.askFiles('mt-file-input'),
    file: (at, { value }) => {
      if (!value[0]) return;
      // The whole book is read, its monsters, spells and rules too, and the DM is asked what to add.
      closeModuleTextModal();
      bookLoad(value[0]);
    },
    // Removing does NOT close the panel: the empty state is the confirmation that it worked.
    remove: () => kit.ask({
      title: 'Remove module text?',
      message: 'The locations Evermist parsed are discarded. Room names and descriptions ' +
               'already written to the map stay as they are.',
      confirmLabel: 'Remove',
      cancelLabel: 'Cancel',
      danger: true,
      onConfirm: () => { mtClearStored(); _mtRenderModal(); },
    }),
  } });

function _mtRenderModal() { _mtWin.draw(); }
function openModuleTextModal() { _mtWin.open('dock-tab-settings'); }
function closeModuleTextModal() { _mtWin.shut(); }

// Bytes → text, UTF-8 first and Windows-1251 second. `fatal: true` turns silent mojibake into a
// signal, and UTF-8 goes first because UTF-8 bytes are also valid-looking CP1251 — the ORDER is
// the safeguard.
const MT_ENCODINGS = ['utf-8', 'windows-1251'];

function _mtDecode(buf) {
  if (!buf) return null;
  for (const enc of MT_ENCODINGS) {
    try { return new TextDecoder(enc, { fatal: true }).decode(buf); } catch (_) {}
  }
  // Last resort: a handful of bad bytes should not block an otherwise readable book.
  try { return new TextDecoder('utf-8').decode(buf); } catch (_) { return null; }
}

// Is this a PDF? RAW BYTES, before any decode, scanned in the first kilobyte for a preamble.
function _mtIsPdf(buf) {
  if (!buf || !buf.byteLength) return false;
  const head = new Uint8Array(buf, 0, Math.min(1024, buf.byteLength));
  for (let i = 0; i + 3 < head.length; i++) {
    if (head[i] === 0x25 && head[i + 1] === 0x50 && head[i + 2] === 0x44 && head[i + 3] === 0x46) return true;
  }
  return false;
}

// Name the container format if this is obviously not prose, else null — so the panel says "that's
// a .docx" rather than previewing compressed streams. PDFs are converted upstream; the branch
// stays as a backstop.
function _mtBinaryKind(text) {
  const head = String(text || '').slice(0, 8);
  if (head.startsWith('%PDF')) return 'a PDF';
  if (head.startsWith('PK') && head.charCodeAt(2) === 3) return 'a .docx or .zip';
  if (head.startsWith('{\\rtf')) return 'an RTF file';
  if (head.charCodeAt(0) === 0xD0 && head.charCodeAt(1) === 0xCF) return 'an old .doc file';
  // Catch-all: C0 control characters other than tab/newline/return, which prose never contains.
  // ⚠ Written as escapes — the literal characters make this file register as binary to grep.
  const sample = String(text || '').slice(0, 4000);
  if (!sample) return null;
  const CTRL = new RegExp('[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]', 'g');
  const ctrl = (sample.match(CTRL) || []).length;
  return ctrl / sample.length > 0.02 ? 'a binary file' : null;
}

// The import with no question, for Claude: { n, mon, error }, where `mon` is the bestiary's answer for the stat blocks.
function mtImportText(text, sourceName, blockText, sizes, boxText) {
  const res = parseModuleText(text, sizes);
  const n = res.entries.length;
  const mon = cbImportBookText(blockText || text, sourceName || 'Module text', boxText);
  if (!n) return { n, mon, error: null };
  const st = mtStore(res.entries, sourceName || 'Module text');
  return { n, mon, error: st.ok ? null : st.error };
}

// A file's bytes that are not a PDF, as { text }, or { error } naming what they are instead.
function mtBytesToText(buf) {
  const text = _mtDecode(buf);
  if (text == null) return { error: 'Could not read that file as text.' };
  // Anything else that isn't prose gets NAMED, or a .docx lists as binary garbage.
  const kind = _mtBinaryKind(text);
  if (kind) return { error: t('That looks like {kind}, not plain text. Save it as .txt first, then load that.', { kind: t(kind) }) };
  return { text };
}

// ─── The name field as a combobox ─────────────────────────────────────────────
// #rp-name keeps working EXACTLY as before when nothing matches or nothing is loaded. The list is
// additive: it opens on focus, filters as the DM types, and picking fills name and description.
//
// The FOOTER ROW is the only entry point to the import panel.

let _mtNames = null;     // the list under the name (kit/typeList.js)
let _mtShown = [];       // entries currently listed, in displayed order

// The room the name field edits and every room name on ITS map: a room of a map that is not open shown in the Notes
// window, a column's selected room, else the open map's selection. Reads app state, so it stays out of the kernel.
function mtCardRoom() {
  const foreign = typeof notesForeignRoom === 'function' ? notesForeignRoom() : null;
  const col = !foreign && typeof paneSelectedRoom === 'function' ? paneSelectedRoom() : null;
  const sceneId = foreign ? foreign.scene : col && paneSelectedScene() ? paneSelectedScene().key : null;
  if (sceneId != null) {
    const rooms = searchRoomsOf(sceneId) || [];
    return { room: foreign ? rooms.find(r => r.id === foreign.id) || null : col, names: rooms.map(r => r.name) };
  }
  if (typeof polygons === 'undefined' || !Array.isArray(polygons)) return { room: null, names: [] };
  return { room: roomHeadById(polygons, selectedPolygonId), names: roomHeads(polygons).map(p => (p.name != null ? p.name : '')) };
}

// Its head says how many are placed: the one number that tells a DM mid-prep how much of the dungeon is left. Its foot is
// the import panel's way in from here, the one moment a DM wants the module.
function _mtNamesShow(typed) {
  const { room: poly, names } = mtCardRoom(), placed = mtPlacedTitles(mtEntries, names);
  // Filter on the typed text ONLY once it differs from the field's own, or one row shows.
  const isExisting = poly && typed === (poly.name != null ? poly.name : '');
  _mtShown = mtFilterEntries(mtEntries, isExisting ? '' : typed);
  return { head: mtEntries.length ? t('{placed} of {total} placed', mtProgress(mtEntries, names)) : 'No module text loaded',
    // Placed is marked and still selectable: one heading can legitimately serve several polygons (a kitchen and its pantry).
    rows: _mtShown.map(e => ({ num: e.num ? e.num + '.' : '', label: e.name, used: placed.has(e.title) && t('Already on this map') })),
    none: mtEntries.length > 0 && t('Press Enter to keep what you typed'),
    foot: { name: 'rp-mt-load', label: mtEntries.length ? 'Replace module text…' : 'Load module text…' } };
}

function mtCloseDropdown() { if (_mtNames) _mtNames.shut(); }

// Called once from initRoomPanel(), with the name of the room's name field. DM-only: that init returns early in player mode.
function initModuleText(field) {
  mtLoadStored();
  _mtNames = kit.typeList(field, 'rp-mt', { show: _mtNamesShow, foot: () => openModuleTextModal(),
    // The write is roomPanel's: it owns the room's fields, the undo entry and the autosave.
    pick: i => { if (_mtShown[i]) applyModuleEntryToRoom(_mtShown[i]); } });
}
