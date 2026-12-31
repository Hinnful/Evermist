'use strict';
// note.js — a note: plain words with links in them, and what stands round it. The field is contenteditable="plaintext-only", its links
// non-editable labels; its `value` reads and writes the stored text (mentionPlan.js, pure), as a textarea's does. What a link leads to,
// what it is called now and what «@» offers are the app's (`links`, frame.js).
//
// ⚠ EVERY NAME IS DRAWN AS WORDS: names arrive from imported files.
// ⚠ UNDO IS THE NOTE'S OWN. A label put in by script is not in the browser's undo stack, so Ctrl+Z is handled here.

const NOTE_BURST_MS = 1000;

const _noteFull = () => kit.notice(_kt('This note is full. Shorten it to add more.'));

// ─── Stored text ↔ page ──────────────────────────────────────────────────────

function _noteLabel(p) {
  const s = _uiNode(uiMentionHtml({ cls: 'mn', attrs: { contenteditable: 'false', 'data-no-i18n': true } }));
  s.dataset.kind = p.kind;
  s.dataset.id = p.id;
  s.dataset.name = p.name;
  _noteLabelPaint(s);
  return s;
}

// Blue while what it leads to is there (a fight or a creature red, as an enemy), dashed when it is not; the words are its name now,
// or the stored ones once it is gone.
function _noteLabelPaint(s) {
  const r = _kitAsk.links.find(s.dataset.kind, s.dataset.id);
  s.textContent = r && r.name != null ? r.name : s.dataset.name;
  s.classList.toggle('miss', !r);
}

function _noteRender(el, text) {
  el.textContent = '';
  for (const p of mpParse(text)) el.appendChild(p.text !== undefined ? document.createTextNode(p.text) : _noteLabel(p));
}

function _noteText(node) {
  let s = '';
  for (const n of node.childNodes) {
    if (n.nodeType === 3) s += n.nodeValue;
    else if (n.nodeName === 'BR') s += '\n';
    else if (n.classList && n.classList.contains('mn')) s += mpToken(n.dataset.name, n.dataset.kind, n.dataset.id);
    else {
      if ((n.nodeName === 'DIV' || n.nodeName === 'P') && s && !s.endsWith('\n')) s += '\n';
      s += _noteText(n);
    }
  }
  return s;
}

const _noteValue = el => (!el.textContent && !el.querySelector('.mn') ? '' : _noteText(el));

// ─── Caret ───────────────────────────────────────────────────────────────────

function _noteOffset(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !el.contains(sel.anchorNode)) return null;
  const r = document.createRange();
  r.selectNodeContents(el);
  r.setEnd(sel.anchorNode, sel.anchorOffset);
  return _noteText(r.cloneContents()).length;
}

function _noteCaret(el, off) {
  const r = document.createRange();
  let left = off;
  for (const n of el.childNodes) {
    if (left === null) break;
    const len = _noteText({ childNodes: [n] }).length;
    if (n.nodeType === 3 && left <= len) { r.setStart(n, left); r.collapse(true); left = -1; break; }
    left -= len;
    if (left < 0) { r.setStartAfter(n); r.collapse(true); left = -1; break; }
  }
  if (left !== -1) { r.selectNodeContents(el); r.collapse(false); }
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}

// ─── Undo ────────────────────────────────────────────────────────────────────

const _noteSteps = new WeakMap();   // a note -> { h: its texts and their carets, i: the one shown, t, burst }
function _noteHist(el) {
  if (!_noteSteps.has(el)) _noteSteps.set(el, { h: [{ v: _noteValue(el), c: null }], i: 0, t: 0, burst: false });
  return _noteSteps.get(el);
}

function _noteSnap(el, force) {
  const s = _noteHist(el), v = _noteValue(el);
  if (v === s.h[s.i].v) return;
  const now = Date.now(), entry = { v, c: _noteOffset(el) };
  s.h.length = s.i + 1;
  if (!force && s.burst && s.i > 0 && now - s.t < NOTE_BURST_MS) s.h[s.i] = entry; else { s.h.push(entry); s.i++; }
  s.t = now;
  s.burst = !force;
}

function _noteStep(el, d) {
  const s = _noteHist(el), j = s.i + d;
  if (j < 0 || j >= s.h.length) return;
  s.i = j;
  s.burst = false;
  _noteRender(el, s.h[j].v);
  _noteCaret(el, s.h[j].c);
  _noteTold(el);
}

const _noteTold = el => el.dispatchEvent(new Event('input', { bubbles: true }));

// ─── A link put in ───────────────────────────────────────────────────────────

// In place of the "@words", or of the dashed label `old`; unless the note would pass its length.
function _notePut(el, at, link, old) {
  _pickShut();
  if (!link || !link.id) return;
  const token = mpToken(link.name, link.kind, link.id), gone = old ? mpToken(old.dataset.name, old.dataset.kind, old.dataset.id) : at.node.nodeValue.slice(at.start, at.end);
  const text = _noteValue(el);
  if (!mpFits(text.slice(0, text.length - gone.length), token, _kitAsk.links.longest())) {
    kit.notice(_kt('This note is full, so the link was not added.'));
    return;
  }
  const label = _noteLabel(link), sp = document.createTextNode(' ');
  if (old) old.replaceWith(label);
  else {
    const r = document.createRange();
    r.setStart(at.node, at.start);
    r.setEnd(at.node, at.end);
    r.deleteContents();
    r.insertNode(sp);
    r.insertNode(label);
    const c = document.createRange();
    c.setStartAfter(sp);
    c.collapse(true);
    getSelection().removeAllRanges();
    getSelection().addRange(c);
  }
  _noteSnap(el, true);
  _noteTold(el);
  // A menu row took the focus before it ran, so the note was saved without this link.
  if (document.activeElement !== el) uiFieldSave(el);
}

const _noteLinks = el => ({ all: () => _kitAsk.links.offers(el.dataset.about || ''), kinds: _kitAsk.links.kinds,
  put: (at, c) => _notePut(el, at, { name: c.name, kind: c.kind, id: c.id() }),
  make(at, kind, name) { const made = _kitAsk.links.make(kind, name); if (made) _notePut(el, at, made); } });

// A dashed label pressed: what its name can be made as.
function _noteMissing(el, label) {
  const name = label.dataset.name, L = _kitAsk.links;
  uiMenuOpen(() => label, [{ label: _kt('Create “{name}” in', { name }), raw: true, off: true }].concat(L.kinds.map(([kind, word]) => ({
    label: word, run: () => { const made = L.make(kind, name); if (made) _notePut(el, null, made, label); } }))), { gap: 2, keepsFocus: true });
}

// ─── Wiring ──────────────────────────────────────────────────────────────────

function _noteCopy(el, e, cut) {
  const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed || !el.contains(sel.anchorNode)) return;
  e.clipboardData.setData('text/plain', _noteText(sel.getRangeAt(0).cloneContents()));
  e.preventDefault();
  if (cut) document.execCommand('delete');
}

function _notePaste(el, e) {
  e.preventDefault();
  const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
  if (!text) return;
  // ⚠ execCommand fires no beforeinput, so the length check there never sees a paste.
  const sel = getSelection();
  const gone = sel.rangeCount && !sel.isCollapsed && el.contains(sel.anchorNode) ? _noteText(sel.getRangeAt(0).cloneContents()).length : 0;
  if (!mpFits(_noteValue(el).slice(gone), text, _kitAsk.links.longest())) { _noteFull(); return; }
  document.execCommand('insertText', false, text);
  if (text.includes('@[')) {
    const off = _noteOffset(el);
    _noteRender(el, _noteValue(el));
    _noteCaret(el, off);
    _noteSnap(el, true);
  }
}

function _noteBefore(el, e) {
  if (e.inputType === 'historyUndo') { e.preventDefault(); _noteStep(el, -1); return; }
  if (e.inputType === 'historyRedo') { e.preventDefault(); _noteStep(el, 1); return; }
  if (!/^insert/.test(e.inputType)) return;
  const add = e.data != null ? e.data : e.dataTransfer ? e.dataTransfer.getData('text/plain') : /Paragraph|LineBreak/.test(e.inputType) ? '\n' : '';
  if (!mpFits(_noteValue(el), add, _kitAsk.links.longest())) { e.preventDefault(); _noteFull(); }
}

function _noteKey(el, e) {
  if (!e.ctrlKey && !e.metaKey) return;
  if (e.code === 'KeyZ') { e.preventDefault(); _noteStep(el, e.shiftKey ? 1 : -1); return; }
  if (e.code === 'KeyY') { e.preventDefault(); _noteStep(el, 1); }
}

// Makes `el` a note: `value` and `placeholder` behave as a textarea's.
function _noteInit(el) {
  if (el.classList.contains('ne')) return el;
  if (!el.hasAttribute('contenteditable')) el.setAttribute('contenteditable', 'plaintext-only');
  el.spellcheck = false;
  el.classList.add('ne');
  Object.defineProperty(el, 'value', {
    get() { return _noteValue(el); },
    set(v) { _pickShut(el); _noteSteps.delete(el); _noteRender(el, String(v == null ? '' : v)); },
  });
  el.addEventListener('keydown', e => _noteKey(el, e));
  el.addEventListener('beforeinput', e => _noteBefore(el, e));
  el.addEventListener('input', () => {
    if (!el.textContent && !el.querySelector('.mn') && el.firstChild) el.textContent = '';
    _noteSnap(el, false);
    _pickUpdate(el, _noteLinks(el));
  });
  el.addEventListener('blur', () => { _pickShut(el); linkCardHide(); });
  el.addEventListener('copy', e => _noteCopy(el, e, false));
  el.addEventListener('cut', e => _noteCopy(el, e, true));
  el.addEventListener('paste', e => _notePaste(el, e));
  el.addEventListener('mousedown', e => { if (e.target.closest('.mn')) e.preventDefault(); });
  el.addEventListener('click', e => {
    const label = e.target.closest('.mn');
    if (!label) return;
    linkCardHide();
    if (label.classList.contains('miss')) _noteMissing(el, label); else _kitAsk.links.open(label.dataset.kind, label.dataset.id);
  });
  return el;
}

_KIT_MOUNTS.note = (el, tell) => { uiFieldWire(_noteInit(el), { commit: () => tell('save', { value: el.value }) }); return {}; };

// ─── The parts ───────────────────────────────────────────────────────────────

const _namedRow = (r, i, act) => _kn(uiRowHtml({ ink: true, cls: 'ap', label: r.name, meta: r.meta, attrs: { 'data-no-i18n': true, 'data-key': r.key, ..._kitDoes({ act, at: i }) } }));
// The rows, each telling `act` its place, then the line that says there are none (yet).
const _namedRows = (rows, reading, act) => {
  const hint = !rows.length && !reading ? 'No note mentions this yet.' : reading ? 'Reading maps…' : '';
  return [rows.map((r, i) => _namedRow(r, i, act)), hint && _kn(uiNoteHtml({ tag: 'div', label: _kt(hint) }))];
};

Object.assign(kit, {
  // A note's field, on the window's own ground. What stands in it is `kit.set`'s and `kit.typed`'s `value`; `act` hears { value } each time
  // it is left with something typed; `about`: the thing it is a note of, which «@» leaves out; `off`: why it takes no typing now;
  // `fills`: it takes the room left under it and scrolls.
  noteField: o => _kn(uiTextHtml({ bare: true, cls: 'note-field' + (o.fills ? ' fills' : ''), ph: _kt(o.ph),
    attrs: { ..._ka({ name: o.name, shown: o.shown, does: { save: o.act } }), 'data-mount': 'note', 'data-own': true, 'data-about': o.about, contenteditable: o.off ? 'false' : 'plaintext-only',
      ...(o.off ? { 'aria-disabled': 'true', title: _kt(o.off) } : {}) } })),
  // Its undo starts from what stands in it now.
  noteFresh: name => { const el = _kitEl(name); if (el) _noteSteps.delete(el); },
  // Its links named as they are called now, none of its text rewritten.
  noteNames: name => { const el = _kitEl(name); if (el) for (const s of el.querySelectorAll('.mn')) _noteLabelPaint(s); },

  // What a note is of (`kind`: { name, say }) over its title and its words, for the page of a window: the page's first block.
  noteOf: (kind, x) => _kn(uiLabelledHtml({ cls: 'note-of', sub: { id: kind.name, label: kind.say }, html: _kh(x) })),
  // A name typed as a title with a button beside it, over its note.
  noteHead: (o, x) => _kbox('note-named', [_kbox('note-head', [o.title, o.end]), x], _ka(o)),
  // Where the notes name a thing: { name, act (folds it), open, rows: [{ key, name, meta }], reading, pick (the act that hears a row's place) }.
  namedIn: o => _kbox('note-in', [_kn(uiSectionHtml({ tag: 'div', cls: 'aph', fold: o.open, label: _kt('Appears in'), count: o.rows.length, attrs: _kitDoes({ act: o.act }) })),
    o.open && _kbox('', _namedRows(o.rows, o.reading, o.pick))], { ..._ka(o), 'data-act': undefined }),
});
