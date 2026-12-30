'use strict';
// bookImport.js — one book into the app: its text extracted once, every reader over it (bookParts.js), the question what to
// add (loadWindow.js), and all of it added as one step that one Undo takes back. The Reference, the Bestiary and Map
// settings' module text come here alike. An import never replaces a monster, a spell or an article; the room text of
// another module it does replace, and the question says so.

let _bkiReading = null;   // the file being read, whose name the windows' Load button waits on
const bookReading = () => _bkiReading;
function _bkiSay(name) {
  _bkiReading = name;
  bestiaryRender();
  spellBookRender();
}

// A PDF's or a text file's words as the extraction answers them, or { error }.
async function _bkiExtract(file) {
  if (!/\.pdf$/i.test(file.name)) {
    const read = mtBytesToText(await file.arrayBuffer());
    return read.error ? read : { ok: true, text: read.text };
  }
  const api = window.electronAPI || {}, path = api.getPathForFile && api.getPathForFile(file);
  if (!path || !api.extractPdfTextPath) return { error: 'Evermist reads PDF books only in the desktop app. Nothing was added.' };
  companionBusy('pdf', true);
  // The path goes to the extraction process, so 300 MB never cross into this window.
  try { const res = await api.extractPdfTextPath(path); return res && res.ok ? res : { error: (res && res.error) || 'Nothing was added.' }; }
  catch (err) { return { error: String((err && err.message) || err) }; } finally { companionBusy('pdf', false); }
}

async function bookLoad(file) {
  if (_bkiReading) { noticeToast(t('A book is already being read. Try again when it is done.')); return; }
  _bkiSay(file.name);
  let res;
  try { res = await _bkiExtract(file); } catch (err) { res = { error: String((err && err.message) || err) }; }
  _bkiSay(null);
  if (res.error) { uiFailed('The book could not be read', t(res.error), 'Nothing was added.'); return; }
  await bookOffer(res, file.name);
}

const _bkiKey = (name, source) => [String(name || '').trim().toLowerCase(), String(source || '').trim()].join('\u0001');
// The records not in yet by name and source. A spell met twice in the book comes in once; two articles of one name
// ("Treasure") are two.
function _bkiFresh(list, all, source, once) {
  const have = new Set(all.filter(r => gsOf(r) === gsOf(list[0])).map(r => _bkiKey(r.name, r.source)));
  return list.filter(r => { const k = _bkiKey(r.name, source); if (have.has(k)) return false; if (once) have.add(k); return true; });
}

// What the book holds and what of it is new, then the DM's answer. Resolves once it is added or turned down.
async function bookOffer(res, fileName) {
  const source = combatSourceName(fileName), parts = bookParts(res), stamp = r => ({ ...r, source, system: parts.system });
  const articles = parts.articles.map(({ page, spell, ...a }) => stamp(a)), spells = parts.spells.clean.map(s => ({ ...s, source }));
  const fresh = { rooms: parts.rooms, monsters: combatNewBlocks(parts.monsters.clean, cbState.blocks, source),
    spells: spells.length ? _bkiFresh(spells, await spellStore.all(), source, true) : [], articles: articles.length ? _bkiFresh(articles, await articleStore.all(), source) : [] };
  const found = { rooms: parts.rooms.length, monsters: parts.monsters.clean.length, spells: spells.length, articles: articles.length };
  if (!Object.values(found).some(Boolean)) {
    messageDialog({ title: 'Nothing to add in that book', message: t('Evermist found no rooms, monsters, spells or articles in {name}, so nothing was added. A scanned book with no text in it cannot be read.', { name: fileName }) });
    return;
  }
  const want = await loadAsk({ source, found, fresh: Object.fromEntries(Object.entries(fresh).map(([k, v]) => [k, v.length])), replaces: mtEntries.length ? mtSourceName : '' });
  if (!want) return;
  const add = Object.fromEntries(Object.entries(fresh).map(([k, v]) => [k, want.has(k) ? v : []]));
  if (!await _bkiAdd(add, source, parts.system)) return;
  _bkiLeftOut({ monsters: want.has('monsters') ? parts.monsters.leftOut : [], spells: want.has('spells') ? parts.spells.leftOut : [] }, source);
}

// The parts put in, and one toast whose Undo, and Ctrl+Z in either window, takes all of it out again. False when the disk
// refused, and then nothing stays.
async function _bkiAdd(add, source, system) {
  const undo = [];
  const back = async () => { for (const f of undo.reverse()) await f(); undo.length = 0; };
  try {
    if (add.monsters.length) {
      const res = cbAddBlocks(add.monsters, source);
      if (res.failed) throw new Error('storage');
      undo.push(() => { res.added.forEach(e => { if (cbState.blocks[e.id] === e) delete cbState.blocks[e.id]; }); cbSave(); bestiaryRender(); });
    }
    const store = async (s, list) => {
      if (!list.length) return;
      const uids = (await s.save(list)).map(r => r.uid);
      undo.push(async () => { await s.remove(uids); await s.purge(uids); });
      spellBookLanded(uids, true);
    };
    await store(spellStore, add.spells.map(r => bookSpellLinks(r, name => _bkiCreature(name, system))));
    await store(articleStore, add.articles);
    if (add.rooms.length) {
      const was = { entries: mtEntries, name: mtSourceName }, st = mtStore(add.rooms, source);
      if (!st.ok) throw new Error(st.error);
      undo.push(() => { if (was.entries.length) mtStore(was.entries, was.name); else mtClearStored(); _mtRenderModal(); });
    }
  } catch (err) {
    await back();
    uiFailed('The book could not be added', t(err.message === 'storage' ? 'Evermist\'s storage is full. Delete monsters you no longer need, then import again.' : err.message), 'Nothing was added.');
    return false;
  }
  _mtRenderModal();
  const n = Object.values(add).reduce((sum, l) => sum + l.length, 0);
  if (!n) { noticeToast(t('Everything in “{name}” is already here', { name: source })); return true; }
  const step = uiAdded(t('Added from “{name}”: {n}', { name: source, n }), back);
  spellBookAdded(step);
  bestiaryAdded(step);
  if (add.spells.length + add.articles.length) spellBookSaid(system, add.spells.length + add.articles.length); else bestiarySaid(system, add.monsters.length);
  return true;
}

const _bkiCreature = (name, system) => {
  const k = articleName(name), b = Object.values(cbState.blocks).find(x => gsOf(x) === gsClean(system) && articleName(x.name) === k);
  return b ? b.uid : '';
};

// What did not read clean, named once, and added anyway on the DM's word.
function _bkiLeftOut({ monsters, spells }, source) {
  const names = monsters.concat(spells).map(r => r.name);
  if (!names.length) return;
  confirmDialog({
    title: 'Some of the book was left out',
    message: t('These monsters and spells could not be read cleanly, so they were left out. Import them anyway to fix them by hand, or add them later from a link:') + '\n\n' + names.join(', '),
    confirmLabel: 'Import anyway', cancelLabel: 'Leave out',
    onConfirm: async () => {
      _bkiAdd({ rooms: [], monsters: combatNewBlocks(monsters, cbState.blocks, source), articles: [],
        spells: spells.length ? _bkiFresh(spells.map(s => ({ ...s, source })), await spellStore.all(), source, true) : [] }, source, spells.length ? spells[0].system : gsOf(monsters[0]));
    },
  });
}
