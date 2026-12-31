'use strict';
// startCard.js — the card an app starts under, on a page of its own: its mark over its name and the line under it, then how far the start is.
// When it cannot start, the card says why in place of that.

// { word, line, bar: the progress line's name, at, note, wrong: { title, say, press } }.
kit.startCard = o => _kbox('ui-win starts' + (o.wrong ? ' wrong' : ''), [
  _kbox('brand', [kit.brandMark(), _kbox('words', [_kbox('word', o.word), _kbox('line', o.line)])]),
  _kbox('load', [kit.progress({ name: o.bar, value: o.at }), _kn(uiNoteHtml({ tag: 'div', label: o.note || '' }))]),
  o.wrong && _kbox('ui-message', [_kn(uiTitleHtml({ kind: 'two', tag: 'div', label: o.wrong.title })), _kn(`<p>${_uiEsc(o.wrong.say)}</p>`), kit.press(o.wrong.press)]),
]);
