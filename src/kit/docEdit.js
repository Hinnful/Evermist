'use strict';
// docEdit.js — what is typed on a page of blocks (doc.js): the caret, letters, Enter and Backspace across blocks, bold and italic, the
// page's own undo. Every edit changes the blocks first and the page after them, so what stands on it is always what is kept.

const DOC_BURST = 900;    // letters typed with less than this between them are one step back
const DOC_UNDO = 100;
const DOC_ON = ['p', 'li', 'lv', 'sub', 'side', 'read'];   // kinds that go on with the entry above them
const _docTxt = s => s.replace(/\u200b/g, '').length;

Object.assign(_KitDoc.prototype, {
  // ── The caret as a place in the units ──
  posOf(el, node, off) {
    let pos = 0, done = false;
    const walk = n => {
      if (done) return;
      if (n.nodeType === 3) { pos += n === node ? _docTxt(n.nodeValue.slice(0, off)) : _docTxt(n.nodeValue); done = n === node; return; }
      if (n.dataset && n.dataset.u) { if (n === node || n.contains(node)) done = true; if (!done || off) pos += +n.dataset.u.split(':')[1]; return; }
      [...n.childNodes].forEach((c, i) => { if (n === node && i === off) done = true; if (!done) walk(c); });
      if (n === node) done = true;
    };
    walk(el);
    return pos;
  },

  // { key, a, b } of the selection in one place, or null.
  sel() {
    const s = getSelection(), r = s.rangeCount && s.getRangeAt(0), host = r && (r.startContainer.nodeType === 3 ? r.startContainer.parentElement : r.startContainer), el = host && host.closest && host.closest('.doc-x');
    if (!el || !this.root() || !this.root().contains(el) || !el.contains(r.endContainer)) return null;
    return { key: el.dataset.t, a: this.posOf(el, r.startContainer, r.startOffset), b: this.posOf(el, r.endContainer, r.endOffset) };
  },

  // A place in the page's nodes for a place in the units: between the letters with no width beside a mark, never inside it.
  spot(el, pos) {
    const leaves = n => [...n.childNodes].flatMap(c => (c.nodeType === 3 || c.dataset.u ? [c] : leaves(c)));
    let left = pos, hit = null;
    for (const n of leaves(el)) {
      if (n.nodeType !== 3) { left -= +n.dataset.u.split(':')[1]; hit = null; if (left < 0) break; continue; }
      const s = n.nodeValue, k = _docTxt(s);
      if (left > k) { left -= k; continue; }
      let i = 0;
      for (; i < s.length && (left > 0 || s[i] === DOC_Z); i++) if (s[i] !== DOC_Z) left--;
      hit = [n, i];
      if (left <= 0) break;
    }
    return hit || [el, el.childNodes.length];
  },

  // `to`: { key, pos } in a text (`b`: the end of what is selected), or { id, last } the first or last value of a card.
  caretTo(to) {
    const el = to.key !== undefined ? this.el(to.key) : null;
    if (el) {
      const at = this.spot(el, to.pos);
      el.focus({ preventScroll: true });
      if (to.b > to.pos) getSelection().setBaseAndExtent(...at, ...this.spot(el, to.b)); else getSelection().collapse(...at);
      this.caret = { key: to.key, pos: to.pos };
    } else if (to.id) {
      const box = this.root().querySelector(`[data-b="${CSS.escape(to.id)}"]`), all = box ? [...box.querySelectorAll('[data-p], .doc-x')] : [];
      if (all.length) { this.into(all[to.last ? all.length - 1 : 0], to.last); return; }
    }
    if (el) el.scrollIntoView({ block: 'nearest' });
    this.menuSync();
  },

  // Every place that is typed in, in the page's order, and the caret put into one of them.
  stops() { return [...this.root().querySelectorAll('.doc-x, [data-p]')]; },
  into(el, last) {
    if (el.classList.contains('doc-x')) { this.caretTo({ key: el.dataset.t, pos: last ? this.units(el.dataset.t).length : 0 }); return; }
    el.focus({ preventScroll: true });
    getSelection().selectAllChildren(el);
    if (last) getSelection().collapseToEnd();
    el.scrollIntoView({ block: 'nearest' });
  },
  hop(el, by) { const all = this.stops(), to = all[all.indexOf(el) + by]; if (to) this.into(to, by < 0); return !!to; },
  first() { const k = this.blocks.find(b => this.isText(b) && b.k !== 'h'); if (k) this.caretTo({ key: k.id, pos: docUnits(k.t).length }); else this.hop(null, 1); },

  // ── Steps back ──
  step(typing) {
    const now = Date.now();
    if (!typing || now - this.burst > DOC_BURST) { this.was.push({ blocks: _docCopy(this.blocks), caret: this.caret }); if (this.was.length > DOC_UNDO) this.was.shift(); }
    this.undone = [];
    this.burst = typing ? now : 0;
  },
  back(from, onto) {
    const w = this[from].pop();
    if (!w) return;
    this[onto].push({ blocks: _docCopy(this.blocks), caret: this.caret });
    Object.assign(this, { blocks: w.blocks, pill: null, picked: null, burst: 0 });
    this.menuShut();
    const c = w.caret, key = c && this.block(c.key.split(':')[0]) && c.key;
    this.keep(true, key ? { key, pos: Math.min(c.pos, this.units(key).length) } : null);
    if (!key && this.root()) this.root().focus({ preventScroll: true });
  },

  // ── Edits ──
  // The units [a, b) of a place replaced; the caret lands at `to`.
  edit(key, a, b, put, to, typing) {
    this.step(typing);
    this.write(key, docCut(this.units(key), a, b, put));
    if (this.keep(false, { key, pos: to })) this.redraw(key, to, this.asked(key, to));
  },

  // A block made after another one (or in place of `gone`), the caret in it.
  put(at, gone, made, to) {
    this.blocks.splice(at, gone, ...made);
    this.keep(true, to || { key: made[0].id, pos: 0 });
  },
  made(k, t, more) { return { id: kitMint(), k, ...(DOC_ON.includes(k) && { c: 1 }), ...(k === 'tb' ? { rows: [['', '', ''], ['', '', '']] } : { t: t || '' }), ...more }; },

  // Enter: what stands after the caret goes into a new block; on an empty block that is no plain text, it becomes plain text.
  enter({ key, a, b }) {
    const x = this.block(key), u = this.units(key);
    this.step();
    if (!u.length && x.k !== 'p') { this.turn(x, 'p'); this.keep(true, { key, pos: 0 }); return; }
    const rest = u.slice(b);
    x.t = docText(u.slice(0, a));
    const n = this.made(this.o.next(x, rest.length > 0), docText(rest));
    this.put(this.at(key) + 1, 0, [n]);
  },

  turn(x, k) {
    this.o.turn(x, k);
    if (DOC_ON.includes(k)) x.c = 1; else delete x.c;
  },

  // Backspace at a block's start: first it becomes plain text, then it joins the one above.
  join(key) {
    const x = this.block(key), i = this.at(key), up = this.blocks[i - 1], u = this.units(key);
    if (x.k !== 'p') { this.step(); this.turn(x, 'p'); this.keep(true, { key, pos: 0 }); return; }
    if (!up || !this.isText(up)) {
      if (!u.length && this.blocks.length > 1) { this.step(); this.blocks.splice(i, 1); this.keep(true); }
      if (up) this.caretTo({ id: up.id, last: true }); else if (this.blocks[0] !== x) this.caretTo(this.isText(this.blocks[0]) ? { key: this.blocks[0].id, pos: 0 } : { id: this.blocks[0].id });
      return;
    }
    this.step();
    const over = docUnits(up.t);
    if (!over.length && u.length) { this.blocks.splice(i - 1, 1); this.keep(true, { key, pos: 0 }); return; }
    up.t = docText([...over, ...u]);
    this.blocks.splice(i, 1);
    this.keep(true, { key: up.id, pos: over.length });
  },

  remove(ids) {
    this.step();
    const i = this.at(ids[0]);
    this.blocks = this.blocks.filter(b => !ids.includes(b.id));
    if (!this.blocks.length) this.blocks.push(this.made('p'));
    this.picked = null;
    const b = this.blocks[Math.max(0, i - 1)];
    this.keep(true, this.isText(b) ? { key: b.id, pos: docUnits(b.t).length } : { id: b.id, last: true });
  },

  // Letters typed. Right after a counter a digit says how many; the space put after a link is the one typed next, and a stop takes its place.
  type(s) {
    const c = this.sel();
    if (!c) return;
    let { a } = c;
    const u = this.units(c.key), before = a === c.b && this.auto && this.auto.key === c.key && this.auto.pos === a, by = u[a - 1] && u[a - 1].r;
    if (a === c.b && by && (by.k === 'ctr' || by.k === 'val') && /^[1-9]$/.test(s) && this.count && this.count.key === c.key && this.count.pos === a) {
      this.step();
      by.n = +s;
      this.write(c.key, u);
      this.count = null;
      if (this.keep(false, { key: c.key, pos: a })) this.redraw(c.key, a);
      return;
    }
    this.auto = this.count = null;
    if (before && s === ' ') return;
    if (before && /^[,.;:)!?]$/.test(s)) a -= 1;
    if (s === '/' || s === '@') this.hush = null;
    this.edit(c.key, a, c.b, docTyped(s, u[a - 1]), a + s.length, s.length === 1);
  },

  // Delete one way: into a mark's letters, or over the block's edge.
  erase(back, word) {
    const { key, a, b } = this.sel() || {};
    if (key === undefined) return;
    if (a !== b) { this.edit(key, a, b, [], a); return; }
    const u = this.units(key), i = back ? a - 1 : a, cell = key.includes(':');
    if (i < 0) { if (!cell) this.join(key); return; }
    if (i >= u.length) {
      const n = this.blocks[this.at(key) + 1];
      if (cell || !this.isText(n)) return;
      if (n.k !== 'p') this.turn(n, 'p');
      if (!u.length) { this.step(); this.blocks.splice(this.at(key), 1); this.keep(true, { key: n.id, pos: 0 }); } else this.join(n.id);
      return;
    }
    const p = this.drawn.get(key).list.find(x => x.k !== 'text' && i >= x.a && i < x.b);
    if (p && p.k !== 'glyph') { this.bite(key, p, back); return; }
    let n = 1;
    if (word) { const s = docFlat(back ? u.slice(0, a) : u.slice(a)), m = back ? s.match(/[^\s\uFFFC]*[^\S\n]*$/) : s.match(/^[^\S\n]*[^\s\uFFFC]*/); n = Math.max(1, m[0].length); }
    this.edit(key, back ? a - n : a, back ? a : a + n, [], back ? a - n : a, true);
  },

  // Words from the clipboard: in a cell one line, elsewhere each line a block of its own.
  paste(c, text) {
    const u = this.units(c.key), lines = text.replace(/[\u200b\r]/g, '').split('\n');
    if (c.key.includes(':') || lines.length === 1) { const s = lines.join(' '); this.edit(c.key, c.a, c.b, docTyped(s, u[c.a - 1]), c.a + s.length); return; }
    this.step();
    const x = this.block(c.key), made = lines.slice(1).filter(s => s.trim()).map(s => this.made('p', s)), last = made[made.length - 1] || x;
    x.t = docText([...u.slice(0, c.a), ...docTyped(lines[0])]);
    const pos = docUnits(last.t).length;
    last.t = docText([...docUnits(last.t), ...u.slice(c.b)]);
    this.put(this.at(c.key) + 1, 0, made, { key: last.id, pos });
  },

  style(k) {
    const c = this.sel();
    if (!c || c.a === c.b) return;
    const u = this.units(c.key), own = u.slice(c.a, c.b).filter(x => x.c && x.c.trim()), all = own.length > 0 && own.every(x => x[k]);
    this.step();
    for (const x of u.slice(c.a, c.b)) if (x.c) { if (all) delete x[k]; else x[k] = true; }
    this.write(c.key, u);
    if (this.keep(false)) this.redraw(c.key);
    this.caretTo({ key: c.key, pos: c.a, b: c.b });
  },

  // ── Keys ──
  // Every key of a text that is not a letter; true for one that is taken.
  key(e, el) {
    const ctrl = e.ctrlKey || e.metaKey, c = this.sel();
    if (ctrl && !e.altKey) {
      if (e.code === 'KeyZ') { this.back(...(e.shiftKey ? ['undone', 'was'] : ['was', 'undone'])); return true; }
      if (e.code === 'KeyY') { this.back('undone', 'was'); return true; }
      if (!e.shiftKey && (e.code === 'KeyB' || e.code === 'KeyI')) { this.style(e.code === 'KeyB' ? 'b' : 'i'); return true; }
      if (e.code === 'KeyA' && c && c.a === 0 && c.b === this.units(c.key).length) { this.pick(this.blocks[0].id, this.blocks[this.blocks.length - 1].id); return true; }
      return false;
    }
    if (!c) return false;
    if (e.key === 'Tab') return this.tab(el, c, e.shiftKey);
    if (e.key === 'Enter') { if (c.key.includes(':')) return this.tab(el, c, e.shiftKey, true); if (e.shiftKey) this.edit(c.key, c.a, c.b, docTyped('\n'), c.a + 1); else this.enter(c); return true; }
    return this.arrow(e, el, c);
  },

  // Tab goes on to the next place, and past a table's last cell there is a new row.
  tab(el, c, back, enter) {
    const [id, r, j] = c.key.split(':'), b = this.block(id);
    if (r === undefined || back || +r < b.rows.length - 1 || +j < b.rows[+r].length - 1) { this.hop(el, back ? -1 : 1); return true; }
    if (enter && !b.rows[+r].some(x => x)) { this.hop(el, 1); return true; }
    this.step();
    b.rows.push(Array(Math.max(...b.rows.map(x => x.length))).fill(''));
    this.keep(true, { key: `${id}:${b.rows.length - 1}:0`, pos: 0 });
    return true;
  },

  arrow(e, el, c) {
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key], line = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (e.ctrlKey || e.altKey || e.metaKey || !(side || line)) return false;
    this.auto = this.count = null;
    if (e.shiftKey) return !!line && this.edge(el, line) && this.pickOn(c.key.split(':')[0], line);
    if (line) return this.edge(el, line) && this.across(el, line);
    if (c.a !== c.b) { this.caretTo({ key: c.key, pos: side < 0 ? c.a : c.b }); return true; }
    const i = side < 0 ? c.a - 1 : c.a, p = this.drawn.get(c.key).list.find(x => x.k !== 'text' && i >= x.a && i < x.b);
    if (i < 0 || i >= this.units(c.key).length) { this.hop(el, side); return true; }
    if (p && p.k !== 'glyph') this.pillOpen(c.key, p, side < 0 ? undefined : 0); else this.caretTo({ key: c.key, pos: c.a + side });
    return true;
  },

  // Whether the caret is on the first or the last line of its place, and the place over or under it, at the same place across.
  edge(el, by) {
    const r = getSelection().getRangeAt(0), box = el.getBoundingClientRect(), at = r.getClientRects()[0] || box, h = parseFloat(getComputedStyle(el).lineHeight) * (box.height / (el.offsetHeight || 1)) * 0.8;
    return by < 0 ? at.top - box.top < h : box.bottom - at.bottom < h;
  },
  across(el, by) {
    const all = this.stops(), [id, row, col] = el.dataset.t.split(':'), under = row !== undefined && (this.el(`${id}:${+row + by}:${col}`) || this.el(`${id}:${+row + by}:0`));
    // In a table the row over or under it, and past its edge the block.
    const own = all.map(x => x.closest('[data-b]').dataset.b), to = under || all[by > 0 ? own.lastIndexOf(el.closest('[data-b]').dataset.b) + 1 : own.indexOf(el.closest('[data-b]').dataset.b) - 1], x = (getSelection().getRangeAt(0).getClientRects()[0] || el.getBoundingClientRect()).left;
    if (!to || !to.classList.contains('doc-x')) { if (to) this.into(to, by < 0); return true; }
    to.scrollIntoView({ block: 'nearest' });
    const q = to.getBoundingClientRect(), y = by < 0 ? q.bottom - 8 : q.top + 8, n = document.caretRangeFromPoint(Math.max(q.left + 2, Math.min(x, q.right - 2)), y);
    this.caretTo({ key: to.dataset.t, pos: n && to.contains(n.startContainer) ? this.posOf(to, n.startContainer, n.startOffset) : this.units(to.dataset.t).length });
    return true;
  },

  // ── Hands and keys of the page ──
  wire() {
    const box = _kitEl(this.place), own = e => this.root() && this.ed && this.root().contains(e.target), text = e => own(e) && e.target.closest && e.target.closest('.doc-x');
    const hear = (type, fn, when = own) => box.addEventListener(type, e => { const el = when(e); if (el) fn(e, el); });
    uiFieldWire(box, { on: '[data-doc] .doc-x', keys: (e, el) => !!(this.root() && this.ed && this.root().contains(el)) && this.key(e, el) });
    // An open link is kept as it is left, but not while the window itself lost the keys: then the caret waits in it.
    uiFieldWire(box, { on: '[data-doc] .doc-pill input', commit: () => { if (!this.busy && this.pill && document.hasFocus()) this.pillShut(); } });
    hear('beforeinput', e => {
      if (e.target.tagName === 'INPUT') { this.pillInput(e); return; }
      if (!text(e)) return;
      const k = e.inputType;
      if (k === 'insertCompositionText') return;
      e.preventDefault();
      if (k === 'insertText' || k === 'insertReplacementText') { const s = e.data || (e.dataTransfer && e.dataTransfer.getData('text/plain')) || ''; if (s) this.type(s); }
      else if (/^delete/.test(k)) this.erase(!/Forward/.test(k), /Word|Line/.test(k));
    });
    // An IME writes into the page itself; what it wrote is taken into the blocks once it is done.
    hear('compositionstart', () => { const c = this.sel(); this.ime = c; }, text);
    hear('compositionend', (e, el) => { const c = this.ime; this.ime = null; if (!c) return; el.innerHTML = this.textHtml(c.key); this.edit(c.key, c.a, c.b, docTyped(e.data || '', this.units(c.key)[c.a - 1]), c.a + (e.data || '').length); }, text);
    hear('input', e => (e.target.tagName === 'INPUT' ? this.pillTyped(e) : this.typedCard(e)));
    hear('compositionend', e => { if (e.target.tagName === 'INPUT') this.pillTyped({ target: e.target }); });
    hear('keydown', e => this.cardKey(e));
    hear('copy', e => this.copy(e));
    hear('cut', e => this.copy(e, true));
    hear('paste', e => { e.preventDefault(); this.pasted(e); });
    hear('mousedown', e => this.press(e));
    // A press under the last block goes on writing there.
    box.addEventListener('mousedown', e => { if (this.root() && !this.ed) this.foldAt(e); });
    document.addEventListener('selectionchange', () => this.moved());
    hear('focusout', e => {
      const id = this.refused, f = e.target;
      this.refused = null;
      if (id && f.dataset.p) f.textContent = _uiNode(this.blockHtml(this.block(id))).querySelector(`[data-p="${CSS.escape(f.dataset.p)}"]`).textContent;
    });
    hear('focusout', e => { if (document.hasFocus() && !this.busy && (!e.relatedTarget || !this.root().contains(e.relatedTarget))) uiAfterPress(() => this.left()); });
    window.addEventListener('keydown', e => this.pickKey(e), true);
    this.styleBar(box);
    this.dragWire();
  },

  // A value of a card typed: the screen takes it and answers what it moved.
  typedCard(e) {
    const f = e.target.closest('[data-p]'), b = f && this.block(f.closest('[data-b]').dataset.b);
    if (!b) return;
    if (!f.textContent && f.firstChild) f.replaceChildren();
    const was = { blocks: _docCopy(this.blocks), caret: null }, at = this.o.typed(b, f.dataset.p, f.textContent.replace(/\n/g, ' ')), now = Date.now();
    // Not taken, it goes back to what it was as it is left.
    this.refused = at === false ? b.id : null;
    if (at === false) return;
    if (now - this.burst > DOC_BURST) this.was.push(was);
    Object.assign(this, { burst: now, undone: [] });
    this.blocks = _docCopy(this.o.put(this.blocks));
    for (const [slot, part] of Object.entries(at || {})) { const x = this.root().querySelector(`[data-slot="${CSS.escape(slot)}"]`); if (x && !x.contains(f)) x.innerHTML = _kh(part); }
  },
  cardKey(e) {
    const f = e.target.closest('[data-p]'), back = e.key === 'Tab' && e.shiftKey, by = { Tab: back ? -1 : 1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!f) return;
    if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyZ' || e.code === 'KeyY')) { this.back(...(e.shiftKey || e.code === 'KeyY' ? ['undone', 'was'] : ['was', 'undone'])); e.preventDefault(); e.stopPropagation(); }
    else if (by && this.hop(f, by)) { e.preventDefault(); e.stopPropagation(); }
  },

  // The caret went elsewhere: what hung on its place goes, and the small search is drawn where a «/» is typed.
  moved() {
    if (!this.root() || !this.ed || this.pill || this.ime) return;
    const c = this.sel();
    if (!c || (this.caret && this.caret.key === c.key && this.caret.pos === c.a && c.a === c.b)) return;
    this.caret = { key: c.key, pos: c.a };
    if (this.count && this.count.pos !== c.a) this.count = null;
    if (this.auto && this.auto.pos !== c.a) this.auto = null;
    this.burst = 0;
    if (c.a === c.b) this.menuSync();
  },
  left() {
    const r = this.root();
    if (!r || !this.ed || r.contains(document.activeElement)) return;
    this.pillShut();
    this.menuShut();
  },

  // Read, a heading folds what stands under it.
  foldAt(e) {
    const h = e.button === 0 && e.target.closest('[data-doc] .k-h'), b = h && !e.target.closest('.doc-m') && this.block(h.dataset.b);
    if (!b) return;
    const k = this.foldOf(b);
    if (!_kitShut.delete(k)) _kitShut.add(k);
    e.preventDefault();
    this.draw();
  },

  // Bold and italic: a bar of two over the words that are selected, once the button is up.
  styleBar(box) {
    const b = (icon, k, title) => uiButtonHtml({ kind: 'icon', dense: true, icon, title: _kt(title), attrs: { 'data-style': k, tabindex: -1 } });
    const bar = _uiNode(uiToolsHtml({ kind: 'over dense', cls: 'em-style', attrs: { hidden: true }, html: b('bold', 'b', 'Bold (Ctrl+B)') + b('italic', 'i', 'Italic (Ctrl+I)') }));
    const place = () => {
      const c = this.root() && this.ed && !this.picked && !this.pill && this.sel();
      bar.hidden = !c || c.a === c.b || !getSelection().toString().replace(/\u200b/g, '').trim();
      if (!bar.hidden) placeSurface(bar, getSelection().getRangeAt(0).getBoundingClientRect(), { side: 'above', gap: 6 });
    };
    let down = false;
    document.body.appendChild(bar);
    box.addEventListener('mousedown', () => { down = true; bar.hidden = true; });
    document.addEventListener('mouseup', () => { if (down) { down = false; setTimeout(place); } });
    document.addEventListener('selectionchange', () => { if (!down) place(); });
    box.addEventListener('scroll', () => { bar.hidden = true; }, true);
    bar.addEventListener('mousedown', e => e.preventDefault());
    bar.addEventListener('click', e => { const k = e.target.closest('[data-style]'); if (k) { this.style(k.dataset.style); place(); } });
  },
});
let _docMinted = 0;
const kitMint = () => 'b' + Date.now().toString(36) + (_docMinted++).toString(36) + Math.floor(Math.random() * 1e6).toString(36);
