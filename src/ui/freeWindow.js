'use strict';
// freeWindow.js — the shell of every free window with a list beside its page (Notes, the Bestiary, the Spell Book):
// open and shut, the header drag, the corner resize, 8px inside the app, the list's edge, back and forward, the
// crumbs, and which free window, the fight table included, is in front. What a window shows is its own module's; its
// ids are `<p>-panel`, `<p>-head` and so on.
//
// A viewing setting under the window's own key. Opened beside another window (`aside`) it keeps that place's size
// through `opts.saveAside`, so the place the DM keeps for the window survives.

// The one front rule: the window last opened, asked to show something or pressed is on top. Back to front; a shut
// window keeps its place here, and opening it fronts it. ⚠ ALL BELOW 165, the first-use hints over the fight table,
// and over 106, the map's own popups.
const _fwOrder = [];
function fwFront(el) {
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
  zoom() { return typeof cbZoom === 'function' ? cbZoom() : 1; }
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
    const w = this.el(), z = this.zoom();
    const f = placeWindowFit({ left: parseFloat(w.style.left) || 0, top: parseFloat(w.style.top) || 0, width: w.offsetWidth, height: w.offsetHeight },
      { left: 0, top: 0, right: dockFreeRight() / z, bottom: innerHeight / z }, { margin: 8 / z, minWidth: this.o.min.width, minHeight: this.o.min.height });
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
    const g = this.load(), first = this.o.first, z = this.zoom(), iw = dockFreeRight() / z, ih = innerHeight / z, n = v => Number.isFinite(v);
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
    const widths = [...box.querySelectorAll('.nw-crumb')].map(c => c.scrollWidth);
    const sep = this._crumbSep(), ell = this._crumb('…', ' more');
    box.append(sep, ell);
    this._crumbsDraw(box, path, _fwCrumbFold(widths, box.clientWidth, sep.offsetWidth, ell.offsetWidth));
  }

  _crumb(name, cls) {
    const s = document.createElement('span');
    s.className = 'nw-crumb' + cls;
    s.textContent = s.title = name;
    s.dataset.noI18n = '';
    return s;
  }

  _crumbSep() {
    const s = document.createElement('span');
    s.className = 'nw-sep';
    s.innerHTML = uiIcon('chev', 12);
    return s;
  }

  _crumbsDraw(box, path, folded) {
    box.textContent = '';
    path.forEach((c, i) => {
      if (i > 1 && i <= folded) return;
      if (i) box.appendChild(this._crumbSep());
      if (i === 1 && folded) {
        const more = this._crumb('…', ' more');
        more.title = t('More');
        more.addEventListener('click', () => uiMenuOpen(() => box.querySelector('.more'), path.slice(1, folded + 1).filter(x => x.go)
          .map(x => ({ label: x.name, raw: true, run: () => this.s.go(x.key) })), { gap: 2 }));
        box.appendChild(more);
        return;
      }
      const last = i === path.length - 1, el = this._crumb(c.name, last ? ' last' : '');
      if (c.go && !last) { el.dataset.go = c.key; el.addEventListener('click', () => this.s.go(c.key)); }
      box.appendChild(el);
    });
  }

  // Alt+Left and Alt+Right are Back and Forward from anywhere in the window. Caught on the way down, since a list folds
  // on the arrows and a note's fields stop every key they get. In a Mac's text they move by a word.
  keys(e) {
    const d = !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ? 0 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const field = e.target.closest('input, textarea, [contenteditable]:not([contenteditable="false"])');
    if (!d || (field && /^Mac/i.test(navigator.platform))) return;
    e.preventDefault();
    e.stopPropagation();
    // What is being typed is kept first, as a press on the button keeps it, and the keys stay in the window.
    if (field) { field.blur(); this.focus(); }
    this.step(d);
  }

  // Notes takes the focus only here: a press on its blank parts leaves the keys with the map.
  focus() {
    const w = this.el();
    if (!w.hasAttribute('tabindex')) { w.tabIndex = -1; w.addEventListener('blur', () => w.removeAttribute('tabindex'), { once: true }); }
    w.focus();
  }

  // ─── Wiring ────────────────────────────────────────────────────────────────

  drag(e) {
    const w = this.el(), z = this.zoom();
    const sx = e.clientX / z - parseFloat(w.style.left || 0), sy = e.clientY / z - parseFloat(w.style.top || 0);
    const mv = m => { w.style.maxWidth = w.style.maxHeight = ''; w.style.left = (m.clientX / z - sx) + 'px'; w.style.top = (m.clientY / z - sy) + 'px'; this.clamp(); };
    const up = () => { window.removeEventListener('mousemove', mv); this.save(); };
    window.addEventListener('mousemove', mv);
    window.addEventListener('mouseup', up, { once: true });
  }

  edge(e, redraw) {
    e.preventDefault();
    e.stopPropagation();
    const ed = e.currentTarget, w = this.el(), z = this.zoom(), x0 = e.clientX / z, mode = this.s.mode, w0 = this.listWidth(mode);
    ed.classList.add('drag');
    const mv = m => {
      this.s.listW[mode] = Math.max(this.o.listMin, Math.min(w.offsetWidth - this.o.pageMin, w0 + m.clientX / z - x0));
      redraw();
    };
    const up = () => { window.removeEventListener('mousemove', mv); ed.classList.remove('drag'); this.save(); };
    window.addEventListener('mousemove', mv);
    window.addEventListener('mouseup', up, { once: true });
  }

  // The shell's markup around the parts the window's module puts in its slots.
  html(tools, top, list, page) {
    const p = this.o.p;
    return `<div class="ui-whead bsw-head" id="${p}-head">
      <button class="ui-btn icon" id="${p}-list-btn">${uiIcon('sidebar')}</button>
      ${uiButtonHtml({ kind: 'icon', icon: 'back', title: 'Back (Alt+Left)', disabled: 'Nothing to go back to', attrs: { id: p + '-back' } })}
      ${uiButtonHtml({ kind: 'icon', icon: 'next', title: 'Forward (Alt+Right)', disabled: 'Nothing to go forward to', attrs: { id: p + '-fwd' } })}
      <div class="nw-crumbs" id="${p}-crumbs"></div>${tools}
      <button class="ui-btn icon" data-a="close" title="Close (Esc)">${uiIcon('x')}</button>
    </div>${top}
    <div class="bsw-body"><div class="bsw-list" id="${p}-list">${list}<div class="bsw-edge" id="${p}-edge" title="Drag to resize"></div></div>${page}</div>`;
  }

  // `go(key)` shows a history entry and answers whether it still exists; `redraw()` lays the widths out again and
  // answers whether they changed, `render()` draws the list again.
  init(go, redraw, render) {
    const w = this.el();
    this.s.go = go;
    w.addEventListener('mousedown', () => fwFront(w), true);
    w.addEventListener('mousedown', e => {
      if (e.target.closest('#' + this.o.p + '-head') && !e.target.closest('button, input, label, .sm-field, [data-go], .more')) { e.preventDefault(); this.drag(e); }
    });
    w.addEventListener('keydown', e => this.keys(e), true);
    this.$('edge').addEventListener('mousedown', e => this.edge(e, redraw));
    this.$('back').addEventListener('click', () => this.step(-1));
    this.$('fwd').addEventListener('click', () => this.step(1));
    window.addEventListener('resize', () => { if (this.isOpen()) this.clamp(); });
    // The native corner drag writes the size; it is kept inside, the width class follows, and the size is saved once it settles.
    new ResizeObserver(() => {
      if (!this.isOpen()) return;
      w.style.width = w.offsetWidth + 'px';
      w.style.height = w.offsetHeight + 'px';
      this.clamp();
      if (redraw()) render();
      clearTimeout(this.s.saveSoon);
      this.s.saveSoon = setTimeout(() => this.saveNow(), 300);
    }).observe(w);
  }
}
