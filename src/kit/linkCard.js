'use strict';
// linkCard.js — the card under a link the pointer rests on, one for every link: in a note, on a page that is read, in a table. What it
// says is the app's (`links.card`, frame.js): a whole text it stands in (a rule, a spell), or a name, its kind and its first lines.

const CARD_SHOW_MS = 250, CARD_HIDE_MS = 200;

let _cardTip = null, _cardOn = null, _cardTimer = 0;
function linkCardHide() {
  clearTimeout(_cardTimer);
  const tip = _cardTip;
  _cardTip = _cardOn = null;
  if (tip) motionHide(tip, 'popup', { done: () => tip.remove() });
}

// What a link stands for: a note's names its `kind` and `id` and the words it is stored with; a page's is kitLinkOf's; and where a word of
// a table is no link, the names (`named`) it can be known by.
function _cardLink(el) {
  const d = el.dataset;
  if (d.ruleName) return { named: d.ruleName.split('|') };
  return d.rule || d.art || d.spell || d.mon ? { page: kitLinkOf(el) } : { note: { kind: d.kind, id: d.id, name: d.name } };
}

const _cardText = text => emEntries(text).map(e => `<p>${e.h ? `<b>${_uiEsc(e.n)}</b>` : _rtRead(e.t, null)}</p>`).join('');

// A whole text: { title, word its kind, lead a dim line, text with its marks, more: { title, text } under it, open(link) a press on a link
// in it }. Else { title, word, say }; without a title the link's own words.
const _cardHtml = (c, el) => uiTipHtml({ title: c.title === undefined ? el.textContent : c.title, kindWord: c.word, attrs: { hidden: true, 'data-no-i18n': true },
  ...(c.text === undefined ? { label: c.say } : { kind: 'rule', html: (c.lead ? uiNoteHtml({ tag: 'p', html: _uiEsc(c.lead) }) : '') + _cardText(c.text)
    + (c.more ? `<p><b>${_uiEsc(c.more.title)}</b></p>` + _cardText(c.more.text) : '') }) });

async function _cardShow(el) {
  const c = await _kitAsk.links.card(_cardLink(el));
  if (!c || !el.isConnected || _cardOn !== el) return;   // drawn again meanwhile: a detached link measures at the corner
  const whole = c.text !== undefined;
  // The card says more than the word's own title, and the two never stand together.
  if (whole) el.removeAttribute('title');
  const tip = _cardTip = _uiNode(_cardHtml(c, el));
  if (whole) tip.addEventListener('click', e => { const link = e.target.closest('.ui-mention'); if (link) { linkCardHide(); c.open(kitLinkOf(link)); } });
  document.body.appendChild(tip);
  motionShow(tip, 'popup', { from: el, reveal: () => {
    tip.hidden = false;
    placeSurface(tip, el, { side: 'below', gap: 6 });
  } });
}

document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest('.ui-mention, [data-rule-name]'), over = _cardTip && _cardTip.contains(e.target);
  if (el && el === _cardOn || over) { clearTimeout(_cardTimer); return; }
  clearTimeout(_cardTimer);
  if (el && !el.closest('.bp-ed')) {
    linkCardHide();
    _cardOn = el;
    _cardTimer = setTimeout(() => _cardShow(el), CARD_SHOW_MS);
  } else if (_cardOn) _cardTimer = setTimeout(linkCardHide, CARD_HIDE_MS);   // time to reach the card
});
