'use strict';
// kit.js — what a closed screen (src/pages/) is built with, and the only thing it is built with. A part is drawn here and
// handed to the screen sealed: a screen puts parts into parts and gives them to `kit.draw`, and words of its own are
// shown as words, markup included. What a screen lacks is added here, never drawn there; closed-screens/check.mjs holds the ban.

class _KitPart { constructor(html) { this.html = html; Object.freeze(this); } }
_KitPart.prototype.constructor = null;
const _kn = html => new _KitPart(html);
const _kh = x => (x instanceof _KitPart ? x.html : Array.isArray(x) ? x.map(_kh).join('') : x === null || x === undefined || x === false ? '' : _uiEsc(x));

// What a press does, by name: `act` of the wire's `acts`, and `at`, what it is told.
const _kitAct = o => _kitDoes(o);   // view.js

const kit = {
  // A place drawn whole, whatever stood there. A screen that changes under the pointer is a `kit.view` (view.js).
  draw(place, part) { const root = _kitEl(place); _kitDrawn.delete(root); root.innerHTML = _kh(part); },
  // Words of a line.
  strong: x => _kn(`<span class="n">${_kh(x)}</span>`),
  bold: x => _kn(`<b>${_kh(x)}</b>`),
  high: x => _kn(`<span class="hi">${_kh(x)}</span>`),
  dim: x => _kn(`<span class="mt">${_kh(x)}</span>`),
  // Buttons: an action's own, one that adds (`list`: it opens one), one that takes away.
  button: o => _kn(uiButtonHtml({ kind: o.kind, icon: o.icon, label: o.label, title: o.title, layer: o.layer, disabled: o.disabled, noI18n: true, attrs: _kitAct(o) })),
  add: (label, act, at, list) => _kn(uiButtonHtml({ icon: 'plus', label: _kt(label), chevron: !!list, attrs: { tabindex: -1, ..._kitAct({ act, at }) } })),
  // A value typed in place, `path` in the record. look: 'strong', 'small'; long: it runs on and lights its paragraph;
  // lines: Enter breaks its line.
  field(path, value, ph, o = {}) {
    const ed = uiEditHtml({ value, ph: ph ? _kt(ph) : '', long: o.long, one: o.long && !o.lines, attrs: { 'data-p': path } });
    return _kn(o.look ? `<span class="${o.look === 'strong' ? 'n' : 'pfe-tr mt small'}">${ed}</span>` : ed);
  },
};

// ── The page's life: every press, key and typed word of a place, told to the screen by name ──
const _kitPath = p => `[data-p="${CSS.escape(p)}"]`;
const _kitText = f => (f.dataset.em !== undefined ? _richValue(f) : f.textContent).replace(/\n$/, '');
const _kitShut = new Set();   // the sections folded, on every page alike

function _kitFold(sec, open) {
  if (open) _kitShut.delete(sec.dataset.fold); else _kitShut.add(sec.dataset.fold);
  sec.classList.toggle('shut', !open);
  sec.querySelector('.ui-heading').setAttribute('aria-expanded', String(open));
}

function _kitClick(root, o, e) {
  const at = sel => { const x = e.target.closest(sel); return x && root.contains(x) ? x : null; };
  const row = at('.bp-ap [data-act]');
  if (row) { _kitPages.get(root).open(+row.dataset.at); return; }
  const b = at('[data-act]'), fn = b && o.acts && o.acts[b.dataset.act];
  if (fn) {
    const { act, at: arg } = b.dataset;
    if (!uiIsDisabled(b)) fn(arg, () => (b.isConnected ? b : root.querySelector(`[data-act="${act}"]` + (arg === undefined ? '' : `[data-at="${CSS.escape(arg)}"]`))));
    return;
  }
  const typing = at('.bp-ed'), gem = !typing && at('.ui-gems > i');
  if (gem && o.spend) {
    const box = gem.parentElement, key = box.dataset.sk, n = +box.dataset.sn;
    uiGemsSet(box, emSpent(o.spend(key, n, !gem.classList.contains('off')), key, n));
    kitRestoreSync(root);
    return;
  }
  const link = !typing && !gem && at('.ui-mention');
  if (link && o.link) { linkCardHide(); o.link(kitLinkOf(link)); return; }
  const sec = !e.target.closest('button, .ctr') && at('.ui-heading:not(.em-hd)') && at('[data-fold]');
  if (sec) _kitFold(sec, sec.classList.contains('shut'));
}

// `o`: on() whether this wire answers now (one root may hold two); typed(path, text); left(path, text) once a value is
// left, answering what to show in it instead; notes(text) and noted(), the notes typed and stored; acts, by name;
// spend(key, n, on) answering what is spent after it; link(ref); rich, what its typed
// texts ask (richTyping.js).
kit.wire = (place, o) => {
  const root = _kitEl(place);
  const hear = (type, fn) => root.addEventListener(type, e => { if (e.target.dataset && o.on()) fn(e, e.target, e.target.dataset); });
  hear('input', (e, f, d) => {
    if (d.notes !== undefined) { o.notes(f.value); return; }
    if (!d.p) return;
    // Emptied, the browser leaves a <br> behind, and the dim placeholder shows only on a value with nothing in it.
    if (!f.textContent && f.firstChild && !f.querySelector('[contenteditable="false"], .em-bk')) f.replaceChildren();
    o.typed(d.p, _kitText(f));
  });
  hear('focusout', (e, f, d) => {
    const back = d.p && o.left && o.left(d.p, _kitText(f));
    if (typeof back === 'string') f.textContent = back;
  });
  // The notes are read again on focus: the AI assistant or a fight row's copy may have written them since.
  hear('focusin', (e, f, d) => { if (d.notes !== undefined && f.value !== o.noted()) f.value = o.noted(); });
  root.addEventListener('click', e => { if (o.on()) _kitClick(root, o, e); });
  if (o.rich) { _richWire(root, o.rich); _richDragWire(root, o.rich); }
};

// A value on the page, and one put there from elsewhere.
kit.value = (place, path) => { const f = _kitEl(place).querySelector(_kitPath(path)); return f ? _kitText(f) : ''; };
kit.setValue = (place, path, text) => { const f = _kitEl(place).querySelector(_kitPath(path)); if (f) f.textContent = text; };
// Whether the caret is in a value whose path starts so.
kit.typing = (place, start) => { const a = document.activeElement; return !!a && _kitEl(place).contains(a) && String(a.dataset.p || '').startsWith(start) ? a.dataset.p : ''; };

// The caret at the end of a value, its section unfolded; `all` picks the value whole.
kit.focus = (place, path, all) => {
  const f = _kitEl(place).querySelector(_kitPath(path)), sec = f && f.closest('.bp-sec.shut');
  if (!f) return;
  if (sec) _kitFold(sec, true);
  f.focus();
  getSelection().selectAllChildren(f);
  if (!all) getSelection().collapseToEnd();
};

// A named place of the page drawn again alone, the caret kept in the value it was in, or put in `path`.
kit.redraw = (place, slot, part, path) => {
  const root = _kitEl(place), box = root.querySelector(`[data-slot="${CSS.escape(slot)}"]`), a = document.activeElement;
  if (!box) return;
  const at = path || (box.contains(a) && a.dataset.p);
  box.innerHTML = _kh(part);
  if (at) kit.focus(root, at);
};
