'use strict';
// richPill.js — a link opened in a text typed with its marks (rich.js): the page of blocks' own open link (docPill.js), the same pill with the caret in
// its name. Pressed, or stepped into with an arrow, or bitten by Backspace or Delete beside it; left, a name the screen knows is its link and any
// other stands dashed, emptied it goes. `kit.wire`'s `rich` answers named(kind, name) as kit.doc's does.

let _richOpen = null;   // { atom (taken out of the page), box, el, o, kind, was }

const _richKind = atom => { const d = atom.querySelector('.ui-mention') || atom; return d.dataset.mon !== undefined ? 'monster' : d.dataset.art !== undefined || d.dataset.rule ? 'article' : 'spell'; };
const _richName = atom => { const n = atom.querySelector('.ui-mention') || atom; return n.textContent; };

function _richPillOpen(atom, el, o, at) {
  _richPillShut();
  const name = _richName(atom), box = _uiNode(`<span class="doc-m" contenteditable="false">${docPillHtml(name, _richKind(atom))}</span>`);
  atom.replaceWith(box);
  _richOpen = { atom, box, el, o, kind: _richKind(atom), was: name };
  const f = box.querySelector('input'), i = at === undefined ? name.length : at;
  f.focus({ preventScroll: true });
  f.setSelectionRange(i, i);
  uiTypeListOpen(f, () => _richPillShut(1), () => false);   // Esc leaves the link alone, its caret after it
  return f;
}

// `side`: where the caret goes after it, -1 before the link, 1 after it; none when a press decides.
function _richPillShut(side) {
  const p = _richOpen;
  if (!p) return;
  _richOpen = null;
  const name = p.box.querySelector('input').value.replace(/\s+/g, ' ').trim();
  let now = p.atom;
  if (!name) now = null;
  else if (name !== p.was) {
    const hit = p.o.named(p.kind, name), tok = hit || { kind: p.kind, id: 'none', name: uiCapital(name) };
    now = _uiNode(_rtLink(hit ? _kitAsk.links.point(tok) : { ...tok, gone: true }, tok.name, '', true, tok));
  }
  const spot = document.createTextNode('');
  p.box.before(spot);
  if (now) { p.box.replaceWith(now); if (side !== -1) now.after(spot); } else p.box.remove();
  if (side) { p.el.focus({ preventScroll: true }); const r = document.createRange(); r.setStart(spot, 0); _richCaretAt(r); }
  if (now !== p.atom) _richInput(p.el);
}

// The mark right beside the caret that way, when it is a link.
function _richBeside(el, by) {
  const s = getSelection();
  if (!s.isCollapsed || !el.contains(s.anchorNode)) return null;
  let n = s.anchorNode, i = s.anchorOffset;
  if (n.nodeType === 3) { if (by < 0 ? i > 0 : i < n.nodeValue.length) return null; n = by < 0 ? n.previousSibling : n.nextSibling; } else n = n.childNodes[by < 0 ? i - 1 : i];
  while (n && n.nodeType === 3 && !n.nodeValue) n = by < 0 ? n.previousSibling : n.nextSibling;
  return n && n.classList && n.classList.contains('em-mn') ? n : null;
}

// A key of the text beside a link; true for one that went into it.
function _richPillKey(el, e, o) {
  const by = { ArrowLeft: -1, Backspace: -1, ArrowRight: 1, Delete: 1 }[e.key], atom = by && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && _richBeside(el, by);
  if (!atom) return false;
  const f = _richPillOpen(atom, el, o, by < 0 ? undefined : 0);
  if (e.key === 'Backspace' || e.key === 'Delete') { f.value = by < 0 ? f.value.slice(0, -1) : f.value.slice(1); const i = by < 0 ? f.value.length : 0; f.setSelectionRange(i, i); _richPillDraw(f); }
  e.preventDefault();
  return true;
}
const _richPillDraw = f => { f.previousElementSibling.textContent = f.value; };

function _richPillWire(page, o) {
  const mine = e => o.on() && _richOpen && _richOpen.box.contains(e.target);
  page.addEventListener('mousedown', e => {
    if (!o.on() || mine(e)) return;
    const atom = e.button === 0 && e.target.closest('[data-em] .em-mn'), el = atom && atom.closest('[data-em]');
    if (!atom) { _richPillShut(); return; }
    const c = document.caretRangeFromPoint(e.clientX, e.clientY), at = c && atom.contains(c.startContainer) && c.startContainer.nodeType === 3 ? c.startOffset : undefined;
    e.preventDefault();
    _richPillOpen(atom, el, o, at);
  });
  page.addEventListener('input', e => { if (mine(e)) { e.stopPropagation(); _richPillDraw(e.target); } }, true);
  uiFieldWire(page, { on: '[data-em] .doc-pill input', commit: () => { if (document.hasFocus()) _richPillShut(); }, enter: () => _richPillShut(1), keys: (e, f) => {
    const one = f.selectionStart === f.selectionEnd && !e.shiftKey && !e.ctrlKey && !e.metaKey;
    if (e.key === 'Tab') { _richPillShut(1); return true; }
    if (one && ((e.key === 'ArrowLeft' && !f.selectionStart) || (e.key === 'Backspace' && !f.value))) { _richPillShut(-1); return true; }
    if (one && e.key === 'ArrowRight' && f.selectionStart === f.value.length) { _richPillShut(1); return true; }
    return false;
  } });
}
