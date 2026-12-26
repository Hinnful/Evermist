'use strict';
// catalogueMenus.js — the menus of a catalogue window (ui/catalogue.js, `cat`): a filter's list of values or its range,
// the folded filters, Import's and New's.

// One filter's list. `at` answers the button it hangs from: the filter's own, or the folded filters'.
function catFilterPop(cat, at, k) {
  const F = cat.filters().find(x => x.k === k), el = document.createElement('div');
  const clear = `<button class="ui-btn tertiary dense" data-p="none">${uiIcon('reset')}<span>${t('Clear')}</span></button></div>`;
  el.className = 'ui-menu flush bs-pop' + (F.search ? ' bs-pop-tall' : '');
  if (F.range) _catFillRange(cat, el, F, clear); else _catFillOptions(cat, el, F, clear);
  el.addEventListener('click', e => {
    if (!e.target.closest('[data-p="none"]')) return;
    cat.s.f[k] = F.range ? [null, null] : [];
    cat.render();
    uiMenuClose();
  });
  uiMenuShow(el, at, { k, gap: 6, home: cat.el('panel') });
  const find = el.querySelector('.bs-pfind input');
  if (find) find.focus();
}

function _catFillRange(cat, el, F, clear) {
  const R = cat.o.range(F), v = cat.s.f[F.k];
  const pick = (i, none) => `<select class="ui-field" data-r="${i}"><option value="">${t(none)}</option>${
    R.steps.map(c => `<option value="${c}" ${v[i] === c ? 'selected' : ''}>${_catMinus(c)}</option>`).join('')}</select>`;
  el.innerHTML = `<div class="top"><span class="lbl">${_cbEsc(cat.o.filterName(F))}</span>${clear}
    <div class="range">${pick(0, R.from)}<span>${t('to')}</span>${pick(1, R.to)}</div>`;
  el.addEventListener('change', e => { cat.s.f[F.k][+e.target.dataset.r] = e.target.value || null; cat.render(); });
}

// The values, each ticked or not with its count. A search narrows the list it sits over; only the list redraws, so
// the field keeps its caret.
function _catFillOptions(cat, el, F, clear) {
  const f = () => cat.s.f, k = F.k, list = () => cat.o.options(cat.all(), f(), k), name = v => String(cat.o.valueName(F, v));
  let query = '';
  el.innerHTML = (F.search
    ? `<div class="top"><label class="ui-field sm-field bs-pfind">${uiIcon('search')}<input placeholder="${_cbEsc(t('Find a trait'))}" spellcheck="false" autocomplete="off"></label>`
    : `<div class="top"><button class="ui-btn" data-p="all"><span>${t('Select all')}</span></button>`) + clear
    + (F.all ? `<div class="ui-labelled bs-andgrp"><div class="ui-sub bs-and">${t(cat.o.words.ticked)}</div><div class="opts" data-no-i18n></div></div>`
      : '<div class="opts" data-no-i18n></div>');
  const draw = () => {
    el.querySelector('.opts').innerHTML = list().filter(o => !query || name(o.value).toLowerCase().includes(query)).map((o, i, all) => `${
      o.after && i && !all[i - 1].after ? '<div class="ui-sep sm-msep"></div>' : ''}${uiMenuRowHtml({ tag: 'div', check: false, cls: 'o',
      icon: `<span class="ui-tick ${f()[k].includes(o.value) ? 'on' : ''}"></span>`, label: name(o.value), keyHtml: String(o.count),
      attrs: { 'data-v': o.value } })}`).join('');
  };
  draw();
  el.addEventListener('input', e => { if (e.target.closest('.bs-pfind')) { query = e.target.value.trim().toLowerCase(); draw(); } });
  el.addEventListener('click', e => {
    const o = e.target.closest('[data-v]');
    if (e.target.closest('[data-p="all"]')) f()[k] = list().map(x => x.value);
    else if (o) f()[k] = f()[k].includes(o.dataset.v) ? f()[k].filter(v => v !== o.dataset.v) : f()[k].concat(o.dataset.v);
    else return;
    draw();
    cat.render();
  });
}

// Medium's folded filters: the same buttons in one list under the button. ⚠ No `k`: the list of a filter opened from
// here hangs from this button too, so the button's next press closes either.
function catFoldPop(cat) {
  const at = () => cat.el('fold'), el = document.createElement('div');
  const draw = () => { el.innerHTML = `<div class="bs-folded">${cat.filterRow(cat.narrowed())}</div>`; };
  el.className = 'ui-menu bs-pop bs-fold';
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
  uiMenuShow(el, at, { gap: 6, home: cat.el('panel') });
}

function _catMenu(cat, a, rows) { uiMenuOpen(() => a, rows, { cls: 'bs-menu', gap: 6, home: cat.el('panel') }); }

function catImportMenu(cat, a) {
  const w = cat.o.words, file = cat.el('file');
  _catMenu(cat, a, [
    { label: 'Paste links', hint: w.linksHint, run: () => cat.openLinks() },
    { label: w.file, hint: w.fileHint, run: () => { file.value = ''; file.click(); } },
    ...(cat.o.imp.job() ? [{ sep: true }, { label: 'Stop import', run: () => cat.o.imp.stop() }] : []),
  ]);
}

// Where New offers kinds (`newRows`) it is a split button: its label makes an entry, its chevron opens the kinds.
function catNewButton(cat) {
  cat.el('panel').querySelector('.bsw-lb[data-a="new"]').innerHTML = `${uiIcon('plus')}<span>${t(cat.o.words.add)}</span>${cat.hook('newRows') ? '<span class="ui-chev"></span>' : ''}`;
}

// The chevron, the room right of the label and the icon form open the menu.
function catNewPress(cat, a, e) {
  const label = a.querySelector('span:not(.ui-chev)'), rows = cat.hook('newRows');
  if (rows && (a.classList.contains('bsw-ic') || e.target.closest('.ui-chev') || (label && e.clientX > label.getBoundingClientRect().right))) return _catMenu(cat, a, rows);
  uiMenuClose();
  cat.o.create();
}
