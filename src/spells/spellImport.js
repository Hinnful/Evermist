'use strict';
// spellImport.js — spells read into the Spell Book: a page behind a pasted link, for the import queue
// (ui/importQueue.js), and a PDF book whole. An import never replaces a spell.

function _sbiRead(html, url) {
  let rec = null;
  try { rec = spellPageRead(html, url); } catch (err) { console.error('Reading the spell failed:', err); }
  if (!rec) return { why: 'No spell on that page, so nothing was added.' };
  const unclean = spellUnclean(rec);
  if (unclean) return { why: t('The spell on that page could not be read cleanly ({why}), so nothing was added.', { why: t(unclean) }) };
  return { rec };
}

// One spell's page becomes a spell, under the book its page names, else its list's, else the site.
async function _sbiSave({ rec }, book, host) {
  rec.source = rec.source || book || host;
  // The same spell from the same source is not added twice; its page opens instead.
  const had = await _sbiHad(rec);
  if (had) return { ids: [], had: 1, at: { id: had.uid, name: had.name } };
  const [saved] = await spellStore.save([rec]);
  return { ids: [saved.uid], system: gsOf(saved) };
}

const sbiImport = importQueue({
  list: spellListOfPage, pace: spellListPace, read: _sbiRead, save: _sbiSave,
  fresh: async items => spellListFresh(items, await spellStore.all()),
  forget: ids => spellStore.remove(ids).then(() => spellStore.purge(ids)),
  landed: (uid, fromList, had) => spellBookLanded(uid, fromList, had),
  said: (system, n) => spellBookSaid(system, n),
  done: job => _sbiSaid(job.systems),
  words: { many: n => t.plural(n, '{n} spell', '{n} spells'), empty: 'No spells on that list page, so nothing was added.',
    had: name => t('“{name}” is already in the Spell Book', { name }) },
});

function _sbiSaid(systems) { for (const [system, n] of Object.entries(systems)) spellBookSaid(system, n); }

// ── A PDF book ──────────────────────────────────────────────────────────────

const _sbiKey = (name, source, system) => [String(name || '').trim().toLowerCase(), String(source || '').trim(), gsClean(system)].join('\u0001');

// The spell already in the Book under this name, source and system, or null.
async function _sbiHad(rec) {
  const key = _sbiKey(rec.name, rec.source, gsOf(rec));
  return (await spellStore.all()).find(s => _sbiKey(s.name, s.source, gsOf(s)) === key) || null;
}

// A book's spells under its source, those already in (by name, source and system) and a name printed twice skipped;
// one save for all, each marked NEW. Resolves { added, had, said }, `said` telling where they went once the summary is
// shown, as a list's import does.
async function _sbiAddBook(recs, source) {
  const have = new Set((await spellStore.all()).map(s => _sbiKey(s.name, s.source, gsOf(s))));
  const fresh = [];
  for (const r of recs) {
    const key = _sbiKey(r.name, source, r.system);
    if (have.has(key)) continue;
    have.add(key);
    fresh.push(Object.assign(r, { source }));
  }
  const saved = fresh.length ? await spellStore.save(fresh) : [];
  if (saved.length) spellBookLanded(saved.map(s => s.uid), true);
  const systems = {};
  for (const s of saved) systems[gsOf(s)] = (systems[gsOf(s)] || 0) + 1;
  return { added: saved.length, had: recs.length - saved.length, said: () => _sbiSaid(systems) };
}

// Every spell in the book under its file's name; the ones that did not read clean are named once, with Import anyway.
function sbiImportBook(file) { return sbiImport.book(file, res => _sbiBook(res, file.name)); }

async function _sbiBook(res, fileName) {
  let book = { spells: [], unread: [] };
  try { book = spellsOfBook(res.blockText || res.text); } catch (err) { console.error('Reading the book failed:', err); }
  if (!book.spells.length && !book.unread.length) {
    messageDialog({ title: 'No spells in that book', message: t('Evermist found no spells in {name}, so nothing was added. A scanned book with no text in it cannot be read.', { name: fileName }) });
    return;
  }
  const source = combatSourceName(fileName);
  const done = await _sbiAddBook(book.spells, source);
  noticeToast(t('{book}: added {added}, already in {had}, not read {unread}', { book: source, added: done.added, had: done.had, unread: book.unread.length }));
  done.said();
  if (!book.unread.length) return;
  confirmDialog({
    title: 'Some spells were left out',
    message: t('These spells could not be read cleanly, so they were left out. Import them anyway to fix them by hand, or add them later from a link:') + '\n\n' + book.unread.map(r => r.name).join(', '),
    confirmLabel: 'Import anyway', cancelLabel: 'Leave out',
    onConfirm: () => { _sbiAddBook(book.unread, source).then(more => more.said()); },
  });
}
