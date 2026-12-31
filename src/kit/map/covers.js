'use strict';
// covers.js — what lies over the whole map for a moment: the dimming while another one opens, the players' cover, and
// the place that stands where there is no map. A frame round it is shapeBar.js.

const _covers = { dim: null, cover: null };
// ⚠ There from the start (kit.map.on): made at its first use it would be dark at once, with nothing to fade from.
function _coverDim() {
  const el = document.createElement('div');
  el.className = 'map-dim';
  el.id = _map.names.dim;
  _covers.dim = _map.el.appendChild(el);
}

Object.assign(kit.map, {
  // The DM's map dims at the press and lifts once the new map has drawn. ⚠ OPACITY ONLY, so the compositor moves it while the main
  // thread is busy loading.
  dim(on) { _covers.dim.classList.toggle('up', on); },

  // What lies over the players' screen while a map changes. ⚠ IT PAINTS NOTHING FOR AN ORDINARY CHANGE, whose cover is the fog
  // itself: `dark` only marks one under way, and `blind` is a flat fill for a session's first map, before there is a fog to cover
  // with. `now`: it is there at once, with no fade in.
  cover(o) {
    const el = _covers.cover || (_covers.cover = document.getElementById(_map.names.cover));
    if (o.now) el.style.transition = 'none';
    for (const k of ['blind', 'dark']) if (o[k] !== undefined) el.classList.toggle(k, o[k]);
    if (o.now) { void el.offsetWidth; el.style.transition = ''; }   // the reflow makes the cover stick before its fade is given back
  },
  covered: () => !!_covers.cover && _covers.cover.classList.contains('dark'),

  // The place in the middle, there while there is no map.
  empty(shown) { _map.empty.style.display = shown ? '' : 'none'; },
});
// What it says there: { title, say }.
kit.emptyMap = o => _kn(`<h2>${_kh(o.title)}</h2><p>${_kh(o.say)}</p>`);
