'use strict';
// linkPick.js — the list «@» opens at the caret, in a note (note.js) and in a text with marks (richTyping.js) alike: what a link can
// lead to, narrowed by the words after the «@», and under it the kinds a name nobody has yet can be made in. Its keys are the
// caret's: the arrows, Enter or Tab, Esc puts it away alone.
//
// ⚠ EVERY NAME IS DRAWN AS WORDS: names arrive from imported files.

const PICK_MAX = 8;

let _pick = null;       // the open list: { el, node, start, end, items, at, pop }

function _pickShut(el) {
  if (!_pick || (el && _pick.el !== el)) return;
  const pop = _pick.pop;
  uiTypeListShut(_pick.el);
  motionHide(pop, 'menu', { done: () => pop.remove() });
  _pick = null;
}

// The "@words" before the caret, in the text node it sits in; null when there is none.
function _pickQuery(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed || sel.anchorNode.nodeType !== 3 || !el.contains(sel.anchorNode)) return null;
  const node = sel.anchorNode, upto = node.nodeValue.slice(0, sel.anchorOffset);
  const m = upto.match(/(^|\s)@([^@\n[]{0,30})$/);
  return m ? { node, start: upto.length - m[2].length - 1, end: upto.length, q: m[2] } : null;
}

// A menu row: the name, and its kind and place where the key would be.
const _pickRow = (text, small, i) => uiMenuRow({ check: false, label: text, key: small, attrs: { 'data-i': i } });

// src: all() what there is, [{ name, word, where }], put(at, one) the picked one in place of the words; and where a name can be made
// new, kinds [[kind, words]] and make(at, kind, name).
function _pickUpdate(el, src) {
  const at = _pickQuery(el);
  if (!at) { _pickShut(); return; }
  const all = src.all(), hits = uiFindFirst(all, at.q).slice(0, PICK_MAX);
  const named = src.kinds && at.q.trim() && !all.some(c => uiFold(c.name) === uiFold(at.q));
  const items = hits.map(c => ({ label: c.name, small: _kt(c.word) + (c.where ? ', ' + c.where : ''), run: () => { _pickShut(); src.put(at, c); } }));
  const pop = _pick ? _pick.pop : uiMenu({ cls: 'pick-pop', attrs: { 'data-no-i18n': true } });
  pop.textContent = '';
  items.forEach((it, i) => pop.append(_pickRow(it.label, it.small, i)));
  if (named) {
    // The heading names the kinds under it: a Labelled, the kinds in one box so they keep touching.
    const grp = uiLabelled({ sub: { tag: 'div', label: _kt('Create “{name}” in', { name: at.q.trim() }) }, html: '<div></div>' }), kinds = grp.lastChild;
    pop.append(grp);
    for (const [kind, word] of src.kinds) {
      kinds.append(_pickRow(_kt(word), '', items.length));
      items.push({ run: () => src.make(at, kind, at.q.trim()) });
    }
  }
  if (!items.length) pop.append(uiNote({ tag: 'div', label: _kt('Keep typing a name') }));
  _pick = { el, ...at, items, at: 0, pop };
  uiTypeListOpen(el, _pickShut, _pickKey);
  const fresh = !pop.isConnected;
  if (fresh) {
    document.body.appendChild(pop);
    pop.dataset.keepsFocus = '';
    pop.addEventListener('mousedown', e => {
      e.preventDefault();
      const row = e.target.closest('[data-i]');
      if (row && _pick) _pick.items[+row.dataset.i].run();
    });
    uiMenuPoint(pop, i => { if (_pick) { _pick.at = i; _pickPaint(); } });
  }
  _pickPaint();
  const r = document.createRange();
  r.setStart(at.node, at.end);
  r.collapse(true);
  const box = r.getClientRects()[0] || el.getBoundingClientRect();
  placeSurface(pop, { left: box.left, top: box.top, right: box.right, bottom: box.bottom }, { side: 'below', gap: 4 });
  if (fresh) motionShow(pop, 'menu', { from: { x: box.left, y: box.bottom } });
}

function _pickPaint() {
  if (_pick) for (const d of _pick.pop.querySelectorAll('[data-i]')) d.classList.toggle('hot', +d.dataset.i === _pick.at);
}

// The open list's keys: true for one it took.
function _pickKey(e) {
  const p = _pick, n = p.items.length;
  if (e.key === 'ArrowDown' && n) { p.at = (p.at + 1) % n; _pickPaint(); }
  else if (e.key === 'ArrowUp' && n) { p.at = (p.at + n - 1) % n; _pickPaint(); }
  else if ((e.key === 'Enter' || e.key === 'Tab') && n) p.items[p.at].run();
  else return false;
  return true;
}
