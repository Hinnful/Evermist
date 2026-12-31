'use strict';
// pickedBar.js — the bar under a table (floatTable.js): at rest a few words and what is asked beside them, and while a row is picked its name
// with what can be done to it.

// rest: { name, words: [strong, dim], asks: words with the fields that stand among them, the first word dim }; picked, or nothing: { label, side:
// 'enemy' | 'ally', wells: [kit.well's], acts: [press options] }; pickedName what stands for the picked one's place.
function _pickedBar(foot, s) {
  const word = (x, dim) => `<span${_uiAttrs({ class: 'w' + (dim ? ' mt' : ''), 'data-no-i18n': true })}>${_uiEsc(x)}</span>`, p = s.picked;
  foot.classList.toggle('picking', !!p);
  _kitDraw(foot, _kn(`<div class="foot-rest"><span class="foot-words" id="${_uiEsc(s.rest.name)}">${s.rest.words[0] ? word(s.rest.words[0]) : ''}${s.rest.words[1] ? word(s.rest.words[1], true) : ''}</span><span class="foot-gap"></span>`
    + `<span class="foot-asks">${s.rest.asks.map((x, i) => (x instanceof _KitPart ? x.html : word(x, !i))).join('')}</span></div>`
    + `<div class="foot-picked" id="${_uiEsc(s.pickedName)}">${!p ? '' : uiSectionHtml({ kind: 'side-' + p.side, cls: 'foot-name', label: p.label, attrs: { 'data-no-i18n': true } }) + '<span class="foot-gap"></span>'
      + p.wells.map(w => _kh(kit.well({ ...w, snug: true }))).join('') + p.acts.map(a => _kh(kit.press({ kind: 'tertiary', ...a }))).join('')}</div>`));
  _pickedFit(foot);
}

// One row while the name fits whole beside the actions, the buttons dropping to their icons first (named in a tooltip, as kitFitHead
// does). Past that the name stands alone on top and the actions go in one row under it, the switches on the left and the
// buttons on the right, with their words while that row holds them.
function _pickedFit(foot) {
  const bar = foot.querySelector('.foot-picked'), name = bar && bar.querySelector('.foot-name');
  if (bar) bar.classList.remove('two', 'tight');
  if (!name) return;
  const btns = [...bar.querySelectorAll('.ui-btn.tertiary')];
  const icons = on => btns.forEach(b => { b.classList.toggle('icon-only', on); if (on) b.title = b.textContent.trim(); else b.removeAttribute('title'); });
  const fits = () => name.scrollWidth <= name.clientWidth + 0.5 && bar.scrollWidth <= bar.clientWidth + 0.5;
  icons(false);
  if (fits()) return;
  bar.classList.add('tight'); icons(true);
  if (fits()) return;
  bar.classList.remove('tight'); icons(false);
  bar.classList.add('two');
  const row = [...bar.querySelectorAll('.ui-well'), ...btns], top = row[0].offsetTop;
  if (row.every(x => x.offsetTop === top)) return;
  bar.classList.add('tight'); icons(true);
}
