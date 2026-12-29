'use strict';
// find.js — the one search by name, for every list, picker, the Campaign's Find and Ctrl+F. Pure, tested. What a screen
// searches in and how it orders what it finds stay its own; a search with nothing to show says so by uiNoMatchHtml.

// Text as a search compares it: case, runs of spaces, ё for е and a Latin letter's accent all count for nothing.
// ⚠ Only a LATIN letter loses its mark: й is и and a breve, and without it two different words are one (мой, мои).
function uiFold(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
    .toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

// A test for names: every word typed stands somewhere in the name, in any order. With nothing typed every name passes.
function uiFind(query) {
  const words = uiFold(query).split(' ');
  return name => { const n = query ? uiFold(name) : ''; return words.every(w => n.includes(w)); };
}

// The entries found by `name`: those that start with what was typed first, each half in the order given.
function uiFindFirst(list, query) {
  const has = uiFind(query), q = uiFold(query), hits = list.filter(e => has(e.name)), starts = e => uiFold(e.name).startsWith(q);
  return hits.filter(starts).concat(hits.filter(e => !starts(e)));
}

if (typeof module !== 'undefined' && module.exports) module.exports = { uiFold, uiFind, uiFindFirst };
