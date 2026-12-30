'use strict';
// catalogueMenus.js — the menus of a catalogue window (ui/catalogue.js, `cat`): a filter's list of values or its range,
// the folded filters, Import's and New's.

// One filter's list. `at` answers the button it hangs from: the filter's own, or the folded filters'.
function catFilterPop(cat, at, k) {
  const F = cat.filters().find(x => x.k === k);
  const clear = uiButtonHtml({ kind: 'tertiary', dense: true, icon: 'reset', label: t('Clear'), attrs: { 'data-p': 'none' } });
  const el = F.range ? _catRangeMenu(cat, F, clear) : _catOptionsMenu(cat, F, clear);
  el.addEventListener('click', e => {
    if (!e.target.closest('[data-p="none"]')) return;
    cat.s.f[k] = F.range ? [null, null] : [];
    cat.render();
    uiMenuClose();
  });
  uiMenuShow(el, at, { k, gap: 6 });
  const find = el.querySelector('.bs-pfind input');
  if (find) find.focus();
}

function _catRangeMenu(cat, F, clear) {
  const R = cat.o.range(F), v = cat.s.f[F.k];
  const pick = (i, none) => uiSelectHtml({ value: v[i] === null ? '' : v[i], attrs: { 'data-r': i }, options: [['', t(none)]].concat(R.steps.map(c => [c, _catMinus(c)])) });
  const el = uiMenu({ kind: 'flush', cls: 'bs-pop', head: uiSubHtml({ label: cat.o.filterName(F) }) + clear,
    rows: { cls: 'range', html: pick(0, R.from) + uiNoteHtml({ kind: 'line', label: t('to') }) + pick(1, R.to) } });
  el.addEventListener('change', e => { cat.s.f[F.k][+e.target.dataset.r] = e.target.value || null; cat.render(); });
  return el;
}

// The values, each ticked or not with its count. A search narrows the list it sits over; only the list redraws, so
// the field keeps its caret.
function _catOptionsMenu(cat, F, clear) {
  const f = () => cat.s.f, k = F.k, list = () => cat.o.options(cat.all(), f(), k), name = v => String(cat.o.valueName(F, v));
  let query = '';
  const el = uiMenu({ kind: 'flush', cls: 'bs-pop' + (F.search ? ' bs-pop-tall' : ''), sub: F.all && t(cat.o.words.ticked), rows: { cls: 'opts', attrs: { 'data-no-i18n': true } },
    head: (F.search ? uiSearchHtml({ ph: t('Find a trait'), cls: 'sm-field bs-pfind' }) : uiButtonHtml({ label: t('Select all'), attrs: { 'data-p': 'all' } })) + clear });
  const draw = () => {
    const has = uiFind(query);
    el.querySelector('.opts').innerHTML = list().filter(o => has(name(o.value))).map((o, i, all) => `${
      o.after && i && !all[i - 1].after ? uiSepHtml() : ''}${uiMenuRowHtml({ tag: 'div', check: false, cls: 'o',
      icon: uiTickHtml({ on: f()[k].includes(o.value), mark: true }), html: name(o.value) === '—' ? uiIcon('blank', 12) : _uiEsc(name(o.value)), keyHtml: String(o.count),
      attrs: { 'data-v': o.value } })}`).join('') || uiNoMatchHtml();
  };
  draw();
  if (F.search) uiSearchWire(el.querySelector('.bs-pfind input'), q => { query = q; draw(); });
  el.addEventListener('click', e => {
    const o = e.target.closest('[data-v]');
    if (e.target.closest('[data-p="all"]')) f()[k] = list().map(x => x.value);
    else if (o) f()[k] = f()[k].includes(o.dataset.v) ? f()[k].filter(v => v !== o.dataset.v) : f()[k].concat(o.dataset.v);
    else return;
    draw();
    cat.render();
  });
  return el;
}

// Medium's folded filters: the same buttons in one list under the button. ⚠ No `k`: the list of a filter opened from
// here hangs from this button too, so the button's next press closes either.
function catFoldPop(cat) {
  const at = () => cat.el('fold'), el = uiMenu({ cls: 'bs-pop bs-fold' });
  const draw = () => { el.innerHTML = `<div class="bs-folded">${cat.filterRow(cat.narrowed())}</div>`; };
  draw();
  el.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]'), a = e.target.closest('[data-a]');
    if (f) { catFilterPop(cat, at, f.dataset.filter); return; }
    if (!a) return;
    if (a.dataset.a === 'more') cat.s.more = !cat.s.more;
    else cat.s.f = Object.assign(cat.o.noFilter(cat.s.f.system), { q: cat.s.f.q });
    draw();
    cat.render();
  });
  uiMenuShow(el, at, { gap: 6 });
}

const _catMenu = (a, rows) => uiMenuOpen(() => a, rows, { cls: 'bs-menu', gap: 6 });

function catImportMenu(cat, a) {
  const w = cat.o.words, file = cat.el('file');
  _catMenu(a, [
    { label: 'Paste links', hint: w.linksHint, run: () => cat.openLinks() },
    { label: w.file, hint: w.fileHint, run: () => { file.value = ''; file.click(); } },
    ...(cat.o.imp.job() ? [{ sep: true }, { label: 'Stop import', run: () => cat.o.imp.stop() }] : []),
  ]);
}

// Where New offers kinds (`newRows`) it is a split button: its label makes an entry, its chevron opens the kinds.
function catNewButton(cat) {
  cat.el('panel').querySelector('.bsw-lb[data-a="new"]').innerHTML = `${uiIcon('plus')}<span>${t(cat.o.words.add)}</span>${cat.hook('newRows') ? '<span class="ui-chev"></span>' : ''}`;
}

// The chevron and the icon form open the menu.
function catNewPress(cat, a, e) {
  const rows = cat.hook('newRows');
  if (rows && (a.classList.contains('bsw-ic') || e.target.closest('.ui-chev'))) return _catMenu(a, rows);
  uiMenuClose();
  cat.o.create();
}
