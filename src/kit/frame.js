'use strict';
// frame.js — the app's window as the library sees it: what stands along its edges, and what only the app can answer.

const DRAG_START_PX = 4;       // screen px a held press travels before it drags anything, so a shaky click stays a click

// What the library asks the app, told once by `kit.answers`. Every one has an answer of its own until then.
//   keep: { get(key), set(key, text) }  a viewing setting (a window's place) kept on this computer; find(), help() what Ctrl+F and ? open
//   links: what a link in a text leads to (note.js, richText.js, linkCard.js): find(kind, id) { name } of a note's link, `name` null while it is not
//     read yet, null once it is gone; point(link) the same of a page's, { kind, id, name, gone }; offers(about) what «@» lists, each { kind, name,
//     word, where, id() }; kinds [[kind, words]] a new name can be made in and make(kind, name) the link to it; open(kind, id); card(link) what
//     the card under it says (linkCard.js), a promise; longest() the length a note may be
//   fogs: the players' fogs, a list of { id, hex, anim, doorLight }, whose looks are in tv/looks/; read every frame, so the list itself, never a copy
//   farMenu(msg) a menu's open and shut said to the app's other pages, farClose() a page with no window of its own closing the app's last
const _kitAsk = { keep: { get: () => null, set() {} }, find() {}, help() {}, links: null, fogs: [], farMenu() {}, farClose: null };

// How far the map area stops short of the window's right edge: the dock's width, 0 where it is hidden.
function dockMapInset() {
  const dock = document.querySelector('.ui-dock');
  const r = dock ? dock.getBoundingClientRect() : { width: 0, left: 0 };
  return r.width ? Math.max(0, window.innerWidth - r.left) : 0;
}

// Where a free window's right edge stops, in window px: the rail's left edge, so no window hides a rail button.
function dockFreeRight() {
  const rail = document.querySelector('.ui-dock-rail'), b = rail && rail.getBoundingClientRect();
  return b && b.width ? b.left : innerWidth;
}

// Screen px → the pre-zoom px style.left/top are written in, for a box carrying
// `zoom: var(--ui-zoom)`. MEASURED and AFFINE — a slope AND a constant origin. ⚠ Never reduce
// this to a bare `/ uiZoom`: that leaves a constant offset a drag exposes as a jump on grab.
function _rpScreenToStyle(panel, screenLeft, screenTop) {
  const r  = panel.getBoundingClientRect();
  const cs = getComputedStyle(panel);
  // The element's own zoom, read exactly: offsetWidth is a whole pixel, so a ratio to it puts every re-placement a fraction off.
  const z  = panel.currentCSSZoom || (panel.offsetWidth > 0 ? (r.width / panel.offsetWidth) : 1);
  const originX = r.left - (parseFloat(cs.left) || 0) * z;
  const originY = r.top  - (parseFloat(cs.top)  || 0) * z;
  return { left: (screenLeft - originX) / z, top: (screenTop - originY) / z };
}

Object.assign(kit, {
  answers(o) { for (const k of Object.keys(o)) { if (!(k in _kitAsk)) throw new Error(`The library asks no "${k}"`); _kitAsk[k] = o[k]; } },
  mapInset: () => dockMapInset(),
  freeRight: () => dockFreeRight(),
  dragPx: DRAG_START_PX,
  // What happens to the page itself: 'ready' everything on it is loaded, 'online', 'resized', 'rescaled' it came to a screen of another
  // scale, which may resize nothing, 'leaving' it closes, 'gone' it has, 'hidden' and 'seen'.
  when(what, fn) {
    if (what === 'rescaled') { matchMedia('(resolution: ' + (devicePixelRatio || 1) + 'dppx)').addEventListener('change', () => { fn(); kit.when(what, fn); }, { once: true }); return; }
    if (what === 'hidden' || what === 'seen') document.addEventListener('visibilitychange', () => { if (document.hidden === (what === 'hidden')) fn(); });
    else window.addEventListener({ ready: 'load', online: 'online', resized: 'resize', leaving: 'beforeunload', gone: 'pagehide' }[what], () => fn());
  },
  // Work that waits until the page has nothing else to do, for 400ms at most; and the next frame drawn. Both answer how to take it back.
  idle: fn => { const id = requestIdleCallback(() => fn(), { timeout: 400 }); return () => cancelIdleCallback(id); },
  nextFrame: fn => { const id = requestAnimationFrame(at => fn(at)); return () => cancelAnimationFrame(id); },
  // The field being typed in keeps what it holds now.
  settled: () => uiFieldSettle(),
  zoom: () => uiZoom(),
  size: () => ({ width: innerWidth, height: innerHeight }),
  // The screen the window is on, as the window sees it: its size and its scale.
  screen: () => ({ w: screen.width, h: screen.height, dpr: devicePixelRatio || 1 }),
});
