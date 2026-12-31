'use strict';
// picturesPane.js — the dock's Pictures pane: the search and the pictures in their groups, side by side. A press shows one on the TV, a
// second takes it down. What it shows and does is gallery.js's.

let _ppView = null, _ppList = null;
let _ppQuery = '';
let _ppPicked = null;      // the picture the search picked: marked, never shown on the TV

function _ppTile(id) {
  const p = _gaById(id), live = id === _gaLive;
  return { key: id, name: p.name, picture: _gaUrl(p), live, on: id === _ppPicked, status: live && { kind: 'live over', label: I18N_LANG === 'ru' ? t('TV short') : 'TV' } };
}

const _ppShow = () => kit.library({
  title: 'Pictures', group: 'newGroup', list: 'ga-grid',
  add: { name: 'btn-ga-add', act: 'add', title: 'Add pictures', label: t('Add') },
  files: { name: 'ga-input', accept: 'image/*', many: true, act: 'files' },
  find: { name: 'ga-filter', act: 'find', ph: 'Find a picture', value: _ppQuery, shown: _gaPics.length > 0 },
  drop: 'Drop to add to Pictures',
});

const _ppAdd = () => kit.askFiles('ga-input');

const _ppActs = {
  add: _ppAdd,
  files: (at, { value }) => { if (value.length) _gaAdd(value); },
  newGroup: () => picturesLibrary.newGroup(null),
  find: (at, { value }) => { _ppQuery = value; _ppPicked = null; picturesPaneDraw(); },
};

function picturesPaneInit() {
  _ppView = kit.view('dock-pane-gallery', { show: _ppShow, acts: _ppActs });
  _ppList = kit.list('ga-grid', {
    show: () => ({ tiles: true, ...picturesLibrary.show(_ppTile, { title: t('No pictures yet'), say: t('Portraits, monsters, letters. A click shows one on the TV.'), add: t('Add') }) }),
    acts: { ...picturesLibrary.acts, add: _ppAdd,
      press: id => { if (id === _gaLive) galleryTakeDown(); else _gaShow(_gaById(id)); },
      rename: (id, text) => { const p = _gaById(id); if (text && p) { picturesLibrary.mark(); _gaRename(p, text); } picturesPaneDraw(); },
      del: ids => picturesLibrary.trash('picture', ids, _gaRemove) },
  });
  // Every file goes in: one that will not read as a picture is named in the same message as the picker's.
  kit.takes('dock-pane-gallery', _gaAdd);
}

function picturesPaneDraw() {
  if (!_ppView) return;
  _ppView.draw();
  _ppList.draw();
}
function picturesNameGroup(gk) { if (_ppList) _ppList.nameGroup(gk); }
function picturesQuery() { return _ppQuery; }

// The search's pick: the filter cleared, the picture marked and scrolled to.
function galleryPickPicture(id) {
  _ppPicked = id;
  _ppQuery = '';
  picturesPaneDraw();
  if (_ppList) _ppList.reveal(id);
}
