'use strict';
// bestiaryWidths.js — what the Bestiary window shows at its own width. Wide keeps the header's search and buttons,
// the filter row across the window and the columns; medium moves the search into the list's top, folds the filters into
// one button and turns New monster and Import into icons; narrow, or the list hidden, shows the page alone.

// In the window's own px. A page needs 300 beside a list, or its stat boxes scroll sideways.
const BSWD_WIDE = 860;
// Pathfinder's filter row holds one filter more, about 110 px; it folds that much sooner, so it fits as D&D's does.
const BSWD_WIDE_PF2 = 970;
const BSWD_PAGE_MIN = 300;
let _bswdMode = 'wide';

function bswdMode() { return _bswdMode; }
function bswdPaged() { return !!bs.open || bs.copy !== null; }

// The list of a page wide enough for both: every column but Size beside a page, all of them alone.
function bswdCols() {
  if (_bswdMode !== 'wide') return BS_COLS.filter(c => c[0] === 'cr' || c[0] === 'name');
  return bswdPaged() ? BS_COLS.filter(c => c[0] !== 'size') : BS_COLS;
}

function _bswdMove(el, parent, before) {
  if (el.parentNode !== parent) parent.insertBefore(el, before || null);
}

// Answers whether the width class changed, so the table redraws its columns.
function bswdApply() {
  const p = _bsEl('bs-panel'), paged = bswdPaged(), w = p.offsetWidth;
  const mode = paged && (bswListHidden() || w - bswListWidth('medium') < BSWD_PAGE_MIN) ? 'narrow' : w >= (bs.f.system === 'pf2' ? BSWD_WIDE_PF2 : BSWD_WIDE) ? 'wide' : 'medium';
  const changed = mode !== _bswdMode;
  _bswdMode = mode;
  for (const m of ['wide', 'medium', 'narrow']) p.classList.toggle('w-' + m, m === mode);
  const list = _bsEl('bs-list'), table = _bsEl('bs-table'), wide = mode === 'wide';
  _bswdMove(_bsEl('bs-search').closest('label'), wide ? _bsEl('bs-hslot') : _bsEl('bs-ltop'), wide ? null : _bsEl('bs-ltop').firstChild);
  for (const el of [p.querySelector('.bs-filters'), _bsEl('bs-queue')]) _bswdMove(el, wide ? _bsEl('bs-top') : list, wide ? null : table);
  list.style.width = paged && mode !== 'narrow' ? bswListWidth(mode) + 'px' : '';
  const btn = _bsEl('bs-list-btn'), shown = mode !== 'narrow';
  btn.classList.toggle('on', shown);
  btn.disabled = !paged;
  btn.title = t(shown ? 'Hide the list' : 'Show the list');
  _bsEl('bs-fold').classList.toggle('on', bsFiltered(Object.assign({}, bs.f, { q: '' })));
  // Medium turns the picked rows' actions into lone icons, with no plate at rest.
  for (const b of p.querySelectorAll('.bs-acts .ui-btn')) {
    b.classList.toggle('icon-only', mode === 'medium');
    if (!b.classList.contains('danger')) b.classList.toggle('tertiary', mode === 'medium');
  }
  bpFitHead(_bsEl('bs-page'));
  return changed;
}

function bswdToggleList() {
  const shown = _bswdMode !== 'narrow';
  if (shown) bs.picked.clear();
  bswToggleList(_bswdMode, shown);
  bestiaryRender();
}

// The folded filters: the same buttons, More filters and Clear all, in one list under the button.
function _bswdFoldHtml() {
  return bsFilters(bs.f.system).filter(F => !F.more || bs.more).map(_bsFilterButton).join('')
    + `<button class="ui-btn link" data-a="more"><span>${t(bs.more ? 'Fewer filters' : 'More filters')}</span></button>`
    + (bsFiltered(Object.assign({}, bs.f, { q: '' })) ? `<button class="ui-btn link" data-a="clear"><span>${t('Clear all')}</span></button>` : '');
}

function bswdFoldPop(anchor) {
  const same = bs.pop && bs.pop.dataset.k === 'fold';
  _bsClosePop();
  if (same) return;
  const el = document.createElement('div');
  el.className = 'bs-pop bs-fold';
  el.dataset.k = 'fold';
  el.innerHTML = _bswdFoldHtml();
  el.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]'), a = e.target.closest('[data-a]');
    if (f) { _bsFilterPop(anchor, f.dataset.filter); return; }
    if (a && a.dataset.a === 'more') bs.more = !bs.more;
    else if (a && a.dataset.a === 'clear') bs.f = Object.assign(bsNoFilter(bs.f.system), { q: bs.f.q });
    else return;
    el.innerHTML = _bswdFoldHtml();
    bestiaryRender();
  });
  _bsPlace(el, anchor);
}

function bswdInit() {
  _bsEl('bs-list-btn').addEventListener('click', bswdToggleList);
  _bsEl('bs-fold').addEventListener('click', e => bswdFoldPop(e.currentTarget));
}

// The link queue takes at most 30% of the window's height, ended under the last row that fits whole, never through one.
function bswdQueueFit() {
  const q = _bsEl('bs-queue'), cap = _bsEl('bs-panel').clientHeight * 0.3;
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
