'use strict';
// docPill.js — a link opened on a page that is typed on (doc.js): the same pill with the caret in it. It is one line of text: the name, a
// crystal a letter, its number; Backspace and Delete take them one by one, a digit beside them counts, «/» puts a counter in. Left, it keeps what
// was typed, as every field does: a name the screen knows is its link, any other stands dashed. A counter alone in a text opens the same way.

const _docMirror = v => [...v].map(c => (c === DOC_GEM ? `<i>${c}${UI_GEM}</i>` : docIsDigit(c) ? `<i class="num">${c}<u>${docDigit(c)}</u></i>` : _uiEsc(c))).join('');

// The pill itself: its line over the field it is typed into, and what stands after it.
const docPillHtml = (v, kind, more) => `<span${_uiAttrs({ class: 'doc-pill' + (kind ? '' : ' alone'), 'data-kind': kind === 'monster' ? 'monster' : null })}><span class="doc-line"><span class="doc-mirror">${_docMirror(v)}</span><input class="doc-name" value="${_uiEsc(v)}" autocomplete="off" spellcheck="false" aria-label="${_uiEsc(_kt('Name and counter'))}"></span>${more || ''}</span>`;

Object.assign(_KitDoc.prototype, {
  pillHtml() {
    const p = this.pill, ask = p.slash === undefined ? '' : `<span class="doc-slash">/<input class="doc-find" value="${_uiEsc(p.slash)}" placeholder="${_uiEsc(_kt('find'))}" autocomplete="off" spellcheck="false" aria-label="${_uiEsc(_kt('What to add'))}"></span>`;
    return docPillHtml(p.v, p.kind, ask);
  },
  pillEl(cls = 'doc-name') { const r = this.root(); return r && r.querySelector('.' + cls); },

  // `at`: where the caret stands in its line, the end when none.
  pillOpen(key, p, at) {
    if (p.k === 'glyph') { this.caretTo({ key, pos: at === 0 ? p.b : p.a }); return; }
    const item = p.k === 'link' && (p.item || this.o.point(p.ref)), name = p.k === 'link' ? uiCapital(p.auto ? p.words : item.name || p.words) : '', v = docLine(name, p.n, p.val);
    this.menuShut();
    this.pill = { key, a: p.a, b: p.b, part: p, kind: p.k === 'link' ? item.kind : '', name, v, was: v, quiet: true };
    this.auto = this.count = null;
    this.pillDraw(at === undefined ? v.length : at);
  },

  // The place drawn again with the line as it is, its caret at `i`; `find`: the caret is in the «/» typed inside it.
  pillDraw(i, find) {
    this.busy = true;
    const el = this.el(this.pill.key);
    el.innerHTML = this.textHtml(this.pill.key);
    el.classList.remove('empty');
    const f = this.pillEl(find ? 'doc-find' : 'doc-name');
    f.focus({ preventScroll: true });
    f.setSelectionRange(i, i);
    this.busy = false;
    uiTypeListOpen(f, () => this.pillEsc(), e => this.pillKey(e));
    this.menuSync();
  },

  // Backspace right after a mark, Delete right before one: its last or first letter goes.
  bite(key, p, back) {
    this.pillOpen(key, p, back ? undefined : 0);
    const v = this.pill.v;
    this.pillSay(back ? v.slice(0, -1) : v.slice(1), back ? v.length - 1 : 0);
  },

  pillSay(v, i) {
    const p = this.pill, lost = DOC_OWN.test(p.v) && !DOC_OWN.test(v);
    if (lost) { v = v.trimEnd(); i = Math.min(i, v.length); }
    if (docLineRead(v).name !== docLineRead(p.v).name) p.quiet = false;
    p.v = v;
    this.pillDraw(i);
  },

  // Left. `to`: where the caret goes after it, 'before' or 'after'; none when a press decides.
  pillShut(to) {
    const p = this.pill;
    if (!p || !this.root()) { this.pill = null; return 0; }
    const { name, n, val } = docLineRead(p.v), u = this.units(p.key), own = p.part;
    this.pill = null;
    this.menuShut();
    let put = null;
    if (p.kind ? !name : !n && !val) put = [];
    else if (p.v !== p.was) {
      // A name left as it was stays as it stood, plain words too, and a rule's value in plain words stays one.
      const same = name === p.name, rule = same && own.auto && own.item.kind === 'article';
      const link = !p.kind ? [] : same ? u.slice(p.a, own.auto ? p.a + own.words.length : p.a + 1) : [{ r: this.linkOf(p.kind, name) }];
      const gems = n ? [{ r: { k: 'ctr', n, key: own.key || 'k' + kitMint() } }] : [], number = !val ? [] : rule ? docTyped(' ' + val) : [{ r: { k: 'val', n: val } }];
      put = [...link, ...(rule ? [...number, ...gems] : [...gems, ...number])];
    }
    const pos = to === 'before' ? p.a : p.a + (put ? put.length : p.b - p.a), less = put ? put.length - (p.b - p.a) : 0;
    if (put) {
      this.step();
      this.write(p.key, docCut(u, p.a, p.b, put));
      if (this.keep(false, to ? { key: p.key, pos } : null)) this.redraw(p.key, to ? pos : undefined);
    } else this.redraw(p.key, to ? pos : undefined);
    return less;
  },
  linkOf(kind, name) {
    const hit = this.o.named(kind, name);
    return hit ? { k: 'mn', kind: hit.kind, id: hit.id, name: hit.name } : { k: 'nm', kind, name: uiCapital(name) };
  },

  pillEsc() {
    if (this.pill && this.pill.slash !== undefined) { const at = this.pill.at; delete this.pill.slash; this.pillDraw(at); } else this.pillShut('after');
  },

  pillKey(e) {
    const p = this.pill, f = e.target, one = f.selectionStart === f.selectionEnd;
    if (!p) return false;
    if (this.menuKey(e)) return true;
    if (p.slash !== undefined) {
      if (e.key === 'Enter' || e.key === 'Tab' || (one && !f.selectionStart && (e.key === 'Backspace' || e.key === 'ArrowLeft'))) { this.pillEsc(); return true; }
      return false;
    }
    if (e.ctrlKey || e.metaKey) {
      if (e.code !== 'KeyZ' && e.code !== 'KeyY') return false;
      // Inside it the first step back is the line as it was opened.
      if (p.v !== p.was && e.code === 'KeyZ') { p.v = p.was; this.pillShut('after'); } else { this.pillShut(); this.back('was', 'undone'); }
      return true;
    }
    if (e.key === 'Enter' || e.key === 'Tab') { this.pillShut('after'); return true; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { this.pillShut('after'); const el = this.el(p.key); if (this.edge(el, e.key === 'ArrowUp' ? -1 : 1)) this.across(el, e.key === 'ArrowUp' ? -1 : 1); return true; }
    if (!one || e.shiftKey) return false;
    if (e.key === 'ArrowLeft' && !f.selectionStart) { this.pillShut('before'); return true; }
    if (e.key === 'ArrowRight' && f.selectionStart === f.value.length) { this.pillShut('after'); return true; }
    if ((e.key === 'Backspace' || e.key === 'Delete') && !f.value) { this.pillShut('before'); return true; }
    return false;
  },

  // What is typed in it, before it lands.
  pillInput(e) {
    const p = this.pill, f = e.target, s = e.data || '', i = f.selectionStart, one = i === f.selectionEnd;
    if (!p || e.inputType === 'insertCompositionText') return;
    if (f.classList.contains('doc-find')) return;
    if (s === '/' && p.kind) { e.preventDefault(); Object.assign(p, { at: i, slash: '', quiet: true }); this.pillDraw(0, true); return; }
    const counted = one && /^\d$/.test(s) && docLineDigit(f.value, i, s);
    if (counted) { e.preventDefault(); this.pillSay(...counted); return; }
    // A counter alone holds no letters: they go on after it, or before it.
    if (!p.kind && s) { e.preventDefault(); const after = i >= f.value.length; this.pillShut(after ? 'after' : 'before'); this.type(s); return; }
  },
  pillTyped({ target: f, isComposing }) {
    const p = this.pill;
    if (!p || isComposing) return;
    if (f.classList.contains('doc-find')) { p.slash = f.value; this.menuSync(); } else this.pillSay(f.value.replace(/[\n{}|]/g, ''), f.selectionStart);
  },

  // A counter picked in the «/» of an open link goes into that link.
  pillCount(kind, n) {
    const p = this.pill, now = docLineRead(p.v);
    delete p.slash;
    if (kind === 'val') { p.v = docLine(now.name, now.n, n || now.val || 1); this.pillDraw(p.v.length); return; }
    p.v = docLine(now.name, n || Math.max(1, now.n), now.val);
    this.pillDraw(p.v.lastIndexOf(DOC_GEM) + 1);
  },
});
