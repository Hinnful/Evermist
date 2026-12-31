'use strict';
// richTyping.js — what is done in a text typed with its marks (rich.js): «/» opens the menu of marks and blocks, «@» the list of what a
// link can lead to (linkPick.js), a counter's −/+ hang under its crystals, a bar of two over the picked words makes them bold or italic.

const RICH_BAR_MS = 300;   // a counter's bar stays this long after the pointer left, so it can be crossed to

// What a page's texts ask of the screen, `kit.wire`'s `rich`: on() whether they are typed now; names() what its texts share (richText.js); counters() whether a text of it
// counts; glyphs() the costs one can carry, [[mark, words]]; kinds() what a line can become, [[words, kind, icon]], `kind` one of text,
// list, sub, side, read, table and head; offers() what «@» lists (note.js); split(path, before, name, after) a line made a heading:
// answers the path of its name. The handle's are richDrag.js's.

// ── The «/» menu ──
let _richSlash = null;   // { el, o, node, start, end, menu, rows, hot }

function _richSlashQuery(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || sel.anchorNode.nodeType !== 3 || !el.contains(sel.anchorNode)) return null;
  const node = sel.anchorNode, upto = node.nodeValue.slice(0, sel.anchorOffset), m = upto.match(/(^|\s)\/([^\s/]{0,24})$/);
  return m ? { node, start: upto.length - m[2].length - 1, end: upto.length, q: m[2] } : null;
}

function _richSlashShut() {
  if (!_richSlash) return;
  uiTypeListShut(_richSlash.el);
  uiSurfaceClose(_richSlash.menu.el);
  _richSlash = null;
}

// The «/» typed and its word, taken out; the range where they were.
function _richTake(s) {
  const r = document.createRange();
  r.setStart(s.node, s.start);
  r.setEnd(s.node, s.end);
  r.deleteContents();
  return r;
}

// An atom put where the «/» was, then one space and the caret after it: a space already there is that space. A space typed
// next is taken as that one (_richSpBefore), so a habit of typing one never doubles it.
let _richSp = null;
function _richPut(s, html) {
  const r = _richTake(s), atom = _uiNode(html), next = r.endContainer.nodeType === 3 ? r.endContainer.nodeValue.slice(r.endOffset) : '';
  let sp;
  if (/^[ \u00a0]/.test(next) && r.endContainer.nodeType === 3) {
    sp = r.endContainer.splitText(r.endOffset);
    r.insertNode(atom);
  } else {
    sp = document.createTextNode(' ');
    r.insertNode(sp);
    r.insertNode(atom);
  }
  const c = document.createRange();
  c.setStart(sp, 1);
  _richCaretAt(c);
  _richSp = { node: sp };
  _richInput(s.el);
}

// The space typed right after an atom went in: by a key or an IME alike, so it is read off the edit, not the key.
function _richSpBefore(e) {
  const was = _richSp;
  _richSp = null;
  if (!was || e.inputType !== 'insertText' || !e.data || e.data[0] !== ' ') return;
  const sel = getSelection();
  if (!sel.isCollapsed || sel.anchorNode !== was.node || sel.anchorOffset !== 1) return;
  e.preventDefault();
  if (e.data.length > 1) document.execCommand('insertText', false, e.data.slice(1));
}

// A block: the line the caret is in, as a list item, a text line or a table after it, drawn again in place. A heading is the screen's
// to make: the line leaves this text, and what stood after it becomes the heading's first.
function _richBlock(s, kind) {
  _richTake(s);
  const { el, o } = s, { text, off } = _richCaret(el), { from, to } = _richLineAt(text, off);
  const line = text.slice(from, to), len = _richMarkLen(line), mark = { text: '', list: '- ', sub: '### ', side: '> ', read: '>> ' }[kind];
  if (kind === 'head') {
    const page = el.closest('[data-rich]'), name = emPlain(line).trim();
    kit.focus(page, o.split(el.dataset.p, emTrimEnds(text.slice(0, from).replace(/\n$/, '')), name, text.slice(to + 1)));
    return;
  }
  if (mark !== undefined && mark !== line.slice(0, len)) _richRedraw(el, o, text.slice(0, from) + mark + text.slice(from + len), Math.max(from + mark.length, off - len + mark.length));
  else if (kind === 'table' && !line.trim()) _richRedraw(el, o, text.slice(0, from) + '| | |\n| | |' + text.slice(to), from + 1);
  else if (kind === 'table') _richRedraw(el, o, text.slice(0, to) + '\n| | |\n| | |' + text.slice(to), to + 2);
  else _richInput(el);
}

function _richRows(s) {
  const mi = h => `<span class="em-mi">${h}</span>`, o = s.o;
  const all = [{ head: 'Elements' },
    { label: _kt('Link'), key: '@', icon: mi(uiIcon('link', 16)), run: () => { _richTake(s).insertNode(document.createTextNode('@')); _richAfterAt(s); } },
    ...(o.counters() ? [{ label: _kt('Counter'), icon: mi(uiGemsHtml({ n: 1 })), run: () => _richPut(s, _rtCounterHtml(3)) }] : []),
    ...o.glyphs().map(([k, label]) => ({ label, icon: mi(uiAction(k)), run: () => _richPut(s, rtGlyph(k, true)) })),
    { head: 'Blocks' },
    ...o.kinds().map(([label, kind, icon]) => ({ label: _kt(label), icon: mi(uiIcon(icon, 16)), run: () => _richBlock(s, kind) }))];
  const has = uiFind(s.q), out = [];
  let head = null;
  for (const it of all) {
    if (it.head) { head = it; continue; }
    if (!has(it.label)) continue;
    if (head) { out.push(head); head = null; }
    out.push(it);
  }
  return out;
}

// «Link»: the slash and its word became «@», the caret after it, and the list opens there.
function _richAfterAt(s) {
  const n = s.node, at = n.nodeValue.indexOf('@', s.start), r = document.createRange();
  r.setStart(n, at + 1);
  _richCaretAt(r);
  _richSlashShut();
  _richInput(s.el);
}

function _richPaintHot() {
  _richSlash.menu.el.querySelectorAll('.ui-menu-row').forEach((row, i) => row.classList.toggle('hot', i === _richSlash.hot));
}

function _richSlashUpdate(el, o) {
  const q = _richSlashQuery(el);
  if (!q) { _richSlashShut(); return; }
  const s = Object.assign({ el, o }, q), rows = _richRows(s);
  if (!rows.length) { _richSlashShut(); return; }
  const r = document.createRange();
  r.setStart(q.node, q.start);
  r.setEnd(q.node, q.start + 1);
  const at = r.getBoundingClientRect();
  if (_richSlash && _richSlash.el === el && motionOpen(_richSlash.menu.el)) {
    Object.assign(_richSlash, s, { rows, hot: 0 });
    _richSlash.menu.set(rows);
  } else {
    _richSlash = Object.assign(s, { rows, hot: 0, menu: uiMenuOpen(at, rows, { gap: 4, typing: true }) });
    uiMenuPoint(_richSlash.menu.el, i => { if (_richSlash) { _richSlash.hot = i; _richPaintHot(); } });
  }
  // Placed on the menu as drawn, and again as the list narrows, so it keeps to its side of the «/» and 8px inside the
  // window as every popup does. A menu stands there at once, so its growing in is cut short.
  motionSettle(_richSlash.menu.el);
  placeSurface(_richSlash.menu.el, at, { side: 'below', gap: 4 });
  _richPaintHot();
  uiTypeListOpen(el, _richSlashShut, _richSlashKey);
}

function _richSlashKey(e) {
  if (!motionOpen(_richSlash.menu.el)) return false;
  const rows = _richSlash.rows.filter(it => !it.head), n = rows.length;
  if (e.key === 'ArrowDown') _richSlash.hot = (_richSlash.hot + 1) % n;
  else if (e.key === 'ArrowUp') _richSlash.hot = (_richSlash.hot + n - 1) % n;
  else if (e.key === 'Enter' || e.key === 'Tab') { const it = rows[_richSlash.hot]; _richSlashShut(); it.run(); }
  else return false;
  if (_richSlash) _richPaintHot();
  return true;
}

// ── The «@» list ──
// Stored as a note's mention, so a one-word name links where it was put (entryMarks.js).
const _richLinks = (el, o) => ({ all: () => o.offers(), put(at, c) {
  const id = c.id();
  if (!id) return;
  const tok = { kind: c.kind, id, name: c.name }, item = _kitAsk.links.point(tok);
  _richPut({ el, node: at.node, start: at.start, end: at.end }, _rtLink(item, item.name, '', true, tok));
} });

// ── The counter's bar: shown under the pointer, hidden a moment after it leaves, so the pointer can cross to it ──
let _richBarTimer = 0, _richBarOn = null;
function _richBar(ctr) {
  clearTimeout(_richBarTimer);
  if (ctr === _richBarOn) return;
  if (_richBarOn) _richBarOn.classList.remove('on');
  _richBarOn = ctr;
  if (ctr) ctr.classList.add('on');
}

function _richStep(btn) {
  const ctr = btn.closest('.em-ctr'), cond = ctr.classList.contains('em-cv'), host = ctr.closest('[data-em]'), n = Math.max(1, Math.min(cond ? 9 : 20, +ctr.dataset.n + +btn.dataset.d));
  ctr.dataset.n = n;
  if (cond) ctr.querySelector('.v').textContent = n; else ctr.querySelector('.sp-pp').outerHTML = rtCells('', n, null);
  _richInput(host);
}

// ── Bold and italic: a bar of two over the selected words, while they are selected ──
function _richStyleWire(page, o) {
  const b = (icon, k, title) => uiButtonHtml({ kind: 'icon', dense: true, icon, title: _kt(title), attrs: { 'data-style': k, tabindex: -1 } });
  const bar = _uiNode(uiToolsHtml({ kind: 'over dense', cls: 'em-style', attrs: { hidden: true }, html: b('bold', 'b', 'Bold (Ctrl+B)') + b('italic', 'i', 'Italic (Ctrl+I)') }));
  document.body.appendChild(bar);
  const editor = () => {
    const sel = getSelection(), n = sel.rangeCount && !sel.isCollapsed && sel.anchorNode, at = n && (n.nodeType === 1 ? n : n.parentElement).closest('[data-em]');
    return at && page.contains(at) && at.contains(sel.focusNode) && o.on() ? at : null;
  };
  const place = () => {
    const at = editor();
    if (!at || !getSelection().toString().trim()) { bar.hidden = true; return; }
    bar.hidden = false;
    placeSurface(bar, getSelection().getRangeAt(0).getBoundingClientRect(), { side: 'above', gap: 6 });
  };
  // A drag shows it once the button is up, never under the pointer as it selects.
  let down = false;
  page.addEventListener('mousedown', () => { down = true; bar.hidden = true; });
  document.addEventListener('mouseup', () => { if (down) { down = false; setTimeout(place); } });
  document.addEventListener('selectionchange', () => { if (!down) place(); });
  page.addEventListener('scroll', () => { bar.hidden = true; }, true);
  bar.addEventListener('mousedown', e => e.preventDefault());
  bar.addEventListener('click', e => { const k = e.target.closest('[data-style]'), at = editor(); if (k && at) { _richStyleSel(at, o, k.dataset.style); place(); } });
}

// ⚠ One page can be wired twice, for two things shown on it in turn (kit.wire): only the one that is `on` acts, or one key or click
// would act twice.
function _richWire(el, o) {
  const typed = f => f.dataset && f.dataset.em !== undefined;
  el.dataset.rich = '';
  el.addEventListener('input', e => {
    if (!typed(e.target) || !o.on()) return;
    _richSlashUpdate(e.target, o);
    _pickUpdate(e.target, _richLinks(e.target, o));
  });
  el.addEventListener('keydown', e => {
    const f = e.target;
    if (!typed(f) || !o.on()) return;
    const k = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && { KeyB: 'b', KeyI: 'i' }[e.code];
    if (k) { e.preventDefault(); e.stopPropagation(); _richStyleSel(f, o, k); return; }
    if (_richBlockKey(f, e, o)) e.stopPropagation();
  });
  el.addEventListener('beforeinput', e => { if (typed(e.target) && o.on()) _richSpBefore(e); });
  el.addEventListener('focusout', e => {
    if (!typed(e.target)) return;
    _pickShut(e.target);
    if (_richSlash && _richSlash.el === e.target) _richSlashShut();
  });
  el.addEventListener('paste', e => {
    if (!e.target.closest || !e.target.closest('[data-em]') || !o.on()) return;
    e.preventDefault();
    document.execCommand('insertText', false, (e.clipboardData && e.clipboardData.getData('text/plain')) || '');
  });
  _richStyleWire(el, o);
  el.addEventListener('mousedown', e => { _richSp = null; if (e.target.closest('.em-pm')) e.preventDefault(); });
  el.addEventListener('click', e => { const d = o.on() && e.target.closest('.em-pm [data-d]'); if (d) _richStep(d); });
  el.addEventListener('mouseover', e => { const c = e.target.closest('.bp-ed .em-ctr'); if (c) _richBar(c); });
  el.addEventListener('mouseout', e => {
    const c = e.target.closest('.em-ctr');
    if (!c || c.contains(e.relatedTarget)) return;
    clearTimeout(_richBarTimer);
    _richBarTimer = setTimeout(() => _richBar(null), RICH_BAR_MS);
  });
}
