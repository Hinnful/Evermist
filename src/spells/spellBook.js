'use strict';
// spellBook.js — the Reference: every spell and article (a rule, a table, a part of a chapter) the DM keeps, in a catalogue
// window (ui/catalogue.js). Here are its columns, the filters' words, New, Duplicate and Delete, and the record its edit
// mode types into. Spells and articles live in stores of their own (spellStore.js, reference/articleStore.js); this window
// holds a copy, read again whenever one of them changes.

const SBK_COLS = [['level', 'Level', 'num'], ['name', 'Name'], ['kind', 'Kind'], ['source', 'Source']];
const SBK_FILTER_WORD = { level: 'Level', kind: 'Kind', school: 'School', tradition: 'Tradition', trait: 'Spell traits', source: 'Source' };

const _sbkWin = new CatalogueWindow({ p: 'sb', key: 'evermist.spellBookWin', rail: 'btn-spells', setOpen: on => spellBookSetOpen(on),
  saveAside: s => slkSaveAside(s), wideAt: () => _sbkCat.wideAt() });

// What the search reads after the names.
const refTextOf = r => [r.text, r.higher, r.notes].filter(Boolean).join('\n');

const _sbkKindName = k => (k === SPELL_KIND ? _spgW('Spell: Spell') : k);

function _sbkCell(r, k) {
  if (k === 'level') return r.level == null ? '' : uiThingHtml({ cls: 'bs-crb', label: String(r.level) });
  return _uiEsc(articleIs(r) ? r.kind || '' : _sbkKindName(SPELL_KIND));
}

const _sbkCat = new Catalogue({
  win: _sbkWin, idKey: 'uid', recent: 'spell',
  // `draft` is the record edit mode types into, kept over a reload until saved, and `block` its text's blocks; the rest is
  // the stores' copy, `spells` the spells of it.
  state: { all: [], spells: [], byUid: new Map(), names: new Map(), stale: true, draft: null, block: null, links: null, ready: false },
  words: {
    title: 'Reference', add: 'New article', shown: '{shown} of {all} {system} articles', ticked: 'Spells with every ticked trait',
    fresh: () => t('New'),
    none: 'The Reference is empty', start: 'Load a book or a site\'s page. Rules, spells and tables are then found by the search.',
  },
  setOpen: on => spellBookSetOpen(on),
  // A draft outlives its spell: one deleted elsewhere is still being typed into here.
  all: system => sbk.all.filter(r => gsOf(r) === system), get: uid => sbk.byUid.get(uid) || (uid && sbk.draft && sbk.draft.uid === uid ? sbk.draft : null),
  histKey: r => 'p:' + r.uid, find: key => sbk.byUid.get(key.slice(2)),
  cols: () => SBK_COLS, rank: 'level', cell: _sbkCell,
  filters: spellFilters, noFilter: spellNoFilter, filtered: spellFiltered, sorted: spellSorted,
  matches: (r, f) => spellMatches(r, f, sbk.names), options: (list, f, k) => spellOptions(list, f, k, sbk.names),
  filterName: F => t(SBK_FILTER_WORD[F.k]),
  valueName: (F, v) => (F.k === 'kind' ? _sbkKindName(v) : v),
  textOf: refTextOf, word: list => (list.some(articleIs) ? 'article' : 'spell'),
  body: r => spgBody(r, sbk.editing ? sbk.block : null), mount: spgMount,
  leave: () => { _sbkEndEdit(); }, edit: on => { if (on) _sbkDraft(_sbkCat.o.get(sbk.open)); else _sbkEndEdit(); },
  create: () => _sbkNew(true), newRows: () => [
    { label: 'Article', hint: 'A rule, a table or anything to look up', run: () => _sbkNew(true) },
    { label: 'Spell', hint: 'An empty spell page', run: () => _sbkNew(false) },
  ], duplicate: _sbkDuplicate, remove: _sbkRemove, key: _sbkKey,
  imp: loadImport,
});
const sbk = _sbkCat.s;

function spellBookIsOpen() { return _sbkWin.isOpen(); }
function spellBookRender() { _sbkCat.render(); }
function spellBookHoldForCalibration(on) { _sbkWin.holdForCalibration(on); }
function spellBookGameSystem() { _sbkCat.systemChanged(); }
function spellBookSaid(system, n) { _sbkCat.said(system, n); }
// A book went in: Ctrl+Z here takes it out again.
function spellBookAdded(step) { _sbkCat.backs.push(step); }
function spellBookOpenOn(uid, editing) { return _sbkCat.openOn(uid, editing); }

async function _sbkLoad() {
  sbk.stale = false;
  const all = (await spellStore.all()).concat(await articleStore.all());
  const mine = new Map([..._sbkUnsaved, sbk.draft].filter(Boolean).map(r => [r.uid, r]));
  sbk.all = all.map(r => mine.get(r.uid) || r);
  _sbkIndex();
  sbk.ready = true;
}
function _sbkIndex() {
  sbk.byUid = new Map(sbk.all.map(r => [r.uid, r]));
  sbk.spells = sbk.all.filter(r => !articleIs(r));
  sbk.names = spellSearchNames(sbk.all);
  sbk.links = spellLinkIndex(sbk.spells, sbk.names);
}

// The spells for a reader outside the window (a creature's spell, the search, a mention): null until the store has been
// read once, and a stale copy starts a read whose landing marks them again (slkIndexed).
let _sbkIndexing = null;
function spellBookIndex() {
  if (sbk.stale && !_sbkIndexing) {
    _sbkIndexing = _sbkLoad().catch(err => console.error('[spells] the spells were not read', err)).finally(() => { _sbkIndexing = null; slkIndexed(); });
  }
  return sbk.ready ? sbk.spells : null;
}
// The articles, the same way; an empty list until the first read lands.
function articleIndex() { return spellBookIndex() ? sbk.all.filter(articleIs) : []; }
// Both read from the stores now: for a reader that cannot wait for the landing (Claude's mentions).
async function spellBookReadNow() { await _sbkLoad(); }

const _sbkStore = r => (articleIs(r) ? articleStore : spellStore);
// A change over records of both kinds, `fn(store, list)` once for each kind there is.
const _sbkEach = async (list, fn) => { for (const s of [spellStore, articleStore]) { const own = list.filter(r => _sbkStore(r) === s); if (own.length) await fn(s, own); } };

// ─── Saving ──────────────────────────────────────────────────────────────────

// The records typed into since the last save. One the disk refused stays here and on screen, and the next save writes it.
const _sbkUnsaved = new Set();
let _sbkSaveSoon = 0, _sbkSaving = 0;
async function _sbkFlush() {
  clearTimeout(_sbkSaveSoon);
  const list = [..._sbkUnsaved];
  if (!list.length) return;
  _sbkUnsaved.clear();
  // What is saved is what this window holds, so its own save never reads thousands of records again.
  _sbkSaving++;
  try { await _sbkEach(list, (s, own) => s.save(own).then(saved => saved.forEach((r, i) => { own[i].edited = r.edited; }))); } catch (_) { list.forEach(r => _sbkUnsaved.add(r)); } finally { _sbkSaving--; }
  _sbkIndex();
  slkIndexed();
}
function _sbkDraft(r) {
  sbk.draft = r;
  sbk.block = r && refBlock(r);
}
// Done, another page or the window shut: what was typed is saved and the store's copy is shown again.
function _sbkEndEdit() {
  const p = _sbkFlush();
  _sbkDraft(null);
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

// An empty article, or an empty spell.
async function _sbkNew(article) {
  const system = gameSystemNow(), name = _sbkUnique(t(article ? 'New article' : 'New spell'), system);
  const [r] = article ? await articleStore.save([{ name, system, kind: t('Rule'), source: '', text: '' }])
    : await spellStore.save([{ name, system, level: system === 'pf2' ? 1 : 0, source: '', text: '' }]);
  await _sbkLoad();
  sbk.fresh.add(r.uid);
  _sbkCat.created(r.uid);
}

// A copy is the DM's own: no site's link or other versions, its name told apart from the original's.
async function _sbkDuplicate(list) {
  const saved = [];
  await _sbkEach(list, async (s, own) => {
    const copies = own.map(r => { const c = Object.assign({}, r, { name: _sbkUnique(r.name, gsOf(r)) }); delete c.uid; delete c.url; delete c.aliases; return c; });
    saved.push(...await s.save(copies));
  });
  await _sbkLoad();
  _sbkCat.added(saved);
}

// Ctrl+C takes the ticked rows, else the open one, and Ctrl+V adds their copies, as the Bestiary's do.
let _sbkClip = [];
function _sbkKey(e, mod) {
  if (mod && e.code === 'KeyC') _sbkClip = _sbkCat.targets().slice();
  else if (mod && e.code === 'KeyV' && _sbkClip.length) _sbkDuplicate(_sbkClip);
}

async function _sbkRemove(list) {
  if (sbk.draft && list.some(r => r.uid === sbk.draft.uid)) { await _sbkEndEdit(); sbk.editing = false; }
  const gone = [];
  try { await _sbkEach(list, async (s, own) => { gone.push([s, await s.remove(own.map(r => r.uid))]); }); } catch (err) { uiTrashRefused(list.map(r => r.name), err); return null; }
  list.forEach(r => _sbkUnsaved.delete(r));
  await _sbkLoad();
  return async () => { for (const [s, uids] of gone) await s.restore(uids); };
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

// A spell's name pressed in a text here: its page in this window.
function spellBookOpenNamed({ spell, spellEn }, system) {
  const r = sbk.links && spellFind(sbk.links, { name: spell || '', en: spellEn || '' }, system, '');
  if (r) _sbkCat.show(r.uid);
}

// A store changed (an import, sync, a restore): the list reads it again; a page being typed in is left alone.
async function _sbkStoreChanged() {
  if (_sbkSaving) return;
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
    block: () => (sbk.editing ? sbk.block : null), save: () => { refBlockWrite(sbk.block); _sbkFlush(); }, redraw: () => _sbkCat.renderPage(),
    // The crumbs and the table follow a rename without redrawing the page being typed in.
    edited: field => {
      // The notes are typed on a page that is read, too.
      const d = sbk.draft || _sbkCat.o.get(sbk.open);
      if (!d) return;
      _sbkUnsaved.add(d);
      clearTimeout(_sbkSaveSoon);
      _sbkSaveSoon = setTimeout(_sbkFlush, 400);
      if (field === 'name') _sbkWin.names([t('Reference'), d.name]);
      if (['name', 'level', 'kind', 'source'].includes(field)) spellBookRender();
    },
  });
  spellStore.onChange(_sbkStoreChanged);
  articleStore.onChange(_sbkStoreChanged);
}
