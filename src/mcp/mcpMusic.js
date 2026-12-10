'use strict';
// mcpMusic.js — Claude's music library tools: list, add, download and delete tracks, and keep groups.
// ⚠ NOTHING HERE PLAYS, PAUSES OR CHANGES THE VOLUME. Playing is play, and a track playing now is never deleted.

let _mcpMusicJob = null;   // the download Claude started: { entries, ids, done, pct, current, cancelled }
let _mcpMusicListening = false;
// ⚠ THE QUEUE OUTLIVES A RELOAD HERE. Opening Evermist reloads the page Claude's download runs in (main.js
// bringToFront), and the tracks not yet started would be lost though Claude was told they are on the way.
const _MCP_MUSIC_KEY = 'evermist.mcpMusicJob';

// The library as the app lists it, read fresh off the folder.
async function _mcpMusicTracks() {
  await _muRefreshTracks();
  const by = new Map(_muTracks.map(t => [t.name, t]));
  return musicOrdered().filter(n => by.has(n)).map(n => ({ name: n, display: musicLabel(n), group: musicGroupOf(n), secs: _muDurations[n] || 0 }));
}

function _mcpMusicGroups() {
  return [...new Set([...musicGroupNames(), ..._muTracks.map(t => musicGroupOf(t.name)).filter(Boolean)])];
}

// Tracks taken out of the folder for good, minus the one playing now. Used by undo of an add.
async function _mcpMusicDrop(names) {
  for (const name of names) {
    if (name === _muPlaying) continue;
    try { await window.electronAPI.deleteMusicFile(name); } catch (_) { continue; }
    delete _muDurations[name];
    forgetMusicTrack(name);
  }
  await _muRefreshTracks();
}

async function _mcpListMusic(args) {
  const all = await _mcpMusicTracks();
  const rows = filterTracks(all, args.query);
  return _mcpOk({ total: rows.length, groups: _mcpMusicGroups(), tracks: rows.slice(0, 200).map(t => ({ name: t.display, file: t.name, group: t.group || null, length: t.secs ? formatDuration(t.secs) : null })) });
}

async function _mcpAddMusic(args) {
  const before = new Set(_muTracks.map(t => t.name));
  const res = await window.electronAPI.copyMusicFiles([String(args.path || '')]);
  await _muRefreshTracks();
  const added = ((res && res.added) || []).filter(n => !before.has(n));
  const left = ((res && res.failed) || []).map(f => '"' + f.name + '" ' + f.message);
  if (!added.length) return _mcpNo('No track was added.' + (left.length ? ' ' + left.join(' ') : ' Give the path of an audio file or a folder of them.'));
  const shown = added.map(n => '"' + musicLabel(n) + '"');
  return mcpDone('added ' + shown.join(', ') + ' to the music library', () => _mcpMusicDrop(added),
    'Added ' + shown.join(', ') + ' to the music library. Nothing was played.' + (left.length ? ' Not added: ' + left.join(' ') : ''));
}

function _mcpMusicProgress() {
  const job = _mcpMusicJob;
  if (job) setMusicDownloadProgress((job.done + job.pct / 100) / job.entries.length);
}

// The tracks that came from these video ids, by the id each file name carries.
function _mcpMusicDropIds(ids) {
  return _mcpMusicDrop(_muTracks.filter(t => ids.has(videoIdFromFileName(t.name))).map(t => t.name));
}

function _mcpMusicSave(job, from) {
  try {
    if (job.cancelled || from >= job.entries.length) localStorage.removeItem(_MCP_MUSIC_KEY);
    else localStorage.setItem(_MCP_MUSIC_KEY, JSON.stringify({ at: Date.now(), current: job.entries[from].id, entries: job.entries.slice(from).map(e => ({ id: e.id, url: e.url })) }));
  } catch (_) { /* storage blocked: the download still runs, only a reload loses its rest */ }
}

function _mcpMusicListen() {
  // Registered after the Music pane's own listener, so this bar is the last write on every tick.
  if (_mcpMusicListening || !window.electronAPI.onMusicProgress) return;
  _mcpMusicListening = true;
  window.electronAPI.onMusicProgress(d => {
    if (!_mcpMusicJob || !d || d.id !== _mcpMusicJob.current) return;
    _mcpMusicJob.pct = d.percent;
    _mcpMusicProgress();
  });
}

async function _mcpMusicRun(job) {
  for (const [i, e] of job.entries.entries()) {
    if (job.cancelled) break;
    _mcpMusicSave(job, i);
    job.current = e.id;
    job.pct = 0;
    _mcpMusicProgress();
    try { await window.electronAPI.musicDownload(e.id, e.url); } catch (_) {}
    job.done++;
    job.pct = 0;
    _muRefreshTracks();
  }
  _mcpMusicSave(job, job.entries.length);
  _mcpMusicJob = null;
  setMusicDownloadProgress(null);
  await _muRefreshTracks();
  if (job.cancelled) await _mcpMusicDropIds(job.ids);
}

async function _mcpAddFromYoutube(args) {
  if (_mcpMusicJob || _muBusy) return _mcpNo('A download is already running. list_music shows the tracks as they arrive; try again when it is done.');
  const parsed = parseMusicUrl(args.url);
  if (!parsed.mode) return _mcpNo('That is not a link this can read. Give a YouTube video or playlist address.');
  let found;
  try { found = await window.electronAPI.musicLookup(parsed.mode, parsed.mode === 'playlist' ? parsed.playlistId : parsed.videoId, parsed.url); } catch (err) { return _mcpNo('Evermist could not read that link: ' + ((err && err.message) || err)); }
  await _muRefreshTracks();
  const have = _muHaveIds();
  const fresh = (found.entries || []).filter(e => !have[e.id]);
  if (!fresh.length) return _mcpNo('Every track at that link is already in the music library.');
  const pick = mcpMusicPick(fresh, args.pick);
  if (pick.error) return _mcpNo(pick.error);
  const job = { entries: pick.entries, ids: new Set(pick.entries.map(e => e.id)), done: 0, pct: 0, current: null, cancelled: false };
  _mcpMusicListen();
  _mcpMusicJob = job;
  _mcpMusicRun(job);
  const n = job.entries.length;
  return mcpDone('started downloading ' + n + ' track' + (n === 1 ? '' : 's') + ' to the music library',
    async () => { job.cancelled = true; if (!_mcpMusicJob) await _mcpMusicDropIds(job.ids); },
    n + ' track' + (n === 1 ? ' is' : 's are') + ' on the way, one after another. The Music pane shows the progress; list_music shows each track as it arrives. Nothing is played.');
}

async function _mcpDeleteMusic(args) {
  const found = mcpMusicOne(await _mcpMusicTracks(), args.name);
  if (found.error) return _mcpNo(found.error);
  const { name, display, group } = found.track;
  if (name === _muPlaying) return _mcpNo('Not deleted: "' + display + '" is playing now. Ask the DM to play another track first.');
  if (args.confirmed !== true) return _mcpOk(mcpMusicWouldDelete(display));
  const id = await sceneTrash.trashTrack(name);
  if (!id) return _mcpNo('Not deleted: "' + display + '" could not be moved out of the music folder.');
  const { hash } = (await sceneTrash.trackHashes()).find(x => x.id === id) || {};
  await _muRefreshTracks();
  return mcpDone('deleted the track "' + display + '"', async () => {
    // With sync on the deletion is marked restored before the file returns (syncMusic.restoreHere).
    const back = syncIndex.isOn() ? await syncMusic.restoreHere(hash, () => sceneTrash.restoreTrack(id)) : await sceneTrash.restoreTrack(id);
    if (!back) throw new Error('"' + display + '" is no longer in the Trash.');
    if (group && back !== name) setMusicGroup([back], group);
  }, 'Moved the track "' + display + '" to the Trash in Settings, where the DM can restore it for 30 days.');
}

// A group is made with its tracks: empty groups do not exist.
async function _mcpCreateMusicGroup(args) {
  const name = sanitizeGroupName(args.name);
  if (!name) return _mcpNo('A group needs a name.');
  const tracks = await _mcpMusicTracks();
  if (mcpMusicGroupName(_mcpMusicGroups(), name)) return _mcpNo('There is already a music group called "' + name + '".');
  const asked = Array.isArray(args.tracks) ? args.tracks : [];
  if (!asked.length) return _mcpNo('Name at least one track in tracks: a group is made with its tracks.');
  const hits = asked.map(n => mcpMusicOne(tracks, n));
  const bad = hits.filter(h => h.error).map(h => h.error);
  if (bad.length) return _mcpNo('Nothing was changed. ' + bad.join(' '));
  const picked = [...new Map(hits.map(h => [h.track.name, h.track])).values()];
  const was = picked.map(t => [t.name, t.group]);
  putMusicGroup(name, 0, picked.map(t => t.name));
  return mcpDone('created the music group "' + name + '"', async () => {
    for (const g of new Set(was.map(([, p]) => p))) setMusicGroup(was.filter(([n, p]) => p === g && _muTracks.some(t => t.name === n)).map(([n]) => n), g);
  }, 'Created the music group "' + name + '" with ' + picked.length + ' track' + (picked.length === 1 ? '' : 's') + ', first after the ungrouped tracks.');
}

async function _mcpRenameMusicGroup(args) {
  await _mcpMusicTracks();
  const from = mcpMusicGroupName(_mcpMusicGroups(), args.name);
  if (!from) return _mcpNo('No music group is called "' + (args.name || '') + '". list_music shows the groups.');
  const to = sanitizeGroupName(args.newName);
  if (!to) return _mcpNo('A group needs a name.');
  if (to !== from && mcpMusicGroupName(_mcpMusicGroups(), to)) return _mcpNo('There is already a music group called "' + to + '". Pick another name.');
  renameMusicGroup(from, to);
  return mcpDone('renamed the music group "' + from + '" to "' + to + '"', async () => {
    if (!mcpMusicGroupName(_mcpMusicGroups(), from)) renameMusicGroup(to, from);
  }, 'Renamed the music group "' + from + '" to "' + to + '".');
}

async function _mcpDeleteMusicGroup(args) {
  const tracks = await _mcpMusicTracks();
  const name = mcpMusicGroupName(_mcpMusicGroups(), args.name);
  if (!name) return _mcpNo('No music group is called "' + (args.name || '') + '". list_music shows the groups.');
  const members = tracks.filter(t => t.group === name).map(t => t.name);
  const index = musicGroupNames().indexOf(name);
  deleteMusicGroup(name);
  return mcpDone('deleted the music group "' + name + '"', async () => {
    await _muRefreshTracks();
    putMusicGroup(name, index < 0 ? Infinity : index, members.filter(n => _muTracks.some(t => t.name === n)));
  }, 'Deleted the music group "' + name + '". Its ' + members.length + ' track' + (members.length === 1 ? '' : 's') + ' are in no group now; none was deleted.');
}

async function _mcpSetMusicGroup(args) {
  const tracks = await _mcpMusicTracks();
  const asked = Array.isArray(args.tracks) ? args.tracks : [];
  if (!asked.length) return _mcpNo('Name at least one track in tracks.');
  const group = args.group ? mcpMusicGroupName(_mcpMusicGroups(), args.group) : '';
  if (args.group && !group) return _mcpNo('No music group is called "' + args.group + '". Use create_music_group to make one.');
  const hits = asked.map(n => mcpMusicOne(tracks, n));
  const bad = hits.filter(h => h.error).map(h => h.error);
  if (bad.length) return _mcpNo('Nothing was changed. ' + bad.join(' '));
  const picked = [...new Map(hits.map(h => [h.track.name, h.track])).values()];
  const before = musicOrdered(), was = picked.map(t => [t.name, t.group]);
  moveMusicTracks(picked.map(t => t.name), group, mcpLibIndex(args.position));
  const shown = picked.map(t => '"' + t.display + '"').join(', ');
  return mcpDone('moved ' + shown + (group ? ' into the music group "' + group + '"' : ' out of their music group'), async () => {
    const here = was.filter(([n]) => _muTracks.some(t => t.name === n));
    for (const g of new Set(here.map(([, p]) => p))) setMusicGroup(here.filter(([, p]) => p === g).map(([n]) => n), g);
    musicRestoreOrder(before);
  }, 'Moved ' + shown + (group ? ' into the music group "' + group + '"' : ' into no group') + (args.position ? ' at position ' + args.position : '') + '.');
}

async function _mcpRenameMusic(args) {
  const found = mcpMusicOne(await _mcpMusicTracks(), args.name);
  if (found.error) return _mcpNo(found.error);
  const to = libLabelClean(args.newName);
  if (!to) return _mcpNo('A track needs a name.');
  const { name, display } = found.track, was = musicOwnLabel(name);
  setMusicLabel(name, to);
  return mcpDone('renamed the track "' + display + '" to "' + to + '"', async () => setMusicLabel(name, was),
    'Renamed the track "' + display + '" to "' + to + '". Its file keeps its name.');
}

const MCP_MUSIC_TOOLS = { list_music: _mcpListMusic, add_music: _mcpAddMusic, add_music_from_youtube: _mcpAddFromYoutube, delete_music: _mcpDeleteMusic,
  rename_music: _mcpRenameMusic, create_music_group: _mcpCreateMusicGroup, rename_music_group: _mcpRenameMusicGroup, delete_music_group: _mcpDeleteMusicGroup, set_music_group: _mcpSetMusicGroup };

// A download Claude started that a reload cut short goes on with the tracks it still owes, with no undo step: Claude's
// history went with the page.
async function _mcpMusicResume() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(_MCP_MUSIC_KEY) || 'null'); } catch (_) { return; }
  if (!saved || _mcpMusicJob) return;
  await _muRefreshTracks();
  const entries = mcpMusicResume(saved, _muHaveIds(), Date.now());
  const job = { entries, ids: new Set(entries.map(e => e.id)), done: 0, pct: 0, current: null, cancelled: false };
  if (!entries.length) { _mcpMusicSave(job, 0); return; }
  _mcpMusicListen();
  _mcpMusicJob = job;
  _mcpMusicRun(job);
}

window.addEventListener('load', () => { if (!isPlayer && !isPane) _mcpMusicResume(); });
