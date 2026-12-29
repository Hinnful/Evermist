'use strict';
// pageParts.js — the builders of a page that is read (a creature, a hazard, a spell): its head, its cards, its headings, its
// lines, and what is counted on it. Loaded after components.js, whose helpers it uses.

// The page itself. Its parts by class: .n a name, .hi what is reached for (dice, a to-hit), .mt what stands beside, .k the
// label of a row.
const uiPageHtml = o => _uiPart('ui-page', o, 'div');

// Its head: a `name`, what it comes from (`sub`), `end` its buttons, the last group past a line (`shut`). editing: { word, hint }
// turns it into the strip that says so.
function uiPageHeadHtml(o) {
  const words = (o.editing ? '<div class="mode bs-mode"><span>' + _uiEsc(o.editing.word) + '</span><span class="mt">' + _uiEsc(o.editing.hint) + '</span></div>' : '') +
    '<h2>' + o.name + '</h2>' + (o.sub === undefined ? '' : '<div class="sub">' + o.sub + '</div>');
  return '<div class="ui-phead bs-page-head' + (o.editing ? ' editing' : '') + '"><div class="t" data-no-i18n>' + words + '</div>' + (o.end || '') +
    (o.shut ? uiSepHtml({ v: true }) + o.shut : '') + '</div>';
}

// A card: a dim label over a `value` (markup), a `note` under it, a `foot` strip (`footOn`: strong). kind: 'line' a value of a
// few words, 'cell' centred, a column of a row of them, 'words' a value that runs on.
function uiStatHtml(o) {
  const part = (cls, x, attrs) => (x === undefined ? '' : '<div' + _uiAttrs(Object.assign({ class: cls }, attrs)) + '>' + x + '</div>');
  const inner = part('k', _uiEsc(o.label)) + part('v', o.value, o.valueAttrs) + part('sub', o.note);
  return _uiPart('ui-stat', Object.assign({}, o, { label: undefined, html: o.kind === 'cell' ? part('in', inner) + part('foot' + (o.footOn ? ' on' : ''), o.foot, o.footAttrs) : inner }), 'div');
}

// A heading over what it folds (`fold`, true: open) or over what follows it: its words, a `count`, then `end`. `before` stands
// in front of the words.
function uiHeadingHtml(o) {
  return _uiPart('ui-heading', Object.assign({}, o, { attrs: Object.assign(o.fold === undefined ? {} : { 'aria-expanded': String(o.fold) }, o.attrs),
    html: (o.before || '') + (o.fold === undefined ? '' : uiChevHtml({ fold: true })) + '<span class="nm">' + _uiWords(o) + '</span>' +
      (o.count === undefined ? '' : '<span class="mt">' + _uiEsc(o.count) + '</span>') + (o.end || '') }), 'div');
}

// A line of the page: what it is, dim, and what it says (`html`).
const uiKvHtml = o => _uiPart('ui-kv', Object.assign({}, o, { html: '<b>' + _uiEsc(o.label) + ':</b> ' + o.html }), 'div');

// What is spent one at a time: `n` crystals, `spent` of them out, from the right.
const UI_GEM = '<svg class="sp-gem" viewBox="0 0 9 13"><polygon class="f" points="4.5,0.6 8.4,4 8.4,9 4.5,12.4 0.6,9 0.6,4"/><polygon class="t" points="4.5,0.6 8.4,4 4.5,5.4 0.6,4"/><polygon class="o" points="4.5,0.8 8.3,4.05 8.3,8.95 4.5,12.2 0.7,8.95 0.7,4.05"/></svg>';
const uiGemsHtml = o => _uiPart('ui-gems', Object.assign({}, o, { html: Array.from({ length: o.n }, (_, i) => '<i class="' + (i >= o.n - (o.spent || 0) ? 'off' : '') + '">' + UI_GEM + '</i>').join('') }), 'span');
function uiGemsSet(el, spent) { [...el.children].forEach((c, i, all) => c.classList.toggle('off', i >= all.length - spent)); }

// A plate that counts something: its words, a second part past a line (`note`), its crystals (`gems`: uiGemsHtml's option),
// `end` a screen's own. kind: 'lead' it opens its paragraph.
function uiCtlHtml(o) {
  return _uiPart('ui-thing-ctl', Object.assign({}, o, { attrs: Object.assign({ title: o.title }, o.attrs), html: (o.label === undefined ? '' : '<span class="tx">' + _uiEsc(o.label) + '</span>') +
    (o.note ? '<span class="nt"><span>' + _uiEsc(o.note) + '</span></span>' : '') + (o.gems ? uiGemsHtml(o.gems) : '') + (o.end || '') }), 'span');
}
