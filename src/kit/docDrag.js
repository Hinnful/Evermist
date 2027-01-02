'use strict';
// docDrag.js — the handle of a block on a page that is typed on (doc.js), in the page's own margin. Dragged, its block goes where the blue
// line stands, with every picked one when it is one of them; pressed without moving, it opens the block's menu: what it can become, and Delete.

const DOC_EDGE = 40;    // the page scrolls while the pointer is this near its top or bottom edge

Object.assign(_KitDoc.prototype, {
  dragWire() {
    _kitEl(this.place).addEventListener('mousedown', e => {
      const grip = e.button === 0 && this.root() && this.ed && e.target.closest('[data-grip]'), box = grip && grip.closest('[data-b]');
      if (!box || !this.root().contains(box)) return;
      e.preventDefault();
      e.stopPropagation();
      this.pillShut();
      const id = box.dataset.b, ids = this.picked && this.picked.includes(id) ? this.picked : [id], d = { id, ids, at: null };
      if (!this.picked || ids.length === 1) this.unpick();
      uiPull(e, (dx, dy, m) => this.dragMove(d, m), (m, moved, off) => this.dragEnd(d, moved, off), () => this.dragStart(d));
    }, true);
  },

  dragStart(d) {
    uiMenuClose();
    getSelection().removeAllRanges();
    if (document.activeElement && this.root().contains(document.activeElement)) document.activeElement.blur();
    d.items = d.ids.map(id => this.root().querySelector(`[data-b="${CSS.escape(id)}"]`));
    for (const x of d.items) x.classList.add('lib-faded');
    d.line = _uiNode(uiInsertHtml({ cls: 'em-dline' }));
    document.body.appendChild(d.line);
    const step = () => {
      if (d.over) return;
      const box = this.scroller(), r = box.getBoundingClientRect(), y = d.y === undefined ? r.top + r.height / 2 : d.y, by = y < r.top + DOC_EDGE ? y - r.top - DOC_EDGE : y > r.bottom - DOC_EDGE ? y - r.bottom + DOC_EDGE : 0;
      if (by) { box.scrollTop += by / 2; this.dragAim(d); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  dragMove(d, m) { Object.assign(d, { x: m.clientX, y: m.clientY }); this.dragAim(d); },

  // The edge between two blocks nearest to the pointer; off the window there is none.
  dragAim(d) {
    const w = this.root().closest('.ui-win, body').getBoundingClientRect(), out = d.x < w.left || d.x > w.right || d.y < w.top || d.y > w.bottom;
    let best = null;
    const all = [...this.root().querySelectorAll('[data-b]')], box = all.map(x => x.getBoundingClientRect());
    if (!out) for (let i = 0; i <= all.length; i++) {
      const y = !i ? box[0].top : i === all.length ? box[i - 1].bottom : (box[i - 1].bottom + box[i].top) / 2, far = Math.abs(d.y - y);
      if (!best || far < best.far) best = { far, y, i };
    }
    d.at = best && best.i;
    d.line.hidden = !best;
    if (best) Object.assign(d.line.style, { left: box[0].left + 'px', width: box[0].width + 'px', top: best.y - 1 + 'px' });
  },

  dragEnd(d, moved, off) {
    if (!moved) { this.blockMenu(d.id); return; }
    d.over = true;
    d.line.remove();
    for (const x of d.items) x.classList.remove('lib-faded');
    if (off || d.at === null || !this.root()) return;
    const before = this.blocks[d.at], list = this.blocks.filter(b => d.ids.includes(b.id)), rest = this.blocks.filter(b => !d.ids.includes(b.id));
    let i = d.at;
    while (this.blocks[i] && d.ids.includes(this.blocks[i].id)) i++;
    const at = before ? (this.blocks[i] ? rest.indexOf(this.blocks[i]) : rest.length) : rest.length, now = [...rest.slice(0, at), ...list, ...rest.slice(at)];
    if (now.every((b, j) => b === this.blocks[j])) return;
    this.step();
    for (const b of list) if (DOC_ON.includes(b.k) && d.ids.length === 1) b.c = 1;
    this.blocks = now;
    motionRows(this.root(), '[data-b]', el => el.dataset.b, () => this.keep(true));
    this.root().focus({ preventScroll: true });
  },

  // A block with no text of its own has only Delete.
  blockMenu(id) {
    const b = this.block(id), turns = this.isText(b) ? this.o.turns(b) : [];
    const become = k => { this.step(); this.turn(b, k); this.keep(true, this.isText(b) ? { key: id, pos: docUnits(b.t).length } : { id }); };
    uiMenuOpen(() => this.root() && this.root().querySelector(`[data-b="${CSS.escape(id)}"] [data-grip]`), [...(turns.length ? [{ head: 'Turn into' }] : []), ...turns.map(([label, k, icon]) => ({ label: _kt(label), raw: true, icon, run: () => become(k) })),
      { sep: true }, { label: 'Delete', danger: true, run: () => this.remove(this.picked && this.picked.includes(id) ? this.picked : [id]) }], { gap: 4, enter: true });
  },
});
