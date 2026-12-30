'use strict';
// pageKind.js — pure: what a page in the stat block fetch's hidden window reads as while it draws. A stat block's and
// a spell's "drawn" signals in its text, and whether the list facts the page reported make it a list (loaded or still
// loading) or a single page. Tested.

// Seen in the page text once the stat block is drawn; a static page matches on the first look.
// A word boundary cannot mark a Cyrillic word's edge, so a letter class does.
// pf2.ru prints a Pathfinder creature's AC as "КБ:"; a hazard may print no AC, and always prints its Disable.
const STAT_DRAWN = /armor class|класс (доспеха|защиты|брони)|(^|[^\p{L}])(AC|КД|КБ):?\s*\d|(^|[^\p{L}])(Disable|Обезвреживание):?\s/iu;
// A D&D spell's casting time label; a Pathfinder spell's kind and rank in its title ("Spell 3", «Заклинание 3»).
const SPELL_DRAWN = /время (накладывания|сотворения)|casting time|(^|[^\p{L}])(Spell|Cantrip|Focus|Ritual|Заклинание|Фокус|Ритуал)\s+\d+(?![\p{L}\d])/iu;

// A site's page of rules, by its address: it prints none of those words, so its text standing still is the sign.
const RULE_PATH = /^\/(?:glossary|articles|rules|conditions|actions|traits)(?:\/|$)|^\/(?:Rules|Conditions|Actions|Traits|Skills|Feats|Equipment)\.aspx$/i;
const ruleDrawn = (path, text) => RULE_PATH.test(path) && String(text || '').length > 400;

const pageDrawn = text => STAT_DRAWN.test(text) || SPELL_DRAWN.test(text);

// The list facts the page reported (`found`, see LIST_JS in statBlockFetch.js) as { n, loading, tiles? }, or null for
// a page that is no list. `want` is the asked link's path, `asked` whether it carried ttg.club's `detail` itself.
// ⚠ NEVER A LOADING LIST AS A PAGE: ttg.club can open its list with its first entry beside it, and that entry's text
// is drawn before the tiles; the list path with a detail the site added waits as a list still loading.
function pageListOf(found, text, want, asked) {
  if (!found) return null;
  const t = found.tilesAt;
  if (t) {
    if (t.at !== want) return null;
    if (t.count && t.under) return { n: t.count, loading: false, tiles: true };
    return t.detail && !asked ? { n: 0, loading: true, waiting: true } : null;
  }
  // A dnd.su creature's or spell's own page carries the list's source filter too, and no tiles: its card says it is no list.
  return !found.n && pageDrawn(String(text || '')) ? null : found;
}

// A single page that ran out of time is read once more before the import names it: dnd.su and next.dnd.su leave about
// half their pages hanging at the connection and answer a second ask in a second. `late` marks a read that timed out
// (no answer by the limit, or a connection timeout); `tries` the reads made after the first.
const PAGE_TIMEOUT_CODES = [-7, -118];
const pageTimedOut = code => PAGE_TIMEOUT_CODES.includes(code);
const pageRetry = (r, tries) => tries < 1 && !!r && r.late === true;

module.exports = { STAT_DRAWN, SPELL_DRAWN, pageDrawn, ruleDrawn, pageListOf, pageTimedOut, pageRetry };
