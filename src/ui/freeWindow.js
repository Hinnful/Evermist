'use strict';
// freeWindow.js — the shell of every free window with a list beside its page (Notes, the Bestiary, the Spell Book):
// open and shut, back and forward, the crumbs, the list's edge. The drag by the header, the resize by a handle, the place 8px
// inside the app, Esc and which window is in front are functions of their own, the fight table's too. What a window shows is its own module's; its
// ids are `<p>-panel`, `<p>-head` and so on.
//
// A viewing setting under the window's own key. Opened beside another window (`aside`) it keeps that place's size
// through `opts.saveAside`, so the place the DM keeps for the window survives.

// The one front rule: the window last opened, asked to show something or pressed is on top. Back to front; a shut
// window keeps its place here, and opening it fronts it. ⚠ ALL BELOW 165, the first-use hints over the fight table,
// and over 106, the map's own popups.
const _fwOrder = [];

// What Esc closes while nothing is picked: the window opened or pressed last, the dock's pane among them, which takes no
// part in the front order: the keys in it are the map's, whose own things Esc puts down first.
const _fwUsed = [], _fwSteps = new Map();
function fwLast(el) {
  const at = _fwUsed.indexOf(el);
  if (at >= 0) _fwUsed.splice(at, 1);
  _fwUsed.push(el);
}
function fwCloses(w, step) { _fwSteps.set(w, step); }
// A column has no window of its own: the DM window closes its last one (panes.js).
function fwCloseTop() {
  if (isPane) { if (parent !== window) parent.postMessage({ type: 'pane-window-close', pane: paneId }, '*'); return parent !== window; }
  const w = _fwUsed.filter(motionOpen).pop();
  if (!w) return false;
  _fwSteps.get(w)();
  return true;
}
function fwFront(el) {
  fwLast(el);
  const at = _fwOrder.indexOf(el);
  if (at >= 0) _fwOrder.splice(at, 1);
  _fwOrder.push(el);
  _fwOrder.forEach((w, i) => { w.style.zIndex = String(160 - 5 * (_fwOrder.length - 1 - i)); });
}

// What a press on a window's own rail button asks for: true opens it, or brings it up from under another free window it
// overlaps; false shuts it, already in full view.
function fwWanted(el) {
  if (!motionOpen(el)) return true;
  const r = el.getBoundingClientRect();
  return _fwOrder.slice(_fwOrder.indexOf(el) + 1).filter(motionOpen).map(w => w.getBoundingClientRect())
    .some(o => o.left < r.right && o.right > r.left && o.top < r.bottom && o.bottom > r.top);
}

// A window dragged by its header, wherever no control stands: place(left, top), in its own px, puts it there and holds it
// inside; done() keeps the place.
function fwDrag(w, e, place, done) {
  if (e.button !== 0 || e.target.closest('button, input, label, .ui-field, [contenteditable]')) return;
  e.preventDefault();
  const z = w.currentCSSZoom || 1, left = parseFloat(w.style.left) || 0, top = parseFloat(w.style.top) || 0;
  uiPull(e, (dx, dy) => place(left + dx / z, top + dy / z), done);
}

// A resize handle (`ed`, uiEdgeHtml) dragged: the same move and done, the handle lit all the way.
function fwEdge(ed, e, move, done) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  ed.classList.add('drag');
  uiPull(e, move, () => { ed.classList.remove('drag'); done(); });
}

// A window's place held 8px inside the app and left of the rail; `keepH` is the height, in screen px, that must stay in
// view, the whole window's without it. One that keeps its size only moves.
const FW_MARGIN = 8;
function fwHold(w, left, top, keepH) {
  const z = w.currentCSSZoom || 1, r = w.getBoundingClientRect();
  const f = placeWindowFit({ left, top, width: r.width / z, height: (keepH === undefined ? r.height : keepH) / z },
    { left: 0, top: 0, right: dockFreeRight() / z, bottom: innerHeight / z }, { margin: FW_MARGIN / z });
  w.style.left = f.left + 'px';
  w.style.top = f.top + 'px';
}

// step() goes back one thing, and shuts the window once nothing is left: Esc with the keys in the window, or anywhere else
// while it is the last one used (fwCloseTop). A field typed in has taken its own Esc before (field.js).
function fwEscape(w, step) {
  fwCloses(w, step);
  w.addEventListener('keydown', _fwAppKey, true);
  w.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    e.stopPropagation();
    step();
  });
}

// A control pressed in a window can go with the redraw it asked for, and the keys would fall to the map, where Delete takes
// a room: the window takes them. Notes leaves them with the map (uiWinFocus).
function fwKeepKeys(w) {
  let at = null;
  document.addEventListener('focusin', e => { at = w.contains(e.target) ? e.target : null; });
  document.addEventListener('mousedown', e => { if (!w.contains(e.target)) at = null; }, true);
  new MutationObserver(() => {
    if (!at || at.isConnected || document.activeElement !== document.body) return;
    at = null;
    if (motionOpen(w)) w.focus({ preventScroll: true });
  }).observe(w, { childList: true, subtree: true });
}

// Ctrl+F and ? open the search and Help from any window, which keeps every other key from the map. Caught on the way down:
// the fields stop every key they get, and ? typed in one is a word's.
function _fwAppKey(e) {
  const find = (e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyF', help = e.shiftKey && e.code === 'Slash' && !uiTyping(e.target);
  if (!find && !help) return;
  e.preventDefault();
  e.stopPropagation();
  if (find) searchOpen(); else toggleLegend();
}

// `widths` are the crumbs' own widths, `sep` one separator's and `ell` the "…" crumb's. Answers how many middle
// crumbs, from the second on, fold away so the rest fit `avail`; at most all of them.
function _fwCrumbFold(widths, avail, sep, ell) {
  const n = widths.length;
  const total = hidden => {
    const shown = widths.filter((_, i) => i === 0 || i >= 1 + hidden || i === n - 1);
    return shown.reduce((a, b) => a + b, 0) + (hidden ? ell : 0) + sep * (shown.length - 1 + (hidden ? 1 : 0));
  };
  for (let k = 0; k <= Math.max(0, n - 2); k++) if (total(k) <= avail) return k;
  return Math.max(0, n - 2);
}

// One free window. `opts`: p, key, rail (the rail button's id), setOpen(on), saveAside(size); `id` when the window's
// own is not `<p>-panel`; `min` its least size, `first` its size and place until the DM sets one (centred without a
// place), `listMin` and `pageMin` how far the list's edge goes, `listW` the list's width by width class.
class FreeWindow {
  constructor(opts) {
    this.o = Object.assign({ id: opts.p + '-panel', min: { width: 320, height: 260 }, first: { width: 1100, height: 720 },
      listMin: 180, pageMin: 300, listW: { wide: 520, medium: 240 } }, opts);
    this.s = { listW: this.o.listW, listHidden: false, aside: false, asideListHidden: true,
      cal: false, back: false, hist: [], hi: -1, nav: false, go: null, mode: 'wide', crumbs: '', saveSoon: 0 };
  }

  $(id) { return document.getElementById(this.o.p + '-' + id); }
  el() { return document.getElementById(this.o.id); }
  listHidden() { return this.s.aside ? this.s.asideListHidden : this.s.listHidden; }
  listWidth(mode) { return this.s.listW[mode] || this.s.listW.medium; }
  isOpen() { return motionOpen(this.el()); }
  aside() { return this.s.aside; }
  mode() { return this.s.mode; }

  save() {
    const w = this.el(), S = this.s;
    if (S.aside) { this.o.saveAside({ width: parseFloat(w.style.width), height: parseFloat(w.style.height) }); return; }
    try {
      localStorage.setItem(this.o.key, JSON.stringify({ left: parseFloat(w.style.left), top: parseFloat(w.style.top),
        width: parseFloat(w.style.width), height: parseFloat(w.style.height), listW: S.listW, listHidden: S.listHidden }));
    } catch (_) {}
  }

  load() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(this.o.key) || 'null'); } catch (_) {}
    return g && typeof g === 'object' ? g : {};
  }

  // 8px inside the app window, moved and resized alike; the max size keeps the native corner drag inside too.
  clamp() {
    const w = this.el(), z = uiZoom();
    const f = placeWindowFit({ left: parseFloat(w.style.left) || 0, top: parseFloat(w.style.top) || 0, width: w.offsetWidth, height: w.offsetHeight },
      { left: 0, top: 0, right: dockFreeRight() / z, bottom: innerHeight / z }, { margin: FW_MARGIN / z, minWidth: this.o.min.width, minHeight: this.o.min.height });
    for (const k of Object.keys(f)) w.style[k] = f[k] + 'px';
  }

  size(left, top, width, height) {
    Object.assign(this.el().style, { maxWidth: '', maxHeight: '', left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });
    this.clamp();
  }

  listFrom(g) {
    const S = this.s;
    if (g.listW && typeof g.listW === 'object') for (const k of Object.keys(S.listW)) if (Number.isFinite(g.listW[k])) S.listW[k] = Math.max(this.o.listMin, g.listW[k]);
    S.listHidden = g.listHidden === true;
  }

  atLastPlace() {
    const g = this.load(), first = this.o.first, z = uiZoom(), iw = dockFreeRight() / z, ih = innerHeight / z, n = v => Number.isFinite(v);
    this.listFrom(g);
    const width = n(g.width) ? g.width : Math.min(first.width, iw - 16), height = n(g.height) ? g.height : Math.min(first.height, ih - 16);
    const left = n(first.left) ? first.left : (iw - width) / 2, top = n(first.top) ? first.top : (ih - height) / 2;
    this.size(n(g.left) ? g.left : left, n(g.top) ? g.top : top, width, height);
  }

  // On top, open already or not. Shut, it opens where the DM left it, or where `place()` puts it; `aside` says that
  // place is beside another window. Back after grid calibration it keeps the order it stood in.
  show(aside, place) {
    const w = this.el(), S = this.s;
    if (S.cal) return false;
    if (!S.back) fwFront(w);
    if (this.isOpen()) return true;
    S.aside = !!aside;
    S.asideListHidden = true;
    w.hidden = false;
    if (place) place(); else this.atLastPlace();
    motionShow(w, 'window', { from: document.getElementById(this.o.rail) });
    return true;
  }

  hide() {
    const w = this.el();
    uiFieldSettle(w);
    // A size still settling is kept, under the place it was made in.
    if (this.s.saveSoon) this.saveNow();
    this.s.aside = false;
    motionHide(w, 'window', { from: document.getElementById(this.o.rail), glow: true, done: () => { w.hidden = true; } });
  }

  saveNow() {
    clearTimeout(this.s.saveSoon);
    this.s.saveSoon = 0;
    this.save();
  }

  // Grid calibration needs the map to itself; the window comes back after unless the DM shut it meanwhile.
  holdForCalibration(on) {
    const S = this.s;
    if (on) { S.back = this.isOpen(); if (S.back) this.o.setOpen(false); S.cal = true; return; }
    S.cal = false;
    if (S.back) this.o.setOpen(true);
    S.back = false;
  }

  // The page keeps its width: hiding the list takes the list's width off the window, showing it gives it back.
  toggleList(mode, listShown) {
    const w = this.el(), lw = this.listWidth(mode === 'narrow' ? 'medium' : mode) + 1;
    if (this.s.aside) this.s.asideListHidden = listShown; else this.s.listHidden = listShown;
    w.style.maxWidth = '';
    w.style.width = Math.max(this.o.min.width, w.offsetWidth + (listShown ? -lw : lw)) + 'px';
    this.clamp();
    this.save();
  }

  // ─── History ───────────────────────────────────────────────────────────────

  buttons() {
    uiDisable(this.$('back'), this.s.hi <= 0 && 'Nothing to go back to');
    uiDisable(this.$('fwd'), this.s.hi >= this.s.hist.length - 1 && 'Nothing to go forward to');
  }

  record(key) {
    const S = this.s;
    if (S.nav || S.hist[S.hi] === key) return;
    S.hist = S.hist.slice(0, S.hi + 1).concat(key).slice(-60);
    S.hi = S.hist.length - 1;
    this.buttons();
  }

  forget(key) {
    const S = this.s, at = S.hist.indexOf(key);
    if (at < 0) return;
    S.hist = S.hist.filter(k => k !== key);
    S.hi = Math.min(S.hist.length - 1, Math.max(0, S.hi - (at <= S.hi ? 1 : 0)));
    this.buttons();
  }

  // A step over a page that is gone, or back onto the one shown once what lay between is gone, drops it and goes on.
  step(d) {
    const S = this.s, shown = S.hist[S.hi];
    S.nav = true;
    try {
      for (let key = S.hist[S.hi + d]; key !== undefined; key = S.hist[S.hi + d]) {
        if (key !== shown && S.go(key)) { S.hi += d; break; }
        S.hist.splice(S.hi + d, 1);
        if (d < 0) S.hi--;
      }
    } finally { S.nav = false; }
    this.buttons();
  }

  // ─── Crumbs ────────────────────────────────────────────────────────────────

  // `path` is [{ name, key, go }] down to what is shown; one with `go` opens its key at a press. The middle folds into
  // "…" when the box is too narrow, by the widths the crumbs have drawn whole.
  crumbs(path) {
    const box = this.$('crumbs'), sig = path.map(c => c.key + '\u0001' + c.name).join('\u0002') + '|' + box.clientWidth;
    if (sig === this.s.crumbs && box.childNodes.length) return;
    this.s.crumbs = sig;
    this._crumbsDraw(box, path, 0);
    if (path.length < 3) return;
    const widths = [...box.querySelectorAll('.ui-crumb')].map(c => c.scrollWidth);
    box.insertAdjacentHTML('beforeend', uiChevHtml({ side: true }) + uiCrumbHtml({ kind: 'more', label: '…', press: {} }));
    const ell = box.lastChild, gap = parseFloat(getComputedStyle(box).columnGap) || 0;
    this._crumbsDraw(box, path, _fwCrumbFold(widths, box.clientWidth, ell.previousSibling.offsetWidth + 2 * gap, ell.offsetWidth));
  }

  _crumbsDraw(box, path, folded) {
    const shown = path.filter((c, i) => !(i > 1 && i <= folded)), last = path[path.length - 1];
    box.innerHTML = uiCrumbsInner(shown.map((c, i) => (i === 1 && folded ? { kind: 'more', label: '…', title: t('More'), press: {} }
      : { kind: c === last ? 'last' : '', label: c.name, press: c.go && c !== last ? { 'data-go': c.key } : undefined })));
    for (const b of box.querySelectorAll('[data-go]')) b.addEventListener('click', () => this.s.go(b.dataset.go));
    const more = box.querySelector('.more');
    if (more) more.addEventListener('click', () => uiMenuOpen(() => box.querySelector('.more'), path.slice(1, folded + 1).filter(x => x.go)
      .map(x => ({ label: x.name, raw: true, run: () => this.s.go(x.key) })), { gap: 2 }));
  }

  // Alt+Left and Alt+Right are Back and Forward from anywhere in the window. Caught on the way down, since a list folds
  // on the arrows and a note's fields stop every key they get. In a Mac's text they move by a word.
  keys(e) {
    const d = !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ? 0 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const field = uiTyping(e.target) && e.target;
    if (!d || (field && /^Mac/i.test(navigator.platform))) return;
    e.preventDefault();
    e.stopPropagation();
    // What is being typed is kept first, as a press on the button keeps it, and the keys stay in the window.
    if (field) { field.blur(); this.focus(); }
    this.step(d);
  }

  focus() { uiWinFocus(this.el()); }

  // ─── Wiring ────────────────────────────────────────────────────────────────

  drag(e) {
    const w = this.el();
    fwDrag(w, e, (left, top) => { Object.assign(w.style, { maxWidth: '', maxHeight: '', left: left + 'px', top: top + 'px' }); this.clamp(); }, () => this.save());
  }

  edge(e, redraw) {
    const w = this.el(), z = uiZoom(), mode = this.s.mode, w0 = this.listWidth(mode);
    fwEdge(e.currentTarget, e, dx => {
      this.s.listW[mode] = Math.max(this.o.listMin, Math.min(w.offsetWidth - this.o.pageMin, w0 + dx / z));
      redraw();
    }, () => this.save());
  }

  // By its corner; the size follows the pointer as far as the app's edges, and the observer (init) lays the rest out.
  resize(e) {
    const w = this.el(), z = uiZoom(), w0 = w.offsetWidth, h0 = w.offsetHeight, min = this.o.min;
    fwEdge(e.currentTarget, e, (dx, dy) => {
      w.style.width = Math.max(min.width, Math.round(w0 + dx / z)) + 'px';
      w.style.height = Math.max(min.height, Math.round(h0 + dy / z)) + 'px';
    }, () => this.keepSize());
  }

  // What the drag asked for past an edge is cut to what is drawn.
  keepSize() {
    const w = this.el();
    w.style.width = w.offsetWidth + 'px';
    w.style.height = w.offsetHeight + 'px';
    this.clamp();
  }

  // The shell's markup around the parts the window's module puts in its slots, as uiWinHtml makes a window's inside.
  html(tools, top, side, page) {
    const p = this.o.p, icon = (a, i, title, off) => uiButtonHtml({ kind: 'icon', icon: i, title, disabled: off, attrs: { id: p + a } });
    return uiHeadHtml({ id: p + '-head', html: icon('-list-btn', 'sidebar') + icon('-back', 'back', 'Back (Alt+Left)', 'Nothing to go back to') +
      icon('-fwd', 'next', 'Forward (Alt+Right)', 'Nothing to go forward to') + uiCrumbsHtml([], { id: p + '-crumbs' }) + tools +
      uiButtonHtml({ kind: 'icon', icon: 'x', title: 'Close (Esc)', attrs: { 'data-a': 'close' } }) }) + top +
      '<div class="ui-win-row">' + uiSideHtml(Object.assign({ id: p + '-list', edge: { id: p + '-edge', attrs: { title: 'Drag to resize' } } }, side)) + page + '</div>' +
      uiEdgeHtml({ kind: 'in corner', attrs: { title: 'Drag to resize' } });
  }

  // `go(key)` shows a history entry and answers whether it still exists; `redraw()` lays the widths out again and
  // answers whether they changed, `render()` draws the list again.
  init(go, redraw, render) {
    const w = this.el();
    this.s.go = go;
    Object.assign(w.style, { minWidth: this.o.min.width + 'px', minHeight: this.o.min.height + 'px' });
    w.addEventListener('mousedown', () => fwFront(w), true);
    w.addEventListener('mousedown', e => {
      if (e.target.closest('#' + this.o.p + '-head')) this.drag(e);
    });
    w.addEventListener('keydown', e => this.keys(e), true);
    this.$('edge').addEventListener('mousedown', e => this.edge(e, redraw));
    w.querySelector(':scope > .ui-edge').addEventListener('mousedown', e => this.resize(e));
    this.$('back').addEventListener('click', () => this.step(-1));
    this.$('fwd').addEventListener('click', () => this.step(1));
    window.addEventListener('resize', () => { if (this.isOpen()) this.clamp(); });
    // A drag of the corner writes the size; it is kept inside, the width class follows, and the size is saved once it settles.
    new ResizeObserver(() => {
      if (!this.isOpen()) return;
      this.keepSize();
      if (redraw()) render();
      clearTimeout(this.s.saveSoon);
      this.s.saveSoon = setTimeout(() => this.saveNow(), 300);
    }).observe(w);
  }
}
