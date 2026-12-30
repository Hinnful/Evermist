'use strict';
// linkCard.js — the card under a link the pointer rests on, one for every link: in a note, a creature's page, a fight's copy,
// the Reference. A record of the Reference (a rule, a spell, an article) stands in it whole, anything else by its kind and
// the first lines of its note. A condition in the fight table shows its rule the same way.

const LC_SHOW_MS = 250, LC_HIDE_MS = 200;
const _LC_ON = '.ui-mention, [data-rule-name]';

let _lcTip = null, _lcOn = null, _lcTimer = 0;
function linkCardHide() {
  clearTimeout(_lcTimer);
  const tip = _lcTip;
  _lcTip = _lcOn = null;
  if (tip) motionHide(tip, 'popup', { done: () => tip.remove() });
}

// The Reference's record an element stands for, or null.
function _lcRecord(el) {
  const d = el.dataset, by = uid => spellBookIndex().concat(articleIndex()).find(r => r.uid === uid) || null;
  if (d.rule || d.art) return by(d.rule || d.art);
  if (d.spell) return slkRecord(el);
  if (d.ruleName) return by(ruleNamed(d.ruleName.split('|')));
  return d.kind === 'spell' || d.kind === 'article' ? by(d.id) : null;
}

const _lcText = text => emEntries(text).map(e => `<p>${e.h ? `<b>${_uiEsc(e.n)}</b>` : bpBlocksHtml(emParse(e.t), runs => _bpRunsHtml(runs, null, false), false)}</p>`).join('');

function _lcWhole(r) {
  const cast = articleIs(r) ? '' : [spgActionsText(r.actions) || r.cast || r.castTime, r.range, r.duration].filter(Boolean).join(', ');
  return uiTipHtml({ kind: 'rule', title: r.name, kindWord: articleIs(r) ? r.kind : spellWhere(r), attrs: { hidden: true, 'data-no-i18n': true },
    html: (cast ? uiNoteHtml({ tag: 'p', html: _uiEsc(cast) }) : '') + _lcText(r.text) + (r.higher ? `<p><b>${_uiEsc(spgHigherWord(r))}</b></p>` + _lcText(r.higher) : '') });
}

// What is no record: a map, a room, a creature, or a name nothing answers to.
function _lcShort(el) {
  const d = el.dataset, b = d.mon && cbState.blocks[d.mon], r = b ? mxResolve('monster', mxMonsterUid(b)) : d.kind && d.id ? mxResolve(d.kind, d.id) : null;
  const gone = d.spell ? t('It is not in the Reference. Press to look for it or to load it.') : t('Nothing by this name exists any more.');
  return uiTipHtml({ title: r && r.name != null ? r.name : d.name || el.textContent, kindWord: r ? t(r.word) : t('Not found'),
    label: r ? (mpPlain(r.note).trim().split('\n').slice(0, 4).join('\n').slice(0, 200) || t('No note yet.')) : gone, attrs: { hidden: true, 'data-no-i18n': true } });
}

async function _lcShow(el) {
  if (!sbk.ready || sbk.stale) await spellBookReadNow();
  if (!el.isConnected || _lcOn !== el) return;   // drawn again meanwhile: a detached link measures at the corner
  const r = _lcRecord(el);
  if (!r && el.dataset.ruleName) return;
  // The card says more than the chip's own title, and the two never stand together.
  if (r) el.removeAttribute('title');
  const tip = _lcTip = _uiNode(r ? _lcWhole(r) : _lcShort(el));
  if (r) tip.addEventListener('click', e => { if (refPillClick(e, gsOf(r))) linkCardHide(); });
  document.body.appendChild(tip);
  motionShow(tip, 'popup', { from: el, reveal: () => {
    tip.hidden = false;
    placeSurface(tip, el, { side: 'below', gap: 6 });
  } });
}

document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest(_LC_ON), over = _lcTip && _lcTip.contains(e.target);
  if (el && el === _lcOn || over) { clearTimeout(_lcTimer); return; }
  clearTimeout(_lcTimer);
  if (el && !el.closest('.bp-ed')) {
    linkCardHide();
    _lcOn = el;
    _lcTimer = setTimeout(() => _lcShow(el), LC_SHOW_MS);
  } else if (_lcOn) _lcTimer = setTimeout(linkCardHide, LC_HIDE_MS);   // time to reach the card
});
