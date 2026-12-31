'use strict';
// gallery.js — the Pictures library: every picture the DM keeps, tied to no scene or room, and the one on the TV. The pane is
// picturesPane.js. The pictures live in galleryStore.js, their order and groups in evermist.picturesLayout (libraryPlan.js), a
// `local:` sync record.

let _gaPics = [];          // { id, name, blob, added }, newest first
let _gaLive = null;        // the id on the TV, or null
let _gaPaneLive = false;   // a column's copy: whether the DM window holds one on the TV
const _gaUrls = {};
const GA_SHUT_KEY = 'evermist.picturesShut';
let _gaL = null;            // evermist.picturesLayout, null until the pictures were first read

const _gaById = id => _gaPics.find(p => p.id === id);

function _gaUrl(p) {
  if (!_gaUrls[p.id]) _gaUrls[p.id] = kit.pictures.address(p.blob);
  return _gaUrls[p.id];
}

function _gaUrlDrop(id) {
  if (_gaUrls[id]) kit.pictures.drop(_gaUrls[id]);
  delete _gaUrls[id];
}

function _gaNewId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ─── The TV ──────────────────────────────────────────────────────────────────

// An overlay over the whole TV (tvSent.js): in two-map mode it covers both halves.
function _gaSend(blob) { sendToTv({ type: 'tv-picture', blob }); }
tvOverlay('tv-picture', galleryResend);

// Columns hold no gallery, but Escape typed inside one has to know whether a picture is up.
function _gaTellPanes(id) {
  const msg = { type: 'pane-gallery-live', on: _gaLive != null };
  if (id) sendToPane(msg, id); else broadcastToPanes(msg);
}

function galleryPaneLive(on) { _gaPaneLive = !!on; }

function galleryTellPane(id) { if (_gaLive != null) _gaTellPanes(id); }

function _gaSetLive(id) {
  _gaLive = id;
  _gaTellPanes();
  picturesPaneDraw();
}

function _gaShow(p) {
  searchRecentAdd('picture:' + p.id);
  _gaSend(p.blob);
  _gaSetLive(p.id);
}

// A Player that opened or reconnected holds nothing yet.
function galleryResend() {
  const p = _gaLive != null && _gaPics.find(x => x.id === _gaLive);
  if (p) _gaSend(p.blob);
}

// Escape's first stop. True when it took the picture down, or a column asked the DM window to.
function galleryTakeDown() {
  if (isPane) {
    if (!_gaPaneLive) return false;
    paneTellShell({ type: 'pane-gallery-down' });
    return true;
  }
  if (_gaLive == null) return false;
  _gaSend(null);
  _gaSetLive(null);
  return true;
}

// ─── Adding, renaming, removing ──────────────────────────────────────────────

// A file kept as a picture, or null when it will not read as one. The caller redraws the grid.
// The pictures deleted here and when (editStamps.js), so a backup deletes them on the other laptop too. An older
// build never reads this key.
const GA_GONE_KEY = 'evermist.gonePictures';

function _gaGoneRead() {
  try { return esGoneClean(JSON.parse(localStorage.getItem(GA_GONE_KEY) || 'null')); } catch (_) { return esGoneClean(null); }
}

function _gaGoneWrite(gone) {
  try {
    if (Object.keys(gone).length) localStorage.setItem(GA_GONE_KEY, JSON.stringify(gone)); else localStorage.removeItem(GA_GONE_KEY);
  } catch (err) { uiSaveFailed('pictures', err); }
  syncNoteLocal(GA_GONE_KEY);
}

function galleryGone() { return _gaGoneRead(); }

async function _gaAddOne(f) {
  const blob = await kit.pictures.decode(f, (w, h) => pictureFit(w, h, pictureBox(compressBox())));
  if (!blob) return null;
  const p = { id: _gaNewId(), name: galleryNameFromFile(f.name) || t('Picture'), blob, added: Date.now() };
  await galleryStore.put(p);
  _gaPics.unshift(p);
  return p;
}

// A file that will not read and one that will not save (a full disk) are listed apart, and the rest still go in.
async function _gaAdd(files) {
  const failed = [], unsaved = [];
  for (const f of files) {
    try { if (!await _gaAddOne(f)) failed.push(f.name); }
    catch (err) { console.error('Saving a picture failed:', err); unsaved.push(f.name); }
  }
  picturesPaneDraw();
  const n = failed.length + unsaved.length;
  if (!n) return;
  const parts = [];
  if (failed.length) parts.push(t('Evermist could not read these as pictures:') + '\n\n' + failed.join('\n'));
  if (unsaved.length) parts.push(t('Evermist could not save these. The disk may be full:') + '\n\n' + unsaved.join('\n'));
  kit.failed(t.plural(n, 'One picture could not be added', '{n} pictures could not be added'), parts.join('\n\n'));
}

// The name is shown only once it is saved: a failed write puts the old name back and rejects.
async function _gaPutName(p, name) {
  const was = { name: p.name, named: p.named };
  p.name = name;
  p.named = Date.now();   // an import takes the name edited later
  try { await galleryStore.put(p); }
  catch (err) {
    Object.assign(p, was);
    if (was.named == null) delete p.named;
    picturesPaneDraw();
    throw err;
  }
}

async function _gaRename(p, name) {
  name = name.trim();
  if (!name || name === p.name) return;
  const was = p.name;
  try { await _gaPutName(p, name); }
  catch (err) {
    kit.failed('The picture could not be renamed', err, t('The picture keeps its old name “{name}”. The disk may be full.', { name: was }));
  }
}

// No question: the whole picture goes to the Trash first, then leaves Pictures and the TV, and keeps its place for a
// restore. Answers what brings it back.
async function _gaRemove(id) {
  const tid = await sceneTrash.putPicture(_gaById(id), Date.now());
  if (_gaLive === id) galleryTakeDown();
  await galleryDrop(id);
  return () => sceneTrash.restorePicture(tid);
}

// What Claude's picture tools (src/mcp/mcpGallery.js) use. None of them touches the TV: a picture on the TV is
// never removed from here.
function galleryList() { return _gaPics.map(p => ({ id: p.id, name: p.name, added: p.added, type: p.blob.type, size: p.blob.size })); }
function galleryOnTv(id) { return _gaLive === id; }

async function galleryAddFile(f) {
  const p = await _gaAddOne(f);
  if (p) picturesPaneDraw();
  return p;
}

// Rejects when the name could not be saved; the picture then keeps its old one.
async function galleryRenameTo(id, name) {
  const p = _gaById(id);
  if (!p) return;
  const done = _gaPutName(p, name);
  picturesPaneDraw();
  await done;
}

// A picture taken out, and the whole entry back for an undo.
async function galleryDrop(id) {
  const p = _gaById(id);
  if (!p) return null;
  await galleryStore.remove(id);
  _gaGoneWrite(esGoneNote(_gaGoneRead(), [id], [], Date.now()));
  _gaPics = _gaPics.filter(x => x !== p);
  _gaUrlDrop(id);
  picturesPaneDraw();
  return p;
}

// A restored picture is an edit now, so a deletion made earlier does not take it out again.
async function galleryRestore(p) {
  p.named = Date.now();
  await galleryStore.put(p);
  _gaGoneWrite(esGoneNote(_gaGoneRead(), [], [p.id], Date.now()));
  _gaPics = [..._gaPics.filter(x => x.id !== p.id), p].sort((a, b) => b.added - a.added);
  picturesPaneDraw();
}

// Pictures that arrived from outside the pane: the migration, a restored backup.
async function galleryReload() {
  try { _gaPics = (await galleryStore.all()).sort((a, b) => b.added - a.added); }
  catch (_) { _gaPics = []; }
  // The upgrade: newest first, as the gallery always listed them, until the DM changes it.
  if (!_gaL) _gaL = libParse(localStorage.getItem(LIB_PICTURES_KEY), cleanPicturesLayout);
  if (!_gaL) { _gaL = picturesSeed(_gaPics); _gaSave(); }
  picturesPaneDraw();
}

// ─── Backup ──────────────────────────────────────────────────────────────────

// What a backup of everything carries: the list, and each picture's bytes under its zip name.
async function galleryBackupPayload() {
  const pics = await galleryStore.all();
  const meta = galleryBackupMeta(pics);
  const files = [];
  for (const m of meta) {
    const p = pics.find(x => x.id === m.id);
    files.push({ name: pictureZipName(m.id, m.type), buffer: await p.blob.arrayBuffer() });
  }
  // The order and groups of these pictures; the previous release never reads gallery-layout.json.
  const layout = JSON.stringify(libLayoutFor(_gaL ? _gaLib() : null, meta.map(m => m.id)));
  return meta.length ? { meta: JSON.stringify(meta), files, layout } : null;
}

// Adds the backup's pictures the gallery does not hold, and takes a name renamed later in the file. `goneFile` is the
// file's deletion records: a picture deleted there after its last edit here goes, and one deleted here after the
// file's last edit stays out. A backup with no gallery can still delete.
async function galleryAdoptBackup(zipPath, goneFile) {
  const got = await window.electronAPI.readBackupGallery(zipPath);
  const meta = got ? galleryParseMeta(got.meta) : [], now = Date.now();
  const have = await galleryStore.all();
  const plan = galleryGoneApply(have, meta, _gaGoneRead(), goneFile, now);
  const list = [];
  for (const m of meta) {
    const buf = got.files[pictureZipName(m.id, m.type)];
    if (buf && !plan.skip.includes(m.id)) list.push({ id: m.id, name: m.name, added: m.added || now, named: m.named, blob: new Blob([buf], { type: m.type }) });
  }
  const added = await galleryStore.addMissing(list);
  _gaAdoptLayout(got && got.layout, added.map(p => p.id));
  const renamed = galleryRenames(have, meta, now).filter(r => !plan.remove.includes(r.id));
  for (const r of renamed) await galleryStore.put(Object.assign(have.find(p => p.id === r.id), { name: r.name, named: r.named }));
  await _gaDropGone(plan);
  if (added.length || renamed.length || plan.remove.length) await galleryReload();
  return added.length;
}

// The pictures new here take the file's group and place; the ones already here keep this library's.
function _gaAdoptLayout(text, ids) {
  const theirs = libParse(text, cleanPicturesLayout);
  if (!theirs || !ids.length) return;
  if (!_gaL) _gaL = libParse(localStorage.getItem(LIB_PICTURES_KEY), cleanPicturesLayout) || picturesSeed(_gaPics);
  const L = libLayoutMerge(_gaL, theirs, ids);
  Object.assign(_gaL, { order: L.order, groups: L.groups, groupOrder: L.groupOrder });
  _gaSave(true);
}

// A picture deleted elsewhere moves into this computer's Trash, its time the deletion's.
async function _gaDropGone(plan) {
  const have = plan.remove.length ? await galleryStore.all() : [];
  for (const id of plan.remove) {
    if (_gaLive === id) galleryTakeDown();
    const rec = have.find(p => p.id === id);
    if (rec) await sceneTrash.putPicture(rec, (plan.gone && plan.gone[id]) || Date.now());
    await galleryStore.remove(id);
    _gaUrlDrop(id);
  }
  _gaGoneWrite(plan.gone);
}

// Another computer's deletion records, which sync carries apart from the pictures: the same rule as a backup's.
async function galleryAdoptGone(goneFile) {
  const plan = galleryGoneApply(await galleryStore.all(), [], _gaGoneRead(), goneFile, Date.now());
  if (!plan.remove.length && esCanon(plan.gone) === esCanon(_gaGoneRead())) return 0;
  await _gaDropGone(plan);
  if (plan.remove.length) await galleryReload();
  return plan.remove.length;
}

// A restored scene's room pictures join the gallery too: an older backup holds no other copy.
async function galleryAdoptScenes(scenes) {
  // A picture deleted from Pictures stays out, though a room still holds its bytes.
  const gone = _gaGoneRead();
  const added = await galleryStore.addMissing(galleryFromScenes(scenes).filter(p => !(p.id in gone)));
  if (added.length) await galleryReload();
}

async function initGallery() {
  picturesPaneInit();
  await galleryReload();
}

// ─── Order and groups ────────────────────────────────────────────────────────

// `edited`: the DM changed it now; otherwise the time stays what it was.
function _gaSave(edited) {
  if (edited) _gaL.at = Date.now();
  try { localStorage.setItem(LIB_PICTURES_KEY, JSON.stringify(Object.assign({}, _gaL, libStored(_gaL)))); } catch (err) { uiSaveFailed('pictures', err); }
  syncNoteLocal(LIB_PICTURES_KEY);
}

const _gaLib = () => libNormalize(_gaL || libEmpty(), _gaPics.map(p => p.id));

const picturesLibrary = libraryPane({
  pane: 'gallery', shutKey: GA_SHUT_KEY, nameGroup: gk => picturesNameGroup(gk), lib: () => _gaLib(), nameOf: gk => _gaGroupName(gk),
  get: () => _gaL, put: L => { _gaL = L; }, seed: () => picturesSeed(_gaPics), save: edited => _gaSave(edited), render: () => picturesPaneDraw(),
  present: () => _gaPics.map(p => p.id), query: () => picturesQuery(), label: id => _gaById(id).name,
  // A picture's name lives on the picture, so a step keeps the names beside the layout.
  snap: () => ({ L: _gaL && JSON.parse(JSON.stringify({ order: _gaL.order, groups: _gaL.groups, groupOrder: _gaL.groupOrder })),
    names: Object.fromEntries(_gaPics.map(p => [p.id, p.name])) }),
  restore: s => {
    if (s.L && _gaL) { Object.assign(_gaL, s.L); _gaSave(true); }
    for (const p of _gaPics) if (s.names[p.id] && s.names[p.id] !== p.name) _gaRename(p, s.names[p.id]);
    picturesPaneDraw();
  },
});

function picturesLayoutAdopt(theirs) { picturesLibrary.adopt(theirs); }

const _gaGroupName = gk => (_gaL && _gaL.groups[gk] ? _gaL.groups[gk].name : gk);

// What Claude's picture tools (mcpGallery.js) read and change of the order and groups.
function galleryLayoutNow() { return _gaLib(); }
function galleryCommit(L) { picturesLibrary.commit(L); }
function galleryGroupName(gk) { return _gaGroupName(gk); }
