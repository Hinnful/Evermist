'use strict';
// freeWindow.js — the shell the Bestiary and the Spell Book share: open and shut, the header drag, the corner resize,
// 8px inside the app, the list's toggle and its edge, back and forward, the crumbs, the three widths (wide keeps the
// header's search and the filter row across the window, medium moves the search into the list's top and folds the
// filters, narrow or the list hidden shows the page alone), and which free window is in front. What a window shows is
// its own module's; its ids are `<p>-panel`, `<p>-head` and so on.
//
// A viewing setting under the window's own key. Opened beside another window (`aside`) it keeps that place's size
// through `opts.saveAside`, so the place the DM keeps for the window survives.

const FW_LIST_MIN = 180;
// A page needs 300 beside a list, or its stat boxes scroll sideways.
const FW_PAGE_MIN = 300;

// Of the Bestiary, the Spell Book and the fight table, the one the DM pressed last is in front, as windows are
// anywhere else; back to front. ⚠ ALL BELOW 165, the first-use hints over the fight table.
const _fwOrder = [];
function fwFront(el) {
  const at = _fwOrder.indexOf(el);
  if (at >= 0) _fwOrder.splice(at, 1);
  _fwOrder.push(el);
  _fwOrder.forEach((w, i) => { w.style.zIndex = String(160 - 5 * (_fwOrder.length - 1 - i)); });
}
function fwBack(el) {
  const at = _fwOrder.indexOf(el);
  if (at < 0) return;
  _fwOrder.splice(at, 1);
  _fwOrder.unshift(el);
  _fwOrder.forEach((w, i) => { w.style.zIndex = String(160 - 5 * (_fwOrder.length - 1 - i)); });
}

const FW_SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

// One free window: `opts` is { p, key, rail (the rail button's id), setOpen(on), saveAside(size), wideAt() }.
class FreeWindow {
  constructor(opts) {
    this.o = opts;
    this.s = { listW: { wide: 520, medium: 240 }, listHidden: false, aside: false, asideListHidden: true,
      cal: false, back: false, hist: [], hi: -1, nav: false, go: null, mode: 'wide' };
  }

  $(id) { return document.getElementById(this.o.p + '-' + id); }
  el() { return this.$('panel'); }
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
    const w = this.el(), z = this.zoom(), m = 8 / z, iw = dockFreeRight() / z, ih = innerHeight / z;
    const width = Math.min(w.offsetWidth, iw - 2 * m), height = Math.min(w.offsetHeight, ih - 2 * m);
    const left = Math.max(m, Math.min(iw - width - m, parseFloat(w.style.left) || 0));
    const top = Math.max(m, Math.min(ih - height - m, parseFloat(w.style.top) || 0));
    Object.assign(w.style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px',
      maxWidth: (iw - left - m) + 'px', maxHeight: (ih - top - m) + 'px' });
  }

  size(left, top, width, height) {
    Object.assign(this.el().style, { maxWidth: '', maxHeight: '', left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });
    this.clamp();
  }

  atLastPlace() {
    const g = this.load(), z = this.zoom(), iw = dockFreeRight() / z, ih = innerHeight / z, n = v => Number.isFinite(v);
    if (g.listW && typeof g.listW === 'object') for (const k of ['wide', 'medium']) if (n(g.listW[k])) this.s.listW[k] = Math.max(FW_LIST_MIN, g.listW[k]);
    this.s.listHidden = g.listHidden === true;
    const width = n(g.width) ? g.width : Math.min(1100, iw - 16), height = n(g.height) ? g.height : Math.min(720, ih - 16);
    this.size(n(g.left) ? g.left : (iw - width) / 2, n(g.top) ? g.top : (ih - height) / 2, width, height);
  }

  // `place()`, for a window opened beside another, sets its size and place; else it opens where the DM left it, in
  // front, since its rail button was the last thing pressed. Already open, it stays as it is.
  show(aside, place) {
    if (this.s.cal) return false;
    const w = this.el();
    if (this.isOpen()) return true;
    this.s.aside = !!aside;
    this.s.asideListHidden = true;
    w.hidden = false;
    if (aside) place(); else { this.atLastPlace(); fwFront(w); }
    motionShow(w, 'window', { from: document.getElementById(this.o.rail) });
    return true;
  }

  hide() {
    const w = this.el();
    this.s.aside = false;
    motionHide(w, 'window', { from: document.getElementById(this.o.rail), glow: true, done: () => { w.hidden = true; fwBack(w); } });
  }

  // Grid calibration needs the map to itself; the window comes back after unless the DM shut it meanwhile.
  holdForCalibration(on) {
    const S = this.s;
    if (on) { S.back = this.isOpen(); if (S.back) this.o.setOpen(false); S.cal = true; return; }
    const back = S.back;
    S.cal = S.back = false;
    if (back) this.o.setOpen(true);
  }

  // The page keeps its width: hiding the list takes the list's width off the window, showing it gives it back.
  toggleList(mode, listShown) {
    const w = this.el(), lw = this.listWidth(mode === 'narrow' ? 'medium' : mode) + 1;
    if (this.s.aside) this.s.asideListHidden = listShown; else this.s.listHidden = listShown;
    w.style.maxWidth = '';
    w.style.width = Math.max(320, w.offsetWidth + (listShown ? -lw : lw)) + 'px';
    this.clamp();
    this.save();
  }

  // ─── History ───────────────────────────────────────────────────────────────

  buttons() {
    this.$('back').disabled = this.s.hi <= 0;
    this.$('fwd').disabled = this.s.hi >= this.s.hist.length - 1;
  }

  record(key) {
    const S = this.s;
    if (S.nav || S.hist[S.hi] === key) return;
    S.hist = S.hist.slice(0, S.hi + 1).concat(key).slice(-40);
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

  // A step over a page that is gone drops it and goes on.
  step(d) {
    const S = this.s;
    S.nav = true;
    try {
      for (let i = S.hi + d; i >= 0 && i < S.hist.length; i += d) {
        if (S.go(S.hist[i])) { S.hi = i; break; }
      }
    } finally { S.nav = false; }
    this.buttons();
  }

  crumbs(names) {
    const box = this.$('crumbs');
    box.textContent = '';
    names.forEach((n, i) => {
      if (i) { const s = document.createElement('span'); s.className = 'nw-sep'; s.innerHTML = uiIcon('chev', 12, 2); box.appendChild(s); }
      const c = document.createElement('span');
      c.className = 'nw-crumb' + (i === names.length - 1 ? ' last' : '');
      c.textContent = c.title = n;
      c.dataset.noI18n = '';
      box.appendChild(c);
    });
  }

  // ─── Widths ────────────────────────────────────────────────────────────────

  // Answers whether the width class changed, so the table redraws its columns. `paged` while a page shows beside the
  // list, `filtered` lights the folded filters' button.
  widths(paged, filtered) {
    const w = this.el(), width = w.offsetWidth, $ = id => this.$(id);
    const move = (node, parent, before) => { if (node && node.parentNode !== parent) parent.insertBefore(node, before || null); };
    const mode = paged && (this.listHidden() || width - this.listWidth('medium') < FW_PAGE_MIN) ? 'narrow' : width >= this.o.wideAt() ? 'wide' : 'medium';
    const changed = mode !== this.s.mode;
    this.s.mode = mode;
    for (const m of ['wide', 'medium', 'narrow']) w.classList.toggle('w-' + m, m === mode);
    const list = $('list'), table = $('table'), wide = mode === 'wide';
    move($('search').closest('label'), wide ? $('hslot') : $('ltop'), wide ? null : $('ltop').firstChild);
    for (const node of [w.querySelector('.bs-filters'), $('queue')]) move(node, wide ? $('top') : list, wide ? null : table);
    list.style.width = paged && mode !== 'narrow' ? this.listWidth(mode) + 'px' : '';
    const btn = $('list-btn'), shown = mode !== 'narrow';
    btn.classList.toggle('on', shown);
    btn.disabled = !paged;
    btn.title = t(shown ? 'Hide the list' : 'Show the list');
    $('fold').classList.toggle('on', filtered);
    // Medium turns the picked rows' actions into lone icons, with no plate at rest.
    for (const b of w.querySelectorAll('.bs-acts .ui-btn')) {
      b.classList.toggle('icon-only', mode === 'medium');
      if (!b.classList.contains('danger')) b.classList.toggle('tertiary', mode === 'medium');
    }
    return changed;
  }

  // The link queue takes at most 30% of the window's height, ended under the last row that fits whole, never through one.
  queueFit() {
    const q = this.$('queue'), cap = this.el().clientHeight * 0.3;
    q.style.maxHeight = '';
    if (q.offsetHeight <= cap) return;
    // A scroll box's bottom padding scrolls with its rows, so the cap ends at the next row's margin, not its padding.
    const cs = getComputedStyle(q), end = parseFloat(cs.borderBottomWidth);
    let fit = 0;
    for (const r of q.children) {
      const bottom = r.offsetTop - q.offsetTop + r.offsetHeight + parseFloat(getComputedStyle(r).marginBottom);
      if (bottom + end > cap && fit) break;
      fit = bottom;
    }
    q.style.maxHeight = fit + end + 'px';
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
      this.s.listW[mode] = Math.max(FW_LIST_MIN, Math.min(w.offsetWidth - 300, w0 + m.clientX / z - x0));
      redraw();
    };
    const up = () => { window.removeEventListener('mousemove', mv); ed.classList.remove('drag'); this.save(); };
    window.addEventListener('mousemove', mv);
    window.addEventListener('mouseup', up, { once: true });
  }

  // The shell's markup around the parts the window's module puts in its slots.
  html(tools, top, list, page) {
    const p = this.o.p;
    return `<div class="ui-whead tools bsw-head" id="${p}-head">
      <button class="ui-btn icon" id="${p}-list-btn">${FW_SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>')}</button>
      <button class="ui-btn icon" id="${p}-back" title="Back (Alt+Left)" disabled>${FW_SVG('<path d="M15 6l-6 6 6 6"/>')}</button>
      <button class="ui-btn icon" id="${p}-fwd" title="Forward (Alt+Right)" disabled>${FW_SVG('<path d="M9 6l6 6-6 6"/>')}</button>
      <div class="nw-crumbs" id="${p}-crumbs"></div>${tools}
      <button class="ui-btn icon" data-a="close" title="Close (Esc)">${FW_SVG('<path d="M6 6l12 12M18 6L6 18"/>')}</button>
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
      if (e.target.closest('#' + this.o.p + '-head') && !e.target.closest('button, input, label, .sm-field')) { e.preventDefault(); this.drag(e); }
    });
    w.addEventListener('keydown', e => {
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); this.step(-1); }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); this.step(1); }
    });
    this.$('edge').addEventListener('mousedown', e => this.edge(e, redraw));
    this.$('back').addEventListener('click', () => this.step(-1));
    this.$('fwd').addEventListener('click', () => this.step(1));
    window.addEventListener('resize', () => { if (this.isOpen()) this.clamp(); });
    // The native corner drag writes the size; it is kept inside, the width class follows, and the size is saved once it settles.
    let saveSoon = 0;
    new ResizeObserver(() => {
      if (!this.isOpen()) return;
      w.style.width = w.offsetWidth + 'px';
      w.style.height = w.offsetHeight + 'px';
      this.clamp();
      if (redraw()) render();
      clearTimeout(saveSoon);
      saveSoon = setTimeout(() => this.save(), 300);
    }).observe(w);
  }
}
