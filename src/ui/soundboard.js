'use strict';

// soundboard.js — the dock's Sounds pane: one-shot sounds over the music, as rows in groups, the card that names what
// plays and stops it all. DM only. Built-in sounds and the DM's own (`userData/sounds`, electron/sounds.js) are items
// alike: renamed, moved, grouped and deleted the same way. The layout is evermist.soundsLayout (libraryPlan.js), its
// own `local:` sync record; a deleted built-in is hidden and waits in the Trash. A rename changes the name shown, never
// the file.

const SB_VOL_KEY = 'evermist.sounds.volume';
const SB_SHUT_KEY = 'evermist.soundsShut';
const SB_STOP_S = 0.12;

let _sbCtx = null;
let _sbMaster = null;
let _sbVolume = 0.5;
const _sbBuffers = {};
const _sbPlaying = {};     // file → [{ src, gain, start, dur }], oldest first
let _sbRaf = 0;
let _sbOwn = null;         // the DM's own sounds: file names straight off the folder, null until first read
let _sbL = null;           // evermist.soundsLayout, cleaned
const SB_OWN = 'my/';      // an own sound's play id, so it never meets a built-in file of the same name
const _SB_BUILTIN = {};    // built-in file → { name, group } in English

function _sbEl(id) { return document.getElementById(id); }

function initSoundboard() {
  if (!_sbEl('dock-pane-sounds')) return;
  for (const g of SOUND_GROUPS) for (const s of g.sounds) _SB_BUILTIN[s.file] = { name: s.name, group: g.name };
  _sbL = libParse(localStorage.getItem(LIB_SOUNDS_KEY), cleanSoundsLayout);

  const saved = parseFloat(localStorage.getItem(SB_VOL_KEY));
  if (isFinite(saved) && saved >= 0 && saved <= 1) _sbVolume = saved;
  const vol = _sbEl('sb-vol');
  uiSliderSet(vol, Math.round(_sbVolume * 100));
  _sbPaintVolume();
  uiSliderWire(vol, v => { _sbSetVolume(v / 100); _sbPaintVolume(); });

  _sbEl('btn-sb-add').addEventListener('click', _sbPickFiles);
  libNewGroupBtn(_sbEl('btn-sb-add'), () => _sbLp.newGroup(null));
  _sbEl('btn-sb-stop').addEventListener('click', soundsStopAll);
  uiSearchWire(_sbEl('sb-filter'), () => { _sbSearchPick = null; _sbRender(); });
  libDropFiles(_sbEl('dock-pane-sounds'), _sbAddFiles);
  _sbListInit();
  _sbRender();
  _sbCard();
  soundboardRefreshOwn();
  // Decoded when the pane opens, so the first press of each sound plays at once. The folder is read again too, so a
  // sound another computer sent shows.
  document.addEventListener('dockpane', e => {
    if (e.detail !== 'sounds') return;
    _sbEnsureCtx();
    for (const g of SOUND_GROUPS) for (const s of g.sounds) _sbBuffer(s.file).catch(() => {});
    soundboardRefreshOwn();
  });
}

// The folder is the list of own sounds, so this read is the only source of truth for them.
async function soundboardRefreshOwn() {
  try { _sbOwn = (await window.electronAPI.listOwnSounds()) || []; } catch (_) { _sbOwn = []; }
  // The upgrade: the starting layout, own sounds in "My sounds", until the DM changes it.
  if (!_sbL) { _sbL = soundsSeedLayout(SOUND_GROUPS, _sbOwn); _sbSave(); }
  _sbRender();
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

const _sbLp = libraryPane({
  pane: 'sounds', shutKey: SB_SHUT_KEY, root: () => _sbEl('sb-cols'), lib: () => _sbLib(), nameOf: gk => _sbGroupName(gk),
  get: () => _sbL, put: L => { _sbL = L; }, save: edited => _sbSave(edited), render: () => _sbRender(),
  present: () => _sbPresent(), query: () => _sbEl('sb-filter').value, label: soundLabel, rows: keys => keys.map(_sbRow),
  empty: () => libEmptyState(t('No sounds yet'), t('Short effects: a door, thunder, a sword. A click plays one.'), () => _sbEl('btn-sb-add').click()),
});

const _sbPlayId = key => libBuiltinOf(key) || SB_OWN + key;

// Another computer's later layout. A built-in hidden there lands in this computer's Trash; one shown there again leaves it.
async function soundsLayoutAdopt(theirs, mine) {
  const was = mine || _sbL;
  _sbLp.adopt(theirs);
  const change = syHiddenChange(was ? was.hidden : [], theirs.hidden);
  for (const f of change.trash) await sceneTrash.putBuiltin(f, theirs.at || Date.now(), soundLabel(libBuiltinKey(f)));
  for (const f of change.back) await sceneTrash.dropBuiltin(f);
}

function soundsLayoutResolve(byHash) { _sbLp.resolve(byHash, cleanSoundsLayout); }

// A built-in sound back from the Trash, where it was.
function soundsUnhide(file) {
  if (!_sbL) return;
  _sbL.hidden = _sbL.hidden.filter(f => f !== file);
  _sbSave(true);
  _sbRender();
}

// ─── Adding ──────────────────────────────────────────────────────────────────

// The picker is native, so the copy is its own function, handed paths.
async function _sbPickFiles() {
  let paths;
  try { paths = await window.electronAPI.pickMusicFiles(); } catch (err) {
    uiFailed('Sounds could not be added', err);
    return;
  }
  if (paths && paths.length) await _sbAddFiles(paths);
}

async function _sbAddFiles(paths) {
  let res;
  try { res = await window.electronAPI.copyOwnSounds(paths); } catch (err) {
    uiFailed('Sounds could not be added', err);
    return null;
  }
  await soundboardRefreshOwn();
  if (res.failed.length) uiFailed('Sounds could not be added', res.failed.map(f => f.name + (f.tooBig ? '' : ': ' + f.message)).join('\n'),
    res.failed.some(f => f.tooBig) && 'A sound can be up to 10 MB. Add long tracks in the Music pane.');
  return res;
}

function _sbPaintVolume() { _sbEl('sb-vol-pct').textContent = String(Math.round(_sbVolume * 100)); }

function _sbSetVolume(v) {
  _sbVolume = Math.min(1, Math.max(0, v));
  localStorage.setItem(SB_VOL_KEY, String(_sbVolume));
  if (_sbMaster) _sbMaster.gain.value = _sbVolume;
}

// ─── The list ────────────────────────────────────────────────────────────────

function _sbRender() {
  if (!_sbL) return;
  _sbLp.draw();
  for (const file of Object.keys(_sbPlaying)) _sbPaint(file);
}

function _sbRow(key) {
  const file = _sbPlayId(key), name = soundLabel(key);
  const row = uiRow({ edge: true, on: key === _sbSearchPick, cls: 'mu-row sb-row', icon: 'sound', label: name, nmCls: 'mu-row-name lib-name', meta: '',
    attrs: { title: t('{name}: click plays one more', { name }), 'data-lib-key': key, 'data-file': file } });
  row.append(libMoreBtn());
  row.insertAdjacentHTML('beforeend', uiProgressHtml({ kind: 'line', at: 0 }));
  // A double-click's second click is a rename's, never a second copy.
  row.addEventListener('click', e => { if (e.detail < 2) _sbPlay({ file, name: soundLabel(key) }); });
  return row;
}

function _sbListInit() {
  const root = _sbEl('sb-cols');
  libraryList(root, {
    scroller: root.closest('.dk-scroll'),
    rename: key => {
      const row = root.querySelector('[data-lib-key="' + CSS.escape(key) + '"]');
      if (row) libEditName(row.querySelector('.lib-name'), soundLabel(key), text => { if (text) { _sbLp.mark(); _sbRename(key, text); } });
    },
    del: keys => _sbLp.trash('sound', keys, async key => { const id = await soundsDelete(key); return id && (() => soundsBack(id)); }),
    playing: key => !!_sbPlaying[_sbPlayId(key)],
    stop: key => _sbStopNewest(_sbPlayId(key)),
    pane: _sbLp,
  });
}

function _sbRename(key, text) {
  const name = libLabelClean(text);
  const plain = libBuiltinOf(key) ? '' : displayName(key);
  if (name && name !== plain) _sbL.labels[key] = name; else delete _sbL.labels[key];
  _sbSave(true);
  _sbRender();
}

// No question: an own sound's file goes to the Trash, a built-in's entry goes there and it is hidden; either keeps its
// place, so Undo or Restore puts it back where it was. Answers the Trash entry's id, null when the file did not move.
// Claude's delete comes here too.
async function soundsDelete(key) {
  const file = _sbPlayId(key), builtin = libBuiltinOf(key);
  while (_sbPlaying[file]) _sbStopNewest(file);
  if (builtin) {
    const id = await sceneTrash.putBuiltin(builtin, Date.now(), soundLabel(key));
    _sbL.hidden = _sbL.hidden.concat([builtin]);
    _sbSave(true);
    _sbRender();
    return id;
  }
  delete _sbBuffers[file];
  try { return await sceneTrash.trashSound(key); } finally { await soundboardRefreshOwn(); }
}
const soundsBack = id => (id.startsWith('builtin:') ? sceneTrash.restoreBuiltin(id) : sceneTrash.bringTrack(id));

// What Claude's sound tools read and change (mcpSounds.js): every sound shown, built-in and own.
function soundsList() {
  return _sbLp.sections().flatMap(s => s.items.map(key => ({ key, label: soundLabel(key), builtin: libIsBuiltin(key),
    group: s.key ? _sbGroupName(s.key) : null, groupKey: s.key })));
}
function soundsGroups() { return _sbLp.groups(); }
function soundsLayoutNow() { return _sbLib(); }
function soundsCommit(L) { _sbLp.commit(L); }
function soundsRename(key, text) { _sbRename(key, text); }
function soundsOwnLabel(key) { return (_sbL && _sbL.labels[key]) || ''; }
function soundsPresent() { return _sbPresent(); }

// ─── The search's pick ───────────────────────────────────────────────────────
// Marked and scrolled to, never played; typing in the filter drops the mark (`_sbRow` reads it).
let _sbSearchPick = null;

function soundsPickSound(key) {
  const root = _sbEl('sb-cols');
  if (!root) return;
  _sbSearchPick = key;
  _sbEl('sb-filter').value = '';
  const sec = _sbLp.sections().find(s => s.items.includes(key));
  if (sec && sec.key && _sbLp.shut(sec.key)) _sbLp.fold(sec.key); else _sbRender();
  const row = root.querySelector('.sb-row[data-lib-key="' + CSS.escape(key) + '"]');
  if (row) row.scrollIntoView({ block: 'center' });
}

// ─── Playback ────────────────────────────────────────────────────────────────
// ⚠ DECODED BUFFERS, NEVER AN <audio> PER COPY. One file open on two elements stalls Chromium's
// media pipeline (music.js), and copies of one sound overlap by design. Main hands over the bytes,
// so no file:// URL reaches Web Audio and nothing is tainted into silence.
function _sbEnsureCtx() {
  if (!_sbCtx) {
    _sbCtx = new AudioContext();
    _sbMaster = _sbCtx.createGain();
    _sbMaster.gain.value = _sbVolume;
    _sbMaster.connect(_sbCtx.destination);
  }
  if (_sbCtx.state === 'suspended') _sbCtx.resume();
}

function _sbBuffer(file) {
  if (!_sbBuffers[file]) {
    const read = file.startsWith(SB_OWN) ? window.electronAPI.readOwnSound(file.slice(SB_OWN.length)) : window.electronAPI.readSound(file);
    _sbBuffers[file] = read.then((bytes) => {
      if (!bytes) throw new Error(file);
      return _sbCtx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    });
    _sbBuffers[file].catch(() => { delete _sbBuffers[file]; });
  }
  return _sbBuffers[file];
}

async function _sbPlay(s) {
  _sbEnsureCtx();
  let buf;
  try { buf = await _sbBuffer(s.file); } catch (_) {
    uiFailed('The sound could not be played', s.name);
    return;
  }
  const gain = _sbCtx.createGain();
  gain.connect(_sbMaster);
  const src = _sbCtx.createBufferSource();
  src.buffer = buf;
  src.connect(gain);
  const copy = { src, gain, start: performance.now(), dur: buf.duration * 1000, name: s.name };
  const list = _sbPlaying[s.file] || (_sbPlaying[s.file] = []);
  list.push(copy);
  src.onended = () => {
    gain.disconnect();
    const i = list.indexOf(copy);
    if (i !== -1) list.splice(i, 1);
    if (!list.length && _sbPlaying[s.file] === list) delete _sbPlaying[s.file];
    _sbPaint(s.file);
    _sbCard();
  };
  src.start();
  _sbPaint(s.file);
  _sbCard();
  if (!_sbRaf) _sbRaf = requestAnimationFrame(_sbTick);
}

function _sbStopNewest(file) {
  const list = _sbPlaying[file];
  if (!list || !list.length) return;
  const copy = list.pop();
  if (!list.length) delete _sbPlaying[file];
  const now = _sbCtx.currentTime;
  copy.gain.gain.setValueAtTime(copy.gain.gain.value, now);
  copy.gain.gain.linearRampToValueAtTime(0, now + SB_STOP_S);
  copy.src.stop(now + SB_STOP_S);
  _sbPaint(file);
  _sbCard();
}

// The card's round button: every copy of every sound stops.
function soundsStopAll() {
  for (const file of Object.keys(_sbPlaying)) while (_sbPlaying[file]) _sbStopNewest(file);
}

// The card names what plays, ×N for copies, and how many in all; with nothing playing its button greys out.
function _sbCard() {
  const files = Object.keys(_sbPlaying), n = files.reduce((a, f) => a + _sbPlaying[f].length, 0);
  _sbEl('sb-card').classList.toggle('rest', !n);
  uiDisable(_sbEl('btn-sb-stop'), !n && 'Nothing playing');
  _sbEl('sb-now').textContent = n ? files.map(f => {
    const list = _sbPlaying[f], row = _sbEl('sb-cols').querySelector('[data-file="' + CSS.escape(f) + '"]');
    const name = row ? row.querySelector('.lib-name').textContent : list[list.length - 1].name;
    return list.length > 1 ? name + ' ×' + list.length : name;
  }).join(', ') : t('Nothing playing');
  _sbEl('sb-state').textContent = n ? t.plural(n, '{n} playing', '{n} playing') : t('Click a sound to play it');
}

function _sbTick() {
  _sbRaf = 0;
  const files = Object.keys(_sbPlaying);
  if (!files.length) return;
  for (const file of files) _sbPaint(file);
  _sbRaf = requestAnimationFrame(_sbTick);
}

function _sbPaint(file) {
  const row = _sbEl('sb-cols').querySelector('[data-file="' + CSS.escape(file) + '"]');
  if (!row) return;
  const list = _sbPlaying[file];
  const n = list ? list.length : 0;
  row.classList.toggle('play', n > 0);
  const newest = n ? list[n - 1] : null;
  const left = newest ? Math.max(0, 1 - (performance.now() - newest.start) / newest.dur) : 0;
  uiProgressSet(row.querySelector('.ui-progress'), left * 100);
  row.querySelector('.mt').textContent = n > 1 ? '×' + n : '';
}
