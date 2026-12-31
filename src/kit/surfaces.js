'use strict';
// surfaces.js — what comes up over the page and goes: a menu, a window over a veil, a pop-out beside a pane, a toast, a question. A
// screen says what stands on one and what its presses do; where it stands, how it moves and what closes it is here. Each maker answers
// { open(from), shut(), draw(), isOpen() }; `from` is a control's sealed place (an act's `how.from`), a name, a box or a point.

const _kitHost = html => { const el = _uiNode(html); document.body.appendChild(el); return el; };
const _kitScreen = (root, o) => { root.dataset.view = ''; _kitHear(root, o.acts || {}); };
// How the page stands to what it is drawn at: where it is, `--ui-zoom` counted.
Object.assign(kit, {
  // Rows: { label, own, id, key, icon, hint, danger, on, off, run(from), checked() }, { head }, { sep }; `sub()` answers more rows. o: { side, gap, align,
  // k: what it is, so asked for again it shuts; by: the place of the button it was asked from, when it opens elsewhere; typing, keepsFocus, wide: its
  // rows carry a second line, asWide: as the button it opens from }. Answers { set(rows) }, or null when it only shut one.
  menu(rows, from, o) {
    const plain = list => list.map(r => ({ ...r, raw: r.raw || r.own, icon: r.icon instanceof _KitPart ? r.icon.html : r.icon, sub: typeof r.sub === 'function' ? () => plain(r.sub()) : r.sub,
      run: r.run && (() => r.run(from)) }));
    const m = uiMenuOpen(_kitFrom(from), plain(rows), o && { ...o, ...(o.wide && { cls: 'wide' }), ...(o.by && { owner: _kitFrom(o.by) }) });
    if (m && o && o.asWide) m.el.style.width = _kitEl(from).offsetWidth + 'px';
    return m && Object.freeze({ set: next => m.set(plain(next)) });
  },
  // The menu of a page being edited: close under what it was asked from, and Enter shuts it.
  editMenu: (rows, from) => kit.menu(rows, from, { gap: 4, enter: true }),
  menuShut: () => uiMenuClose(),
  // Every menu and pop-out at once; and what another page of the app said of its own (kit/frame.js farMenu).
  surfacesShut: () => uiSurfacesClose(),
  farMenuHeard: msg => uiMenuHeard(msg),

  // A window over a veil. `size`: 's', 'm', 'l', or 'find', a search near the top. show() answers { title | head, noClose, body, blocks, aside, foot: [press
  // options], under }, `under` a part between body and foot, `aside` one at the foot's left. esc() is one step back, its close without one; out() a
  // press beside it or on its close; `whole`, `again(key)` as uiVeilOpen's. shut(done). `level`: what it stands over (windows.css), the other windows' own without one.
  // `question`: it asks, its buttons in the body's own padding; `grows`: it comes from its middle, as a question does. `waits`: it is up while work goes on, and
  // neither Esc nor a press beside it does anything. `besideRail`: the dock's rail stays uncovered. drop(files): files dropped anywhere while it is up. `made`: it stands ready from the start.
  window(name, o) {
    let win = null, from = null;
    const build = () => {
      const over = _kitHost(uiOverHtml({ id: name + '-over', cls: 'at-' + (o.level || 'window'), win: { id: name, kind: 'w-' + o.size, attrs: { role: o.role, 'aria-modal': o.role ? 'true' : null } } }));
      win = over.querySelector('.ui-win');
      _kitScreen(win, { acts: { ...o.acts, _shut: () => (o.out ? o.out() : at.back()) } });
      if (o.drop) _kitVeilDrop(over, o.drop);
    };
    const at = {
      isOpen: () => !!win && motionOpen(win),
      back: () => (o.waits ? undefined : o.esc ? o.esc() : at.shut()),
      draw() {
        if (!win) return;
        const s = o.show(), foot = s.foot && _uiFootOrder(s.foot.filter(Boolean));
        _kitDraw(win, _kn((s.head ? _kh(s.head) : s.title === undefined ? '' : uiHeadHtml({ title: { label: undefined, html: _kh(s.title), id: s.titleName }, end: s.end && _kh(s.end), close: !s.noClose && { attrs: _ka({ act: '_shut', name: s.closeName }) } }))
          + (s.body === undefined ? '' : uiBodyHtml({ kind: s.blocks && 'blocks', id: s.bodyName, html: _kh(s.body) })) + _kh(s.under)
          + (foot && (foot.length || s.aside) ? `<div class="ui-wfoot${o.question ? ' dialog' : ''}">${_kh(s.aside)}${foot.map(b => _kh(kit.press(b))).join('')}</div>` : '')));
      },
      open(where, how) {
        if (!win) build();
        if (o.besideRail) win.parentNode.style.right = innerWidth - dockFreeRight() + 'px';
        at.draw();
        from = where;
        uiVeilOpen(win, at.back, { kind: o.waits ? 'toast' : o.question || o.grows ? 'dialog' : 'window', from: _kitFromNow(from), out: o.out, whole: o.whole, again: o.again && (e => o.again(e.key, e)), ...how });
        if (o.opened) o.opened();
      },
      shut(done, into) { if (win) uiVeilShut(win, { done, into: into && _kitFromNow(into) }); if (o.shut) o.shut(); },
    };
    if (o.made) { build(); at.draw(); }
    return Object.freeze(at);
  },

  // A pop-out beside the dock, level with the row it opens from; opened from the same place again it shuts. show() answers { title, body, foot, note }, `note` the words before the foot's buttons.
  // `over`: { side, gap, align } hangs it from the button it opens from instead, over a window; `onMap`: the same from what stands on the map under
  // the name `of`, `gap` in the interface's own px. Without a title it has no head.
  popout(name, o) {
    let pop = null;
    const at = {
      isOpen: () => !!pop && motionOpen(pop),
      draw() {
        if (!pop) return;
        const s = o.show();
        _kitDraw(pop, _kn((s.title === undefined ? '' : uiHeadHtml({ title: { html: _kh(s.title) }, close: { attrs: _ka({ act: '_shut', name: s.closeName }), title: 'Close (Esc)' } })) + _kh(s.body)
          + (s.foot ? `<div class="ui-wfoot">${s.note === undefined ? '' : uiNoteHtml({ kind: 'line', html: _kh(s.note) })}${_uiFootOrder(s.foot).map(b => _kh(kit.press(b))).join('')}</div>` : '')));
      },
      open(from) {
        if (!pop) { pop = _kitHost(uiPopHtml({ id: name, kind: o.wide && 'wide', cls: o.over ? 'over-win' : o.onMap ? 'over-map' : 'dk-pop', html: '' })); _kitScreen(pop, { acts: { ...o.acts, _shut: at.shut } }); }
        const again = motionOpen(pop), by = _kitEl(from), kind = o.over || o.onMap ? 'popup' : 'pane';
        if (o.over || o.onMap) at.shut(); else kit.popoutsShut();
        if (again) return;
        at.draw();
        motionShow(pop, kind, { from: by, reveal: () => { pop.hidden = false; if (o.over) placeSurface(pop, by, o.over); else if (o.onMap) placeSurface(pop, _kitEl(o.onMap.of), { ...o.onMap, gap: o.onMap.gap * uiZoom() }); else _kitBesideDock(pop, by.closest('.dk-r, .dk-blk') || by); } });
        uiSurfaceOpen(pop, { owner: () => _kitEl(from), wheel: false, onClose: () => { motionHide(pop, kind, { from: by, done: () => { pop.hidden = true; } }); if (o.shut) o.shut(); } });
        if (o.opened) o.opened();
      },
      shut() { if (pop) uiSurfaceClose(pop); },
    };
    return Object.freeze(at);
  },
  popoutsShut() { document.querySelectorAll('.dk-pop').forEach(p => uiSurfaceClose(p)); },
});

const _kitFromNow = x => { const f = _kitFrom(x); return typeof f === 'function' ? f() : f; };
// Over the veil a file dropped anywhere is the window's, and the map takes none of it: the zone in the window lights meanwhile.
function _kitVeilDrop(over, drop) {
  const held = on => { const zone = over.querySelector('.ui-dropzone'); if (zone) zone.classList.toggle('on', on); };
  over.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); held([...e.dataTransfer.types].includes('Files')); });
  over.addEventListener('dragleave', e => { if (!over.contains(e.relatedTarget)) held(false); });
  over.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); held(false); drop([...e.dataTransfer.files]); });
}
// Its right edge 8px off the dock, its top level with `row`, kept inside the window and scrolling when taller than it.
function _kitBesideDock(el, row) {
  const dock = document.querySelector('.ui-dock');
  if (dock && row) placeSurface(el, () => ({ x: dock.getBoundingClientRect().left - 8, y: row.getBoundingClientRect().top }), { side: 'left' });
}
