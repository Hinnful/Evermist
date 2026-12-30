'use strict';
// catalogueWindow.js — a catalogue's window (ui/catalogue.js) over the free window (ui/freeWindow.js): its three widths, what
// each moves and folds, and the height its import queue may take.
// In the window's own px. A page needs 300 beside a list, or its stat boxes scroll sideways. Pathfinder's filter row holds one filter more, about 110 px; it folds that much sooner.
const CAT_WIDE = 860, CAT_WIDE_PF2 = 970, CAT_PAGE_MIN = 300;

// The free window with three widths: wide keeps the header's search and the filter row across the window, medium moves
// the search into the list's top and folds the filters, narrow or the list hidden shows the page alone.
// `opts` is the shell's and `wideAt()`, the width the wide class starts at.
class CatalogueWindow extends FreeWindow {
  // Answers whether the width class changed, so the table redraws its columns. `paged` while a page shows beside the
  // list, `filtered` lights the folded filters' button.
  widths(paged, filtered) {
    const w = this.el(), width = w.offsetWidth, $ = id => this.$(id);
    const move = (node, parent, before) => { if (node && node.parentNode !== parent) parent.insertBefore(node, before || null); };
    const mode = paged && (this.listHidden() || width - this.listWidth('medium') < CAT_PAGE_MIN) ? 'narrow' : width >= this.o.wideAt() ? 'wide' : 'medium';
    const changed = mode !== this.s.mode;
    this.s.mode = mode;
    for (const m of ['wide', 'medium', 'narrow']) w.classList.toggle('w-' + m, m === mode);
    const list = $('list'), table = $('table'), find = list.querySelector('.ui-side-find'), wide = mode === 'wide';
    move($('search').closest('label'), wide ? $('hslot') : find, wide ? null : find.firstChild);
    for (const node of [w.querySelector('.bs-filters'), $('queue')]) move(node, wide ? $('top') : list, wide ? null : table);
    list.style.width = paged && mode !== 'narrow' ? this.listWidth(mode) + 'px' : '';
    const btn = $('list-btn'), shown = mode !== 'narrow';
    btn.classList.toggle('on', shown);
    btn.title = t(shown ? 'Hide the list' : 'Show the list');
    uiDisable(btn, !paged && 'Open a page to hide the list');
    $('fold').classList.toggle('on', filtered);
    // Medium turns the picked rows' actions into lone icons, with no plate at rest.
    for (const b of w.querySelectorAll('.bs-acts .ui-btn')) {
      b.classList.toggle('icon-only', mode === 'medium');
      if (!b.classList.contains('danger')) b.classList.toggle('tertiary', mode === 'medium');
    }
    return changed;
  }

  // The link queue takes at most 30% of the window's height, ended under the last row that fits whole, never through one.
  queueFit() {
    const q = this.$('queue'), cap = this.el().clientHeight * 0.3;
    q.style.maxHeight = '';
    if (q.offsetHeight <= cap) return;
    // A scroll box's bottom padding scrolls with its rows, so the cap ends at the next row's margin, not its padding.
    const cs = getComputedStyle(q), end = parseFloat(cs.borderBottomWidth);
    let fit = 0;
    for (const r of q.children) {
      const bottom = r.offsetTop - q.offsetTop + r.offsetHeight + parseFloat(getComputedStyle(r).marginBottom);
      if (bottom + end > cap && fit) break;
      fit = bottom;
    }
    q.style.maxHeight = fit + end + 'px';
  }

  // The crumbs as plain names: none of them opens anything.
  names(list) { this.crumbs(list.map(name => ({ name }))); }
}
