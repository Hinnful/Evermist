'use strict';
// musicPane.js — the dock's Music pane: the card of what plays, the search and the tracks in their groups. What it shows and does is
// music.js's and musicGroups.js's.

let _mpView = null, _mpList = null;
let _mpQuery = '';
let _mpPicked = null;      // the track the search picked: marked, never played

const _mpSearching = () => !!_mpQuery.trim();

function _mpRow(file) {
  const name = musicLabel(file), playing = file === _muPlaying, secs = _muDurations[file];
  // A press on the track playing does nothing: opening it a second time would starve the media pipeline.
  return { key: file, name, full: name, icon: 'music', bars: playing, playing, inert: playing, on: file === _mpPicked, stops: playing && !_muPaused,
    meta: secs ? formatDuration(secs) : formatBytes(_muTrack(file).size) };
}

const _mpShow = () => kit.library({
  title: 'Music', group: 'newGroup', list: 'mu-list',
  add: { name: 'btn-mu-add', act: 'add', title: 'Add music from files or YouTube', busy: !!_muLoading, label: _muLoading ? t('Track {at} of {total}', _muLoading) : t('Add') },
  over: kit.player({ name: 'music-bubble', rest: !_muPlaying, paused: _muPaused,
    press: { name: 'btn-mu-pause', act: 'pause', sign: _muPaused || !_muPlaying ? 'play' : 'pause', title: t(_muPaused ? 'Play' : 'Pause: fades out and keeps the place'),
      disabled: !_muPlaying && 'Pick a track below' },
    now: { name: 'mu-pill-name', words: _muPlaying ? musicLabel(_muPlaying) : t('Nothing playing'), own: true },
    state: { name: 'mu-state', words: !_muPlaying ? t('Pick a track below') : t(_muPaused ? 'Paused' : 'Playing') },
    vol: { name: 'mu-vol', act: 'volume', title: 'Music volume', value: Math.round(_muVolume * 100), valueName: 'mu-vol-pct' } }),
  find: { name: 'mu-filter', act: 'find', ph: 'Find a track', value: _mpQuery },
});

const _mpAdd = () => kit.menu([{ label: 'From files…', icon: 'export', run: _muPickFiles }, { label: 'From YouTube…', icon: 'play', run: () => openMusicDownload() }],
  'btn-mu-add', { gap: 2, align: 'end' });

const _mpActs = {
  add: _mpAdd,
  newGroup: () => musicLibrary.newGroup(null),
  pause: () => _muTogglePause(),
  volume: (at, { value }) => _muSetVolume(value / 100),
  find: (at, { value }) => { _mpQuery = value; _mpPicked = null; musicPaneDraw(); musicListDraw(); },
};

function musicPaneInit() {
  _mpView = kit.view('dock-pane-music', { show: _mpShow, acts: _mpActs });
  _mpList = kit.list('mu-list', {
    show: () => musicLibrary.show(_mpRow, { title: t('No music yet'), say: t('Add files, or add from YouTube.'), add: t('Add') }),
    acts: { ...musicLibrary.acts, add: _mpAdd,
      press: file => { if (file !== _muPlaying) _muPlay(_muTrack(file)); },
      rename: (file, text) => { if (text) { musicLibrary.mark(); setMusicLabel(file, text); } },
      del: files => musicLibrary.trash('music', files, _muDelete),
      stop: () => { if (!_muPaused) _muTogglePause(); } },
  });
  kit.takes('dock-pane-music', _muAddDropped);
}

function musicPaneDraw() { if (_mpView) _mpView.draw(); }
function musicListDraw() { if (_mpList) _mpList.draw(); }
function musicRowDraw(file) { if (_mpList && _muTrack(file)) _mpList.row(_mpRow(file)); }
function musicNameGroup(gk) { if (_mpList) _mpList.nameGroup(gk); }
function musicQuery() { return _mpQuery; }

// The search's pick: the list cleared of its filter, the track's group open for this run, the track marked and scrolled to, nothing played.
function musicPickTrack(name) {
  _mpPicked = name;
  _mpQuery = '';
  musicUnfold(musicGroupOf(name));
  musicPaneDraw();
  musicListDraw();
  if (_mpList) _mpList.reveal(name);
}
