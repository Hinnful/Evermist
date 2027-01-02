'use strict';
// float.js — `kit.float`: a window over the map with a list and, beside it, the page of what was picked there. Its header holds the
// list's button, Back and Forward, the way to what is shown, the screen's buttons and the close. What it is moved, sized, opened and
// kept by is freeWindow.js's.
//
// Three widths. 'wide': the search stands in the header and the bar over the whole window. 'medium': both move over the list, which
// stands beside the page. 'narrow': the page alone, since the list was put away or there is no room for both.

const _FLOAT_MODES = ['wide', 'medium', 'narrow'];
const _FLOAT_PAGE = 300;   // the page's least width beside a list, in the window's own px: under it its cards scroll sideways

class _KitFloat extends FreeWindow {
  constructor(o, head) { super(o); this.head = head; }
  buttons() { this.head(); }
}

// ── What is being read stays where it is ──
// The scroll, and where on screen the section or the block at the top of the view stands, with those after it in case the other way of drawing
// has no such section. One that starts in the lower half is not the one being read.
function _floatHold(page) {
  const body = page.querySelector('.bs-page-body');
  if (!body) return null;
  const view = body.getBoundingClientRect(), secs = [];
  if (body.scrollTop) {
    for (const sec of body.querySelectorAll('[data-fold], [data-b]')) {
      const r = sec.getBoundingClientRect();
      if (r.bottom > view.top + 1 && (secs.length || r.top < view.top + view.height / 2)) secs.push({ k: sec.dataset.b ? `[data-b="${sec.dataset.b}"]` : `[data-fold="${sec.dataset.fold}"]`, y: r.top });
    }
  }
  return { key: page.dataset.key, mode: page.dataset.mode, top: body.scrollTop, secs };
}

// The same page drawn again keeps its scroll; edit turned on or off adds and drops fields, so the section keeps its place instead.
function _floatKeep(page, held) {
  const body = page.querySelector('.bs-page-body');
  body.scrollTop = held.top;
  if (held.mode === page.dataset.mode) return;
  for (const { k, y } of held.secs) {
    const sec = body.querySelector(k);
    if (!sec) continue;
    const off = () => (sec.getBoundingClientRect().top - y) / uiZoom();
    body.scrollTop += off();
    // Near its end the new page can be too short to scroll that far: blank room under it makes up the rest.
    if (off() > 0.5) { body.style.setProperty('--page-tall', body.scrollHeight + Math.ceil(off()) + 'px'); body.scrollTop += off(); }
    return;
  }
}

// The lines under the bar take at most 30% of the window's height, ended under the last one that fits whole, never through one.
function _floatLinesFit(lines, cap) {
  if (!lines) return;
  lines.style.maxHeight = '';
  if (lines.offsetHeight <= cap) return;
  // A scroll box's bottom padding scrolls with its rows, so the cap ends at the next row's margin, not its padding.
  const end = parseFloat(getComputedStyle(lines).borderBottomWidth);
  let fit = 0;
  for (const r of lines.children) {
    const bottom = r.offsetTop - lines.offsetTop + r.offsetHeight + parseFloat(getComputedStyle(r).marginBottom);
    if (bottom + end > cap && fit) break;
    fit = bottom;
  }
  lines.style.maxHeight = fit + end + 'px';
}

// The header of every one of them: its list's button { name, title, on, disabled }, what stands between (`x`), the close by its name.
const _floatHead = (el, list, x, close) => _kitDraw(el, [kit.press({ kind: 'icon', icon: 'sidebar', act: '_list', ...list }), x,
  kit.press({ kind: 'icon', name: close, icon: 'x', title: 'Close (Esc)', act: '_shut' })]);
// Back and Forward through what was shown, and the way down to what is.
const _floatWay = (p, { hist, hi }) => [
  kit.press({ kind: 'icon', name: p + '-back', icon: 'back', title: 'Back (Alt+Left)', disabled: hi <= 0 && 'Nothing to go back to' }),
  kit.press({ kind: 'icon', name: p + '-fwd', icon: 'next', title: 'Forward (Alt+Right)', disabled: hi >= hist.length - 1 && 'Nothing to go forward to' }),
  _kn(uiCrumbsHtml([], { id: p + '-crumbs', attrs: { 'data-own': true } }))];

const _floatHtml = p => uiWinHtml({ id: p + '-panel', kind: 'free', cls: 'bsw', attrs: { hidden: true },
  html: uiHeadHtml({ id: p + '-head', html: '' }) + _kh(_kbox('bsw-top', '', { id: p + '-top' }))
    + _kh(_kbox('ui-win-row', [_kn(uiSideHtml({ id: p + '-list', html: '' })), _kbox('bsw-page', '', { id: p + '-page', hidden: true })]))
    + uiEdgeHtml({ kind: 'in corner', attrs: { title: 'Drag to resize' } }) });

// The names on the page go by `p`: `<p>-panel` the window, `<p>-page` the page's place, `<p>-list` the list's.
// o: key, what its place is kept by; rail, the name of the button it opens out of; paged() whether a page is shown; wideAt() the width
// 'wide' begins at; saveAside(size), the size it is given beside another window.
// show(mode) answers { path: [names down to what is shown], find: the search, tools: [parts of the header], bar, lines: [parts under the
// bar], filters: lit while the folded filters narrow the list, bare: there is nothing in it yet, table: a kit.table }.
// With list() it is a window of another build (floatPair.js), and with a table of its own of a third (floatTable.js).
kit.float = (p, o) => {
  if (o.table) return _floatTable(p, o);
  if (o.list) return _floatPair(p, o);
  // page() answers { key, editing, part, drawn() once it stands }, or null. acts, of every part but the page's; a medium window's filter
  // button tells `fold`. setOpen(on), what opens and shuts it for the DM; listGone(), the list was put away; go(key) shows a step of
  // Back and Forward and answers whether it still is; esc() one step back; press(key), a key with no field typed in, { code, ctrl,
  // shift }, answers whether it took it.
  const el = id => document.getElementById(p + '-' + id);
  let said = { tools: [] };   // what show() answered last
  const win = new _KitFloat({ p, key: o.key, rail: o.rail, setOpen: o.setOpen, saveAside: o.saveAside }, () => head());

  function head() {
    if (!el('head')) return;
    const mode = win.s.mode, shown = mode !== 'narrow';
    _floatHead(el('head'), { name: p + '-list-btn', title: shown ? 'Hide the list' : 'Show the list', on: shown, disabled: !o.paged() && 'Open a page to hide the list' },
      [_floatWay(p, win.s), mode === 'wide' && said.find && _kbox('bsw-hslot', said.find), said.tools]);
  }

  // Answers whether the width class changed, which draws the window again.
  function layOut() {
    const w = win.el(), width = w.offsetWidth, paged = o.paged(), was = win.s.mode;
    const mode = win.s.mode = paged && (win.listHidden() || width - win.listWidth('medium') < _FLOAT_PAGE) ? 'narrow' : width >= o.wideAt() ? 'wide' : 'medium';
    for (const m of _FLOAT_MODES) w.classList.toggle('w-' + m, m === mode);
    w.classList.toggle('paged', paged);
    el('list').classList.toggle('whole', !paged);
    el('list').style.width = paged && mode !== 'narrow' ? win.listWidth(mode) + 'px' : '';
    kitFitHead(el('page'));
    return mode !== was;
  }

  const edge = _kn(uiEdgeHtml({ id: p + '-edge', attrs: { title: 'Drag to resize' } }));
  function draw() {
    if (!win.isOpen()) return;
    layOut();
    const s = said = o.show(win.s.mode), wide = win.s.mode === 'wide', w = win.el();
    const across = [s.bar, s.lines.length > 0 && _kn(uiBarHtml({ kind: ['head', 'rows'], id: p + '-queue', cls: 'bs-queue', html: _kh(s.lines) }))];
    head();
    win.crumbs(s.path.map(name => ({ name })));
    _kitDraw(el('top'), wide ? across : []);
    const find = win.s.mode === 'medium' && !s.bare && _kbox('ui-side-find', [s.find, kit.press({ kind: 'icon', name: p + '-fold', icon: 'filter', title: 'Filters', on: s.filters, act: 'fold' })]);
    // ⚠ What comes and goes over the table stands in a box that stays: a table moved past it would lose its scroll.
    _kitDraw(el('list'), [_kbox('bsw-over', [find, wide ? [] : across], { 'data-key': 'over' }), s.table.place, edge]);
    _floatLinesFit(el('queue'), w.clientHeight * 0.3);
    s.table.draw();
    // What held the keys can be out of sight now, and Ctrl+Z after a press on Delete is this window's.
    const at = document.activeElement;
    if (at !== w && w.contains(at) && !at.getClientRects().length) w.focus({ preventScroll: true });
  }

  // The page alone drawn again, whole: only when what it shows changes, or typing in it would lose the caret.
  function turn() {
    if (!win.isOpen()) return;
    const page = el('page'), held = _floatHold(page), now = o.page(), key = now ? now.key : '';
    kit.draw(page, now && now.part);
    if (now && now.drawn) now.drawn();
    kitRestoreSync(page);
    page.dataset.key = key;
    page.dataset.mode = now && now.editing ? 'edit' : 'read';
    page.hidden = !key;
    draw();
    if (key && held && held.key === key) _floatKeep(page, held);
  }

  function wire(w) {
    const acts = { ...o.acts, _shut: () => o.setOpen(false), _list: () => {
      const shown = win.s.mode !== 'narrow';
      if (shown) o.listGone();
      win.toggleList(win.s.mode, shown);
      draw();
    } };
    for (const id of ['head', 'top', 'list']) _kitScreen(el(id), { acts });
    head();
    _kitDraw(el('list'), edge);
    win.init(o.go, layOut, draw);
    w.addEventListener('mousedown', e => {
      // The map's own handlers listen on the document; nothing pressed in here is theirs.
      e.stopPropagation();
      // Keys go to the window, not to the map, whatever was pressed inside it.
      if (!e.target.closest('input, textarea, select, button, [contenteditable]')) setTimeout(() => w.focus());
    });
    fwEscape(w, o.esc);
    fwKeepKeys(w);
    // Only from inside the window: a key on the map or anywhere else is never the list's.
    w.addEventListener('keydown', e => {
      if (!uiTyping(e.target) && o.press({ code: e.code, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey })) e.preventDefault();
      e.stopPropagation();
    });
  }

  return Object.freeze({
    // On the page, shut; until then every question about it is answered "shut".
    make() { document.body.appendChild(_uiNode(_floatHtml(p))); wire(win.el()); },
    isOpen: () => win.isOpen(),
    aside: () => win.aside(),
    // Opened, or brought to the front; false while the grid is being fitted. `beside()`: { left, top, width, height } in the window's own
    // px, its place next to another window.
    open: beside => win.show(!!beside, beside && (() => { const b = beside(); win.size(b.left, b.top, b.width, b.height); })),
    shut: () => win.hide(),
    draw, turn,
    path: names => win.crumbs(names.map(name => ({ name }))),
    // A step of Back and Forward added, and one whose page is gone for good.
    record: key => win.record(key), forget: key => win.forget(key),
    // The map alone, while the grid is fitted; it comes back after.
    hold: on => win.holdForCalibration(on),
    size: (left, top, width, height) => win.size(left, top, width, height),
  });
};
