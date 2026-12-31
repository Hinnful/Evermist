'use strict';
// floatPair.js — `kit.float` for a window that is a list put away by its button and, beside it, a page that stays and is typed in. The screen draws both and the header is the window's own: the list's button, Back and Forward, the way to what is shown
// and the close. How it is moved, sized, opened and kept is freeWindow.js's, as every `kit.float`'s (float.js) is.
//
// ⚠ A press on a blank part of it leaves the keys with the map: the window has no tabindex, and only its fields and its list take them.

class _KitPair extends FreeWindow {
  constructor(o, keep, head) { super(o); this.keep = keep; this.head = head; }
  buttons() { this.head(); }
  load() { return this.keep.read(); }
  save() {
    const st = this.el().style, now = { listW: this.s.listW, listHidden: this.s.listHidden };
    for (const k of ['left', 'top', 'width', 'height']) now[k] = parseFloat(st[k]);
    this.keep.write(now);
  }
}

// `p` begins the names of the header's parts and the edge's. o: list() and page(), the parts of each, acts of both; names { win, list, listBtn, page, close }, the names of those on the page;
// rail, the button it opens out of; min, first, listW, listMin, pageMin as FreeWindow's; keep: { read(), write(place) }, `place` { left, top, width,
// height, listW, listHidden }, a side not known yet NaN; words: the list's button while it is hidden and while it is shown.
// setOpen(on) opens and shuts it while the grid is fitted, shut() is the way out
// by its close and Esc; go(key) shows a step of Back and Forward or a step of the way and answers whether it still is; laid() after a new size.
function _floatPair(p, o) {
  const N = o.names, el = id => document.getElementById(id);
  const win = new _KitPair({ p, id: N.win, rail: o.rail, setOpen: o.setOpen, min: o.min, first: o.first, listW: { wide: o.listW }, listMin: o.listMin, pageMin: o.pageMin }, o.keep, () => head());
  let list = null, page = null;

  function head() {
    const { hist, hi } = win.s, hidden = win.listHidden(), icon = (name, i, title, more) => kit.press({ kind: 'icon', name, icon: i, title, ...more });
    _kitDraw(el(p + '-head'), [
      icon(N.listBtn, 'sidebar', _kt(o.words[hidden ? 0 : 1]), { on: !hidden, act: '_list' }),
      icon(p + '-back', 'back', 'Back (Alt+Left)', { disabled: hi <= 0 && 'Nothing to go back to' }),
      icon(p + '-fwd', 'next', 'Forward (Alt+Right)', { disabled: hi >= hist.length - 1 && 'Nothing to go forward to' }),
      _kn(uiCrumbsHtml([], { id: p + '-crumbs', attrs: { 'data-own': true } })),
      kit.press({ kind: 'icon', name: N.close, icon: 'x', title: 'Close (Esc)', act: '_shut' })]);
  }

  function layOut() {
    el(N.list).style.width = win.listWidth('wide') + 'px';
    el(N.list).hidden = win.listHidden();
    head();
    return true;
  }

  function make() {
    document.body.appendChild(_uiNode(uiWinHtml({ id: N.win, kind: 'free', attrs: { hidden: true, tabindex: null },
      html: uiHeadHtml({ id: p + '-head', html: '' }) + `<div class="ui-win-row pair">${_uiPart('ui-side', { id: N.list, html: '' }, 'div')}${uiBodyHtml({ kind: 'blocks', cls: 'pair-page', id: N.page, html: '' })}</div>`
        + uiEdgeHtml({ kind: 'in corner', attrs: { title: 'Drag to resize' } }) })));
    const w = win.el();
    _kitScreen(el(p + '-head'), { acts: { _shut: () => o.shut(), _list: () => { win.toggleList('wide', !win.listHidden()); layOut(); o.laid(); } } });
    head();
    list = kit.view(N.list, { show: () => [o.list(), _kn(uiEdgeHtml({ id: p + '-edge', attrs: { title: 'Drag to resize' } }))], acts: o.acts });
    page = kit.view(N.page, { show: o.page, acts: o.acts });
    // ⚠ Read before the first open: a fact saved with the window shut writes the whole record.
    win.listFrom(win.load());
    win.init(o.go, layOut, o.laid);
    // The map's own handlers listen on the document; nothing pressed or typed in here is theirs.
    w.addEventListener('mousedown', e => e.stopPropagation());
    w.addEventListener('keydown', e => e.stopPropagation());
    fwEscape(w, o.shut);
  }

  return Object.freeze({
    // On the page, shut, once.
    make() { if (!win.el()) make(); },
    isOpen: () => win.isOpen(),
    // Opened, or brought to the front; answers whether it was opened now. `place`: { left, top, width, height } in the window's own px, in
    // place of where it was left; `alone`: the list hidden.
    open(place) {
      const was = win.isOpen();
      if (!win.show(false, place && (() => { win.s.listHidden = !!place.alone; win.size(place.left, place.top, place.width, place.height); })) || was) return false;
      layOut();
      return true;
    },
    // Shut, its list's picks dropped. The keys left inside it go: its own keydown would keep them from the map.
    shut() {
      libPicksDrop(win.el());
      linkCardHide();
      win.hide();
      if (win.el().contains(document.activeElement)) document.activeElement.blur();
    },
    hold: on => win.holdForCalibration(on),
    drawList: () => list.draw(), drawPage: () => page.draw(),
    // What is shown: its step for Back, and the way down to it, [{ key, name, go: it can be pressed }].
    shown(key, path) { win.record(key); head(); win.crumbs(path); },
    save: () => win.save(),
    // From its least height as tall as its page needs, over the bars at the bottom.
    fit() {
      const st = win.el().style, body = el(N.page), z = uiZoom(), least = o.min.height;
      st.height = Math.min(Math.max(least, (placeFloor() - FW_MARGIN) / z - parseFloat(st.top)), least + Math.max(0, body.scrollHeight - body.clientHeight)) + 'px';
      win.clamp();
      win.save();
    },
  });
}
