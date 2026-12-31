'use strict';
// trashPanel.js — Campaign's Trash line and its pop-out: this computer's maps, tracks, sounds, pictures, fights,
// monsters, spells and articles (sceneTrash.js), plus, while sync is signed in, the ones only the Drive holds (syncEngine.trash()). Each row: name,
// days left, Restore, under a section title per kind; then Empty now, which asks first. Works with no Google client.

let _tpReady = false;
let _tpDrive = false;     // sync signed in here (syncSettings.js says): Drive entries join, Empty now reaches every computer
let _tpBusy = false;
let _tpGen = 0;           // a refresh that a newer one overtook draws nothing
let _tpList = [];         // what stands in it now
let _tpOffline = false;   // the Drive's part could not be read
let _tpPop = null;

function trashPanelDrive(on) {
  if (on === _tpDrive) return;
  _tpDrive = on;
  trashPanelRefresh();
}

// Each kind under its own section title, named as the search names it.
const _TP_SECTIONS = { map: 'Maps', music: 'Music', sound: 'Sounds', picture: 'Pictures', fight: 'Fights', monster: 'Monsters and NPCs',
  spell: 'Spells', article: 'Rules and chapters', entry: 'Notes', campaign: 'Campaign' };

// A book's worth that went in one deletion is one row.
const _TP_MANY = { spell: n => t.plural(n, '{n} spell', '{n} spells'), article: n => t.plural(n, '{n} article', '{n} articles') };

const _tpName = item => item.name || t('Unnamed map');

function _tpRow(item) {
  const left = t.plural(trashDaysLeft(item.at, Date.now()), '{n} day left', '{n} days left');
  return kit.keptLine({ key: item.id, label: _tpName(item), sub: (item.n ? _TP_MANY[item.kind](item.n) + ', ' : '') + left, press: { label: 'Restore', act: 'restore', at: item.id } });
}

const _tpShow = () => ({
  title: 'Trash', note: 'Kept for 30 days',
  body: kit.popList(trashSections(_tpList).flatMap(sec => [kit.rowsTitle(t(_TP_SECTIONS[sec.id]), null, sec.id), ...sec.rows.map(_tpRow)]), { name: 'sy-trash' }),
  foot: [{ name: 'sy-empty', kind: 'danger', icon: 'trash', label: 'Empty now', act: 'empty', disabled: !_tpList.length && 'The Trash is empty',
    title: t(_tpDrive ? 'Delete everything in the Trash for good, on every computer.' : 'Delete everything in the Trash for good.') }],
});

const _tpActs = {
  restore: id => {
    const item = _tpList.find(i => i.id === id);
    if (item) _tpRun(() => _tpRestore(item), err => uiTrashRefused([_tpName(item)], err, true));
  },
  empty: () => _tpEmpty(),
};

// What Settings' line says of it, or null where there is none; and the pop-out that line opens.
function trashLine() {
  if (!_tpReady) return null;
  return { value: _tpList.length ? String(_tpList.length) : t(_tpOffline ? 'Offline' : 'Empty'), disabled: !_tpList.length && 'The Trash is empty' };
}
function trashOpen(from) { _tpPop.open(from); }

// This computer's copy, so Restore works offline and nothing is downloaded. ⚠ THE DELETION RECORD IS MARKED RESTORED
// FIRST, wherever sync has run here: a tick between the copy coming back and the mark would drop the map again. The
// tick after it tells the other computers. A row only the Drive holds comes back from it.
async function _tpRestore(item) {
  if (!item.local) { await syncEngine.restore(item.id); return; }
  const synced = syncIndex.isOn(), kind = trashKindOf(item.id);
  if (synced && kind === 'map') await syncEngine.markRestored(item.id);
  // A spell or an article comes back from its own store's trash, never the map restore. Each comes back as an edit made now, which
  // the next tick carries to every computer.
  await (kind === 'spell' ? spellStore.restore(item.id.slice(6)) : kind === 'article' ? articleStore.restore(item.id.slice(8)) : kind === 'track' ? sceneTrash.bringTrack(item.id)
    : kind === 'picture' ? sceneTrash.restorePicture(item.id) : kind === 'builtin' ? sceneTrash.restoreBuiltin(item.id)
    : kind === 'map' ? sceneTrash.restore(item.id) : sceneTrash.restoreItem(item.id));
  if (synced) syncEngine.now().catch(() => {});
}

// A map another computer emptied from the Drive leaves this computer's trash too. The index opens after sign-in.
async function _tpDrivePurged() {
  if (!syncIndex.isOn()) return;
  for (const g of await syncIndex.goneRecords()) if (syGonePurged(g)) await sceneTrash.purge(g.id);
}

async function trashPanelRefresh() {
  if (!_tpReady) return;
  const gen = ++_tpGen;
  let drive = [];
  if (_tpDrive) {
    try { await _tpDrivePurged(); } catch (err) { console.error('[trash]', err); }
    try { drive = await syncEngine.trash(); } catch (_) { drive = null; }
  }
  let local = [];
  try { local = await sceneTrash.list(); } catch (err) { console.error('[trash]', err); }
  if (gen !== _tpGen) return;
  _tpList = trashRows(local, drive);
  _tpOffline = drive === null;
  settingsDraw();
  if (_tpList.length) _tpPop.draw(); else _tpPop.shut();
}

// One button's call at a time; the list catches up after it.
async function _tpRun(fn, refused) {
  if (_tpBusy) return;
  _tpBusy = true;
  try { await fn(); } catch (err) { refused(err); }
  _tpBusy = false;
  trashPanelRefresh();
}

function _tpEmpty() {
  if (!_tpList.length) return;
  kit.ask({
    title: 'Empty the Trash?',
    message: _tpDrive
      ? 'Everything in the Trash is deleted for good, on every computer. This cannot be undone.'
      : 'Everything in the Trash is deleted for good. This cannot be undone.',
    confirmLabel: 'Empty now', danger: true,
    onConfirm: () => _tpRun(async () => { await sceneTrash.emptyAll(); if (_tpDrive) await syncEngine.emptyNow(); }, err => kit.failed('The Trash could not be emptied', err)),
  });
}

function trashPanelInit() {
  if (isPlayer || isPane) return;
  _tpReady = true;
  _tpPop = kit.popout('sy-trash-pop', { wide: true, show: _tpShow, acts: _tpActs });
  trashPanelRefresh();
}
