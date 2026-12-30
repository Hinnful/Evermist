'use strict';
// entryEditor.js — an entry's text in a monster's edit mode (BACKLOG 378): a plain-text editor whose counters, glyphs
// and first-mention pills are atoms the caret steps over, written back into `t` through entryMarks.js. «/» opens the
// menu of elements and blocks (menu.js), «@» the notes editor's picker on spells and creatures, and a counter's −/+ bar
// hangs under its crystals. Wired by cbWireEditor, so the entry's page, the Pathfinder page and a fight copy share it.

const EM_HIDE_MS = 300;

// A counter in edit: the plate it has in reading, and the bar under its crystals from their left edge, so a count that
// changes never moves it.
// Inside a spell's link (`bare`) it has no plate of its own, as in reading.
function emBarHtml() {
  const b = (icon, d, title) => uiButtonHtml({ kind: 'icon', dense: true, icon, title: t(title), attrs: { 'data-d': d, tabindex: -1 } });
  return uiToolsHtml({ tag: 'span', kind: 'over dense', cls: 'em-pm', html: b('dash', -1, 'One fewer') + b('plus', 1, 'One more') });
}
function emCtrHtml(n, bare) {
  const bar = emBarHtml(), attrs = { contenteditable: 'false', 'data-n': n };
  return bare ? `<span class="em-ctr"${_uiAttrs(attrs)}>${_bpCells('', n, null)}${bar}</span>` : uiCtlHtml({ cls: 'sp-lv em-ctr', attrs, gems: _bpGems('', n, null), end: bar });
}

// What an editor's first mentions are drawn from when it is drawn on its own, not with its page.
const _emRc = b => b ? { idx: _bpMentionIdx(b), seen: new Set(), spent: null, n: '', ci: 0, ...ruleRc(b.rec || b) } : null;

// The editor's content: the reading page's blocks (bestiaryPage.js), every mark an atom; `rc` is the page's render.
function _emInner(val, rc) {
  if (rc) Object.assign(rc, { n: '', ci: 0 });
  return bpBlocksHtml(emParse(val), runs => _bpRunsHtml(runs, rc, true), true);
}

function emEdHtml(path, val, ph, rc) {
  return uiEditHtml({ long: true, cls: 'em-ed', ph: t(ph), html: _emInner(String(val == null ? '' : val), rc), attrs: { 'data-em': true, 'data-p': path } });
}

// An atom's stored form, or null for any other node.
function _emAtom(n) {
  const c = n.classList;
  if (!c) return null;
  if (c.contains('em-cv')) return _emInStyle(n, n.dataset.nm + n.dataset.gap + n.dataset.n);
  if (c.contains('em-ctr')) return `{@counter ${n.dataset.n}}`;
  if (c.contains('em-g')) return `{@as ${n.dataset.g}}`;
  if (c.contains('em-mn')) {
    const name = n.dataset.mk ? mpToken(n.dataset.mnm, n.dataset.mk, n.dataset.mid) : n.dataset.said;
    const ctr = n.querySelector('.em-ctr');
    return ctr ? `${name}${n.dataset.gap == null ? ' ' : n.dataset.gap}{@counter ${ctr.dataset.n}}` : name;
  }
  return null;
}

// A text node's words in the style it stands in.
const _emNodeWords = n => _emInStyle(n, n.nodeValue);
function _emInStyle(n, s) {
  const p = n.parentElement, b = !!(p && p.closest('b')), i = !!(p && p.closest('i'));
  return b || i ? emInlineText([{ k: 'text', s, b, i }]) : s;
}

// An item's or a cell's one line; its last <br> only holds the caret.
function _emLine(node) {
  let s = '';
  for (const n of node.childNodes) {
    if (n.nodeType === 3) s += _emNodeWords(n);
    else if (n.nodeName === 'BR') s += n === node.lastChild ? '' : ' ';
    else { const a = _emAtom(n); s += a !== null ? a : _emLine(n); }
  }
  return s.replace(/\n/g, ' ');
}

// A block's lines as they are stored, each under its mark.
function _emBlockLines(n) {
  const lines = (sel, mark) => [...n.querySelectorAll(sel)].map(x => mark + _emLine(x)), c = n.classList, box = n.querySelector('.em-box');
  if (c.contains('em-ul')) return lines('.em-li', '- ');
  if (c.contains('em-sub')) return ['### ' + _emLine(n)];
  if (box) return lines('.em-bl', box.classList.contains('read') ? '>> ' : '> ');
  return [...n.querySelectorAll('.em-tr')].map(tr => '|' + [...tr.querySelectorAll('.em-td')].map(td => { const x = _emLine(td).trim(); return x ? ` ${x} ` : ' '; }).join('|') + '|');
}

// The stored text of an editor or of a piece cut from one: a list's items as "- " lines, a table's rows as "| a | b |".
// A block ends its line, so whatever follows it starts the next one.
function _emText(root) {
  let s = '', after = false;
  const put = x => { if (after) { s += '\n'; after = false; } s += x; };
  const walk = node => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { if (n.nodeValue) put(_emNodeWords(n)); continue; }
      if (n.nodeName === 'BR') { put(after ? '' : '\n'); continue; }
      const a = _emAtom(n);
      if (a !== null) { put(a); continue; }
      if (n.classList && n.classList.contains('em-bk')) {
        const rows = _emBlockLines(n);
        if (!rows.length) continue;
        if (s || after) s += '\n';
        s += rows.join('\n');
        after = true;
        continue;
      }
      if ((n.nodeName === 'DIV' || n.nodeName === 'P') && s && !s.endsWith('\n')) put('\n');
      walk(n);
    }
  };
  walk(root);
  return s;
}

// The stored text of an editor; a space at a line's end (one typed after an atom) is not kept.
function emEdValue(el) { return emTrimEnds(_emText(el)); }

// The editor's text with `marks` standing where the selection's ends are: put into a copy, so the page and its caret are
// left alone. Null when the selection is not in it.
const EM_CARET = '\uE000';
function _emMarked(el, marks) {
  const sel = getSelection();
  if (!sel.rangeCount) return null;
  const r = sel.getRangeAt(0), copy = el.cloneNode(true), spots = [[r.startContainer, r.startOffset], [r.endContainer, r.endOffset]].slice(0, marks.length);
  const at = spots.map(([node, off]) => {
    if (!el.contains(node)) return null;
    const path = [];
    for (let n = node; n !== el; n = n.parentNode) path.unshift([...n.parentNode.childNodes].indexOf(n));
    return { node: path.reduce((n, i) => n.childNodes[i], copy), off };
  });
  if (at.includes(null)) return null;
  // The end first, or the start's mark would move it.
  at.map((a, i) => ({ ...a, mark: marks[i] })).reverse().forEach(({ node, off, mark }) => {
    if (node.nodeType === 3) node.nodeValue = node.nodeValue.slice(0, off) + mark + node.nodeValue.slice(off);
    else node.insertBefore(document.createTextNode(mark), node.childNodes[off] || null);
  });
  const text = _emText(copy);
  return marks.every(m => text.includes(m)) ? text : null;
}

// { text, off }: the editor's text and the caret's place in it.
function _emCaret(el) {
  const s = _emMarked(el, [EM_CARET]);
  return s === null ? { text: _emText(el), off: 0 } : { text: s.replace(EM_CARET, ''), off: s.indexOf(EM_CARET) };
}

function _emCaretAt(r) {
  r.collapse(true);
  getSelection().removeAllRanges();
  getSelection().addRange(r);
}

// The caret at the end of an item or a cell, before the <br> that holds an empty one open.
function _emCaretEnd(node) {
  const r = document.createRange();
  if (node.lastChild && node.lastChild.nodeName === 'BR') r.setStartBefore(node.lastChild);
  else { r.selectNodeContents(node); r.collapse(false); }
  _emCaretAt(r);
}

// A mark found in the drawn editor and taken out: where it stood, as [node, offset]; null when it is not there.
function _emUnmark(el, mark) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n = w.nextNode();
  while (n && !n.nodeValue.includes(mark)) n = w.nextNode();
  if (!n) return null;
  const at = n.nodeValue.indexOf(mark);
  n.nodeValue = n.nodeValue.replace(mark, '');
  if (n.nodeValue) return [n, at];
  // Alone in its line, one after a list or a table too, it leaves a <br> for the caret; beside other words nothing.
  const p = n.parentNode, i = [...p.childNodes].indexOf(n), a = n.previousSibling, z = n.nextSibling;
  const words = x => !!x && x.nodeName !== 'BR' && !(x.classList && x.classList.contains('em-bk'));
  if (words(a) && !a.textContent.endsWith('\n') || words(z) && !z.textContent.startsWith('\n')) n.remove(); else n.replaceWith(document.createElement('br'));
  return [p, i];
}

// The editor drawn again from `text`, the caret at `caret` (an offset in the text): a private-use character marks the
// spot through the drawing and is taken out after it.
function _emRedraw(el, b, text, caret) {
  el.innerHTML = _emInner(text.slice(0, caret) + EM_CARET + text.slice(caret), _emRc(b));
  const at = _emUnmark(el, EM_CARET), r = document.createRange();
  if (at) r.setStart(...at); else { r.selectNodeContents(el); r.collapse(false); }
  _emCaretAt(r);
  _emInput(el);
}

// The selected words in bold or italic, or plain again; the selection stays.
function _emStyleSel(el, b, k) {
  const text = _emMarked(el, EM_SEL);
  if (text === null || getSelection().isCollapsed) return;
  el.innerHTML = _emInner(emStyle(text, k), _emRc(b));
  const [from, to] = EM_SEL.map(m => _emUnmark(el, m));
  if (from && to) getSelection().setBaseAndExtent(from[0], Math.min(from[1], from[0].nodeType === 3 ? from[0].nodeValue.length : from[1]), to[0], to[1]);
  _emInput(el);
}

// The line round `off`: where it starts and ends in `text`.
function _emLineAt(text, off) {
  const from = text.lastIndexOf('\n', off - 1) + 1, nl = text.indexOf('\n', off);
  return { from, to: nl < 0 ? text.length : nl };
}

// The line's mark, and whether nothing but a style's opening stands between it and `off`.
const EM_LINE_MARK = /^(?:- |>>? |### )/;
const _emMarkLen = line => (EM_LINE_MARK.exec(line) || [''])[0].length;

// A list and a table are typed as they read. In an item, a sidebar's line or a reading's Enter adds the next one, and Enter
// on an empty one or Backspace at its start makes it plain text; after a sub-heading Enter begins plain text; in a table Tab moves to the next cell, and Tab in the last cell adds a row.
function _emBlockKey(el, e, b) {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || !el.contains(sel.anchorNode)) return false;
  const at = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
  const td = at.closest('.em-td'), li = at.closest('.em-li, .em-bl, .em-sub');
  if (td && el.contains(td) && (e.key === 'Tab' || e.key === 'Enter')) {
    e.preventDefault();
    const cells = [...el.querySelectorAll('.em-td')], i = cells.indexOf(td) + (e.shiftKey ? -1 : 1);
    if (cells[i]) { _emCaretEnd(cells[i]); return true; }
    if (i < 0 || e.key === 'Enter') return true;
    const { text, off } = _emCaret(el), { to } = _emLineAt(text, off);
    _emRedraw(el, b, text.slice(0, to) + '\n|' + ' |'.repeat(td.parentElement.children.length) + text.slice(to), to + 2);
    return true;
  }
  if (!li || !el.contains(li) || (e.key !== 'Enter' && e.key !== 'Backspace')) return false;
  const { text, off } = _emCaret(el), { from, to } = _emLineAt(text, off), len = _emMarkLen(text.slice(from, to)), mark = text.slice(from, from + len);
  const leave = () => _emRedraw(el, b, text.slice(0, from) + text.slice(from + len), from);
  if (e.key === 'Backspace') { if (/[^{@bi ]/.test(text.slice(from + len, off)) || off < from + len) return false; leave(); }
  else if (!text.slice(from + len, to).trim()) leave();
  else { const next = '\n' + (mark === '### ' ? '' : mark); _emRedraw(el, b, text.slice(0, off) + next + text.slice(off), off + next.length); }
  e.preventDefault();
  return true;
}

// ── The «/» menu ──
let _emSlash = null;   // { el, ed, node, start, end, menu, rows, hot }

function _emSlashQuery(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || sel.anchorNode.nodeType !== 3 || !el.contains(sel.anchorNode)) return null;
  const node = sel.anchorNode, upto = node.nodeValue.slice(0, sel.anchorOffset), m = upto.match(/(^|\s)\/([^\s/]{0,24})$/);
  return m ? { node, start: upto.length - m[2].length - 1, end: upto.length, q: m[2] } : null;
}

function emSlashClose() {
  if (!_emSlash) return;
  uiTypeListShut(_emSlash.el);
  uiSurfaceClose(_emSlash.menu.el);
  _emSlash = null;
}

// The «/» typed and its word, taken out; the range where they were.
function _emTake(s) {
  const r = document.createRange();
  r.setStart(s.node, s.start);
  r.setEnd(s.node, s.end);
  r.deleteContents();
  return r;
}

function _emInput(el) { el.dispatchEvent(new Event('input', { bubbles: true })); }

// An atom put where the «/» was, then one space and the caret after it: a space already there is that space. A space typed
// next is taken as that one (_emSpBefore), so the DM's habit of typing one never doubles it.
let _emSp = null;
function _emPut(s, html) {
  const r = _emTake(s), atom = _uiNode(html), next = r.endContainer.nodeType === 3 ? r.endContainer.nodeValue.slice(r.endOffset) : '';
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
  _emCaretAt(c);
  _emSp = { node: sp };
  _emInput(s.el);
}

// The space typed right after an atom went in: by a key or an IME alike, so it is read off the edit, not the key.
function _emSpBefore(e) {
  const was = _emSp;
  _emSp = null;
  if (!was || e.inputType !== 'insertText' || !e.data || e.data[0] !== ' ') return;
  const sel = getSelection();
  if (!sel.isCollapsed || sel.anchorNode !== was.node || sel.anchorOffset !== 1) return;
  e.preventDefault();
  if (e.data.length > 1) document.execCommand('insertText', false, e.data.slice(1));
}

// A block: the line the caret is in, as a list item, a text line or a table after it, drawn again in place. Раздел
// makes the line a heading entry after this one on both systems, the text after it that heading's first entry.
function _emBlock(s, kind) {
  _emTake(s);
  const el = s.el, ed = s.ed, b = ed.block(), { text, off } = _emCaret(el), { from, to } = _emLineAt(text, off);
  const line = text.slice(from, to), len = _emMarkLen(line), mark = { text: '', list: '- ', sub: '### ', side: '> ', read: '>> ' }[kind];
  if (kind === 'head') { _emSection(el, ed, b, text, from, to); return; }
  if (mark !== undefined && mark !== line.slice(0, len)) _emRedraw(el, b, text.slice(0, from) + mark + text.slice(from + len), Math.max(from + mark.length, off - len + mark.length));
  else if (kind === 'table' && !line.trim()) _emRedraw(el, b, text.slice(0, from) + '| | |\n| | |' + text.slice(to), from + 1);
  else if (kind === 'table') _emRedraw(el, b, text.slice(0, to) + '\n| | |\n| | |' + text.slice(to), to + 2);
  else _emInput(el);
}

// An entry was added, moved or turned: a creature is saved with the bestiary, a spell or an article by its own window.
function emSaved(ed) {
  ed.edited('secs');
  if (ed.save) ed.save(); else cbSave();
}

function _emSection(el, ed, b, text, from, to) {
  const parts = el.dataset.p.split('.'), arr = b.secs[parts[1]], i = +parts[2], rest = text.slice(to + 1);
  const page = el.closest('.bsw-page'), before = emTrimEnds(text.slice(0, from).replace(/\n$/, ''));
  arr[i].t = before;
  // A nameless entry left with no text was only the line the heading was made of.
  const gone = !arr[i].n && !before ? 1 : 0;
  arr.splice(i + 1 - gone, gone, { n: emPlain(text.slice(from, to)).trim() || t(b.ref ? 'Sub-heading' : 'Section'), t: '', h: 1 }, ...(rest ? [{ n: '', t: rest }] : []));
  emSaved(ed);
  ed.redraw();
  const f = page.querySelector(`[data-p="secs.${parts[1]}.${i + 1 - gone}.n"]`);
  if (!f) return;
  f.focus();
  const r = document.createRange();
  r.selectNodeContents(f);
  r.collapse(false);
  _emCaretAt(r);
}

// What a line or a block can be, as [name, kind, icon]. A spell's and an article's sub-heading is a block of its own; in a
// creature's entry it stands inside the text, and a section holds entries.
function emKinds(b) {
  return [['Text', 'text', 'paragraph'], ['List', 'list', 'list'], ['Table', 'table', 'table'], ...(b.ref ? [] : [['Section', 'head', 'heading']]),
    ['Sub-heading', b.ref ? 'head' : 'sub', 'heading'], ['Sidebar', 'side', 'boxed'], ['Read to the players', 'read', 'volume']];
}

function _emRows(s, b) {
  const pf = gsOf(b) === GS_PF2, mi = h => `<span class="em-mi">${h}</span>`, gem = mi(uiGemsHtml({ n: 1 }));
  const glyph = k => mi(uiAction(k));
  const all = [{ head: 'Elements' },
    { label: t('Link'), key: '@', icon: mi(uiIcon('link', 16)), run: () => { _emTake(s).insertNode(document.createTextNode('@')); _emAfterAt(s); } },
    // Crystals are spent on a creature's page alone.
    ...(b.ref ? [] : [{ label: t('Counter'), icon: gem, run: () => _emPut(s, emCtrHtml(3)) }]),
    ...(pf ? EM_GLYPHS.map(k => ({ label: t(PF2_COST_WORDS[k]), icon: glyph(k), run: () => _emPut(s, _bpGlyph(k, true)) })) : []),
    { head: 'Blocks' },
    ...emKinds(b).map(([label, kind, icon]) => ({ label: t(label), icon: mi(uiIcon(icon, 16)), run: () => _emBlock(s, kind) }))];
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

// «Ссылка»: the slash and its word became «@», the caret after it, and the picker opens there.
function _emAfterAt(s) {
  const n = s.node, at = n.nodeValue.indexOf('@', s.start);
  const r = document.createRange();
  r.setStart(n, at + 1);
  r.collapse(true);
  getSelection().removeAllRanges();
  getSelection().addRange(r);
  emSlashClose();
  _emInput(s.el);
}

function _emPaintHot() {
  _emSlash.menu.el.querySelectorAll('.ui-menu-row').forEach((row, i) => row.classList.toggle('hot', i === _emSlash.hot));
}

function _emSlashUpdate(el, ed) {
  const q = _emSlashQuery(el), b = ed.block();
  if (!q || !b) { emSlashClose(); return; }
  const s = Object.assign({ el, ed }, q), rows = _emRows(s, b);
  if (!rows.length) { emSlashClose(); return; }
  const r = document.createRange();
  r.setStart(q.node, q.start);
  r.setEnd(q.node, q.start + 1);
  const at = r.getBoundingClientRect();
  if (_emSlash && _emSlash.el === el && motionOpen(_emSlash.menu.el)) {
    Object.assign(_emSlash, s, { rows, hot: 0 });
    _emSlash.menu.set(rows);
  } else {
    _emSlash = Object.assign(s, { rows, hot: 0, menu: uiMenuOpen(at, rows, { gap: 4, typing: true }) });
    uiMenuPoint(_emSlash.menu.el, i => { if (_emSlash) { _emSlash.hot = i; _emPaintHot(); } });
  }
  // Placed on the menu as drawn, and again as the list narrows, so it keeps to its side of the «/» and 8px inside the
  // window as every popup does. A menu stands there at once, so its growing in is cut short.
  motionSettle(_emSlash.menu.el);
  placeSurface(_emSlash.menu.el, at, { side: 'below', gap: 4 });
  _emPaintHot();
  uiTypeListOpen(el, emSlashClose, _emSlashKey);
}

function _emSlashKey(e) {
  if (!motionOpen(_emSlash.menu.el)) return false;
  const rows = _emSlash.rows.filter(it => !it.head), n = rows.length;
  if (e.key === 'ArrowDown') _emSlash.hot = (_emSlash.hot + 1) % n;
  else if (e.key === 'ArrowUp') _emSlash.hot = (_emSlash.hot + n - 1) % n;
  else if (e.key === 'Enter' || e.key === 'Tab') { const it = rows[_emSlash.hot]; emSlashClose(); it.run(); }
  else return false;
  if (_emSlash) _emPaintHot();
  return true;
}

// ── The «@» picker: the notes editor's, offered the page system's spells, articles and creatures ──
function _emAtSource(el, ed) {
  const b = ed.block(), sys = gsOf(b);
  return {
    candidates: () => mxCandidates('monster:' + b.id).filter(c => {
      if (c.kind === 'monster') { const x = cbState.blocks[c.key.slice(8)]; return x && gsOf(x) === sys; }
      if (c.kind !== 'spell' && c.kind !== 'article') return false;
      const r = (c.kind === 'spell' ? spellBookIndex() || [] : articleIndex()).find(x => c.kind + ':' + x.uid === c.key);
      return r && gsOf(r) === sys;
    }),
    // Stored as the notes' mention token, so a one-word name links where the DM put it (entryMarks.js).
    insert: (at, c) => {
      const id = c.id();
      if (!id) return;
      const tok = { kind: c.kind, id, name: c.name }, item = _bpMnItem(tok);
      _emPut({ el, node: at.node, start: at.start, end: at.end }, _bpPill(item, item.name, '', true, tok));
    },
  };
}

// ── The counter's bar: shown under the pointer, hidden a moment after it leaves, so the pointer can cross to it ──
let _emBarTimer = 0, _emBarOn = null;
function _emBar(ctr) {
  clearTimeout(_emBarTimer);
  if (ctr === _emBarOn) return;
  if (_emBarOn) _emBarOn.classList.remove('on');
  _emBarOn = ctr;
  if (ctr) ctr.classList.add('on');
}

function _emStep(btn) {
  const ctr = btn.closest('.em-ctr'), cond = ctr.classList.contains('em-cv'), host = ctr.closest('[data-em]'), n = Math.max(1, Math.min(cond ? 9 : 20, +ctr.dataset.n + +btn.dataset.d));
  ctr.dataset.n = n;
  if (cond) ctr.querySelector('.v').textContent = n; else ctr.querySelector('.sp-pp').outerHTML = _bpCells('', n, null);
  _emInput(host);
}

// ── Bold and italic: a bar of two over the selected words, while they are selected ──
function emStyleWire(page, ed) {
  const b = (icon, k, title) => uiButtonHtml({ kind: 'icon', dense: true, icon, title: t(title), attrs: { 'data-style': k, tabindex: -1 } });
  const bar = _uiNode(uiToolsHtml({ kind: 'over dense', cls: 'em-style', attrs: { hidden: true }, html: b('bold', 'b', 'Bold (Ctrl+B)') + b('italic', 'i', 'Italic (Ctrl+I)') }));
  document.body.appendChild(bar);
  const editor = () => {
    const sel = getSelection(), n = sel.rangeCount && !sel.isCollapsed && sel.anchorNode, at = n && (n.nodeType === 1 ? n : n.parentElement).closest('[data-em]');
    return at && page.contains(at) && at.contains(sel.focusNode) && ed.block() ? at : null;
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
  bar.addEventListener('click', e => { const k = e.target.closest('[data-style]'), at = editor(); if (k && at) { _emStyleSel(at, ed.block(), k.dataset.style); place(); } });
}

// ⚠ The Bestiary's page is wired twice, for an entry and for a fight copy (bestiaryCopy.js): only the `ed` whose block is
// open acts, or one key or click would act twice.
function emWire(el, ed) {
  el.addEventListener('input', e => {
    const f = e.target;
    if (!f.dataset || f.dataset.em === undefined || !ed.block()) return;
    _emSlashUpdate(f, ed);
    neAtInput(f, _emAtSource(f, ed));
  });
  el.addEventListener('keydown', e => {
    const f = e.target;
    if (!f.dataset || f.dataset.em === undefined || !ed.block()) return;
    const k = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && { KeyB: 'b', KeyI: 'i' }[e.code];
    if (k) { e.preventDefault(); e.stopPropagation(); _emStyleSel(f, ed.block(), k); return; }
    if (_emBlockKey(f, e, ed.block())) e.stopPropagation();
  });
  el.addEventListener('beforeinput', e => { if (e.target.dataset && e.target.dataset.em !== undefined && ed.block()) _emSpBefore(e); });
  el.addEventListener('focusout', e => {
    const f = e.target;
    if (!f.dataset || f.dataset.em === undefined) return;
    neAtClose(f);
    if (_emSlash && _emSlash.el === f) emSlashClose();
  });
  el.addEventListener('paste', e => {
    if (!e.target.closest || !e.target.closest('[data-em]') || !ed.block()) return;
    e.preventDefault();
    document.execCommand('insertText', false, (e.clipboardData && e.clipboardData.getData('text/plain')) || '');
  });
  emStyleWire(el, ed);
  el.addEventListener('mousedown', e => { _emSp = null; if (e.target.closest('.em-pm')) e.preventDefault(); });
  el.addEventListener('click', e => { const d = ed.block() && e.target.closest('.em-pm [data-d]'); if (d) _emStep(d); });
  el.addEventListener('mouseover', e => { const c = e.target.closest('.bp-ed .em-ctr'); if (c) _emBar(c); });
  el.addEventListener('mouseout', e => {
    const c = e.target.closest('.em-ctr');
    if (!c || c.contains(e.relatedTarget)) return;
    clearTimeout(_emBarTimer);
    _emBarTimer = setTimeout(() => _emBar(null), EM_HIDE_MS);
  });
}
