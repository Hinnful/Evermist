'use strict';
// speak.js — the words of the library in the app's language, and the pass that swaps the English on the page for it. `kit.speak` is told
// the language once, at the start; in English nothing here runs at all.

// What the library itself says. ⚠ A name of its own: `t` is the app's.
let _kt = Object.assign((src, vars) => i18nFill(src, vars), { plural: (n, one, other, vars) => i18nPlural('en', null, n, one, other, vars) });
let _kitTongue = null;   // the English words by their key

const _KIT_ATTRS = ['title', 'placeholder', 'aria-label'];

// ⚠ A selector, never isContentEditable: that reads computed style, and every text write in the
// pass would force a style recalc before the next check. The DM's own text is marked
// data-no-i18n; an editable cell writes its textContent back to saved data.
const _KIT_SKIP = 'script,style,[data-no-i18n],[contenteditable]:not([contenteditable="false"])';

// A textarea's text is its value; only its placeholder is ours.
function _kitWordText(node) {
  if (node.parentNode && node.parentNode.nodeName === 'TEXTAREA') return;
  const v = node.nodeValue;
  const k = i18nKey(v);
  if (!k || !Object.hasOwn(_kitTongue, k)) return;
  // ⚠ A letter to press is the key's own name: 'L' and 'R' are also the words Left and Right.
  if (k.length === 1 && node.parentNode.closest('.ui-key, .ky')) return;
  const lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0];
  node.nodeValue = lead + _kitTongue[k] + trail;
}

function _kitWordAttr(el, a) {
  const v = el.getAttribute(a);
  if (v === null) return;
  const k = i18nKey(v);
  if (Object.hasOwn(_kitTongue, k)) el.setAttribute(a, _kitTongue[k]);
}

function _kitWordWalk(root) {
  if (root.nodeType === 3) { _kitWordText(root); return; }
  if (root.nodeType !== 1 || root.matches(_KIT_SKIP)) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.nodeType === 1 && n.matches(_KIT_SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = tw.currentNode; n; n = tw.nextNode()) {
    if (n.nodeType === 3) _kitWordText(n);
    else for (const a of _KIT_ATTRS) _kitWordAttr(n, a);
  }
}

function _kitWordBlocked(el) { return !el || !!el.closest(_KIT_SKIP); }

// Words put into a text already on the page, which the observer does not hear.
function _kitWordNew(node) { if (_kitTongue && !_kitWordBlocked(node.parentElement)) _kitWordText(node); }

function _kitWordObserve(muts) {
  for (const m of muts) {
    if (m.type === 'attributes') { if (!_kitWordBlocked(m.target)) _kitWordAttr(m.target, m.attributeName); continue; }
    for (const n of m.addedNodes) if (n.isConnected && !_kitWordBlocked(n.parentElement)) _kitWordWalk(n);
  }
}

// say: the app's `t`; words: its dictionary, none in English; code: the language's own; still: a page that shows no words of ours.
kit.speak = ({ say, words, code, still }) => {
  _kt = say;
  if (!words || still) return;
  _kitTongue = words;
  document.documentElement.lang = code;
  _kitWordWalk(document.body);
  new MutationObserver(_kitWordObserve).observe(document.body,
    { childList: true, subtree: true, attributes: true, attributeFilter: _KIT_ATTRS });
};
