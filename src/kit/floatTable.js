'use strict';
// floatTable.js — `kit.float` for a window that is a table typed in (cellTable.js), beside it a list put away by its button, and under it a
// bar (pickedBar.js). Its header holds the list's button, the name of what is open, a field, the screen's buttons and the close.
//
// ⚠ The columns decide how wide it is, and the list its own width: nothing in the rows adds to either. The header's own width is the floor,
// and the last column takes what the header leaves over. At the widest the app has room for, the header gives way instead.

const _tabledPx = (w, key, v) => w.style.setProperty('--cells-' + key, v + 'px');

// ── Its widths and its place ──
function _tabledSizes(o, win, isOpen) {
  const T = o.table, px = _tabledPx, n = Number.isFinite;
  let stood = 0;   // how wide it was when it was last put in its place
  // A column fitWidth shrank on a narrower window goes back to its saved or its own width first.
  function widths(w) {
    const kept = o.widths.read();
    for (const c of T.cols) if (kept[c.key]) px(w, c.key, kept[c.key]); else w.style.removeProperty('--cells-' + c.key);
    if (kept.listH) px(w, 'listH', kept.listH);
  }
  // How far, in screen px, the columns run past the widest the window may be. ⚠ Its width is capped and its header gives way,
  // so a button that comes into the header never takes the window over the rail.
  function over(w) {
    w.style.maxWidth = (dockFreeRight() - 2 * FW_MARGIN) / uiZoom() + 'px';
    return w.querySelector('.tabled-main').getBoundingClientRect().right - w.getBoundingClientRect().right;
  }
  // Widths saved on a wider window give way without touching what is saved.
  function fitWidth(w) {
    const z = uiZoom(), heads = w.querySelectorAll('.cells-head > .ui-cell');
    for (const key of o.gives) {
      const past = over(w), i = T.cols.findIndex(c => c.key === key);
      if (past <= 0) return;
      px(w, key, Math.max(T.cols[i].least, Math.floor(heads[i].getBoundingClientRect().width / z - past / z)));
    }
  }
  // The rows grow down to the window's bottom edge from wherever it stands; a taller saved height scrolls in it.
  function fitRows(w) {
    const z = uiZoom(), list = document.getElementById(T.name), lr = list.getBoundingClientRect(), room = (innerHeight - FW_MARGIN - lr.top - (w.getBoundingClientRect().bottom - lr.bottom)) / z;
    list.style.maxHeight = Math.max(0, Math.floor(room)) + 'px';
    return room;
  }
  // Held 8px inside the app and left of the rail; downwards the header, the titles and one row stay in view, and the rows give up the rest.
  function clamp(w, left, top) {
    const z = uiZoom(), list = document.getElementById(T.name), r = w.getBoundingClientRect(), lr = list.getBoundingClientRect();
    const row = list.firstElementChild ? list.firstElementChild.getBoundingClientRect().height : 40 * z;
    fwHold(w, left, top, lr.top - r.top + row + r.bottom - lr.bottom);
    fitRows(w);
    stood = w.offsetWidth;
  }
  const stay = w => clamp(w, parseFloat(w.style.left), parseFloat(w.style.top));
  function place() {
    const w = win(), z = uiZoom(), at = o.place.read();
    widths(w);
    fitWidth(w);
    const width = w.getBoundingClientRect().width / z;
    clamp(w, n(at.left) ? at.left : dockFreeRight() / z - width - FW_MARGIN / z, n(at.top) ? at.top : 64 / z);
  }
  // A button or a name that widens the header widens the window. ⚠ Never while the mouse is down: a field left can bring a button in
  // mid-press, and the window would move from under the click.
  function fitHead() {
    const w = win();
    if (!isOpen() || w.offsetWidth === stood) return;
    if (_uiPressed) uiAfterPress(fitHead); else place();
  }
  // The window after the list changed width: the columns give way only when they must and take their own widths back with the room,
  // or it would open wider after a restart and off its place.
  function refit() { const w = win(); widths(w); fitWidth(w); stay(w); }
  // A wider column never takes the table past the rail: a right edge that would pass it pins there and the table moves left, and at
  // the window's width less both margins the column stops. Answers the width written.
  function setCol(w, key, want) {
    const z = uiZoom(), least = T.cols.find(c => c.key === key).least;
    let width = Math.round(Math.max(least, want));
    px(w, key, width);
    const past = over(w);
    if (past > 0) px(w, key, width = Math.max(least, Math.floor(width - past / z)));
    stay(w);
    return width;
  }
  return { widths, over, fitRows, clamp, place, fitHead, refit, setCol };
}

// o: names { win, head, listBtn, title, close, list, edge, foot }; rail, the name of the button it opens out of; table, a kit.cellTable; gives, its columns' keys in the
// order they give way on a narrow window; head() { title, find, tools }; list(), the parts of the list's side; foot(), pickedBar.js's facts; acts of
// all three; draw() draws it all as it opens; listMin; words, the list's button while it is hidden and while it is shown; place { read(), write(set) }
// of { left, top, listW, listHidden }; widths { read(), write(set) } of the columns by their keys and `listH`, the rows' height; setOpen(on)
// for its close; esc() one step back; press({ code, ctrl, shift }), a key with nothing typed in, answers whether it took it; menu(key, how) a right
// click, `key` null off the rows; off(), a press beside the rows, the bar and a menu; listGone(), the list is put away.
function _floatTable(p, o) {
  const N = o.names, T = o.table, el = id => document.getElementById(id), win = () => el(N.win), rows = () => el(T.name);
  const S = { listW: o.listMin, listHidden: false };
  const isOpen = () => !!win() && motionOpen(win());
  const { widths, over, fitRows, clamp, place, fitHead, refit, setCol } = _tabledSizes(o, win, isOpen);
  // ── The list beside the table ──
  function layList() {
    const side = el(N.list);
    side.hidden = S.listHidden;
    side.style.width = S.listW + 'px';
    win().classList.toggle('listed', !S.listHidden);
  }
  const keepList = () => o.place.write({ listW: S.listW, listHidden: S.listHidden });
  // The table keeps its width: hiding the list takes its width off the window, showing it gives it back.
  function turnList() {
    S.listHidden = !S.listHidden;
    if (S.listHidden) { uiMenuClose(); o.listGone(); }
    layList();
    keepList();
    if (isOpen()) refit();   // before the header is drawn, which would put a window of another width back at its kept place
    drawHead();
  }

  // ── What is dragged ──
  function dragCol(edge, e) {
    const w = win(), key = edge.dataset.col, start = edge.parentElement.getBoundingClientRect().width / uiZoom();
    let width = start;
    fwEdge(edge, e, dx => { width = setCol(w, key, start + dx / uiZoom()); }, () => { o.widths.write({ [key]: width }); place(); });
  }
  // By its right edge, its bottom and its corner. Width goes to the last column, the one with the most to show; height is the rows' own.
  function dragSize(edge, e) {
    const w = win(), z = uiZoom(), dir = edge.dataset.rs, last = T.cols[T.cols.length - 1].key;
    const w0 = w.querySelector('.cells-head > .ui-cell:last-child').getBoundingClientRect().width / z, h0 = rows().getBoundingClientRect().height / z;
    let width = w0, height = h0;
    fwEdge(edge, e, (dx, dy) => {
      if (dir !== 'bottom') width = setCol(w, last, w0 + dx / z);
      if (dir !== 'right') { height = Math.min(Math.floor(fitRows(w)), Math.round(Math.max(40, h0 + dy / z))); _tabledPx(w, 'listH', height); }
    }, () => { o.widths.write({ ...(dir !== 'bottom' && { [last]: width }), ...(dir !== 'right' && { listH: height }) }); place(); });
  }
  function dragList(edge, e) {
    const z = uiZoom(), w0 = S.listW, set = w => { S.listW = Math.round(Math.max(o.listMin, w)); layList(); refit(); };
    fwEdge(edge, e, dx => {
      set(w0 + dx / z);
      // The table gives way first (fitWidth), as far as its columns go; the list stops there.
      const past = over(win());
      if (past > 0) set(Math.floor(S.listW - past / z));
    }, keepList);
  }

  // ── What is drawn ──
  function drawHead() {
    const s = o.head();
    _kitDraw(el(N.head), [kit.press({ kind: 'icon', name: N.listBtn, icon: 'sidebar', title: _kt(o.words[S.listHidden ? 0 : 1]), on: !S.listHidden, act: '_list' }),
      _kn(`<span class="tabled-name">${uiTitleHtml({ id: N.title, label: s.title, attrs: { 'data-no-i18n': true } })}${_kh(s.find)}</span>`), s.tools,
      kit.press({ kind: 'icon', name: N.close, icon: 'x', title: 'Close (Esc)', act: '_shut' })]);
    fitHead();
  }
  const drawList = () => _kitDraw(el(N.list), [o.list(), _kn(uiEdgeHtml({ id: N.edge, attrs: { title: 'Drag to resize' } }))]);
  const drawFoot = () => _pickedBar(el(N.foot), o.foot());

  const html = () => {
    const side = s => uiEdgeHtml({ kind: ['in', s], attrs: { 'data-rs': s } });
    return uiWinHtml({ id: N.win, kind: 'free', cls: 'tabled', attrs: { hidden: true }, html: _uiPart('ui-side', { id: N.list, html: '' }, 'div')
      + '<div class="tabled-main">' + uiHeadHtml({ id: N.head, cls: 'tabled-head', attrs: { 'data-drag': true }, html: '' })
      + T.html() + uiBarHtml({ id: N.foot, kind: 'foot', cls: 'tabled-foot', html: '' }) + side('right') + side('bottom') + side('corner') + '</div>' });
  };

  function make() {
    const w = _kitHost(html()), at = o.place.read(), main = w.querySelector('.tabled-main'), wide = T.cols.map(c => `var(--cells-${c.key}, ${c.width}px)`), acts = { ...o.acts, _shut: () => o.setOpen(false), _list: turnList };
    if (Number.isFinite(at.listW)) S.listW = Math.max(o.listMin, Math.round(at.listW));
    S.listHidden = at.listHidden === true;
    layList();
    main.style.setProperty('--cells-cols', wide.slice(0, -1).join(' '));
    main.style.setProperty('--cells-min', wide.join(' + '));
    T.ready(w);
    widths(w);
    for (const id of [N.head, N.list, N.foot]) _kitScreen(el(id), { acts });
    drawHead(); drawList(); drawFoot();
    // A button of the bar under the table acts on the row and lets the keys go, or Enter would press it again.
    el(N.foot).addEventListener('click', e => { if (e.target.closest('button') && el(N.foot).contains(document.activeElement)) w.focus({ preventScroll: true }); });
    window.addEventListener('resize', () => { if (isOpen()) place(); });
    fwEscape(w, o.esc);
    fwKeepKeys(w);
    // The map's own handlers listen on the document; nothing typed or pressed here is theirs.
    w.addEventListener('keydown', e => {
      e.stopPropagation();
      if (!uiTyping(e.target) && o.press({ code: e.code, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey })) e.preventDefault();
    });
    w.addEventListener('mousedown', () => fwFront(w), true);
    w.addEventListener('mousedown', e => {
      e.stopPropagation();
      const col = e.target.closest('.ui-edge[data-col]'), size = e.target.closest('.ui-edge[data-rs]'), list = e.target.closest('#' + CSS.escape(N.edge));
      if (list) dragList(list, e);
      else if (col) dragCol(col, e);
      else if (size) dragSize(size, e);
      else {
        if (e.target.closest('[data-drag]')) fwDrag(w, e, (left, top) => clamp(w, left, top), () => o.place.write({ left: parseFloat(w.style.left), top: parseFloat(w.style.top) }));
        // A press on anything but a field or a button puts the keys in the table.
        if (!e.target.closest('input, button, .editing')) w.focus({ preventScroll: true });
      }
    });
    w.addEventListener('contextmenu', e => {
      if (e.target.closest('.tabled-head, .editing')) return;
      e.preventDefault();
      const row = e.target.closest('.cells-row');
      o.menu(row ? row.dataset.id : null, { x: e.clientX, y: e.clientY });
    });
    document.addEventListener('mousedown', e => {
      if (!(rows().contains(e.target) && e.target.closest('.cells-row')) && !e.target.closest('#' + CSS.escape(N.foot) + ', .ui-menu-pop')) o.off();
    }, true);
    // A column's width or the window's changes the room the picked row's actions have.
    new ResizeObserver(() => _pickedFit(el(N.foot))).observe(el(N.foot));
  }

  return Object.freeze({
    // On the page, shut, once.
    make() { if (!win()) make(); },
    isOpen,
    open() {
      const w = win();
      fwFront(w);
      motionShow(w, 'window', { from: el(o.rail), reveal: () => { w.hidden = false; o.draw(); place(); } });
    },
    shut() {
      const w = win();
      motionHide(w, 'window', { from: el(o.rail), glow: true, done: () => { w.hidden = true; } });
      // It stays on screen until its exit ends, and a key pressed meanwhile is the map's.
      uiFieldSettle(w);
      if (w.contains(document.activeElement)) document.activeElement.blur();
      libPicksDrop(w);
      uiMenuClose();
    },
    head: drawHead, list: drawList, foot: drawFoot,
    listHidden: () => S.listHidden,
    turnList,
  });
}
