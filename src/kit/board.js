'use strict';
// board.js — `kit.board`: a board that fills the window over the map, panned and zoomed by a camera it is handed. It says where the
// pointer is and on what, and moves what lies on it by verbs of its own, never by drawing the whole again. What lies on it is
// boardThings.js, the mist over its picture boardMist.js, what stands over it (a bar, chips, a callout) at the end here.
//
// ⚠ A NAME IS THE DM'S OWN TEXT: it reaches the page as text alone, and is never translated.

const _BOARD_LAYERS = ['area', 'hand', 'map', 'pin', 'way', 'flag'];
const _boardWorldHtml = '<div class="board-world"><div class="board-backdrop"></div><svg class="board-mist" width="1" height="1"></svg>'
  + '<div data-layer="area"></div><div data-layer="hand"></div><svg class="board-ways" width="1" height="1"></svg>'
  + '<div data-layer="map"></div><div data-layer="pin"></div><div data-layer="way"></div><div data-layer="flag"></div></div>';

// What the pointer is on: null off the board, else { kind, id, name, dot }. kind: 'area' a region's plate, 'map' a print, 'pin' one from
// afar, 'hand' a card of a region's hand (`of` the region; no id for its "+N"), 'way' a road's line or plate, 'flag', or 'none', the
// ground and whatever stands over it. `name`: on a plate, `dot`: on a pin's diamond.
function _boardOn(root, el) {
  if (!el || !el.closest || !root.contains(el)) return null;
  const it = el.closest('[data-kind]');
  if (!it) return { kind: 'none' };
  const { kind, id, of } = it.dataset;
  return { kind, id, of, name: !!el.closest('.ui-plate'), dot: !!el.closest('.ui-pin') };
}
const _boardFact = (root, e) => ({ ..._handsFact(e), count: e.detail, on: _boardOn(root, e.target), typing: uiTyping(e.target) });

// Every press, move, turn of the wheel and key, as `kit.board`'s `o` says it. ⚠ None goes on to the map under the board.
function _boardHear(root, o) {
  const fact = e => _boardFact(root, e);
  root.addEventListener('mousedown', e => { e.stopPropagation(); if (o.press(fact(e)) === true) e.preventDefault(); });
  root.addEventListener('dblclick', e => { e.stopPropagation(); o.double(fact(e)); });
  root.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); o.right(fact(e)); });
  root.addEventListener('click', e => {
    const p = fact(e);
    if (p.on.kind !== 'hand') return;
    e.stopPropagation();
    o.hand(p);
  });
  root.addEventListener('wheel', e => {
    e.preventDefault();
    e.stopPropagation();
    o.wheel({ ...fact(e), deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, timeStamp: e.timeStamp });
  }, { passive: false });
  // A drag follows the button wherever it goes, so these two are heard on the whole window.
  window.addEventListener('mousemove', e => o.move(fact(e)));
  window.addEventListener('mouseup', e => o.lift(fact(e)));
  uiDragWire(o.drag.on, o.drag.cancel);

  // ⚠ CAPTURE, AT THE DOCUMENT: the map's shortcuts hang off a document keydown that knows nothing of the board, and a Space or a Delete
  // here would reach the map under it and the TV. A field, and anything inside a window, a menu or a toast, keeps its own keys.
  const own = tg => !!tg && !!tg.closest && (uiTyping(tg) || !!tg.closest('.ui-win, .ui-menu-pop, .sm-toast'));
  const has = e => o.keys.on() && !uiVeilWin() && !own(e.target);
  document.addEventListener('keydown', e => {
    if (!has(e)) return;
    e.stopPropagation();
    if (o.keys.key(_handsKey(e)) === true) e.preventDefault();
  }, true);
  uiEscSteps(o.keys.esc, { early: true, when: has });
}

// The camera, { cx, cy } the point of the board in the middle of the window and `z` how close it is; `uz` the interface zoom, which prints
// and names follow; `far`: regions with their hands and pins are shown, else prints.
function _boardCamera(root, world, size, { cx, cy, z, uz, far }) {
  const v = size(), tx = v.w / 2 - cx * z, ty = v.h / 2 - cy * z, st = world.style;
  st.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + z + ')';
  st.setProperty('--iz', 1 / z);
  st.setProperty('--uz', uz);
  st.setProperty('--way-w', Math.min(7, 3 + 3 * z).toFixed(2));
  root.classList.toggle('far', far);
  root.classList.toggle('near', !far);
  const g = 60 * z * (z < 0.2 ? 4 : z < 0.6 ? 2 : 1);
  root.style.backgroundSize = g + 'px ' + g + 'px';
  root.style.backgroundPosition = tx + 'px ' + ty + 'px';
}

// It fades in and out, and is out of the page while it is shut. draw() sets it up with nothing moving, before it shows.
function _boardDoor(root, mist) {
  let up = false;
  return {
    open(draw) {
      up = true;
      document.body.classList.add('board-up');
      root.hidden = false;
      root.classList.add('still');
      draw();
      void root.offsetWidth;
      mist.wake();
      root.classList.remove('still');
      root.classList.add('shown');
    },
    shut() {
      up = false;
      document.body.classList.remove('board-up');
      root.classList.remove('shown');
      setTimeout(() => { if (!up) root.hidden = true; }, parseFloat(getComputedStyle(root).transitionDuration) * 1000);
    },
  };
}

// o: press, move, lift, double, right, hand (a click on a card of a hand, `count` which of a double one it is), wheel, each told where the
// pointer is ({ clientX, …, on, typing }), a press answering true when the browser may do nothing with it; drag: { on(), cancel() }, what Esc
// takes back; keys: { on(), key(k) true when taken, esc: the steps of escape.js }.
kit.board = (place, o) => {
  const root = _kitEl(place), world = _uiNode(_boardWorldHtml);
  root.classList.add('board');
  root.dataset.ground = '';
  root.hidden = true;
  root.appendChild(world);
  // The marks' layer rides over the board while it is up (board.css).
  _map.el.classList.add('under-board');
  _mapLayer('marks').el.classList.add('over-board');
  const layers = Object.fromEntries(_BOARD_LAYERS.map(k => [k, world.querySelector(`[data-layer="${k}"]`)])), box = _uiNode(uiMarqueeHtml({}));
  layers.line = world.querySelector('.board-ways');
  root.appendChild(box);
  _boardHear(root, o);

  const mist = _boardMist(world.querySelector('.board-mist')), back = world.querySelector('.board-backdrop');
  const size = () => ({ w: root.clientWidth || innerWidth, h: root.clientHeight || innerHeight });
  back.style.display = 'none';
  return Object.freeze({
    size,
    ..._boardDoor(root, mist),
    camera: c => _boardCamera(root, world, size, c),
    // The type of a region's or a road's name, and of a print's, in screen px.
    type(name, small) { world.style.setProperty('--fs', name); world.style.setProperty('--fs-sm', small); },
    // `drawing`: a tool is in hand, so roads take no press; `moving`: things are carried, so nothing glides and the hands are away; `panning`.
    is(state, on) { root.classList.toggle(state, on); },
    // Which pointer the ground wears, by its kind (pointers.js), or none of its own.
    pointer(kind) {
      root.style.cursor = kind ? 'var(--cur-' + kind + ')' : '';
    },
    // What is under the pointer now, and under a point of the screen.
    hovered: () => _boardOn(root, [...root.querySelectorAll(':hover')].pop()) || { kind: 'none' },
    under: (x, y) => _boardOn(root, document.elementFromPoint(x, y)) || { kind: 'none' },
    // The box dragged over the ground between two points of the screen, or none.
    marquee(a, b) {
      box.style.display = a ? 'block' : '';
      if (!a) return;
      const r = root.getBoundingClientRect();
      Object.assign(box.style, { left: Math.min(a.x, b.x) - r.left + 'px', top: Math.min(a.y, b.y) - r.top + 'px', width: Math.abs(b.x - a.x) + 'px', height: Math.abs(b.y - a.y) + 'px' });
    },
    // The picture behind everything, greyed outside the regions: { url, x, y, w, h (the board's units), px: { w, h } its own size, scale: how many units one of them is, alpha }, or none.
    backdrop(p) {
      back.style.display = p ? '' : 'none';
      if (p) Object.assign(back.style, { backgroundImage: 'url("' + p.url + '")', width: p.px.w + 'px', height: p.px.h + 'px', transform: 'translate(' + p.x + 'px,' + p.y + 'px) scale(' + p.scale + ')', opacity: p.alpha });
      mist.picture(p);
    },
    mist: mist.draw,
    ..._boardThings(root, layers, mist),
    ..._boardOver(root),
  });
};

// ── What stands over it ──
// Each has a name on the page and is a kit.view's: { show, acts }. ⚠ A press on one never reaches the board, which would drop the pick.
const _boardStand = (root, name, html, o, holds) => {
  const el = _uiNode(html);
  el.id = name;
  el.addEventListener('mousedown', e => { if (!holds || e.target.closest(holds)) e.stopPropagation(); });
  root.appendChild(el);
  return { el, view: kit.view(el, o) };
};
const _BOARD_BAR_GAP = 10, _BOARD_EDGE = 8;

const _boardOver = root => ({
  // The bar over a print, which follows it: over(id) places it, over() puts it away. It slides along the window's edge to stay inside what
  // the rail leaves visible, and never drops under the print.
  bar(name, o) {
    const { el } = _boardStand(root, name, uiToolsHtml({ kind: ['over', 'dense'], cls: 'board-bar', attrs: { 'data-no-i18n': true, 'data-no-ground': true } }), o);
    return Object.freeze({ over(id) {
      const print = id && root.querySelector(`[data-kind="map"][data-id="${CSS.escape(id)}"]`);
      el.classList.toggle('on', !!print);
      if (!print) return;
      const r = print.getBoundingClientRect(), w = root.getBoundingClientRect(), b = el.getBoundingClientRect();
      const z = parseFloat(getComputedStyle(el).zoom) || 1, cx = r.left + r.width / 2;
      const p = placePlan({ left: cx, top: r.top, right: cx, bottom: r.top }, { width: b.width, height: b.height },
        { left: w.left, top: w.top, right: Math.min(w.right, dockFreeRight()), bottom: w.bottom }, { side: 'above', gap: _BOARD_BAR_GAP, align: 'center' });
      el.style.left = (p.left + b.width / 2 - w.left) / z + 'px';
      el.style.top = Math.max(el.offsetHeight + _BOARD_EDGE / z, (r.top - w.top - _BOARD_BAR_GAP) / z) + 'px';
    } });
  },
  // Chips at its top: show() answers a list of kit.boardChip, or nothing while there are none.
  chips(name, o) {
    let list = null;
    const { el, view } = _boardStand(root, name, '<div class="board-chips"></div>', { show: () => list, acts: o.acts }, 'button');
    const draw = () => { list = o.show(); el.hidden = !list; view.draw(); };
    draw();
    return Object.freeze({ draw });
  },
  // Said in the middle of an empty board: { title, say, press: [press options] }; shown(on). A drag past its buttons goes on to the board.
  callout(name, o) {
    const show = () => [kit.bold(o.title), kit.note(o.say), _kbox('board-empty-acts', o.press.map(p => kit.press(p)))];
    const { el } = _boardStand(root, name, uiEmptyHtml({ kind: 'over', cls: 'board-empty', attrs: { hidden: true, 'data-no-ground': true } }), { show, acts: o.acts }, 'button');
    return Object.freeze({ isShown: () => !el.hidden, shown(on) { el.hidden = !on; } });
  },
});

// A chip of the board: the side's word and what it holds now. o: { act, at, on, side, holds }.
kit.boardChip = o => _kn(`<button type="button" class="${uiButtonClass({ over: true, on: o.on, label: '' })}"${_uiAttrs({ 'data-act': o.act, 'data-at': o.at, 'data-no-i18n': true })}><span>${_kh(o.side)}</span><span class="mt">${_kh(o.holds)}</span></button>`);
