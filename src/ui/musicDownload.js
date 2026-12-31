'use strict';

// musicDownload.js — the Add from YouTube window: it reads a pasted YouTube link, lists what is behind
// it, and downloads the tracks ticked. music.js owns the tracks and their
// playback. The seam is five named functions and no shared variable: `_muRefreshTracks`,
// `_muHaveIds` and `setMusicDownloadProgress` in, `initMusicDownload` and `openMusicDownload`
// out. Pure helpers live in musicPlan.js.

const MU_LOOKUP_DEBOUNCE_MS = 400;
const MU_SPINNER_AFTER_MS = 1000;

let _muLookup = null;      // { title, entries: [...] }
let _muPicked = new Set(); // video ids ticked for download
let _muQueue = [];
let _muBatch = [];         // every track the running download took on, a link pasted during it included
let _muQueueTotal = 0;     // what the pill's progress line is a fraction of
let _muBusy = false;
let _muProgress = {};
let _muUrl = '';
let _muSays = { text: '', err: false };
let _muNewer = null;       // a newer downloader: null none, else { busy: true while it is fetched }
let _muSpinning = false;
let _muLookupToken = 0;    // a stale lookup's result is dropped, whichever way it lands
let _muLookupTimer = 0;
let _muSpinTimer = 0;

const _MU_BUSY = 'Wait for the download to finish';
const _muAny = () => !!(_muLookup && _muLookup.entries.length);

const _muWin = kit.window('mu-modal', { size: 'm',
  show: () => ({ title: 'Add from YouTube', closeName: 'btn-mu-close', under: [
    // No Look up button: a paste is looked up at once, typing after a moment of quiet.
    kit.body(kit.stack([
      kit.type({ name: 'mu-url', icon: 'link', ph: 'Paste a YouTube video or playlist link', value: '', does: { type: 'typed' }, end: _muSpinning && kit.spinner({ name: 'mu-spin' }) }),
      kit.note(_muSays.text, { name: 'mu-status', kind: _muSays.err ? 'err' : undefined })]), { fixed: true }),
    _muAny() && [_muBar(), kit.body(_muLookup.entries.map(_muPickRow), { name: 'mu-picklist', fill: true, own: true })]],
  foot: _muFoot() }),
  acts: {
    typed: (at, { value, pasted }) => {
      _muUrl = value;
      clearTimeout(_muLookupTimer);
      _muLookupTimer = setTimeout(() => _muDoLookup(), pasted ? 0 : MU_LOOKUP_DEBOUNCE_MS);
    },
    all: () => _muToggleSelectAll(),
    pick: id => { if (!_muPicked.delete(id)) _muPicked.add(id); _muRenderLookup(); },
    get: () => _muStartDownloads(),
    newer: () => _muUpdateDownloader(),
  },
  // Esc clears the ticks first and closes on the next press, as the Bestiary does.
  esc: () => { if (_muPicked.size) { _muPicked.clear(); _muRenderLookup(); } else _muCloseDownload(); },
  out: () => _muCloseDownload() });

function _muPickRow(entry) {
  const done = entry.have || entry.done, picked = _muPicked.has(entry.id), inLibrary = !!entry.have && !entry.done, at = _muProgress[entry.id];
  return kit.row({ key: entry.id, kind: ['ink', done && 'still', picked && 'sel'].filter(Boolean), own: true, tick: { on: done ? 'done' : picked, disabled: _muBusy && _MU_BUSY, at: entry.id },
    label: entry.title || entry.id, title: entry.error || entry.title || entry.id, metaErr: !!entry.failed, status: inLibrary && { say: t('In library') },
    meta: inLibrary ? undefined : entry.failed ? t('failed') : at !== undefined ? Math.round(at) + '%' : entry.done ? t('done') : entry.duration ? formatDuration(entry.duration) : formatBytes(entry.size),
    ...(done || _muBusy ? {} : { act: 'pick', at: entry.id }) });
}

// The all/none tick, how many are ticked, and what the link was.
function _muBar() {
  const n = _muPicked.size, pickable = _muSelectable(), all = !!pickable.length && pickable.every(e => _muPicked.has(e.id));
  return kit.bar({ kind: 'head', name: 'mu-ltb', tick: { name: 'mu-tickall', act: 'all', on: all ? true : n ? 'part' : false, title: n ? t('Clear the selection') : t('Select all'), disabled: _muBusy && _MU_BUSY },
    count: { name: 'mu-selcount', say: _muBusy ? t('Downloading, {n} left', { n: _muQueue.length }) : n ? t('{n} selected', { n: n }) : '', picked: _muBusy || n > 0 },
    end: { name: 'mu-ltb-end', say: [_muLookup.title, t.plural(_muLookup.entries.length, '{n} track', '{n} tracks')].filter(Boolean).join(', ') } });
}

function _muFoot() {
  const n = _muPicked.size, size = _muAny() ? formatBytes(_muLookup.entries.reduce((sum, e) => sum + (_muPicked.has(e.id) ? e.size || 0 : 0), 0)) : '';
  return [_muNewer && { name: 'btn-mu-updater', label: 'Update downloader', act: 'newer', disabled: _muNewer.busy && 'Updating the downloader…' },
    _muAny() && { name: 'btn-mu-get', kind: 'primary', icon: 'download', label: t('Download {n}', { n: n }) + (size ? ', ' + size : ''), act: 'get', disabled: _muBusy ? _MU_BUSY : !n && 'Tick the tracks to download' }];
}

function initMusicDownload() {
  if (!window.electronAPI || !window.electronAPI.onMusicProgress) return;
  window.electronAPI.onMusicProgress(d => {
    if (!d || !d.id) return;
    _muProgress[d.id] = d.percent;
    _muRenderLookup();
    _muPushProgress();
  });
}

function openMusicDownload() {
  _muWin.open('dock-tab-music');
  // ⚠ A RUNNING QUEUE SURVIVES A REOPEN. Clearing the lookup here would mean pasting the link
  // again to see how far a download that is still going has got.
  if (!_muBusy) {
    _muUrl = '';
    kit.set('mu-url', { value: '' });
    kit.keysTo('mu-url');
    _muLookup = null;
    _muPicked.clear();
    _muProgress = {};
    _muSetStatus('');
  }
  _muRenderLookup();
  _muCheckDownloaderVersion();
}

// ⚠ Shuts the panel, never the queue: a close would lose 50MB already waited for.
function _muCloseDownload() { _muWin.shut(); }

function _muSetStatus(text, isError) {
  _muSays = { text, err: !!isError };
  _muRenderLookup();
}

// The spinner comes up once a read passes a second, so a fast one never flickers.
function _muSpin(on) {
  clearTimeout(_muSpinTimer);
  if (on) { _muSpinTimer = setTimeout(() => { _muSpinning = true; _muRenderLookup(); }, MU_SPINNER_AFTER_MS); return; }
  _muSpinning = false;
  _muRenderLookup();
}

async function _muDoLookup() {
  clearTimeout(_muLookupTimer);
  const parsed = parseMusicUrl(_muUrl);
  const token = ++_muLookupToken;
  // ⚠ A LINK PASTED WHILE A DOWNLOAD RUNS JOINS ITS QUEUE. The list keeps the running rows, whose progress and
  // failures the DM is still waiting to see.
  const queue = _muBusy;

  if (!parsed.mode) {
    _muSpin(false);
    const typed = !!_muUrl.trim();
    if (!queue) { _muLookup = null; _muPicked.clear(); }
    _muSetStatus(typed ? 'That is not a link this can read. Paste a YouTube video or playlist address.' : queue ? 'Downloading…' : '', typed);
    _muRenderLookup();
    return;
  }

  _muSpin(true);
  if (!queue) _muSetStatus(parsed.mode === 'playlist' ? 'Reading the playlist…' : 'Reading the video…');
  try {
    const id = parsed.mode === 'playlist' ? parsed.playlistId : parsed.videoId;
    const res = await window.electronAPI.musicLookup(parsed.mode, id, parsed.url);
    // A second paste already superseded this one, so its answer is not the panel's any more.
    if (token !== _muLookupToken) return;
    const have = _muHaveIds();
    const entries = ((res && res.entries) || []).map(e => ({
      id: e.id, title: e.title, duration: e.duration, size: e.size, url: e.url,
      have: !!have[e.id],
    }));
    if (queue || _muBusy) { _muSpin(false); _muQueueMore(entries); return; }
    _muLookup = { title: (res && res.title) || '', entries: entries };
    _muPicked.clear();
    // A single video is the one thing a video link asks for, so it arrives ticked.
    if (parsed.mode === 'video' && entries.length === 1 && !entries[0].have) _muPicked.add(entries[0].id);
    _muSetStatus('');
  } catch (err) {
    if (token !== _muLookupToken) return;
    if (!queue && !_muBusy) { _muLookup = null; _muPicked.clear(); }
    _muSetStatus((err && err.message) || String(err), true);
  }
  _muSpin(false);
  _muRenderLookup();
}

// The tracks behind a link pasted during a download, listed under its rows and downloaded after them. A queue that
// ended while the link was read starts again, and its report still counts the run before.
function _muQueueMore(entries) {
  const more = musicQueueMore(_muLookup ? _muLookup.entries : [], entries);
  if (!_muLookup) _muLookup = { title: '', entries: [] };
  _muLookup.entries.push(...more);
  for (const e of more) _muPicked.add(e.id);
  _muQueue.push(...more);
  _muBatch.push(...more);
  _muQueueTotal += more.length;
  if (_muBusy || !more.length) { _muRenderLookup(); return; }
  _muBusy = true;
  _muSetStatus('Downloading…');
  _muQueueStep();
}

// Every entry that could still be downloaded. Select all means these, and nothing else.
function _muSelectable() {
  return _muLookup ? _muLookup.entries.filter(e => !e.have && !e.done) : [];
}

function _muToggleSelectAll() {
  if (_muBusy) return;
  if (_muPicked.size) _muPicked.clear();
  else _muSelectable().forEach(e => _muPicked.add(e.id));
  _muRenderLookup();
}

function _muRenderLookup() { _muWin.draw(); }

// ⚠ ONE AT A TIME. YouTube rate-limits parallel requests, so twenty jobs at once is slower
// than twenty in a row plus failures.
function _muStartDownloads() {
  if (_muBusy || !_muLookup) return;
  _muQueue = _muLookup.entries.filter(e => _muPicked.has(e.id));
  if (!_muQueue.length) return;
  _muBatch = _muQueue.slice();
  _muBusy = true;
  _muQueueTotal = _muQueue.length;
  _muSetStatus('Downloading…');
  _muPushProgress();
  _muRenderLookup();
  _muQueueStep();
}

// The track being downloaded of how many, on Music's Add.
function _muPushProgress() {
  if (!_muBusy || !_muQueueTotal) { setMusicDownloadProgress(null); return; }
  setMusicDownloadProgress(Math.max(1, _muQueueTotal - _muQueue.length), _muQueueTotal);
}

async function _muQueueStep() {
  const entry = _muQueue.shift();
  if (!entry) {
    _muBusy = false;
    _muQueueTotal = 0;
    _muPushProgress();
    const failed = musicFailedTitles(_muBatch);
    _muSetStatus(failed.length
      ? t.plural(failed.length, '{n} track failed', '{n} tracks failed') + ', ' + t('hover a row for the reason') + ': ' + failed.join(', ')
      : 'Done.', failed.length > 0);
    _muRefreshTracks();
    _muRenderLookup();
    return;
  }

  _muProgress[entry.id] = 0;
  _muPushProgress();
  _muRenderLookup();
  try {
    await window.electronAPI.musicDownload(entry.id, entry.url);
    entry.done = true;
    _muPicked.delete(entry.id);
  } catch (err) {
    // ⚠ A failure must never kill the batch: a removed, age-gated or region-locked video is
    // one row's problem, and the DM comes back to the rest downloaded.
    entry.failed = true;
    entry.error = (err && err.message) || String(err);
  }
  delete _muProgress[entry.id];
  _muPushProgress();
  _muRenderLookup();
  _muQueueStep();
}

// The updater button shows only when there is something newer to move to: a button offering an
// update that does not exist is worse than no button.
async function _muCheckDownloaderVersion() {
  if (!window.electronAPI || !window.electronAPI.musicYtdlpLatest) return;
  _muNewer = null;
  _muRenderLookup();
  try {
    const v = await window.electronAPI.musicYtdlpLatest();
    if (ytdlpOutdated(v && v.current, v && v.latest)) _muNewer = { busy: false };
  } catch (_) {}
  _muRenderLookup();
}

function _muUpdateDownloader() {
  _muNewer = { busy: true };
  _muSetStatus('Updating the downloader…');
  window.electronAPI.musicYtdlpUpdate()
    .then(msg => {
      _muSetStatus(msg || 'The downloader is up to date.');
      _muCheckDownloaderVersion();
    })
    .catch(err => _muSetStatus((err && err.message) || String(err), true))
    .then(() => { if (_muNewer) _muNewer.busy = false; _muRenderLookup(); });
}
