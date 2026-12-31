'use strict';
// worldMapOpenBar.js — the bar over the one picked map: Open, and More for the map's menu. It follows the picked print
// and hides while the camera or a drag is moving things, zoomed out to places, and while searching.

let _wmBar = null;

const _wmBarActs = {
  open() { const id = worldMapPicked()[0]; if (id) worldMapOpenScene(id); },
  // The menu hangs from the button that opened it.
  more(at, { from }) {
    const picked = worldMapPicked();
    if (picked.length === 1) worldMapMenuOpen({ clientX: kit.box(from).left, clientY: kit.box('wm-bar').bottom + 10, on: { kind: 'map', id: picked[0] } }, from);
  },
};

function worldMapOpenBarInit() {
  _wmBar = _wmBoard.bar('wm-bar', { acts: _wmBarActs, show: () => [
    kit.press({ kind: 'primary', icon: kit.icon('open', 14), label: t('Open'), title: t('Open'), act: 'open' }),
    kit.press({ kind: 'icon', icon: 'more', title: t('More'), act: 'more' }),
  ] });
}

// Where a map's print stands on the screen, or null while it is not drawn.
function worldMapCardBox(id) { return _wmBoard.boxOf('map', id); }

function worldMapOpenBarPlace() {
  const picked = worldMapPicked();
  const show = worldMapOpen && picked.length === 1 && !_wmAnim && !(_wmDrag && _wmDrag.moved) && !_wmFar() && !searchIsOpen();
  _wmBar.over(show ? picked[0] : null);
}

// The things laid over the layer that follow what it shows: the bar over the picked map. They
// move with a flight, a drag and the prints' own glide, so they are placed every frame while the layer is up.
let _wmFollowing = false;
function worldMapFollow() {
  if (_wmFollowing) return;
  _wmFollowing = true;
  const step = () => {
    if (!worldMapOpen) { _wmFollowing = false; return; }
    worldMapOpenBarPlace();
    hintsCuesSync();
    kit.nextFrame(step);
  };
  kit.nextFrame(step);
}
