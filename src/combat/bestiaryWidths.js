'use strict';
// bestiaryWidths.js — what the Bestiary window shows at its own width, over the shell's three (ui/freeWindow.js): the
// columns each width keeps, the folded filters' list, and the toggle of the list.

// In the window's own px. Pathfinder's filter row holds one filter more, about 110 px; it folds that much sooner, so it
// fits as D&D's does.
const BSWD_WIDE = 860;
const BSWD_WIDE_PF2 = 970;

function bswdWideAt() { return bs.f.system === 'pf2' ? BSWD_WIDE_PF2 : BSWD_WIDE; }
function bswdMode() { return _bswWin.mode(); }
function bswdPaged() { return !!bs.open || bs.copy !== null; }

// The list of a page wide enough for both: every column but Size beside a page, all of them alone.
function bswdCols() {
  if (bswdMode() !== 'wide') return BS_COLS.filter(c => c[0] === 'cr' || c[0] === 'name');
  return bswdPaged() ? BS_COLS.filter(c => c[0] !== 'size') : BS_COLS;
}

// Answers whether the width class changed, so the table redraws its columns.
function bswdApply() {
  const changed = _bswWin.widths(bswdPaged(), bsFiltered(Object.assign({}, bs.f, { q: '' })));
  bpFitHead(_bsEl('bs-page'));
  return changed;
}

function bswdToggleList() {
  const shown = bswdMode() !== 'narrow';
  if (shown) bs.picked.clear();
  bswToggleList(bswdMode(), shown);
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

function bswdQueueFit() { _bswWin.queueFit(); }
