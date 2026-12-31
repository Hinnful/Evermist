'use strict';

// soundboard.js — the Sounds library: one-shot sounds over the music, built-in and the DM's own (`userData/sounds`,
// electron/sounds.js), which are items alike: renamed, moved, grouped and deleted the same way. DM only; the pane is soundsPane.js.
// The layout is evermist.soundsLayout (libraryPlan.js), its own `local:` sync record; a deleted built-in is hidden and waits in the
// Trash. A rename changes the name shown, never the file.

const SB_VOL_KEY = 'evermist.sounds.volume';
const SB_SHUT_KEY = 'evermist.soundsShut';

let _sbVolume = 0.5;
const _sbNames = {};       // a playing sound's name as it began: one deleted meanwhile is still named
let _sbOwn = null;         // the DM's own sounds: file names straight off the folder, null until first read
let _sbL = null;           // evermist.soundsLayout, cleaned
const _SB_BUILTIN = {};    // built-in file → { name, group } in English

// Played by their keys. Main hands over the bytes of each.
const _sbPlayer = kit.sounds({
  read: key => (libBuiltinOf(key) ? window.electronAPI.readSound(libBuiltinOf(key)) : window.electronAPI.readOwnSound(key)),
  changed: key => { soundsRowDraw(key); soundsPaneDraw(); },
  tick: () => soundsProgress(_sbPlayer.playing()),
});

function initSoundboard() {
  if (!kit.has('dock-pane-sounds')) return;
  for (const g of SOUND_GROUPS) for (const s of g.sounds) _SB_BUILTIN[s.file] = { name: s.name, group: g.name };
  _sbL = libParse(localStorage.getItem(LIB_SOUNDS_KEY), cleanSoundsLayout);

  const saved = parseFloat(localStorage.getItem(SB_VOL_KEY));
  if (isFinite(saved) && saved >= 0 && saved <= 1) _sbVolume = saved;
  _sbPlayer.volume(_sbVolume);
  soundsPaneInit();
  soundboardRefreshOwn();
  // Decoded when the pane opens, so the first press of each sound plays at once. The folder is read again too, so a
  // sound another computer sent shows.
  dockOnPane(name => {
    if (name !== 'sounds') return;
    _sbPlayer.load(SOUND_GROUPS.flatMap(g => g.sounds.map(s => libBuiltinKey(s.file))));
    soundboardRefreshOwn();
  });
}

// The folder is the list of own sounds, so this read is the only source of truth for them.
async function soundboardRefreshOwn() {
  try { _sbOwn = (await window.electronAPI.listOwnSounds()) || []; } catch (_) { _sbOwn = []; }
  // The upgrade: the starting layout, own sounds in "My sounds", until the DM changes it.
  if (!_sbL) { _sbL = soundsSeedLayout(SOUND_GROUPS, _sbOwn); _sbSave(); }
  soundsListDraw();
  syncNoteSounds();
}

// `edited`: the DM changed it now; otherwise the time stays what it was.
function _sbSave(edited) {
  if (edited) _sbL.at = Date.now();
  try { localStorage.setItem(LIB_SOUNDS_KEY, JSON.stringify(Object.assign({}, _sbL, libStored(_sbL)))); } catch (err) { uiSaveFailed('sounds', err); }
  syncNoteLocal(LIB_SOUNDS_KEY);
}

// ─── Names and the layout ────────────────────────────────────────────────────

// Until the DM renames it, a built-in sound or group follows the interface language.
function soundLabel(key) {
  const own = _sbL && _sbL.labels[key];
  if (own) return own;
  const file = libBuiltinOf(key);
  if (file) return _SB_BUILTIN[file] ? t(_SB_BUILTIN[file].name) : file;
  return displayName(key);
}

function _sbGroupName(gk) {
  const g = _sbL && _sbL.groups[gk];
  if (g && g.name) return g.name;
  return libIsBuiltin(gk) ? t(libBuiltinOf(gk)) : gk;
}

function _sbPresent() {
  const hidden = new Set(_sbL ? _sbL.hidden : []);
  const builtins = SOUND_GROUPS.flatMap(g => g.sounds.map(s => s.file)).filter(f => !hidden.has(f)).map(libBuiltinKey);
  return (_sbOwn || []).concat(builtins);
}

const _sbLib = () => libNormalize(_sbL || libEmpty(), _sbPresent());

const soundsLibrary = libraryPane({
  pane: 'sounds', shutKey: SB_SHUT_KEY, nameGroup: gk => soundsNameGroup(gk), lib: () => _sbLib(), nameOf: gk => _sbGroupName(gk),
  get: () => _sbL, put: L => { _sbL = L; }, save: edited => _sbSave(edited), render: () => soundsListDraw(),
  present: () => _sbPresent(), query: () => soundsQuery(), label: soundLabel,
});

// Another computer's later layout. A built-in hidden there lands in this computer's Trash; one shown there again leaves it.
async function soundsLayoutAdopt(theirs, mine) {
  const was = mine || _sbL;
  soundsLibrary.adopt(theirs);
  const change = syHiddenChange(was ? was.hidden : [], theirs.hidden);
  for (const f of change.trash) await sceneTrash.putBuiltin(f, theirs.at || Date.now(), soundLabel(libBuiltinKey(f)));
  for (const f of change.back) await sceneTrash.dropBuiltin(f);
}

function soundsLayoutResolve(byHash) { soundsLibrary.resolve(byHash, cleanSoundsLayout); }

// A built-in sound back from the Trash, where it was.
function soundsUnhide(file) {
  if (!_sbL) return;
  Object.assign(_sbL, { hidden: _sbL.hidden.filter(f => f !== file) });
  _sbSave(true);
  soundsListDraw();
}

// ─── Adding ──────────────────────────────────────────────────────────────────

// The picker is native, so the copy is its own function, handed paths.
async function _sbPickFiles() {
  let paths;
  try { paths = await window.electronAPI.pickMusicFiles(); } catch (err) {
    kit.failed('Sounds could not be added', err);
    return;
  }
  if (paths && paths.length) await _sbAddFiles(paths);
}

function _sbAddDropped(files) {
  const paths = files.map(f => window.electronAPI.getPathForFile(f)).filter(Boolean);
  if (paths.length) _sbAddFiles(paths);
}

async function _sbAddFiles(paths) {
  let res;
  try { res = await window.electronAPI.copyOwnSounds(paths); } catch (err) {
    kit.failed('Sounds could not be added', err);
    return null;
  }
  await soundboardRefreshOwn();
  if (res.failed.length) kit.failed('Sounds could not be added', res.failed.map(f => f.name + (f.tooBig ? '' : ': ' + f.message)).join('\n'),
    res.failed.some(f => f.tooBig) && 'A sound can be up to 10 MB. Add long tracks in the Music pane.');
  return res;
}

function _sbSetVolume(v) {
  _sbVolume = Math.min(1, Math.max(0, v));
  localStorage.setItem(SB_VOL_KEY, String(_sbVolume));
  _sbPlayer.volume(_sbVolume);
  soundsPaneDraw();
}

// ─── Renaming and deleting ───────────────────────────────────────────────────

function _sbRename(key, text) {
  const name = libLabelClean(text);
  const plain = libBuiltinOf(key) ? '' : displayName(key);
  if (name && name !== plain) _sbL.labels[key] = name; else delete _sbL.labels[key];
  _sbSave(true);
  soundsListDraw();
}

// No question: an own sound's file goes to the Trash, a built-in's entry goes there and it is hidden; either keeps its
// place, so Undo or Restore puts it back where it was. Answers the Trash entry's id, null when the file did not move.
// Claude's delete comes here too.
async function soundsDelete(key) {
  const builtin = libBuiltinOf(key);
  _sbPlayer.stopAll(key);
  if (builtin) {
    const id = await sceneTrash.putBuiltin(builtin, Date.now(), soundLabel(key));
    Object.assign(_sbL, { hidden: _sbL.hidden.concat([builtin]) });
    _sbSave(true);
    soundsListDraw();
    return id;
  }
  _sbPlayer.forget(key);
  try { return await sceneTrash.trashSound(key); } finally { await soundboardRefreshOwn(); }
}
const soundsBack = id => (id.startsWith('builtin:') ? sceneTrash.restoreBuiltin(id) : sceneTrash.bringTrack(id));

// What Claude's sound tools read and change (mcpSounds.js): every sound shown, built-in and own.
function soundsList() {
  return soundsLibrary.sections().flatMap(s => s.items.map(key => ({ key, label: soundLabel(key), builtin: libIsBuiltin(key),
    group: s.key ? _sbGroupName(s.key) : null, groupKey: s.key })));
}
function soundsGroups() { return soundsLibrary.groups(); }
function soundsLayoutNow() { return _sbLib(); }
function soundsCommit(L) { soundsLibrary.commit(L); }
function soundsRename(key, text) { _sbRename(key, text); }
function soundsOwnLabel(key) { return (_sbL && _sbL.labels[key]) || ''; }
function soundsPresent() { return _sbPresent(); }

// ─── Playback ────────────────────────────────────────────────────────────────

async function _sbPlay(key) {
  const name = _sbNames[key] = soundLabel(key);
  try { await _sbPlayer.play(key); } catch (_) { kit.failed('The sound could not be played', name); }
}

// Every copy of every sound.
function soundsStopAll() { _sbPlayer.stopAll(); }

// What plays, ×N for copies.
const _sbNowPlaying = () => _sbPlayer.playing().map(key => {
  const n = _sbPlayer.count(key), name = _sbPresent().includes(key) ? soundLabel(key) : _sbNames[key];
  return n > 1 ? name + ' ×' + n : name;
}).join(', ');
