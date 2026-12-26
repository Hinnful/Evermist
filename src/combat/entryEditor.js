'use strict';
// entryEditor.js — an entry's text in a monster's edit mode (BACKLOG 378): a plain-text editor whose counters, glyphs
// and first-mention pills are atoms the caret steps over, written back into `t` through entryMarks.js. «/» opens the
// menu of elements and blocks (cbMenu), «@» the notes editor's picker on spells and creatures, and a counter's −/+ bar
// hangs under its crystals. Wired by cbWireEditor, so the entry's page, the Pathfinder page and a fight copy share it.

const EM_HIDE_MS = 300;

// A counter in edit: the plate it has in reading, and the bar under its crystals from their left edge, so a count that
// changes never moves it.
// Inside a spell's pill (`bare`) it has no plate of its own, as in reading.
function emCtrHtml(n, bare) {
  const b = (icon, d, title) => uiButtonHtml({ kind: 'icon', dense: true, icon, title: t(title), attrs: { 'data-d': d, tabindex: -1 } });
  return `<span class="${bare ? 'em-in ' : 'ui-thing-ctl sp-lv '}em-ctr" contenteditable="false" data-n="${n}">${_bpCells('', n, null)}<span class="em-pm">${b('dash', -1, 'One fewer')}${b('plus', 1, 'One more')}</span></span>`;
}

// What an editor's first mentions are drawn from when it is drawn on its own, not with its page.
const _emRc = b => b ? { idx: _bpMentionIdx(b), seen: new Set(), spent: null, n: '', ci: 0 } : null;

// The editor's content: the reading page's blocks (bestiaryPage.js), every mark an atom; `rc` is the page's render.
function _emInner(val, rc) {
  if (rc) Object.assign(rc, { n: '', ci: 0 });
  return bpBlocksHtml(emParse(val), runs => _bpRunsHtml(runs, rc, true), true);
}

function emEdHtml(path, val, ph, rc) {
  return `<span class="bp-t em-ed" contenteditable="plaintext-only" spellcheck="false" data-em data-p="${path}" data-ph="${_cbEsc(t(ph))}">${_emInner(String(val == null ? '' : val), rc)}</span>`;
}

// An atom's stored form, or null for any other node.
function _emAtom(n) {
  const c = n.classList;
  if (!c) return null;
  if (c.contains('em-ctr')) return `{@counter ${n.dataset.n}}`;
  if (c.contains('em-g')) return `{@as ${n.dataset.g}}`;
  if (c.contains('em-mn')) {
    const name = n.dataset.mk ? mpToken(n.dataset.mnm, n.dataset.mk, n.dataset.mid) : (n.querySelector('.tx') || n).textContent;
    const ctr = n.querySelector('.em-ctr');
    return ctr ? `${name}${n.dataset.gap == null ? ' ' : n.dataset.gap}{@counter ${ctr.dataset.n}}` : name;
  }
  return null;
}

// An item's or a cell's one line; its last <br> only holds the caret.
function _emLine(node) {
  let s = '';
  for (const n of node.childNodes) {
    if (n.nodeType === 3) s += n.nodeValue;
    else if (n.nodeName === 'BR') s += n === node.lastChild ? '' : ' ';
    else { const a = _emAtom(n); s += a !== null ? a : _emLine(n); }
  }
  return s.replace(/\n/g, ' ');
}

// The stored text of an editor or of a piece cut from one: a list's items as "- " lines, a table's rows as "| a | b |".
// A block ends its line, so whatever follows it starts the next one.
function _emText(root) {
  let s = '', after = false;
  const put = x => { if (after) { s += '\n'; after = false; } s += x; };
  const walk = node => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { if (n.nodeValue) put(n.nodeValue); continue; }
      if (n.nodeName === 'BR') { put(after ? '' : '\n'); continue; }
      const a = _emAtom(n);
      if (a !== null) { put(a); continue; }
      if (n.classList && n.classList.contains('em-bk')) {
        const rows = n.classList.contains('em-ul') ? [...n.querySelectorAll('.em-li')].map(li => '- ' + _emLine(li))
          : [...n.querySelectorAll('.em-tr')].map(tr => '|' + [...tr.querySelectorAll('.em-td')].map(td => { const x = _emLine(td).trim(); return x ? ` ${x} ` : ' '; }).join('|') + '|');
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

function _emOffset(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !el.contains(sel.anchorNode)) return null;
  const r = document.createRange();
  r.selectNodeContents(el);
  r.setEnd(sel.anchorNode, sel.anchorOffset);
  return _emText(r.cloneContents()).length;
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

// The editor drawn again from `text`, the caret at `caret` (an offset in the text): a private-use character marks the
// spot through the drawing and is taken out after it.
const EM_CARET = '\uE000';
function _emRedraw(el, b, text, caret) {
  el.innerHTML = _emInner(text.slice(0, caret) + EM_CARET + text.slice(caret), _emRc(b));
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), r = document.createRange();
  let n = w.nextNode();
  while (n && !n.nodeValue.includes(EM_CARET)) n = w.nextNode();
  if (!n) { r.selectNodeContents(el); r.collapse(false); } else {
    const at = n.nodeValue.indexOf(EM_CARET);
    n.nodeValue = n.nodeValue.replace(EM_CARET, '');
    if (n.nodeValue) r.setStart(n, at);
    else { const br = document.createElement('br'); n.replaceWith(br); r.setStartBefore(br); }
  }
  _emCaretAt(r);
  _emInput(el);
}

// The line round `off`: where it starts and ends in `text`.
function _emLineAt(text, off) {
  const from = text.lastIndexOf('\n', off - 1) + 1, nl = text.indexOf('\n', off);
  return { from, to: nl < 0 ? text.length : nl };
}

// A list and a table are typed as they read. In an item Enter adds the next one, and Enter on an empty item or Backspace
// at an item's start leaves the list; in a table Tab moves to the next cell, and Tab in the last cell adds a row.
function _emBlockKey(el, e, b) {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return false;
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || !el.contains(sel.anchorNode)) return false;
  const at = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
  const td = at.closest('.em-td'), li = at.closest('.em-li');
  if (td && el.contains(td) && (e.key === 'Tab' || e.key === 'Enter')) {
    e.preventDefault();
    const cells = [...el.querySelectorAll('.em-td')], i = cells.indexOf(td) + (e.shiftKey ? -1 : 1);
    if (cells[i]) { _emCaretEnd(cells[i]); return true; }
    if (i < 0 || e.key === 'Enter') return true;
    const text = _emText(el), { to } = _emLineAt(text, _emOffset(el));
    _emRedraw(el, b, text.slice(0, to) + '\n|' + ' |'.repeat(td.parentElement.children.length) + text.slice(to), to + 2);
    return true;
  }
  if (!li || !el.contains(li) || (e.key !== 'Enter' && e.key !== 'Backspace')) return false;
  const text = _emText(el), off = _emOffset(el), { from, to } = _emLineAt(text, off);
  const leave = () => _emRedraw(el, b, text.slice(0, from) + text.slice(from + 2), from);
  if (e.key === 'Backspace') { if (off !== from + 2) return false; leave(); }
  else if (!text.slice(from + 2, to).trim()) leave();
  else _emRedraw(el, b, text.slice(0, off) + '\n- ' + text.slice(off), off + 3);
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
  _emSlash = null;
  cbCloseMenu();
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
  const r = _emTake(s), tp = document.createElement('template');
  tp.innerHTML = html;
  const atom = tp.content.firstChild, next = r.endContainer.nodeType === 3 ? r.endContainer.nodeValue.slice(r.endOffset) : '';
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
  const el = s.el, ed = s.ed, b = ed.block(), off = _emOffset(el) || 0, text = _emText(el), { from, to } = _emLineAt(text, off);
  const line = text.slice(from, to), item = /^- /.test(line);
  if (kind === 'head') { _emSection(el, ed, b, text, from, to); return; }
  if (kind === 'list' && !item) _emRedraw(el, b, text.slice(0, from) + '- ' + text.slice(from), off + 2);
  else if (kind === 'text' && item) _emRedraw(el, b, text.slice(0, from) + text.slice(from + 2), Math.max(from, off - 2));
  else if (kind === 'table' && !line.trim()) _emRedraw(el, b, text.slice(0, from) + '| | |\n| | |' + text.slice(to), from + 1);
  else if (kind === 'table') _emRedraw(el, b, text.slice(0, to) + '\n| | |\n| | |' + text.slice(to), to + 2);
  else _emInput(el);
}

function _emSection(el, ed, b, text, from, to) {
  const parts = el.dataset.p.split('.'), arr = b.secs[parts[1]], i = +parts[2], rest = text.slice(to + 1);
  arr[i].t = emTrimEnds(text.slice(0, from).replace(/\n$/, ''));
  arr.splice(i + 1, 0, { n: text.slice(from, to).trim() || t('Section'), t: '', h: 1 }, ...(rest ? [{ n: '', t: rest }] : []));
  ed.edited('secs');
  cbSave();
  ed.redraw();
  const f = document.querySelector(`#bs-page [data-p="secs.${parts[1]}.${i + 1}.n"]`);
  if (!f) return;
  f.focus();
  const r = document.createRange();
  r.selectNodeContents(f);
  r.collapse(false);
  _emCaretAt(r);
}

function _emRows(s, b) {
  const pf = gsOf(b) === GS_PF2, mi = h => `<span class="em-mi">${h}</span>`, gem = mi(`<span class="sp-pp"><i>${BP_GEM}</i></span>`);
  const glyph = k => mi(uiAction(k));
  const all = [{ head: t('Elements') },
    { label: t('Link'), key: '@', icon: mi(uiIcon('link', 16)), pick: () => { _emTake(s).insertNode(document.createTextNode('@')); _emAfterAt(s); } },
    { label: t('Counter'), icon: gem, pick: () => _emPut(s, emCtrHtml(3)) },
    ...(pf ? EM_GLYPHS.map(k => ({ label: t(PF2_COST_WORDS[k]), icon: glyph(k), pick: () => _emPut(s, _bpGlyph(k, true)) })) : []),
    { head: t('Blocks') },
    ...[['Text', 'text', 'paragraph'], ['List', 'list', 'list'], ['Table', 'table', 'table'], ['Section', 'head', 'heading']]
      .map(([label, kind, icon]) => ({ label: t(label), icon: mi(uiIcon(icon, 16)), pick: () => _emBlock(s, kind) }))];
  const q = s.q.toLowerCase(), out = [];
  let head = null;
  for (const it of all) {
    if (it.head) { head = it; continue; }
    if (q && !it.label.toLowerCase().includes(q)) continue;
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
  const rows = _emSlash.rows.filter(it => !it.head);
  document.querySelectorAll('#cb-menu [data-i]').forEach(d => d.classList.toggle('hot', _emSlash.rows[+d.dataset.i] === rows[_emSlash.hot]));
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
  if (_emSlash && _emSlash.el === el && document.getElementById('cb-menu')) {
    Object.assign(_emSlash, s, { rows, hot: 0 });
    _emSlash.menu.set(rows);
  } else _emSlash = Object.assign(s, { rows, hot: 0, menu: cbMenu(rows, at, null, true) });
  // Placed on the menu as drawn, and again as the list narrows, so it keeps to its side of the «/» and 8px inside the
  // window as every popup does. A menu stands there at once, so its growing in is cut short.
  motionSettle(_emSlash.menu.el);
  placeSurface(_emSlash.menu.el, at, { side: 'below', gap: 4 });
  _emPaintHot();
}

function _emSlashKey(e) {
  if (!_emSlash || !document.getElementById('cb-menu')) return false;
  const rows = _emSlash.rows.filter(it => !it.head), n = rows.length;
  if (e.key === 'Escape') emSlashClose();
  else if (e.key === 'ArrowDown') _emSlash.hot = (_emSlash.hot + 1) % n;
  else if (e.key === 'ArrowUp') _emSlash.hot = (_emSlash.hot + n - 1) % n;
  else if (e.key === 'Enter' || e.key === 'Tab') { const it = rows[_emSlash.hot]; emSlashClose(); it.pick(); }
  else return false;
  if (_emSlash) _emPaintHot();
  e.preventDefault();
  return true;
}

// ── The «@» picker: the notes editor's, offered the page system's spells and creatures ──
function _emAtSource(el, ed) {
  const b = ed.block(), sys = gsOf(b);
  return {
    candidates: () => mxCandidates('monster:' + b.id).filter(c => {
      if (c.kind === 'monster') { const x = cbState.blocks[c.key.slice(8)]; return x && gsOf(x) === sys; }
      if (c.kind !== 'spell') return false;
      const r = (spellBookIndex() || []).find(x => 'spell:' + x.uid === c.key);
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
  const ctr = btn.closest('.em-ctr'), host = ctr.closest('[data-em]'), n = Math.max(1, Math.min(20, +ctr.dataset.n + +btn.dataset.d));
  ctr.dataset.n = n;
  ctr.querySelector('.sp-pp').outerHTML = _bpCells('', n, null);
  _emInput(host);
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
    if (_emSlashKey(e) || neAtKey(f, e) || _emBlockKey(f, e, ed.block())) e.stopPropagation();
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
