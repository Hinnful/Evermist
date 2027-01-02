'use strict';
// docPick.js — presses on a page that is typed on (doc.js), and several of its blocks picked at once: the mouse dragged over them, Shift with a
// press or with Up and Down past a block's edge, Ctrl+A on a text already picked whole. Picked, they are copied, cut, pasted over and deleted together.

// What was copied last, with its links, its crystals and its blocks; the clipboard itself carries the words.
let _docClip = null;   // { text, units } or { text, blocks }

// Esc in a window lets go of the blocks picked on its page before anything else (fwEscape): the caret comes to the last one. Answers whether any were.
let _docPicks = null;   // the page that holds picked blocks
function docPicksDrop(w) {
  const d = _docPicks, r = d && d.picked && d.root();
  if (!r || !w.contains(r)) return false;
  const b = d.block(d.to);
  d.unpick();
  if (d.isText(b)) d.caretTo({ key: b.id, pos: docUnits(b.t).length });
  return true;
}

// Blocks put on a page again: ids and crystals of their own.
const _docRekey = t => pmRekey(t, () => 'k' + kitMint());
const docFresh = blocks => blocks.map(b => ({ ..._docCopy(b), id: kitMint(), ...(b.t !== undefined && { t: _docRekey(b.t) }), ...(b.rows && { rows: b.rows.map(r => r.map(_docRekey)) }) }));

Object.assign(_KitDoc.prototype, {
  // ── A press ──
  press(e) {
    if (e.button !== 0 || e.target.closest('[data-grip]')) return;
    const x = e.target.closest('.doc-x'), mark = e.target.closest('.doc-m'), home = e.target.closest('[data-b]');
    if (e.target.tagName === 'INPUT') return;
    if (e.shiftKey && home && (this.caret || this.picked)) {
      const from = this.picked ? this.from : this.caret.key.split(':')[0];
      if (from !== home.dataset.b) { e.preventDefault(); this.pillShut(); this.pick(from, home.dataset.b); return; }
    }
    if (this.picked) this.unpick();
    if (mark && x) { e.preventDefault(); this.pressMark(e, x, mark); this.pull(e, home); return; }
    if (this.pill) {
      const less = this.pill.key === (x && x.dataset.t) ? this.pill : null, at = x && document.caretRangeFromPoint(e.clientX, e.clientY), pos = at && x.contains(at.startContainer) ? this.posOf(x, at.startContainer, at.startOffset) : 0;
      if (x) e.preventDefault();
      const moved = this.pillShut();
      if (x) this.caretTo({ key: x.dataset.t, pos: pos + (less && pos > less.a ? moved : 0) });
    } else if (!home) {
      // Under the last block the page goes on.
      const l = this.blocks[this.blocks.length - 1], box = this.root().lastElementChild;
      if (box && e.clientY > box.getBoundingClientRect().bottom) { e.preventDefault(); if (this.isText(l)) this.caretTo({ key: l.id, pos: docUnits(l.t).length }); else { this.step(); this.put(this.blocks.length, 0, [{ ...this.made('p'), c: undefined }]); } }
    }
    this.pull(e, home);
  },

  // The caret comes where the mark was pressed: in the name, or beside the nearest crystal.
  pressMark(e, x, mark) {
    if (mark.querySelector('.doc-pill')) return;
    const key = x.dataset.t, a = +mark.dataset.u.split(':')[0], find = () => this.drawn.get(key).list.find(p => p.a === a + less && p.k !== 'text'), gem = e.target.closest('.ui-gems > i');
    let less = 0, at;
    const name = mark.querySelector('.ui-mention'), c = document.caretRangeFromPoint(e.clientX, e.clientY), half = (el, r = el.getBoundingClientRect()) => (e.clientX > r.x + r.width / 2 ? 1 : 0);
    if (gem) at = (name ? name.textContent.length + 1 : 0) + [...gem.parentElement.children].indexOf(gem) + half(gem);
    else if (!e.target.closest('.ui-value') && c && name && name.contains(c.startContainer) && c.startContainer.nodeType === 3) at = c.startOffset;
    const after = half(mark);
    if (this.pill) { const before = this.pill.key === key && this.pill.a < a, d = this.pillShut(); if (before) less = d; }
    const p = find();
    if (!p) return;
    if (p.k === 'glyph') this.caretTo({ key, pos: after ? p.b : p.a }); else this.pillOpen(key, p, at);
  },

  // The button held and the pointer over another block: the blocks between are picked; back over the first one its words are again.
  pull(e, home) {
    if (!home) return;
    const from = home.dataset.b, over = m => {
      const y = m.clientY, all = [...this.root().querySelectorAll('[data-b]')];
      return (all.find(b => { const r = b.getBoundingClientRect(); return y >= r.top && y <= r.bottom; }) || (y < all[0].getBoundingClientRect().top ? all[0] : all.reduce((n, b) => (b.getBoundingClientRect().top <= y ? b : n), all[0]))).dataset.b;
    };
    uiPull(e, (dx, dy, m) => {
      if (!this.root()) return;
      const to = over(m);
      if (to === from && !this.picked) return;
      if (this.pill) this.pillShut();
      this.pick(from, to);
      const box = this.scroller(), r = box.getBoundingClientRect();
      if (m.clientY > r.bottom - 24) box.scrollTop += 12; else if (m.clientY < r.top + 24) box.scrollTop -= 12;
    }, null, () => {});
  },
  scroller() { let n = this.root().parentElement; while (n && n !== document.body && !/auto|scroll/.test(getComputedStyle(n).overflowY)) n = n.parentElement; return n || document.documentElement; },

  // ── Picked ──
  pick(from, to) {
    const [a, b] = [this.at(from), this.at(to)].sort((x, y) => x - y);
    _docPicks = this;
    Object.assign(this, { from, to, picked: this.blocks.slice(a, b + 1).map(x => x.id) });
    this.menuShut();
    getSelection().removeAllRanges();
    this.root().focus({ preventScroll: true });
    this.pickedShow();
  },
  pickOn(from, by) { const n = this.blocks[this.at(from) + by]; if (n) this.pick(from, n.id); return !!n; },
  pickedShow() { for (const el of this.root().querySelectorAll('[data-b]')) el.classList.toggle('picked', !!this.picked && this.picked.includes(el.dataset.b)); },
  unpick() { this.picked = null; if (this.root()) this.pickedShow(); },

  // The keys while blocks are picked, ahead of every other listener: they are this page's until it lets go.
  pickKey(e) {
    const r = this.root(), on = r && this.ed && document.activeElement === r;
    if (!on) return;
    const ctrl = e.ctrlKey || e.metaKey, by = { ArrowUp: -1, ArrowDown: 1 }[e.key], ids = this.picked;
    let took = true;
    if (ctrl && (e.code === 'KeyZ' || e.code === 'KeyY')) this.back(...(e.shiftKey || e.code === 'KeyY' ? ['undone', 'was'] : ['was', 'undone']));
    else if (!ids) took = false;
    else if (e.key === 'Delete' || e.key === 'Backspace') this.remove(ids);
    else if (ctrl && e.code === 'KeyA') this.pick(this.blocks[0].id, this.blocks[this.blocks.length - 1].id);
    else if (by && e.shiftKey) { const n = this.blocks[this.at(this.to) + by]; if (n) { this.pick(this.from, n.id); const el = r.querySelector(`[data-b="${CSS.escape(n.id)}"]`); el.scrollIntoView({ block: 'nearest' }); } }
    else if (by || e.key === 'Enter') { const b = this.block(ids[by < 0 ? 0 : ids.length - 1]); this.unpick(); this.caretTo(this.isText(b) ? { key: b.id, pos: by < 0 ? 0 : docUnits(b.t).length } : { id: b.id, last: by > 0 }); }
    // The clipboard's own events carry the rest.
    else if (ctrl && ['KeyC', 'KeyX', 'KeyV'].includes(e.code)) { e.stopImmediatePropagation(); return; }
    else took = !ctrl && e.key.length === 1;   // Esc goes on to the window (docPicksDrop)
    if (took) { e.preventDefault(); e.stopImmediatePropagation(); }
  },

  // ── The clipboard ──
  wordsOf(b) { return b.k === 'tb' ? b.rows.map(r => r.map(pmPlain).join('\t')).join('\n') : this.isText(b) ? (b.k === 'line' ? this.o.label(b) + ': ' : '') + pmPlain(b.t) : Object.values(b.v || {}).flat().filter(Boolean).join(', '); },
  copy(e, cut) {
    if (e.target.tagName === 'INPUT') return;
    const c = !this.picked && this.sel();
    if (!this.picked && (!c || c.a === c.b)) return;
    const blocks = this.picked && _docCopy(this.blocks.filter(b => this.picked.includes(b.id))), units = c && this.units(c.key).slice(c.a, c.b);
    const text = blocks ? blocks.map(b => this.wordsOf(b)).join('\n') : pmPlain(docText(units));
    _docClip = blocks ? { text, blocks } : { text, units };
    e.preventDefault();
    e.stopPropagation();
    e.clipboardData.setData('text/plain', text);
    if (cut && blocks) this.remove(this.picked); else if (cut) this.edit(c.key, c.a, c.b, [], c.a);
  },

  // What was copied here comes back with its links and blocks, its crystals counted apart from the first ones'; anything else is words.
  pasted(e) {
    if (e.target.tagName === 'INPUT') { document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ')); return; }
    const text = e.clipboardData.getData('text/plain').replace(/\r/g, ''), own = _docClip && _docClip.text === text ? _docClip : null, c = !this.picked && this.sel();
    e.stopPropagation();
    if (own && own.blocks && (this.picked || (c && !c.key.includes(':')))) {
      const made = docFresh(own.blocks), gone = this.picked;
      this.step();
      let i = gone ? this.at(gone[0]) : this.at(c.key) + 1;
      if (gone) this.blocks = this.blocks.filter(b => !gone.includes(b.id));
      else if (!this.units(c.key).length) this.blocks.splice(--i, 1);
      this.picked = null;
      const b = made[made.length - 1];
      this.put(i, 0, made, this.isText(b) ? { key: b.id, pos: docUnits(b.t).length } : { id: b.id, last: true });
      return;
    }
    if (this.picked) { const i = this.at(this.picked[0]), p = this.made('p'), gone = this.picked; this.step(); this.blocks = this.blocks.filter(b => !gone.includes(b.id)); this.picked = null; this.blocks.splice(i, 0, p); this.keep(true, { key: p.id, pos: 0 }); this.paste({ key: p.id, a: 0, b: 0 }, text); return; }
    if (!c) return;
    if (own && own.units) { const put = docUnits(_docRekey(docText(own.units))); this.edit(c.key, c.a, c.b, put, c.a + put.length); } else this.paste(c, text);
  },
});
