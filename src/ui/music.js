'use strict';

// music.js — the dock's Music pane: the player, the track library and playback. DM window only;
// the Add music panel is musicDownload.js and the pure helpers musicPlan.js.

const MU_FADE_MS = 2000;
const MU_TICK_MS = 40;
const MU_VOL_KEY = 'evermist.music.volume';

let _muTracks = [];        // [{ name, size, url }] straight off the folder
let _muPlaying = null;     // the file name loaded, playing or paused
let _muPaused = false;
let _muDecks = null;       // exactly two, so a crossfade has somewhere to go
let _muActive = 0;
let _muVolume = 0.7;
let _muSearchPick = null;      // the track the search picked: marked, never played
let _muDurations = {};     // name → seconds, for this run only

function _muEl(id) { return document.getElementById(id); }

// The search's pick: the list cleared of its filter, the track marked and scrolled to, nothing played.
function musicPickTrack(name) {
  _muSearchPick = name;
  _mgShut[musicGroupOf(name)] = false;   // its group opens, for this run
  const f = _muEl('mu-filter');
  if (f) f.value = '';
  _muRenderList();
  const row = [..._muEl('mu-list').querySelectorAll('.mu-row')].find(r => r.dataset.track === name);
  if (row) row.scrollIntoView({ block: 'center' });
}

function initMusic() {
  if (!_muEl('dock-pane-music')) return;

  const saved = parseFloat(localStorage.getItem(MU_VOL_KEY));
  if (isFinite(saved) && saved >= 0 && saved <= 1) _muVolume = saved;

  const vol = _muEl('mu-vol');
  if (vol) {
    uiSliderSet(vol, Math.round(_muVolume * 100));
    _muPaintVolume();
    uiSliderWire(vol, v => { _muSetVolume(v / 100); _muPaintVolume(); });
  }

  const bind = (id, ev, fn) => { const el = _muEl(id); if (el) el.addEventListener(ev, fn); };
  bind('btn-mu-pause', 'click', _muTogglePause);
  uiSearchWire(_muEl('mu-filter'), () => { _muSearchPick = null; _muRenderList(); });
  bind('btn-mu-add', 'click', () => uiMenuOpen(() => _muEl('btn-mu-add'), [
    { label: 'From files…', icon: 'export', run: _muPickFiles },
    { label: 'From YouTube…', icon: 'play', run: () => openMusicDownload() }], { gap: 2, align: 'end' }));
  loadMusicGroups();
  musicListInit();
  libDropFiles(_muEl('dock-pane-music'), paths => _muAddFiles(paths));
  // The folder is read again each time the pane opens, so a file dropped in meanwhile shows.
  document.addEventListener('dockpane', e => { if (e.detail === 'music') _muRefreshTracks(); });

  _muRenderPill();
  _muRefreshTracks();
  // Last, the way toolbar.js calls initRoomPanel and initControlPanel: the panel it wires reads
  // this module's track list, so nothing there runs before the list exists.
  initMusicDownload();
}

function _muPaintVolume() { _muEl('mu-vol-pct').textContent = String(Math.round(_muVolume * 100)); }

// The folder is the library, so this read is the only source of truth.
async function _muRefreshTracks() {
  if (!window.electronAPI || !window.electronAPI.listMusicFiles) return;
  try {
    _muTracks = (await window.electronAPI.listMusicFiles()) || [];
    musicOrderSeen(_muTracks.map(x => x.name));
  } catch (err) {
    _muTracks = [];
    uiFailed('The music folder could not be read', err);
  }
  _muRenderList();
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
    uiFailed('Music files could not be added', err);
  }
}

async function _muAddFiles(paths) {
  let res;
  try {
    res = await window.electronAPI.copyMusicFiles(paths);
  } catch (err) {
    uiFailed('Music files could not be added', err);
    return null;
  }
  await _muRefreshTracks();
  if (res && res.failed && res.failed.length) uiFailed('Music files could not be added', res.failed.map(f => f.name + ': ' + f.message).join('\n'));
  return res;
}

// The deck holding `track`'s file, playing, paused or fading out, or null.
const _muDeckOf = track => (_muDecks && _muDecks.find(d => d.el.getAttribute('src') === track.url)) || null;

// Durations come off the files rather than a store, because a store means a database.
// ⚠ A track a deck holds is never opened by the probe (see _muRow): its length is the deck's, or waits for the
// next scan.
function _muScanDurations() {
  const pending = _muTracks.filter(t => _muDurations[t.name] === undefined);
  if (!pending.length) return;
  const probe = document.createElement('audio');
  probe.preload = 'metadata';
  probe.muted = true;
  let i = 0;
  const next = () => {
    if (i >= pending.length) { probe.removeAttribute('src'); probe.load(); return; }
    const track = pending[i++];
    const done = (secs) => {
      _muDurations[track.name] = secs || 0;
      probe.onloadedmetadata = probe.onerror = null;
      // ⚠ Only the row's length is written: a rebuild here replaces a row the DM is pressing, and the click is lost.
      const row = _muEl('mu-list') && [..._muEl('mu-list').querySelectorAll('.mu-row')].find(r => r.dataset.track === track.name);
      const meta = row && row.querySelector('.mu-row-meta');
      if (meta && secs) meta.textContent = formatDuration(secs);
      next();
    };
    const deck = _muDeckOf(track);
    if (deck) { if (isFinite(deck.el.duration) && deck.el.duration > 0) done(deck.el.duration); else next(); return; }
    probe.onloadedmetadata = () => done(probe.duration);
    probe.onerror = () => done(0);
    probe.src = track.url;
  };
  next();
}

// ─── The player ──────────────────────────────────────────────────────────────
function _muRenderPill() {
  const bubble = _muEl('music-bubble');
  if (bubble) {
    bubble.classList.toggle('rest', !_muPlaying);
    bubble.classList.toggle('paused', !!_muPaused);
  }
  const name = _muEl('mu-pill-name');
  if (name) name.textContent = _muPlaying ? musicLabel(_muPlaying) : t('Nothing playing');
  const state = _muEl('mu-state');
  if (state) state.textContent = !_muPlaying ? t('Pick a track below') : t(_muPaused ? 'Paused' : 'Playing');
  const pause = _muEl('btn-mu-pause');
  // With no track there is nothing to play: the button is disabled (40%) and says why.
  if (pause) { pause.title = t(_muPaused ? 'Play' : 'Pause: fades out and keeps the place'); uiDisable(pause, !_muPlaying && 'Pick a track below'); }
  const icoPause = _muEl('mu-ico-pause');
  const icoPlay = _muEl('mu-ico-play');
  const showPlay = _muPaused || !_muPlaying;
  if (icoPause) icoPause.style.display = showPlay ? 'none' : '';
  if (icoPlay) icoPlay.style.display = showPlay ? '' : 'none';
}

const _muRenderList = () => _mgLp.draw();

function _muRow(file) {
  const track = _muTracks.find(x => x.name === file), name = musicLabel(file), playing = file === _muPlaying, secs = _muDurations[file];
  const row = uiRow({ edge: true, play: playing, on: file === _muSearchPick, cls: 'mu-row' + (playing ? ' mu-row-on' : ''),
    icon: playing ? uiLevelHtml() : 'music', label: name, nmTitle: name, nmCls: 'mu-row-name lib-name',
    meta: secs ? formatDuration(secs) : formatBytes(track.size), metaCls: 'mu-row-meta', attrs: { 'data-track': file, 'data-lib-key': file } });
  row.append(libMoreBtn());

  // ⚠ The row IS the play control, and a click on the row already playing does NOTHING.
  // Opening a second element on one file starves Chromium's media pipeline - the same
  // landmine that makes the Player buffer its own copy of a video map.
  row.addEventListener('click', () => { if (file !== _muPlaying) _muPlay(track); });
  return row;
}

// ─── Playback ────────────────────────────────────────────────────────────────
// ⚠ TWO <audio> ELEMENTS AND A VOLUME RAMP, not Web Audio. `createMediaElementSource` taints a
// source read as cross-origin into silence, and this page is served from opaque-origin `file://`.
// One element also cannot play the outgoing and incoming track at once. Each deck owns its own
// ramp timer, because a shared one gets cleared by the next pick and leaves a deck at zero.
function _muDeck() {
  const el = document.createElement('audio');
  el.loop = true;
  el.preload = 'auto';
  el.volume = 0;
  return { el: el, phase: 0, target: 0, timer: 0, keep: false, at: 0 };
}

function _muEnsureDecks() {
  if (!_muDecks) _muDecks = [_muDeck(), _muDeck()];
}

// `keep` is what separates a pause from a crossfade: both fade to zero, but only a crossfade
// gives the file up. Pausing has to leave currentTime where it was.
function _muRampTo(deck, target, keep) {
  deck.target = target;
  deck.keep = !!keep;
  if (deck.timer) return;
  deck.at = performance.now();
  deck.timer = setInterval(() => _muTick(deck), MU_TICK_MS);
}

function _muTick(deck) {
  // ⚠ STEP BY ELAPSED TIME, never per tick. A busy page delivers ticks late, and a fixed step
  // stretched a 2s fade to 10s on a machine drawing at 5fps.
  const now = performance.now();
  const step = (now - deck.at) / MU_FADE_MS;
  deck.at = now;
  deck.phase = deck.phase < deck.target
    ? Math.min(deck.target, deck.phase + step)
    : Math.max(deck.target, deck.phase - step);
  deck.el.volume = fadeLevel(deck.phase) * _muVolume;
  if (deck.phase !== deck.target) return;
  clearInterval(deck.timer);
  deck.timer = 0;
  if (deck.phase !== 0) return;
  deck.el.pause();
  if (deck.keep) return;
  try { deck.el.removeAttribute('src'); deck.el.load(); } catch (_) {}
}

function _muPlay(track) {
  searchRecentAdd('music:' + track.name);
  _muEnsureDecks();
  const incoming = _muDecks[1 - _muActive];
  const outgoing = _muDecks[_muActive];

  let src = '';
  // A pick made before this play() settled reuses the deck and aborts it: that is no failure of this track.
  const failed = err => {
    if ((err && err.name === 'AbortError') || incoming.el.src !== src) return;
    incoming.el.onerror = null;
    incoming.target = 0;
    uiFailed('The track could not be played', musicLabel(track.name), 'The file may be incomplete, or in a format this app cannot decode. Delete it and download it again.');
    _muPlaying = null;
    _muPaused = false;
    _muRenderPill();
    _muRenderList();
  };

  // Reusing a deck that still holds the previous src: setting src releases it, so a file is
  // never open on two elements at once.
  incoming.el.onerror = failed;
  incoming.el.src = track.url;
  src = incoming.el.src;
  incoming.el.volume = fadeLevel(incoming.phase) * _muVolume;
  const started = incoming.el.play();
  if (started && typeof started.catch === 'function') started.catch(failed);

  _muRampTo(incoming, 1, false);
  _muRampTo(outgoing, 0, false);
  _muActive = 1 - _muActive;
  _muPlaying = track.name;
  _muPaused = false;
  _muRenderPill();
  _muRenderList();
  hintsMusicStarted();
}

function _muTogglePause() {
  if (!_muPlaying || !_muDecks) return;
  const deck = _muDecks[_muActive];
  if (_muPaused) {
    const started = deck.el.play();
    if (started && typeof started.catch === 'function') started.catch(() => {});
    _muRampTo(deck, 1, true);
  } else {
    _muRampTo(deck, 0, true);
  }
  _muPaused = !_muPaused;
  _muRenderPill();
}

function _muSetVolume(v) {
  _muVolume = Math.min(1, Math.max(0, v));
  localStorage.setItem(MU_VOL_KEY, String(_muVolume));
  // Applied through the fade level, so a nudge mid-crossfade keeps both decks on their curve.
  if (_muDecks) for (const d of _muDecks) d.el.volume = fadeLevel(d.phase) * _muVolume;
}

// No question: the track goes to the Trash, and what this answers brings it back where it was.
// ⚠ THE DECK LETS GO OF THE FILE BEFORE IT MOVES, fade or no fade: Windows refuses to move a file a media element has open.
async function _muDelete(name) {
  if (name === _muPlaying) {
    _muPlaying = null;
    _muPaused = false;
    _muRenderPill();
  }
  const deck = _muDeckOf(_muTracks.find(x => x.name === name));
  if (deck) {
    clearInterval(deck.timer);
    Object.assign(deck, { timer: 0, phase: 0, target: 0 });
    deck.el.pause();
    deck.el.removeAttribute('src');
    deck.el.load();
  }
  const group = musicGroupOf(name);
  try {
    const id = await sceneTrash.trashTrack(name);
    // The track keeps its place, group and name, so an Undo or a Restore puts it back there.
    return id && (async () => { const back = await sceneTrash.bringTrack(id); if (back && group && back !== name) setMusicGroup([back], group); });
  } finally {
    delete _muDurations[name];
    _muRefreshTracks();
  }
}

// A track a deck still holds, playing, paused or fading out: sync neither removes nor replaces it.
function musicTrackBusy(name) {
  if (name === _muPlaying) return true;
  const track = _muTracks.find(x => x.name === name);
  return !!(track && _muDecks && _muDecks.some(d => d.el.getAttribute('src') === track.url));
}

// While tracks download, Add shows a spinner and the track of how many; no `at` puts it back.
function setMusicDownloadProgress(at, total) {
  const btn = _muEl('btn-mu-add');
  const say = at ? t('Track {at} of {total}', { at, total }) : t('Add');
  if (!btn || btn.dataset.say === say) return;
  btn.dataset.say = say;
  btn.innerHTML = (at ? '<span class="ui-spin"></span>' : uiIcon('plus')) + '<span></span>';
  btn.lastChild.textContent = say;
}

// The video ids already on disk, which the download panel marks as "have it".
function _muHaveIds() {
  const have = {};
  for (const t of _muTracks) {
    const id = videoIdFromFileName(t.name);
    if (id) have[id] = true;
  }
  return have;
}
