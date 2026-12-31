'use strict';
// soundsPane.js — the dock's Sounds pane: the card that names what plays and stops it all, the search and the sounds in their groups.
// What it shows and does is soundboard.js's.

let _spView = null, _spList = null;
let _spQuery = '';
let _spPicked = null;      // the sound the search picked: marked, never played

function _spRow(key) {
  const name = soundLabel(key), n = _sbPlayer.count(key);
  return { key, name, title: t('{name}: click plays one more', { name }), icon: 'sound', on: key === _spPicked, playing: n > 0, stops: n > 0, meta: n > 1 ? '×' + n : '', progress: _sbPlayer.left(key) };
}

function _spCard() {
  const n = _sbPlayer.playing().reduce((sum, key) => sum + _sbPlayer.count(key), 0);
  return kit.player({ name: 'sb-card', rest: !n, tall: true,
    press: { name: 'btn-sb-stop', act: 'stopAll', sign: 'stop', title: 'Stop every sound', disabled: !n && 'Nothing playing' },
    now: { name: 'sb-now', words: n ? _sbNowPlaying() : t('Nothing playing'), own: true },
    state: { name: 'sb-state', words: n ? t.plural(n, '{n} playing', '{n} playing') : t('Click a sound to play it'), own: true },
    vol: { name: 'sb-vol', act: 'volume', title: 'Sound volume, separate from music', value: Math.round(_sbVolume * 100), valueName: 'sb-vol-pct' } });
}

const _spShow = () => kit.library({
  title: 'Sounds', group: 'newGroup', list: 'sb-cols',
  add: { name: 'btn-sb-add', act: 'add', title: 'Add sound files', label: t('Add') },
  over: _spCard(),
  find: { name: 'sb-filter', act: 'find', ph: 'Find a sound', value: _spQuery },
});

const _spActs = {
  add: () => _sbPickFiles(),
  newGroup: () => soundsLibrary.newGroup(null),
  stopAll: () => soundsStopAll(),
  volume: (at, { value }) => _sbSetVolume(value / 100),
  find: (at, { value }) => { _spQuery = value; _spPicked = null; soundsPaneDraw(); soundsListDraw(); },
};

function soundsPaneInit() {
  _spView = kit.view('dock-pane-sounds', { show: _spShow, acts: _spActs });
  _spList = kit.list('sb-cols', {
    show: () => soundsLibrary.show(_spRow, { title: t('No sounds yet'), say: t('Short effects: a door, thunder, a sword. A click plays one.'), add: t('Add') }),
    acts: { ...soundsLibrary.acts, add: () => _sbPickFiles(),
      // A double-click's second press is never a second copy.
      press: (key, { count }) => { if (count < 2) _sbPlay(key); },
      rename: (key, text) => { if (text) { soundsLibrary.mark(); soundsRename(key, text); } },
      del: keys => soundsLibrary.trash('sound', keys, async key => { const id = await soundsDelete(key); return id && (() => soundsBack(id)); }),
      stop: key => _sbPlayer.stop(key) },
  });
  soundsListDraw();
  kit.takes('dock-pane-sounds', _sbAddDropped);
}

function soundsPaneDraw() { if (_spView) _spView.draw(); }
function soundsListDraw() { if (_spList && _sbL) _spList.draw(); }
function soundsRowDraw(key) {
  if (!_spList) return;
  _spList.row(_spRow(key));
  _spList.progress(key, _sbPlayer.left(key));
}
function soundsProgress(keys) { for (const key of keys) _spList.progress(key, _sbPlayer.left(key)); }
function soundsNameGroup(gk) { if (_spList) _spList.nameGroup(gk); }
function soundsQuery() { return _spQuery; }

// The search's pick: the filter cleared, its group open, the sound marked and scrolled to; typing in the filter drops the mark.
function soundsPickSound(key) {
  if (!_spList) return;
  _spPicked = key;
  _spQuery = '';
  soundsPaneDraw();
  const sec = soundsLibrary.sections().find(s => s.items.includes(key));
  if (sec && sec.key && soundsLibrary.shut(sec.key)) soundsLibrary.fold(sec.key); else soundsListDraw();
  _spList.reveal(key);
}
