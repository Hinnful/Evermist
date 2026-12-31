'use strict';
// callout.js — `kit.callout`: a title, a line and one button standing beside what they speak of, an arrow at it. One at a time: a new
// one takes the place of the one up. It follows its thing through a resize, a row or the dock opening, and the toasts keep off it.

const CALLOUT_EDGE = 8, CALLOUT_GAP = 12;   // screen px: clear of the window's edges, and off what it points at

let _callout = null;   // the one up: { el, o, stood, ring }

const _calloutHit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const _calloutHold = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// A named thing's box, or null while it is not laid out. A tool's reaches up to the top of the bars, so a callout over it stands clear of
// the row that is open there.
function _calloutBoxOf(x) {
  if (typeof x !== 'string') return x && x.width ? x : null;
  const el = document.getElementById(x), r = el && el.getBoundingClientRect();
  if (!r || !r.width) return null;
  const top = _toolBarEls().some(b => b && b.contains(el)) ? Math.min(r.top, ...toolBars().map(b => b.top)) : r.top;
  return { left: r.left, right: r.right, top, bottom: r.bottom, width: r.width, height: r.bottom - top };
}

// ⚠ left and top are written in the callout's own zoomed space, so the zoom is divided out; `along`: how far its arrow stands along its side.
function _calloutPut(el, x, y, side, along) {
  const z = parseFloat(getComputedStyle(el).zoom) || 1;
  el.style.left = x / z + 'px';
  el.style.top = y / z + 'px';
  uiToastSide(el, side, along === undefined ? undefined : along / z);
}

// Where it can stand; each answers false when there is nothing to point at, which leaves it unshown.
const _CALLOUT_PLACES = {
  // Over a thing, centred on it, whatever stands beside.
  over(el, { over }) {
    const a = _calloutBoxOf(over);
    if (!a) return false;
    el.classList.add('hangs-up');
    _calloutPut(el, a.left + a.width / 2, a.top - 14, 'above');
    return true;
  },
  // On `side` of a box, on the other when there is no room, kept inside the window, its arrow sliding to the box's centre.
  by(el, { by, side }) {
    const a = _calloutBoxOf(by), { width: W, height: H } = el.getBoundingClientRect();
    if (!a || !W) return false;
    const cx = (a.left + a.right) / 2, cy = (a.top + a.bottom) / 2, vert = side === 'above' || side === 'below';
    const p = placePlan(a, { width: W, height: H }, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, { side, gap: CALLOUT_GAP, align: 'center' });
    // A box too wide for either side gets a capped width the callout cannot take, so it stays inside the window instead, over the box.
    const x = _calloutHold(p.left, CALLOUT_EDGE, innerWidth - CALLOUT_EDGE - W), y = _calloutHold(p.top, CALLOUT_EDGE, innerHeight - CALLOUT_EDGE - H);
    _calloutPut(el, x, y, p.side, _calloutHold(vert ? cx - x : cy - y, 12, (vert ? W : H) - 12));
    return true;
  },
  // Left of the dock, or of the thing itself on the rail (an open pane lies between), level with it, the arrow on its right edge.
  beside(el, { beside, rail }, again) {
    const at = document.getElementById(beside), dock = document.querySelector('.ui-dock');
    if (!at || !dock || !at.getBoundingClientRect().height) return false;
    // Placed again it leaves the pane where the DM scrolled it, and itself where it stood once what it points at is scrolled away.
    const pane = again && at.closest('.dk-scroll');
    if (!pane) at.scrollIntoView({ block: 'nearest' });
    else if (at.getBoundingClientRect().bottom < pane.getBoundingClientRect().top) return true;
    const r = at.getBoundingClientRect(), H = el.getBoundingClientRect().height, cy = r.top + r.height / 2;
    // Level with the thing, but kept inside the window: a button can sit at its very top. The arrow slides.
    const top = _calloutHold(cy - H / 2, CALLOUT_EDGE, innerHeight - H - CALLOUT_EDGE);
    el.classList.add('hangs-left');
    _calloutPut(el, (rail ? r.left : dock.getBoundingClientRect().left) - CALLOUT_GAP, top, 'left', _calloutHold(cy - top, 12, H - 12));
    return true;
  },
  // Round a box that moves, inside `within` and off every box of `off`: below if it fits, else above, right, left. Below first: what a
  // press opens over the thing would push one above it away.
  round(el, { round: T, within: area, off }) {
    const { width: W, height: H } = el.getBoundingClientRect();
    if (!T || !W || area.right - area.left < W || area.bottom - area.top < H) return false;
    const cx = (T.left + T.right) / 2, cy = (T.top + T.bottom) / 2, inX = x => _calloutHold(x, area.left, area.right - W), inY = y => _calloutHold(y, area.top, area.bottom - H);
    const tries = [
      ['below', inX(cx - W / 2), T.bottom + 10], ['above', inX(cx - W / 2), T.top - 10 - H],
      ['right', T.right + 10, inY(cy - H / 2)], ['left', T.left - 10 - W, inY(cy - H / 2)],
    ].map(([side, x, y]) => ({ side, x, y, ok: x >= area.left && y >= area.top && x + W <= area.right && y + H <= area.bottom &&
      !off.some(b => _calloutHit({ left: x, top: y, right: x + W, bottom: y + H }, b)) }));
    const p = tries.find(t => t.ok) || tries[0], x = inX(p.x), y = inY(p.y), vert = p.side === 'above' || p.side === 'below';
    _calloutPut(el, x, y, p.side, _calloutHold(vert ? cx - x : cy - y, 12, (vert ? W : H) - 12));
    return true;
  },
};

function _calloutStand(c) {
  const where = c.o.at(), how = where && Object.keys(_CALLOUT_PLACES).find(k => k in where);
  // One placed by its own size is measured at rest: still opening it is scaled down, and would be measured short.
  if ((how === 'by' || how === 'round') && motionOpen(c.el)) motionSettle(c.el);
  if (!how || !_CALLOUT_PLACES[how](c.el, where, c.stood)) return false;
  c.stood = true;
  return true;
}
function _calloutPlace() { if (_callout) _calloutStand(_callout); }

// ⚠ A callout going does not bring the toasts down at once: the second press of a double click on its button would land on a toast's own.
function _calloutBox() {
  if (!_callout) return null;
  if (motionOpen(_callout.el)) motionSettle(_callout.el);
  return _callout.el.getBoundingClientRect();
}

// Where the arrow touches what it points at: it grows from there and goes back into it.
function _calloutTip(el) {
  const r = el.getBoundingClientRect(), a = parseFloat(el.style.getPropertyValue('--a')) * (el.currentCSSZoom || 1);
  const along = (lo, size) => lo + (Number.isFinite(a) ? a : size / 2);
  if (el.matches('.below')) return { x: along(r.left, r.width), y: r.top };
  if (el.matches('.right')) return { x: r.left, y: along(r.top, r.height) };
  if (el.matches('.left')) return { x: r.right, y: along(r.top, r.height) };
  return { x: along(r.left, r.width), y: r.bottom };
}

function _calloutDrop(c) {
  if (_callout === c) _callout = null;
  if (c.gone) return;
  c.gone = true;
  c.el.querySelector('.ui-btn').style.pointerEvents = 'none';
  motionHide(c.el, 'popup', { from: _calloutTip(c.el), done: () => c.el.remove() });
  if (c.ring) c.ring.classList.remove('rings');
}

// { name, title, say, label its button, done() its press, high: it points into a window over the map, ring: the name of a button that
// pulses meanwhile, at() }. at() answers { over: name }, { by: name or box, side }, { beside: name, rail }, { round: box, within: box, off:
// boxes } or nothing. Answers { place(), shut() }, or null when it found nothing to point at.
kit.callout = o => {
  const el = _uiNode(uiToastHtml({ id: o.name, title: o.title, label: o.say, cls: 'afloat' + (o.high ? ' high' : ''), action: { label: o.label, attrs: { 'data-act': 'done', tabindex: '-1' } } }));
  const c = { el, o, stood: false, ring: null, gone: false };
  _kitScreen(el, { acts: { done: () => o.done() } });
  el.addEventListener('mousedown', e => e.preventDefault());   // it never takes the keys
  document.body.appendChild(el);
  if (!_calloutStand(c)) { el.remove(); return null; }
  if (_callout) _calloutDrop(_callout);
  _callout = c;
  c.ring = o.ring ? document.getElementById(o.ring) : null;
  if (c.ring) {
    c.ring.classList.add('rings');
    c.ring.addEventListener('animationend', () => c.ring.classList.remove('rings'), { once: true });
  }
  toastPlace();
  motionShow(el, 'popup', { from: _calloutTip(el) });
  return Object.freeze({ place: () => { if (!c.gone) _calloutStand(c); }, shut: () => _calloutDrop(c) });
};
