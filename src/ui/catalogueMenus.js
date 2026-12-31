'use strict';
// catalogueMenus.js — the menus of a catalogue window (ui/catalogue.js, `cat`): a filter's list of values or its range,
// the folded filters, Load text's while a list is read, and New's.

// One filter's list, hung from the filter's own button, or from the folded filters'.
function catFilterMenu(cat, from, k) {
  const F = cat.filters().find(x => x.k === k), picked = () => cat.s.f[k], set = v => { cat.s.f[k] = v; cat.render(); };
  if (F.range) {
    const R = cat.o.range(F), end = (i, say) => ({ value: picked()[i] === null ? '' : picked()[i], say });
    kit.rangeMenu(from, { k, label: cat.o.filterName(F), from: end(0, R.from), to: end(1, R.to), steps: R.steps.map(c => [c, _catMinus(c)]),
      set: (at, v) => { picked()[at] = v || null; cat.render(); }, none: () => set([null, null]) });
    return;
  }
  // The values, each ticked or not with its count.
  const list = () => cat.o.options(cat.all(), cat.s.f, k), name = v => String(cat.o.valueName(F, v));
  kit.picksMenu(from, { k, find: F.search && t('Find a trait'), sub: F.all && t(cat.o.words.ticked),
    rows: () => list().map(o => ({ value: o.value, label: name(o.value), none: name(o.value) === '—', count: o.count, on: picked().includes(o.value), late: o.after })),
    toggle: v => set(picked().includes(v) ? picked().filter(x => x !== v) : picked().concat(v)),
    all: () => set(list().map(x => x.value)), none: () => set([]) });
}

// Medium's folded filters: the same buttons in one list under the button.
function catFoldMenu(cat, from) {
  const m = kit.filtersMenu(from, { show: () => cat.filterRow(cat.narrowed()), acts: {
    filter: k => catFilterMenu(cat, from, k),
    more: () => { cat.s.more = !cat.s.more; m.draw(); cat.render(); },
    clear: () => { cat.s.f = Object.assign(cat.o.noFilter(cat.s.f.system), { q: cat.s.f.q }); m.draw(); cat.render(); },
  } });
}

// While a list is read.
function catLoadMenu(cat, from) {
  kit.menu([{ label: 'Load text', run: () => loadWindowOpen(from) }, { sep: true }, { label: 'Stop import', run: () => cat.o.imp.stop() }], from, { gap: 6, wide: true });
}

// Where New offers kinds, its arrow and its icon alone open them.
function catNewPress(cat, how) {
  const rows = cat.hook('newRows');
  if (rows && (how.arrow || cat.mode !== 'wide')) { kit.menu(rows, how.from, { gap: 6, wide: true }); return; }
  kit.menuShut();
  cat.o.create();
}
