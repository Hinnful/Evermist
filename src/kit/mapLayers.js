'use strict';
// mapLayers.js — the map's own place on the page and the flat layers that lie over its picture, one on another and all of one size:
// the grid's lines, the marks, the held picture and a ping's light. The app says where the map stands, how large it is and which
// pointer it wears; each layer is drawn on by its own file of the library (gridLines.js, marks.js, mapPing.js), never by a screen.

const _map = { el: null, empty: null, names: {}, tv: false, facts: null, changed: null, told: null, layers: {}, size: null, turn: 0, seat: '', held: null };
// The place, by the name the Campaign's own file still calls it.
let container = null;

// What is true of the open map now (kit.map.on); asked at every drawing, never kept.
const _mapNow = () => _map.facts();
// Where the map lies in its place, as a transform for what stands there without being a canvas of its own.
const _mapPlaced = at => _map.seat + 'translate(' + at.x + 'px,' + at.y + 'px) scale(' + at.zoom + ')';

// A layer to draw on. The players' grid is no layer of the page: ⚠ NEVER PUT IT IN THE DOM. One there lies above the picture that
// carries the fog, and the grid would show over unexplored ground on the players' screen.
function _mapLayer(name) {
  if (!_map.layers[name]) {
    if (name !== 'under') throw new Error(`The map has no layer "${name}"`);
    _map.layers.under = _mapDrawOn(_mapCanvas(_map.size && _map.size.w, _map.size && _map.size.h));
  }
  return _map.layers[name];
}

kit.map = {
  // The map stands in an empty place. o.names: what its own things are called on the page: { view } the picture, { grid, marks } the
  // layers over it, { dim } what dims it, { shade } the grey over a film, and two that stand on the page by themselves, { cover } over the
  // players' screen and { empty }, the card while there is no map. o.tv: this is the players' screen, the DM's without it.
  // o.facts() answers what is true of the open map now: { x, y, zoom } the camera, { w, h } its size and `cell` its grid's in map px,
  // { screen } the players' screen's size, `players` the DM sees it as they do, `drawing` a hand is drawing on it.
  // o.changed(what) hears that something here needs a frame: 'all', 'fog', 'grid' or just a 'frame'; o.told(line) a line for the film's diary.
  on(place, o) {
    const { names } = o;
    container = _map.el = _kitEl(place);
    Object.assign(_map, { names, tv: !!o.tv, facts: o.facts, changed: o.changed, told: o.told });
    _map.el.classList.add('map-place');
    _map.el.dataset.ground = '';
    _map.empty = document.getElementById(names.empty);
    _map.empty.classList.add('map-empty', 'ui-message', 'large');
    document.getElementById(names.cover).classList.add('map-cover');
    for (const name of ['grid', 'marks']) {
      const el = _mapCanvas();
      el.id = names[name];
      el.className = 'map-layer';
      _map.layers[name] = _mapDrawOn(_map.el.appendChild(el));
    }
    _coverDim();
  },
  // Every layer takes the size, or `only` one of them. ⚠ A layer sized again is empty.
  fit(w, h, only) {
    if (!only) { _map.size = { w, h }; if (pixiApp) { pixiApp.renderer.resize(w, h); if (_map.tv) pixiSizePlayerFogQuad(w, h); } }
    for (const [name, l] of Object.entries(_map.layers)) if (!only || only === name) _mapFit(l.el, { w, h });
  },
  // Which pointer the map wears, by its kind (pointers.js), or 'none'.
  pointer(kind) {
    _map.el.style.cursor = kind === 'none' ? 'none' : 'var(--cur-' + kind + ')';
  },
  // Its place as it is laid out: { left, top } on the screen and { w, h }, whole px. ⚠ NEVER A BOX'S WIDTH in place of w and h: the
  // layers are laid out from these, and a box's fraction would shift every point by up to half a pixel.
  area() {
    const { left, top } = _map.el.getBoundingClientRect();
    return { left, top, w: _map.el.clientWidth, h: _map.el.clientHeight };
  },
  // Every layer turned `deg` for the seat of the one who looks, about the middle of the place: w by h is the layers' own size,
  // the place's sides swapped at a quarter turn. ⚠ THE WHOLE STACK TURNS, never each drawing on it.
  seat(deg, w, h) {
    const cw = _map.el.clientWidth, ch = _map.el.clientHeight;
    _map.el.classList.toggle('seat-turned', deg !== 0);
    // A film stands in the place without being one of its canvases, so it carries the turn itself.
    _map.seat = !deg ? '' : 'translate(' + cw / 2 + 'px,' + ch / 2 + 'px) rotate(' + deg + 'deg) translate(' + (-w / 2) + 'px,' + (-h / 2) + 'px) ';
    if (!deg) return;
    const put = (name, v) => _map.el.style.setProperty('--seat-' + name, v);
    put('w', w + 'px'); put('h', h + 'px');
    put('l', (cw - w) / 2 + 'px'); put('t', (ch - h) / 2 + 'px');
    put('a', deg + 'deg');
  },
  // Where the map stands, in screen px, and when the pointer leaves it.
  box: () => kit.box(new _KitPlace(() => _map.el)),
  left(fn) { _map.el.addEventListener('mouseleave', () => fn()); },
  // The players' grid, drawn off the page, for the one who shows it under the fog.
  under: () => _mapLayer('under').el,

  // An animated map held still while a point of it is aimed at: its loop's seam loses quality for a moment and the drift pulls the
  // eye. The still lies right over the picture, under every layer, and is there only while it holds.
  hold() {
    const film = mapVideo;
    if (!film || !film.videoWidth) return;
    const still = _mapCanvas(film.videoWidth, film.videoHeight), on = _mapDrawOn(_mapCanvas());
    still.getContext('2d').drawImage(film, 0, 0, still.width, still.height);
    on.el.className = 'map-layer';
    _map.el.insertBefore(on.el, _mapLayer('grid').el);
    _map.held = { ...on, still, film };
  },
  // The still at (x, y), w by h: drawn again as the map is panned and zoomed under it.
  heldAt(x, y, w, h) {
    const l = _map.held;
    if (!l) return;
    _mapFit(l.el, _map.size);
    l.c.clearRect(0, 0, l.el.width, l.el.height);
    l.c.drawImage(l.still, 0, 0, l.still.width, l.still.height, x, y, w, h);
  },
  release() { if (_map.held) _map.held.el.remove(); _map.held = null; },
};
