'use strict';
// spellImport.js — spells read into the Reference from a page behind a pasted link, for the queue every window shares
// (reference/pageImport.js). A book's come in through reference/bookImport.js. An import never replaces a spell.

function _sbiRead(html, url) {
  let rec = null;
  try { rec = spellPageRead(html, url); } catch (err) { console.error('Reading the spell failed:', err); }
  if (!rec) return { none: true, why: 'No spell on that page, so nothing was added.' };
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

const SBI_PAGES = {
  list: spellListOfPage, pace: spellListPace, read: _sbiRead, save: _sbiSave,
  fresh: async items => spellListFresh(items, await spellStore.all()),
  forget: ids => spellStore.remove(ids).then(() => spellStore.purge(ids)),
  landed: (uid, fromList, had) => spellBookLanded(uid, fromList, had),
  said: (system, n) => spellBookSaid(system, n),
  words: { many: n => t.plural(n, '{n} spell', '{n} spells'), empty: 'No spells on that list page, so nothing was added.',
    had: name => t('“{name}” is already in the Reference', { name }) },
};

const _sbiKey = (name, source, system) => [String(name || '').trim().toLowerCase(), String(source || '').trim(), gsClean(system)].join('\u0001');

// The spell already in the Book under this name, source and system, or null.
async function _sbiHad(rec) {
  const key = _sbiKey(rec.name, rec.source, gsOf(rec));
  return (await spellStore.all()).find(s => _sbiKey(s.name, s.source, gsOf(s)) === key) || null;
}
