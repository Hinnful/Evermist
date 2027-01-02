'use strict';
// rich.js — `kit.rich`: a text typed with its marks in it, wherever a page has one. Every mark is an atom the caret steps over, drawn
// as it is read (richText.js) and told back as the plain text it is stored as (entryMarks.js, pure). Here are the text and its
// caret, Enter and Tab in a list or a table, bold and italic. What is typed to get a mark («/», «@») is richTyping.js.

const RICH_CARET = '\uE000';

// The text's drawing: the reading page's blocks, every mark an atom; `rc` as richText.js has it.
function _richInner(text, rc) {
  if (rc) Object.assign(rc, { n: '', ci: 0 });
  return rtBlocks(emParse(text), rc, true);
}

// path: the value's name on its page; ph: what an empty one says; names: what the texts of the page share (rc).
kit.rich = (path, text, ph, names) => _kn(uiEditHtml({ long: true, cls: 'em-ed', ph: _kt(ph), html: _richInner(String(text == null ? '' : text), names), attrs: { 'data-em': true, 'data-p': path } }));

// An atom's stored form, or null for any other node. An open link is the one it was until it is left.
function _richAtom(n) {
  const c = n.classList;
  if (!c) return null;
  if (_richOpen && n === _richOpen.box) return _richAtom(_richOpen.atom);
  if (c.contains('em-cv')) return _richInStyle(n, n.dataset.nm + n.dataset.gap + n.dataset.n);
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
const _richNodeWords = n => _richInStyle(n, n.nodeValue);
function _richInStyle(n, s) {
  const p = n.parentElement, b = !!(p && p.closest('b')), i = !!(p && p.closest('i'));
  return b || i ? emStyled(s, b, i) : s;
}

// An item's or a cell's one line; its last <br> only holds the caret.
function _richLine(node) {
  let s = '';
  for (const n of node.childNodes) {
    if (n.nodeType === 3) s += _richNodeWords(n);
    else if (n.nodeName === 'BR') s += n === node.lastChild ? '' : ' ';
    else { const a = _richAtom(n); s += a !== null ? a : _richLine(n); }
  }
  return s.replace(/\n/g, ' ');
}

// A block's lines as they are stored, each under its mark.
function _richBlockLines(n) {
  const lines = (sel, mark) => [...n.querySelectorAll(sel)].map(x => mark + _richLine(x)), c = n.classList, box = n.querySelector('.em-box');
  if (c.contains('em-ul')) return lines('.em-li', '- ');
  if (c.contains('em-sub')) return ['### ' + _richLine(n)];
  if (box) return lines('.em-bl', box.classList.contains('read') ? '>> ' : '> ');
  return [...n.querySelectorAll('.em-tr')].map(tr => '|' + [...tr.querySelectorAll('.em-td')].map(td => { const x = _richLine(td).trim(); return x ? ` ${x} ` : ' '; }).join('|') + '|');
}

// The stored text of an editor or of a piece cut from one: a list's items as "- " lines, a table's rows as "| a | b |".
// A block ends its line, so whatever follows it starts the next one.
function _richText(root) {
  let s = '', after = false;
  const put = x => { if (after) { s += '\n'; after = false; } s += x; };
  const walk = node => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { if (n.nodeValue) put(_richNodeWords(n)); continue; }
      if (n.nodeName === 'BR') { put(after ? '' : '\n'); continue; }
      const a = _richAtom(n);
      if (a !== null) { put(a); continue; }
      if (n.classList && n.classList.contains('em-bk')) {
        const rows = _richBlockLines(n);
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
function _richValue(el) { return emTrimEnds(_richText(el)); }

// The editor's text with `marks` standing where the selection's ends are: put into a copy, so the page and its caret are
// left alone. Null when the selection is not in it.
function _richMarked(el, marks) {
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
  const text = _richText(copy);
  return marks.every(m => text.includes(m)) ? text : null;
}

// { text, off }: the editor's text and the caret's place in it.
function _richCaret(el) {
  const s = _richMarked(el, [RICH_CARET]);
  return s === null ? { text: _richText(el), off: 0 } : { text: s.replace(RICH_CARET, ''), off: s.indexOf(RICH_CARET) };
}

function _richCaretAt(r) {
  r.collapse(true);
  getSelection().removeAllRanges();
  getSelection().addRange(r);
}

// The caret at the end of an item or a cell, before the <br> that holds an empty one open.
function _richCaretEnd(node) {
  const r = document.createRange();
  if (node.lastChild && node.lastChild.nodeName === 'BR') r.setStartBefore(node.lastChild);
  else { r.selectNodeContents(node); r.collapse(false); }
  _richCaretAt(r);
}

// A mark found in the drawn editor and taken out: where it stood, as [node, offset]; null when it is not there.
function _richUnmark(el, mark) {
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
function _richRedraw(el, o, text, caret) {
  el.innerHTML = _richInner(text.slice(0, caret) + RICH_CARET + text.slice(caret), o.names());
  const at = _richUnmark(el, RICH_CARET), r = document.createRange();
  if (at) r.setStart(...at); else { r.selectNodeContents(el); r.collapse(false); }
  _richCaretAt(r);
  _richInput(el);
}

// The selected words in bold or italic, or plain again; the selection stays.
function _richStyleSel(el, o, k) {
  const text = _richMarked(el, EM_SEL);
  if (text === null || getSelection().isCollapsed) return;
  el.innerHTML = _richInner(emStyle(text, k), o.names());
  const [from, to] = EM_SEL.map(m => _richUnmark(el, m));
  if (from && to) getSelection().setBaseAndExtent(from[0], Math.min(from[1], from[0].nodeType === 3 ? from[0].nodeValue.length : from[1]), to[0], to[1]);
  _richInput(el);
}

// The line round `off`: where it starts and ends in `text`.
function _richLineAt(text, off) {
  const from = text.lastIndexOf('\n', off - 1) + 1, nl = text.indexOf('\n', off);
  return { from, to: nl < 0 ? text.length : nl };
}

// The line's mark, and whether nothing but a style's opening stands between it and `off`.
const RICH_LINE_MARK = /^(?:- |>>? |### )/;
const _richMarkLen = line => (RICH_LINE_MARK.exec(line) || [''])[0].length;

// A list and a table are typed as they read. In an item, a sidebar's line or a reading's Enter adds the next one, and Enter
// on an empty one or Backspace at its start makes it plain text; after a sub-heading Enter begins plain text; in a table Tab moves to the next cell, and Tab in the last cell adds a row.
function _richBlockKey(el, e, o) {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || !el.contains(sel.anchorNode)) return false;
  const at = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
  const td = at.closest('.em-td'), li = at.closest('.em-li, .em-bl, .em-sub');
  if (td && el.contains(td) && (e.key === 'Tab' || e.key === 'Enter')) {
    e.preventDefault();
    const cells = [...el.querySelectorAll('.em-td')], i = cells.indexOf(td) + (e.shiftKey ? -1 : 1);
    if (cells[i]) { _richCaretEnd(cells[i]); return true; }
    if (i < 0 || e.key === 'Enter') return true;
    const { text, off } = _richCaret(el), { to } = _richLineAt(text, off);
    _richRedraw(el, o, text.slice(0, to) + '\n|' + ' |'.repeat(td.parentElement.children.length) + text.slice(to), to + 2);
    return true;
  }
  if (!li || !el.contains(li) || (e.key !== 'Enter' && e.key !== 'Backspace')) return false;
  const { text, off } = _richCaret(el), { from, to } = _richLineAt(text, off), len = _richMarkLen(text.slice(from, to)), mark = text.slice(from, from + len);
  const leave = () => _richRedraw(el, o, text.slice(0, from) + text.slice(from + len), from);
  if (e.key === 'Backspace') { if (/[^{@bi ]/.test(text.slice(from + len, off)) || off < from + len) return false; leave(); }
  else if (!text.slice(from + len, to).trim()) leave();
  else { const next = '\n' + (mark === '### ' ? '' : mark); _richRedraw(el, o, text.slice(0, off) + next + text.slice(off), off + next.length); }
  e.preventDefault();
  return true;
}

function _richInput(el) { el.dispatchEvent(new Event('input', { bubbles: true })); }
