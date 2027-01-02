// bestiary.js — the bestiary: every stat block the DM keeps, in a catalogue window (ui/catalogue.js) of its own
// (bestiaryWindow.js). Here is what is a creature's: the columns, the filters' words, New's kinds, copy and paste, the
// export and a file's import, and a fight row's copy in place of an entry's page (pages/fightCopyPage.js).

const BS_COLS = [['cr', 'CR', 'num'], ['name', 'Name'], ['size', 'Size'], ['type', 'Type'], ['ac', 'AC', 'num'], ['hp', 'HP', 'num'], ['source', 'Source']];
const BS_COLS_PF2 = [['cr', 'Level', 'num'], ...BS_COLS.slice(1)];

// Copies, not ids: a paste still works after the entries it came from are deleted.
let _bsClip = [];

// A filter's name and a value's, in the interface language: a Pathfinder word keeps its own key under a prefix.
const _bsWord = s => t(s).replace(/^PF2 [a-z]+: /, '');
const _bsName = (F, v) => _bsWord(F.name ? F.name(v) : v);
const _bsPf2F = k => bsFilters(GS_PF2).find(F => F.k === k);

function _bsCrTitle(cr) {
  const r = bsCrTable(cr);
  if (!r) return '';
  return t('Challenge {cr} · {xp} XP · proficiency bonus +{pb}', { cr, xp: new Intl.NumberFormat(I18N_LANG).format(r.xp), pb: r.pb });
}

function _bsCell(b, k) {
  const pf = gsOf(b) === GS_PF2;
  if (k === 'cr') return kit.rank(bsRank(b), pf ? '' : _bsCrTitle(bsCr(b)));
  if (k === 'size') return pf ? _bsName(_bsPf2F('size'), bsSize(b)) : t(bsSize(b));
  if (k === 'type') return pf ? _bsPf2F('type').of(b).map(v => _bsName(_bsPf2F('type'), v)).join(', ') : t(bsType(b));
  return combatFirstNum(b[k]) || '—';
}

const BS_RANGE = { steps: BS_CRS, from: 'From 0', to: 'Up to 30' };
const BS_RANGE_PF2 = { steps: BS_PF2_LEVELS, from: 'From −1', to: 'Up to 25' };

// No Pathfinder monster yet: the list says where the D&D ones went.
function _bsEmpty(any) {
  if (any || gameSystemNow() === GS_DND) return null;
  return { title: t('No {system} monsters yet', { system: gsLabel(gameSystemNow()) }),
    say: t('{other} monsters show when {other} is picked in Settings.', { other: gsLabel(GS_DND) }) };
}

// What the search reads after the names.
const bsTextOf = b => [b.lore, b.notes, ...Object.values(b.secs || {}).flat().map(e => `${e.n || ''}. ${e.t || ''}`)].filter(Boolean).join('\n');

const _bsCat = new Catalogue({
  p: 'bs', window: BSW_WINDOW, idKey: 'id', recent: 'monster',
  // `copy` is the fight row whose copy shows in place of an entry; never both.
  state: { copy: null },
  words: {
    title: 'Bestiary', add: 'New monster', shown: '{shown} of {all} {system} monsters', none: 'No monsters yet',
    start: 'Load a book or a site\'s page with monsters.', ticked: 'Creatures with every ticked trait', fresh: () => t('New'),
  },
  setOpen: on => bestiarySetOpen(on),
  all: system => Object.values(gsBlocksOf(cbState.blocks, system)), get: id => cbState.blocks[id],
  // An entry's step names its uid, since a deleted entry's `b<n>` id goes to the next new one.
  histKey: b => 'e:' + (b.uid || b.id), find: key => Object.values(cbState.blocks).find(b => 'e:' + (b.uid || b.id) === key),
  step: key => key[0] === 'c' && bcShow(+key.slice(2)),
  cols: system => (system === GS_PF2 ? BS_COLS_PF2 : BS_COLS), rank: 'cr', aside: 'size', cell: _bsCell,
  // A first press on CR shows the strongest first; everything else starts A to Z.
  desc: ['cr'],
  filters: bsFilters, noFilter: bsNoFilter, filtered: bsFiltered, matches: bsMatches, sorted: bsSorted,
  options: (list, f, k) => bsOptions(list, f, k, v => _bsName(bsFilters(f.system).find(F => F.k === k), v)),
  filterName: F => _bsWord(F.label), valueName: _bsName, range: () => (bs.f.system === GS_PF2 ? BS_RANGE_PF2 : BS_RANGE),
  textOf: bsTextOf,
  empty: _bsEmpty, body: (b, editing) => creaturePage(b, editing, false, _bsDoc), mount: creatureNotes,
  restore: true, drawn: () => slkMark(),
  own: bcPage, leave: () => { bs.copy = null; }, turned: () => cbRender(),
  create: () => _bsNew(), duplicate: _bsAdd, remove: _bsRemove, key: _bsKey,
  newRows: () => gameSystemNow() === GS_PF2 && [
    { label: 'Creature', hint: 'An empty creature page', run: () => _bsNew(false, false) },
    { label: 'Hazard', hint: 'A trap, a haunt or an environmental hazard', run: () => _bsNew(false, true) },
  ],
  more: [{ icon: 'export', label: 'Export', act: 'export' }], acts: { export: () => _bsExport() },
  // Loaded after this file (reference/pageImport.js).
  get imp() { return loadImport; },
});
const bs = _bsCat.s;

// A page being edited holds a synced bestiary back until the DM is done.
function bsEditing() { return _bsCat.typing(); }
function bestiaryRender() { _bsCat.render(); }
// The creature `id` changed from elsewhere (Claude, another computer): its open page follows, and keeps the caret of one that is typed in.
function bestiaryChanged(id) {
  if (!bsIsOpen() || bs.copy !== null || !bs.open || (id && bs.open !== id)) return;
  if (bs.editing) _bsDoc.sync(); else _bsRenderPage();
}
function _bsRenderPage() { _bsCat.renderPage(); }
function bestiaryGameSystem() { _bsCat.systemChanged(); }
function bestiarySaid(system, n) { _bsCat.said(system, n); }
function bestiaryOpenOn(id, editing) { return _bsCat.openOn(id, editing); }

// A book went in: Ctrl+Z here takes it out again.
function bestiaryAdded(step) { _bsCat.backs.push(step); }

function bestiaryMarkNew(ids) {
  ids.forEach(id => bs.fresh.add(id));
  bestiaryRender();
}

function bestiaryLanded(id, fromList) { _bsCat.landed(id, fromList); }

function _bsAdd(blocks) {
  const added = blocks.map(b => combatAddEntry(cbState.blocks, b));
  if (added.length) cbSave();
  _bsCat.added(added);
}

// Each goes to the Trash whole first, then leaves the bestiary. Fights already built keep their own copies.
async function _bsRemove(list) {
  const back = await trashItems(list.map(b => ({ kind: 'monster', key: b.uid || b.id, name: b.name, rec: b })));
  if (!back) return null;
  for (const b of list) if (cbState.blocks[b.id] === b) delete cbState.blocks[b.id];
  cbSave();
  return back;
}

// Back from the Trash under its old id unless a new monster took it; the save stamps it an edit now.
sceneTrash.itemKind('monster', rec => {
  if (!combatRestoreEntry(cbState.blocks, rec)) return false;
  cbSave();
  bestiaryRender();
  return true;
});

function _bsExport() {
  const list = _bsCat.targets();
  if (!list.length) return;
  kit.giveFile(list.length === 1 ? `${list[0].name}.json` : 'bestiary.json', bsExportFile(list), 'application/json');
}

// A file the window's own Export wrote, given to Load text.
async function bestiaryImportFile(file) {
  const monsters = bsReadFile(await file.text());
  if (!monsters) {
    kit.failed('The bestiary could not be read', null, 'Evermist can import a file that its own Export wrote. Nothing was added.');
    return;
  }
  _bsAdd(monsters);
}

// `listed` for one made from Notes: the AI assistant lists it with the creatures that have a note.
// `hazard`, Pathfinder 2e only: an empty hazard at level 0.
function _bsNew(listed, hazard) {
  const b = cbNewBlock(combatUniqueName(cbState.blocks, t(hazard ? 'New hazard' : 'New monster'), '', gameSystemNow()));
  if (hazard) Object.assign(b, pf2HazardBlank(), { name: b.name, level: 0 });
  if (listed) b.listed = true;
  cbSave();
  _bsCat.created(b.id);
}

// A copy is not an entry, so on its page Copy has nothing to take and keeps what was copied before.
function _bsKey(k) {
  if (k.ctrl && k.code === 'KeyC' && bs.copy === null) _bsClip = _bsCat.targets().map(combatSnapshot);
  else if (k.ctrl && k.code === 'KeyV') _bsAdd(_bsClip);
}

// Answers whether it is open. Already open, it stays where it is and comes to the front; `fromFight` opens it beside
// the fight table.
function bestiarySetOpen(open, fromFight) {
  const was = bsIsOpen();
  if (open && !bswShow(fromFight)) return false;
  if (!!open === was) return was;
  if (!open) bswHide();
  dockRefreshRail();
  kit.menuShut();
  if (open) _bsCat.opened(fromFight); else { _bsCat.closed(); cbRender(); }
  return !!open;
}

let _bsDoc = null;   // an entry's run of blocks (creaturePage.js)
function initBestiary() {
  _bsCat.win.make();
  _bsDoc = creatureWire(_bsCat.place, {
    block: () => cbState.blocks[bs.open],
    // The crumbs and the table follow a rename without redrawing the page being typed in.
    edited: field => {
      if (!['name', 'source', 'meta', 'cr', 'ac', 'hp'].includes(field)) return;
      bestiaryRender();
    },
    redraw: _bsRenderPage,
  }, { editing: () => bs.editing, entry: () => cbState.blocks[bs.open], spent: () => bpEntrySpent(cbState.blocks[bs.open]), spend: s => entrySpentSet(cbState.blocks[bs.open], s),
    acts: { ..._bsCat.pageActs(), restore: () => { entrySpentSet(cbState.blocks[bs.open], {}); _bsRenderPage(); } } });
  bcInit(_bsCat.place);
}
