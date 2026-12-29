'use strict';
// spellBook.js — the Spell Book: every spell the DM keeps, in a catalogue window (ui/catalogue.js). Here is what is a
// spell's: the columns, the filters' words, New, Duplicate and Delete, and the record its edit mode types into. The spells
// live in their own store (spellStore.js); this window holds a copy, read again whenever the store changes.

const SBK_COLS = {
  dnd: [['level', 'Spell level', 'num'], ['name', 'Name'], ['school', 'School'], ['source', 'Source']],
  pf2: [['level', 'Rank', 'num'], ['name', 'Name'], ['tradition', 'Traditions'], ['source', 'Source']],
};
const SBK_FILTER_WORD = { school: 'School', tradition: 'Tradition', trait: 'Spell traits', source: 'Source' };

const _sbkWin = new CatalogueWindow({ p: 'sb', key: 'evermist.spellBookWin', rail: 'btn-spells', setOpen: on => spellBookSetOpen(on),
  saveAside: s => slkSaveAside(s), wideAt: () => _sbkCat.wideAt() });

function _sbkCell(r, k) {
  if (k === 'level') return uiThingHtml({ cls: 'bs-crb', label: r.level == null ? '—' : String(r.level) });
  return _uiEsc(k === 'school' ? _spnCap(r.school) : _spgList(r.traditions).join(', '));
}

// A name the Book has no spell by is offered as an import.
function _sbkEmpty(q, any) {
  if (q) {
    return { label: t('This spell is not in the Book. Import it from a link to its page.'),
      action: { kind: 'primary', label: t('Import'), attrs: { 'data-a': 'import-links' } } };
  }
  return any ? null : { title: t('No {system} spells yet', { system: gsLabel(gameSystemNow()) }), label: t('Import from a link, or add a new one.') };
}

const _sbkCat = new Catalogue({
  win: _sbkWin, idKey: 'uid', recent: 'spell',
  // `draft` is the record edit mode types into, kept over a reload until saved; the rest is the store's copy.
  state: { all: [], byUid: new Map(), names: new Map(), stale: true, draft: null, links: null, ready: false },
  words: {
    title: 'Spell Book', add: 'New spell', shown: '{shown} of {all} {system} spells', ticked: 'Spells with every ticked trait',
    paste: 'Paste spell page links or a spell list link, one per line', linksHint: 'One or many spell pages, or a list of them',
    file: 'From a PDF book', fileHint: 'Player\'s Handbook, Player Core or another book with spells', fresh: () => _spgW('Spell: New'),
  },
  setOpen: on => spellBookSetOpen(on),
  // A draft outlives its spell: one deleted elsewhere is still being typed into here.
  all: system => sbk.all.filter(r => gsOf(r) === system), get: uid => sbk.byUid.get(uid) || (uid && sbk.draft && sbk.draft.uid === uid ? sbk.draft : null),
  histKey: r => 'p:' + r.uid, find: key => sbk.byUid.get(key.slice(2)),
  // Beside a page the long Traditions column steps aside, so Source still fits.
  cols: system => SBK_COLS[system], rank: 'level', aside: 'tradition', cell: _sbkCell,
  filters: spellFilters, noFilter: spellNoFilter, filtered: spellFiltered, sorted: spellSorted,
  matches: (r, f) => spellMatches(r, f, sbk.names), options: (list, f, k) => spellOptions(list, f, k, sbk.names),
  filterName: F => t(F.k === 'level' ? (sbk.f.system === 'pf2' ? 'Rank' : 'Spell level') : SBK_FILTER_WORD[F.k]),
  valueName: (F, v) => (F.k === 'level' && v === '0' && sbk.f.system !== 'pf2' ? t('Cantrip') : v),
  empty: _sbkEmpty, body: spgBody, mount: spgMount,
  leave: () => { _sbkEndEdit(); }, edit: on => { if (on) sbk.draft = _sbkCat.o.get(sbk.open); else _sbkEndEdit(); },
  create: _sbkNew, duplicate: _sbkDuplicate, remove: _sbkRemove, key: _sbkKey,
  imp: { ...sbiImport, file: sbiImportBook, accept: '.pdf,application/pdf' },
});
const sbk = _sbkCat.s;

function spellBookIsOpen() { return _sbkWin.isOpen(); }
function spellBookRender() { _sbkCat.render(); }
function spellBookHoldForCalibration(on) { _sbkWin.holdForCalibration(on); }
function spellBookGameSystem() { _sbkCat.systemChanged(); }
function spellBookSaid(system, n) { _sbkCat.said(system, n); }
function spellBookOpenOn(uid, editing) { return _sbkCat.openOn(uid, editing); }

async function _sbkLoad() {
  sbk.stale = false;
  const all = await spellStore.all();
  const mine = new Map([..._sbkUnsaved, sbk.draft].filter(Boolean).map(r => [r.uid, r]));
  sbk.all = all.map(r => mine.get(r.uid) || r);
  sbk.byUid = new Map(sbk.all.map(r => [r.uid, r]));
  sbk.names = spellSearchNames(sbk.all);
  sbk.links = spellLinkIndex(sbk.all, sbk.names);
  sbk.ready = true;
}

// The spells for a reader outside the window (a creature's spell, the search, a mention): null until the store has been
// read once, and a stale copy starts a read whose landing marks them again (slkIndexed).
let _sbkIndexing = null;
function spellBookIndex() {
  if (sbk.stale && !_sbkIndexing) {
    _sbkIndexing = _sbkLoad().catch(err => console.error('[spells] the spells were not read', err)).finally(() => { _sbkIndexing = null; slkIndexed(); });
  }
  return sbk.ready ? sbk.all : null;
}
// The same, read from the store now: for a reader that cannot wait for the landing (Claude's mentions).
async function spellBookReadNow() { await _sbkLoad(); return sbk.all; }

// ─── Saving ──────────────────────────────────────────────────────────────────

// The spells typed into since the last save. One the disk refused stays here and on screen, and the next save writes it.
const _sbkUnsaved = new Set();
let _sbkSaveSoon = 0;
function _sbkFlush() {
  clearTimeout(_sbkSaveSoon);
  const list = [..._sbkUnsaved];
  _sbkUnsaved.clear();
  return spellStore.save(list).catch(() => list.forEach(r => _sbkUnsaved.add(r)));
}
// Done, another page or the window shut: what was typed is saved and the store's copy is shown again.
function _sbkEndEdit() {
  const p = _sbkFlush();
  sbk.draft = null;
  return p;
}

// ─── Actions ─────────────────────────────────────────────────────────────────

const _sbkUnique = (name, system) => {
  const taken = new Set(sbk.all.filter(r => gsOf(r) === system).map(r => r.name));
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(name + ' ' + n)) n++;
  return name + ' ' + n;
};

async function _sbkNew() {
  const system = gameSystemNow();
  const [r] = await spellStore.save([{ name: _sbkUnique(t('New spell'), system), system, level: system === 'pf2' ? 1 : 0, source: '', text: '' }]);
  await _sbkLoad();
  sbk.fresh.add(r.uid);
  _sbkCat.created(r.uid);
}

// A copy is the DM's own spell: no site's link or other versions, its name told apart from the original's.
async function _sbkDuplicate(list) {
  const copies = list.map(r => { const c = Object.assign({}, r, { name: _sbkUnique(r.name, gsOf(r)) }); delete c.uid; delete c.url; delete c.aliases; return c; });
  const saved = await spellStore.save(copies);
  await _sbkLoad();
  _sbkCat.added(saved);
}

// Ctrl+C takes the ticked spells, else the open one, and Ctrl+V adds their copies, as the Bestiary's do.
let _sbkClip = [];
function _sbkKey(e, mod) {
  if (mod && e.code === 'KeyC') _sbkClip = _sbkCat.targets().slice();
  else if (mod && e.code === 'KeyV' && _sbkClip.length) _sbkDuplicate(_sbkClip);
}

async function _sbkRemove(list) {
  if (sbk.draft && list.some(r => r.uid === sbk.draft.uid)) { await _sbkEndEdit(); sbk.editing = false; }
  let gone;
  try { gone = await spellStore.remove(list.map(r => r.uid)); } catch (err) { uiTrashRefused(list.map(r => r.name), err); return null; }
  list.forEach(r => _sbkUnsaved.delete(r));
  await _sbkLoad();
  return async () => { for (const uid of gone) await spellStore.restore(uid); };
}

// The import saves to the store; its rows are here only once that is read again.
async function spellBookLanded(uid, fromList, had) {
  await _sbkLoad();
  _sbkCat.landed(uid, fromList, had);
}

// ─── Open and shut ───────────────────────────────────────────────────────────

// Answers whether it is open. Already open, it comes to the front. `place()` opens it beside another window (spellLinks.js), on the page it was given.
function spellBookSetOpen(open, place) {
  const was = spellBookIsOpen();
  if (open && !_sbkWin.show(!!place, place)) return false;
  if (!!open === was) return was;
  uiMenuClose();
  if (!open) { _sbkWin.hide(); _sbkCat.closed(); }
  dockRefreshRail();
  if (!open) return false;
  if (sbk.stale) _sbkLoad().then(() => _sbkCat.opened(!!place)); else _sbkCat.opened(!!place);
  return true;
}

// The store changed (an import, sync, a restore): the list reads it again; a page being typed in is left alone.
async function _sbkStoreChanged() {
  if (!spellBookIsOpen()) { sbk.stale = true; slkStale(); return; }
  await _sbkLoad();
  slkIndexed();
  if (_sbkCat.typing()) spellBookRender(); else _sbkCat.renderPage();
}

function initSpellBook() {
  if (!document.getElementById('btn-spells')) return;
  _sbkCat.build();
  spgWire(_sbkCat.el('page'), {
    spell: () => (sbk.editing ? sbk.draft : _sbkCat.o.get(sbk.open)),
    // The crumbs and the table follow a rename without redrawing the page being typed in.
    edited: field => {
      if (!sbk.draft) sbk.draft = _sbkCat.o.get(sbk.open);
      const d = sbk.draft;
      if (!d) return;
      _sbkUnsaved.add(d);
      clearTimeout(_sbkSaveSoon);
      _sbkSaveSoon = setTimeout(_sbkFlush, 400);
      if (field === 'name') _sbkWin.names([t('Spell Book'), d.name]);
      if (field !== 'notes') spellBookRender();
    },
  });
  spellStore.onChange(_sbkStoreChanged);
}
