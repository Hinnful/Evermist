'use strict';
// ruleLinks.js — the rules named in a text (ruleTerms.js) on every page that reads one: its first mention is a
// link as any other, with the whole rule in its card (notes/linkCard.js), and a press opens it in the Reference.

// The index a page of `system` links from, a rule of the page's own book first; null until the Reference has been read.
let _rlFor = null, _rlIdx = new Map();
function ruleIndexNow(system, source) {
  if (!spellBookIndex()) return null;
  if (_rlFor !== sbk.all) { _rlFor = sbk.all; _rlIdx = new Map(); }
  const key = system + '\u0001' + (source || '');
  if (!_rlIdx.has(key)) {
    const all = articleIndex().filter(r => gsOf(r) === system);
    _rlIdx.set(key, rtIndex(all.filter(r => r.source === source).concat(all.filter(r => r.source !== source))));
  }
  return _rlIdx.get(key);
}

// What a page's render adds to its `rc`: `r` is the record on the page, which never links to itself.
const ruleRc = r => ({ rules: ruleIndexNow(gsOf(r), r.source), ruled: new Set([r.uid]) });

// A rule's name as a link, a condition's value in it. In edit such a value is an atom whose bar changes the number
// (entryEditor.js), kept as the words it was read from.
function _rlLink(s, m, ed) {
  const name = m.value ? s.slice(m.start, m.name) : s.slice(m.start, m.end), atom = ed && { contenteditable: 'false', 'data-nm': name, 'data-gap': m.gap, 'data-n': m.value };
  return uiMentionHtml({ cls: atom ? 'em-cv em-ctr' : '', attrs: { 'data-rule': m.uid, ...atom },
    html: _uiEsc(uiCapital(name)) + (m.value ? ` <span class="v">${_uiEsc(m.value)}</span>` : '') + (atom ? emBarHtml() : '') });
}

// A run's words with the rules they name; `say` draws the words between. Edit links only a value: its words are typed in.
function ruleTextHtml(s, rc, ed, say) {
  if (!rc || !rc.rules) return say(s);
  let h = '', at = 0;
  for (const m of rtFind(s, rc.rules, ed ? new Set() : rc.ruled)) {
    if (ed && !m.value) continue;
    h += say(s.slice(at, m.start)) + _rlLink(s, m, ed);
    at = m.end;
  }
  return h + say(s.slice(at));
}

// The rule one of `names` calls in the open fight's system: its uid, for the card over a condition there.
function ruleNamed(names) {
  const idx = ruleIndexNow(gameSystemOfOpenFight());
  return names.map(n => rtNamed(idx, n)).find(Boolean);
}

// A press on a rule's name, from a page's own listener: true when it was one.
function ruleClick(e) {
  const el = e.target.closest('[data-rule]');
  if (!el || el.closest('.bp-ed')) return false;
  linkCardHide();
  slkOpenOn(el.dataset.rule);
  return true;
}
