'use strict';
// cellTable.js — `kit.cellTable`: a table typed in where it stands: its columns' titles, one of which sorts, its rows picked, dragged
// to another place and right-clicked, and under them the rows put away, folded behind their own heading. The window it stands in
// (floatTable.js) holds its columns' widths and its height.

const _ctRow = 'cells-row';

// ── What is drawn ──
// A thing after a cell's value: { label, more: it counts the ones not shown, title, means: [word, name] it goes by in the rules, act, at, own }.
const _ctChip = c => uiThingHtml({ kind: c.more ? '' : 'warn', clip: true, cls: 'cells-chip' + (c.more ? ' more' : ''), title: c.title, inner: _uiEsc(c.label),
  attrs: _ka(c, { 'data-key': c.act, 'data-rule-name': c.means && c.means.join('|') }) });
// What adds one, seen while the pointer is on the row, and the mark that stands at the cell's end for good.
function _ctEnd(add, mark) {
  const button = uiThingHtml({ tag: 'button', kind: 'add', peek: true, cls: 'cells-add', title: add.title, icon: uiIcon('plus', 12), attrs: _ka(add, { 'data-key': add.act }) });
  return mark ? '<span class="cells-mark" data-key="mark">' + button + uiThingHtml({ cls: 'cells-chip', title: mark.title, icon: uiIcon(mark.icon, 12), label: mark.label, attrs: { 'data-no-i18n': true } }) + '</span>' : button;
}
const _ctTotal = x => '<span class="sum">' + (x ? uiIcon('equals') + '<span>' + _uiEsc(x) + '</span>' : '') + '</span>';

// A cell: { key, value, ph } typed in, and by its kind: 'raised' and `number`; `strong`; things, add, mark (above); calc: { from: [words, title]
// before what is typed, total after it }, with `sample` the ph shows what to type and `shorter` the forms, longest first, a line
// too long for the cell reads as while nobody types in it. Or { pills } or { line } it reads as, written over by a double click, `title`.
function _ctCell(c) {
  if (c.pills || c.line !== undefined) {
    const own = { 'data-no-i18n': true };
    return uiCellHtml({ kind: 'wrap', cls: 'cells-cell', attrs: { title: c.title, 'data-key': c.key },
      html: c.pills ? uiPillsHtml(_kh(c.pills), { cls: 'cells-runs', attrs: own }) : '<span' + _uiAttrs({ class: 'cells-runs', ...own }) + '>' + _uiEsc(c.line) + '</span>' });
  }
  const kind = ['field', c.kind, c.things && 'things', c.calc && 'calc', c.centre && 'num'].filter(Boolean);
  return uiCellHtml({ kind, cls: 'cells-cell', attrs: { 'data-key': c.key },
    input: { value: c.value, ph: c.ph, number: c.number, state: c.sample ? 'sample' : c.strong ? 'strong' : null, attrs: { 'data-f': c.key } },
    before: c.calc && c.calc.from ? '<span' + _uiAttrs({ class: 'max', title: c.calc.from[1] }) + '>' + _uiEsc(c.calc.from[0]) + '</span>' : '',
    html: c.things ? c.things.map(_ctChip).join('') + _ctEnd(c.add, c.mark) : c.calc ? _ctTotal(c.calc.total) : '' });
}

// A row: { key, side: 'enemy' | 'ally', level: 'low' | 'dead', open: its page is shown beside, picked, struck: it is out and dimmed, away: it
// stands among the rows put away and is never dragged, cells }.
const _ctRowHtml = r => uiTrowHtml({ cls: [_ctRow, r.side && 'side-' + r.side, r.level, r.open && 'shown', r.picked && 'picked', r.struck && 'gone', r.away && 'away'].filter(Boolean).join(' '),
  attrs: { 'data-id': r.key, 'data-key': 'row:' + r.key }, html: r.cells.map(_ctCell).join('') });

const _ctRowsHtml = f => (f.none ? _kh(f.none) : '') + f.rows.map(_ctRowHtml).join('')
  + (f.away ? uiRowHtml({ head: true, edge: true, fold: f.away.open, label: f.away.label, meta: f.away.count, attrs: { 'data-fold': true, 'data-key': 'away' } }) + (f.away.open ? f.away.rows.map(_ctRowHtml).join('') : '') : '');

const _ctHead = (c, sort) => uiCellHtml({ tag: 'span', kind: ['head'].concat(c.sort ? 'sort' : [], c.centre ? 'c' : [], sort && sort.lit ? 'lit' : []), attrs: { title: sort && sort.title, 'data-key': c.key, 'data-sort': !!c.sort },
  before: c.fixed ? '' : uiEdgeHtml({ kind: 'col', attrs: { 'data-col': c.key } }), html: _uiEsc(c.label) });

// ── A line longer than its cell ──
// Measured on a canvas, every width read before any field is written: a field written and read back per step forced a layout per step per row.
let _ctRuler = null;
function _ctFit(cells) {
  const inputs = cells.filter(c => c.el && c.el !== document.activeElement);
  if (!inputs.length) return;
  for (const { el } of inputs) if (el.classList.contains('short')) { el.value = el.getAttribute('value') || ''; el.classList.remove('short'); }
  const cs = getComputedStyle(inputs[0].el);
  _ctRuler = _ctRuler || document.createElement('canvas').getContext('2d');
  _ctRuler.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const fits = (s, room) => Math.ceil(_ctRuler.measureText(s).width) <= room;
  const room = inputs.map(({ el }) => { const s = getComputedStyle(el); return el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); });
  inputs.forEach(({ el, shorter }, n) => {
    if (fits(el.value, room[n])) return;
    if (shorter.length) el.value = shorter.find(s => fits(s, room[n])) || shorter[shorter.length - 1];
    el.classList.add('short');
  });
}
// Typed in, it shows whole and widens over the cells after it.
function _ctWiden(input, on) {
  const cell = input.closest('.cells-cell');
  cell.classList.remove('wide');
  cell.style.removeProperty('--over');
  if (!on || input.scrollWidth <= input.clientWidth) return;
  let over = 0;
  for (let c = cell.nextElementSibling; c; c = c.nextElementSibling) over += c.getBoundingClientRect().width / uiZoom();
  cell.classList.add('wide');
  cell.style.setProperty('--over', over + 'px');
}

// ── A row dragged, by a press that travels ──
// A row has no grip: a press becomes a drag once it travels, so a click still lands in the field. drop(over, below) hears the row it is let go
// at, and null where it stays.
function _ctDrag(root, rowEl, e, drop) {
  let target = null, below = false;
  const clear = () => root.querySelectorAll('.drop-above, .drop-below').forEach(x => x.classList.remove('drop-above', 'drop-below'));
  const move = (dx, dy, m) => {
    clear();
    target = null;
    const rows = [...root.querySelectorAll(`.${_ctRow}:not(.away)`)];   // a drag never reaches into the rows put away
    for (const el of rows) {
      const rc = el.getBoundingClientRect();
      if (m.clientY >= rc.top && m.clientY < rc.bottom) { target = el; below = m.clientY > rc.top + rc.height / 2; break; }
    }
    // Past the first or the last row by no more than one: farther out, or beside the list, is no place in it.
    const box = root.getBoundingClientRect(), slack = rowEl.offsetHeight * uiZoom();
    const out = m.clientX < box.left || m.clientX > box.right || m.clientY < box.top - slack || m.clientY > box.bottom + slack;
    if (out) target = null;
    else if (!target && rows.length) {
      const first = rows[0], last = rows[rows.length - 1];
      if (m.clientY < first.getBoundingClientRect().top) { target = first; below = false; }
      else if (m.clientY >= last.getBoundingClientRect().bottom) { target = last; below = true; }
    }
    if (target && target !== rowEl) target.classList.add(below ? 'drop-below' : 'drop-above');
  };
  uiPull(e, move, (ev, moved, cancelled) => {
    if (!moved) return;
    clear();
    rowEl.classList.remove('dragging');
    drop(cancelled || !target || target === rowEl ? null : target.dataset.id, below);
  }, () => {
    // What was typed is left, and the keys stay with the window.
    root.closest('.ui-win').focus({ preventScroll: true });
    getSelection().removeAllRanges();
    rowEl.classList.add('dragging');
  });
}

// ── The table ──
// cols: [{ key, label, width, least, centre, sort: a press on its title is the act `sort`, fixed: no edge of its own }]. show() answers { rows, away: {
// label, count, open, rows }, none: said in place of rows }; row(key) one of them; sort() { lit, title } of the title that sorts.
// acts: type(key, cell, text, how) each letter, `false` for a text the cell does not take: it goes back to what it held as it is left;
// enter(key, cell); left(key, cell, to) with { key, cell } the caret goes to; copy(key, cell), Ctrl+D; line(key) what a double click
// writes over, { value, ph, save(text) }; pick(key); fold(); move(key, over, below) after a drag; sort(); and those of the things in cells.
kit.cellTable = (name, o) => {
  let root = null, heads = null, refused = null;
  const { acts } = o, live = key => root && root.querySelector(`.${_ctRow}[data-id="${CSS.escape(String(key))}"]`);
  const cellOf = el => ({ key: el.closest('.' + _ctRow).dataset.id, cell: el.dataset.f });
  const long = rows => rows.flatMap(r => r.cells.filter(c => c.shorter).map(c => ({ shorter: c.shorter, el: (live(r.key) || root).querySelector(`[data-f="${c.key}"]`) })));

  function paint() {
    const f = o.show(), outer = _kitDrawn.get(root), top = root.scrollTop;
    // The list stays where it was scrolled: the browser would hold on to a row, and slide it as rows come and go over that one.
    root.style.overflowAnchor = 'none';
    _kitDraw(root, _kn(_ctRowsHtml(f)));
    root.scrollTop = top;
    root.style.overflowAnchor = '';
    if (outer) _kitDrawn.set(root, outer);
    _ctFit(long(f.rows.concat(f.away && f.away.open ? f.away.rows : [])));
    uiPillFit(root);
  }

  // Its own line written over the pills of a cell. ⚠ On a copy of what stands there: words typed into a drawn thing would stay in it.
  function write(cell, key) {
    const runs = cell.querySelector('.cells-runs'), was = acts.line(key);
    if (!was || !runs || runs.classList.contains('editing')) return;
    const typed = runs.cloneNode(false);
    runs.replaceWith(typed);
    uiEditHere(typed, was.value, text => { if (typed.isConnected) typed.replaceWith(runs); was.save(text); }, { ph: was.ph, end: true, lines: true });
  }

  function wireTyping() {
    root.addEventListener('input', e => {
      const f = e.target.dataset.f;
      if (!f) return;
      const { key } = cellOf(e.target), took = acts.type(key, f, e.target.value, { from: new _KitPlace(() => { const r = live(key); return r && r.querySelector(`[data-f="${f}"]`); }) }) !== false;
      refused = took ? null : e.target;
      if (e.target.closest('.calc')) _ctWiden(e.target, true);
    });
    root.addEventListener('focusin', e => {
      const i = e.target;
      if (!i.dataset.f) return;
      const { key, cell } = cellOf(i);
      acts.enter(key, cell);
      if (!i.closest('.calc')) return;
      if (i.classList.contains('short')) { i.value = i.getAttribute('value') || ''; i.classList.remove('short'); }
      _ctWiden(i, true);
      setTimeout(() => i.setSelectionRange(i.value.length, i.value.length));
    });
    root.addEventListener('focusout', e => {
      const i = e.target, to = e.relatedTarget;
      if (!i.dataset.f) return;
      const { key, cell } = cellOf(i);
      if (refused === i) { const r = o.row(key); i.value = r ? r.cells.find(c => c.key === cell).value : ''; }
      refused = null;
      if (i.closest('.calc')) _ctWiden(i, false);
      acts.left(key, cell, to && to.dataset && to.dataset.f && root.contains(to) ? cellOf(to) : null);
    });
    root.addEventListener('keydown', e => {
      if (!e.ctrlKey || e.code !== 'KeyD' || !e.target.dataset.f) return;
      e.preventDefault();
      const { key, cell } = cellOf(e.target);
      acts.copy(key, cell);
    });
  }

  function wire() {
    wireTyping();
    root.addEventListener('mousedown', e => {
      const row = e.target.closest(`.${_ctRow}:not(.away)`);
      // The add square pressed would take the keys, and light its cell's ring as if it were typed in.
      if (e.target.closest('.cells-add')) e.preventDefault();
      if (row && e.button === 0 && !e.target.closest('button, .editing')) _ctDrag(root, row, e, (over, below) => at.glide(() => acts.move(row.dataset.id, over, below)));
    });
    root.addEventListener('click', e => {
      if (e.target.closest('[data-fold]')) { acts.fold(); return; }
      const row = e.target.closest('.' + _ctRow), el = e.target.closest('[data-act]');
      if (!row) return;
      if (el && row.contains(el)) _kitRun(root, acts, el.dataset.act, e, el);
      acts.pick(row.dataset.id);
    });
    root.addEventListener('dblclick', e => {
      const cell = e.target.closest('.cells-cell.wrap');
      if (cell) write(cell, cell.closest('.' + _ctRow).dataset.id);
    });
    // A press on a title's edge drags its width, and the click that ends it is not a sort.
    let edge = false;
    heads.addEventListener('mousedown', e => { edge = !!e.target.closest('.ui-edge'); });
    heads.addEventListener('click', e => { if (!edge && e.target.closest('[data-sort]') && !e.target.closest('.ui-edge')) acts.sort(); });
    heads.addEventListener('animationend', e => e.target.classList.remove('blink'));
    // A pill too wide for its cell wraps inside its own outline, again whenever the table's width moves.
    new ResizeObserver(() => uiPillFit(root)).observe(root);
  }

  const at = {
    name, cols: o.cols,
    html: () => uiTrowHtml({ kind: 'head', cls: 'cells-head', html: '' }) + '<div' + _uiAttrs({ id: name, class: 'cells-list' }) + '></div>',
    // On the page now, once.
    ready(box) { root = box.querySelector('.cells-list'); heads = box.querySelector('.cells-head'); wire(); at.heads(); },
    // Rows on their way somewhere turn from where they stand instead of snapping there.
    draw() { if (root) motionRedraw(root, '.' + _ctRow, el => el.dataset.id, paint); },
    // The rows glide to their new places, so what the change did is seen.
    glide(change) { motionRows(root, '.' + _ctRow, el => el.dataset.id, change); },
    // One row drawn again by itself, the caret left in it where it stands.
    row(key) {
      const el = live(key), was = el && _kitDrawn.get(el), r = was && o.row(key);
      if (!r) return;
      const now = _uiNode(_ctRowHtml(r));
      _kitPatch(el, now);
      was.replaceWith(now);
    },
    heads() {
      const sort = o.sort();
      _kitDraw(heads, _kn(o.cols.map(c => _ctHead(c, c.sort && sort)).join('')));
      if (!sort.lit) heads.querySelectorAll('.blink').forEach(h => h.classList.remove('blink'));
    },
    blink() {
      const title = heads.querySelector('[data-sort]');
      title.classList.remove('blink');
      void title.offsetWidth;   // the class back on restarts the animation
      title.classList.add('blink');
    },
    // Where the caret is, { key, cell }, or null while nothing in it is typed.
    typing() { const a = document.activeElement; return root && root.contains(a) && uiTyping(a) ? a.dataset.f ? cellOf(a) : { key: a.closest('.' + _ctRow).dataset.id } : null; },
    // The caret put in a cell; `end`: after what it holds.
    typeIn(key, cell, end) {
      const r = live(key), i = r && r.querySelector(`[data-f="${cell}"]`);
      if (!i) return;
      i.focus();
      if (end) i.setSelectionRange(i.value.length, i.value.length);
    },
    reveal(key) { const r = live(key); if (r) r.scrollIntoView({ block: 'nearest' }); },
    box(key) { const r = live(key); return r ? kit.box(r) : null; },
  };
  return Object.freeze(at);
};
