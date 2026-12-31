'use strict';

// music.js — the Music library's tracks and their playback. DM window only; the pane is musicPane.js, the order and the groups
// musicGroups.js, the Add music window musicDownload.js and the pure helpers musicPlan.js.

const MU_FADE_MS = 2000;
const MU_VOL_KEY = 'evermist.music.volume';

let _muTracks = [];        // [{ name, size, url }] straight off the folder
let _muPlaying = null;     // the file name loaded, playing or paused
let _muPaused = false;
let _muVolume = 0.7;
let _muDurations = {};     // name → seconds, for this run only
let _muLoading = null;     // { at, total } while tracks download
const _muDeck = kit.track({ fade: MU_FADE_MS, level: fadeLevel });

function initMusic() {
  if (!kit.has('dock-pane-music')) return;

  const saved = parseFloat(localStorage.getItem(MU_VOL_KEY));
  if (isFinite(saved) && saved >= 0 && saved <= 1) _muVolume = saved;
  _muDeck.volume(_muVolume);
  loadMusicGroups();
  musicPaneInit();
  // The folder is read again each time the pane opens, so a file dropped in meanwhile shows.
  dockOnPane(pane => { if (pane === 'music') _muRefreshTracks(); });

  _muRefreshTracks();
  // Last: the window it wires reads this module's track list, so nothing there runs before the list exists.
  initMusicDownload();
}

// The folder is the library, so this read is the only source of truth.
async function _muRefreshTracks() {
  if (!window.electronAPI || !window.electronAPI.listMusicFiles) return;
  try {
    _muTracks = (await window.electronAPI.listMusicFiles()) || [];
    musicOrderSeen(_muTracks.map(x => x.name));
  } catch (err) {
    _muTracks = [];
    kit.failed('The music folder could not be read', err);
  }
  musicListDraw();
  _muScanDurations();
  hintsMusicSync(_muTracks.length);
  syncNoteMusic();
}

// The picker is native, so the copy is its own function, handed paths.
async function _muPickFiles() {
  if (!window.electronAPI || !window.electronAPI.pickMusicFiles) return;
  try {
    const paths = await window.electronAPI.pickMusicFiles();
    if (paths && paths.length) await _muAddFiles(paths);
  } catch (err) {
    kit.failed('Music files could not be added', err);
  }
}

function _muAddDropped(files) {
  const paths = files.map(f => window.electronAPI.getPathForFile(f)).filter(Boolean);
  if (paths.length) _muAddFiles(paths);
}

async function _muAddFiles(paths) {
  let res;
  try {
    res = await window.electronAPI.copyMusicFiles(paths);
  } catch (err) {
    kit.failed('Music files could not be added', err);
    return null;
  }
  await _muRefreshTracks();
  if (res && res.failed && res.failed.length) kit.failed('Music files could not be added', res.failed.map(f => f.name + ': ' + f.message).join('\n'));
  return res;
}

const _muTrack = name => _muTracks.find(x => x.name === name);

// Lengths come off the files rather than a store, because a store means a database.
function _muScanDurations() {
  const pending = new Map(_muTracks.filter(x => _muDurations[x.name] === undefined).map(x => [x.url, x.name]));
  _muDeck.lengths([...pending.keys()], (url, secs) => {
    const name = pending.get(url);
    _muDurations[name] = secs;
    if (secs) musicRowDraw(name);
  });
}

// ─── Playback ────────────────────────────────────────────────────────────────

function _muPlay(track) {
  searchRecentAdd('music:' + track.name);
  _muDeck.play(track.url, () => {
    kit.failed('The track could not be played', musicLabel(track.name), 'The file may be incomplete, or in a format this app cannot decode. Delete it and download it again.');
    _muSetPlaying(null);
  });
  _muSetPlaying(track.name);
  hintsMusicStarted();
}

function _muSetPlaying(name) {
  _muPlaying = name;
  _muPaused = false;
  musicPaneDraw();
  musicListDraw();
}

// Pause, not stop: it keeps the place, so pressing it again picks the track back up.
function _muTogglePause() {
  if (!_muPlaying) return;
  if (_muPaused) _muDeck.resume(); else _muDeck.pause();
  _muPaused = !_muPaused;
  musicPaneDraw();
  musicListDraw();
}

function _muSetVolume(v) {
  _muVolume = Math.min(1, Math.max(0, v));
  localStorage.setItem(MU_VOL_KEY, String(_muVolume));
  _muDeck.volume(_muVolume);
  musicPaneDraw();
}

// No question: the track goes to the Trash, and what this answers brings it back where it was.
async function _muDelete(name) {
  if (name === _muPlaying) {
    _muPlaying = null;
    _muPaused = false;
    musicPaneDraw();
  }
  const track = _muTrack(name), group = musicGroupOf(name);
  if (track) _muDeck.drop(track.url);
  try {
    const id = await sceneTrash.trashTrack(name);
    // The track keeps its place, group and name, so an Undo or a Restore puts it back there.
    return id && (async () => { const back = await sceneTrash.bringTrack(id); if (back && group && back !== name) setMusicGroup([back], group); });
  } finally {
    delete _muDurations[name];
    _muRefreshTracks();
  }
}

// A track still held, playing, paused or fading out: sync neither removes nor replaces it.
function musicTrackBusy(name) {
  const track = _muTrack(name);
  return name === _muPlaying || !!(track && _muDeck.holds(track.url));
}

// While tracks download, Add shows a spinner and the track of how many; no `at` puts it back.
function setMusicDownloadProgress(at, total) {
  _muLoading = at ? { at, total } : null;
  musicPaneDraw();
}

// The video ids already on disk, which the download panel marks as "have it".
function _muHaveIds() {
  const have = {};
  for (const x of _muTracks) {
    const id = videoIdFromFileName(x.name);
    if (id) have[id] = true;
  }
  return have;
}
