'use strict';
// spellLinks.js — a creature's spell and the Reference. On a creature's page, and on a fight row's copy, a spell's
// name opens its page in the Book, narrow and page only, beside the Bestiary; a spell the Book lacks wears a dashed
// outline, and its click opens the Book with its name in the search and Import. Which spell a label means is
// spellPlan.js `spellFind`; the crystals stay the creature page's.
//
// Opened beside the Bestiary the Book keeps that place's size under its own key, so the place the DM keeps for the
// rail's Book survives.

const SLK_ASIDE_KEY = 'evermist.spellBookAside';

function slkSaveAside(size) {
  try { localStorage.setItem(SLK_ASIDE_KEY, JSON.stringify(size)); } catch (_) {}
}

function _slkAsideSize() {
  let g = null;
  try { g = JSON.parse(localStorage.getItem(SLK_ASIDE_KEY) || 'null'); } catch (_) {}
  return g && typeof g === 'object' ? g : {};
}

// Beside the Bestiary, left of it where it fits, else right; with room on neither side, over the Bestiary's list left of
// the creature's page, and only failing that over the page, in front either way.
function _slkBeside() {
  const none = { left: 0, top: 0, right: 0, height: 0 }, z = kit.zoom(), g = _slkAsideSize(), b = kit.box('bs-panel') || none, page = kit.box('bs-page') || none;
  const w = (Number.isFinite(g.width) ? g.width : 440) * z, h = Number.isFinite(g.height) ? g.height * z : b.height;
  let left = b.left - w - 10;
  if (left < 8) left = b.right + 10 + w < kit.freeRight() ? b.right + 10 : Math.max(8, page.left - w - 10);
  return { left: left / z, top: b.top / z, width: w / z, height: h / z };
}

function _slkFind(ref) { return sbk.links ? spellFind(sbk.links, ref, ref.system, ref.edition) : null; }

// The record a link to a spell opens (`ref`, as the page tells it), or null.
function slkRecord(ref) { return _slkFind(ref); }

// Every spell label on the Bestiary's page dashed or not; nothing until the store has been read once, so none flashes dashed.
function slkMark() {
  if (kit.has('bs-page') && kit.spellLinks('bs-page') && spellBookIndex()) kit.spellLinksMark('bs-page', ref => !!_slkFind(ref));
}

// The store was read again: the labels on screen, the search and the mentions follow.
function slkIndexed() {
  // A reading page names the Book's spells at their first mention (pages/creaturePage.js): drawn again on the new list.
  if (sbk.ready && !sbk.stale && bsIsOpen() && !bs.editing && _bsCat.paged()) _bsRenderPage();
  slkMark();
  searchRefresh();
  mxBump();
}

// The store changed while the Book is shut: read it again only when something on screen shows its spells.
function slkStale() {
  if (_bsCat.paged() || searchIsOpen()) spellBookIndex();
}

// Already open, the Book stays where it is and turns to the spell; shut, it opens beside the Bestiary on it.
async function slkOpen(ref) {
  if (!sbk.ready || sbk.stale) await _sbkLoad();
  const r = _slkFind(ref);
  slkMark();
  if (!spellBookIsOpen()) sbk.open = r ? r.uid : null;
  if (!spellBookSetOpen(true, _slkBeside)) return;
  if (r) { _sbkCat.show(r.uid); return; }
  sbk.f = Object.assign(spellNoFilter(gameSystemNow()), { q: ref.name });
  _sbkCat.closePage();
}

// A record of the Reference by its uid, beside the Bestiary the same way.
function slkOpenOn(uid) {
  if (!spellBookIsOpen()) sbk.open = uid;
  if (spellBookSetOpen(true, _slkBeside)) _sbkCat.show(uid);
}
