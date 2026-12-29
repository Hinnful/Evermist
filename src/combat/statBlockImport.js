// statBlockImport.js — read stat blocks into new bestiary entries: a page behind a pasted link, for the import queue
// (ui/importQueue.js), and every block in a book or module at once. An import never replaces an entry.

// A book or module's blocks, under the file's name: a Pathfinder book's from its boxes (`boxText`), else D&D's. One
// that does not read clean is left out, and kept on the result for an Import anyway; a save that does not fit takes
// back all of it.
function cbImportBookText(text, fileName, boxText) {
  const book = statBlocksOfBook(text, boxText), found = book.blocks;
  const source = combatSourceName(fileName);
  const clean = found.filter(b => !book.why(b));
  const leftOut = found.filter(b => book.why(b) && b.name);
  const res = Object.assign(cbAddBlocks(clean, source), { found: found.length, leftOut, unread: leftOut.map(b => b.name), system: book.system });
  res.skipped = clean.length - res.added.length;
  return res;
}

function cbAddBlocks(blocks, source) {
  const fresh = combatNewBlocks(blocks, cbState.blocks, source);
  const added = fresh.map(b => combatAddEntry(cbState.blocks, Object.assign(b, { source })));
  if (added.length && !cbSave(true)) {
    added.forEach(e => delete cbState.blocks[e.id]);
    return { added: [], failed: true, source };
  }
  if (added.length) bestiaryMarkNew(added.map(e => e.id));
  return { added, failed: false, source };
}

function cbImportBook(file) {
  return cbImport.book(file, res => {
    const done = cbImportBookText(res.blockText || res.text, file.name, res.boxText);
    if (!done.found) messageDialog({ title: 'No stat blocks in that book', message: t('Evermist found no stat blocks in {name}, so nothing was added. A scanned book with no text in it cannot be read.', { name: file.name }) });
    else { cbReportImport(done); bestiarySaid(done.system, done.added.length); }
  });
}

function cbImportProblems(res) {
  if (!res.unread.length) return '';
  return t('These monsters could not be read cleanly, so they were left out. Import them anyway to fix them by hand, or add them later from a link:') + '\n\n' + res.unread.join(', ');
}

const _cbFull = () => uiFailed('The monsters could not be added', null, 'Evermist\'s storage is full. Delete monsters you no longer need, then import again.');

// The one message after a book or module import; silent when everything went in.
function cbReportImport(res) {
  if (res.failed) { _cbFull(); return; }
  const problems = cbImportProblems(res);
  if (!problems) return;
  confirmDialog({
    title: 'Some monsters were left out', message: problems,
    confirmLabel: 'Import anyway', cancelLabel: 'Leave out',
    onConfirm: () => {
      const more = cbAddBlocks(res.leftOut, res.source);
      if (more.failed) _cbFull();
    },
  });
}

function _cbBlocksOf(html) {
  let page = null;
  try { page = statBlocksOfPage(html); } catch (err) { console.error('Reading the stat block failed:', err); }
  if (!page) return { why: 'No stat block on that page, so nothing was added.' };
  const unclean = page.why(page.blocks[0]);
  if (unclean) return { why: t('The stat block on that page could not be read cleanly ({why}), so nothing was added.', { why: t(unclean) }) };
  return { page };
}

// One monster's page becomes its entries, one a type for a block with an action set per type, as the book import reads
// it: under its list's book, else the site.
function _cbSavePage({ page: { blocks, system } }, book, host, many) {
  const source = book || host;
  if (many) {
    const { added, failed } = cbAddBlocks(blocks, source);
    return { ids: added.map(e => e.id), system, had: blocks.length - added.length, full: failed };
  }
  // A monster already in under this name, source and system is not added again; its page opens instead.
  const key = b => [String(b.name || '').trim().toLowerCase(), b.source || '', gsOf(b)].join('\u0001');
  const have = new Map(Object.values(cbState.blocks).map(b => [key(b), b]));
  const had = blocks.map(b => have.get(key(Object.assign({}, b, { source, system }))));
  if (had.every(Boolean)) return { ids: [], at: had[0] };
  const ids = blocks.map(b => combatAddEntry(cbState.blocks, Object.assign(b, { source })).id);
  cbSave();
  return { ids, system };
}

const cbImport = importQueue({
  list: statListOfPage, pace: statListPace, read: _cbBlocksOf, save: _cbSavePage,
  // Without the name, which an unread monster's row does not show.
  fresh: items => statListFresh(items, Object.values(cbState.blocks)).map(({ url, book }) => ({ url, book })),
  forget: ids => { ids.forEach(id => delete cbState.blocks[id]); cbSave(); },
  landed: (id, fromList, had) => { if (had) bestiaryOpenOn(id); else bestiaryLanded(id, fromList); },
  said: (system, n) => bestiarySaid(system, n),
  done: job => { if (job.full) _cbFull(); },
  words: { many: n => t.plural(n, '{n} monster', '{n} monsters'), empty: 'No monsters on that list page, so nothing was added.',
    had: name => t('“{name}” is already in the Bestiary', { name }) },
});
