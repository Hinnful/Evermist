'use strict';
// spellLinks.js — a creature's spell and the Reference. On a creature's page, and on a fight row's copy, a spell's
// name opens its page in the Book, narrow and page only, beside the Bestiary; a spell the Book lacks wears a dashed
// outline, and its click opens the Book with its name in the search and Import. Which spell a label means is
// spellPlan.js `spellFind`; the crystals stay bestiaryPage.js's.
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
  const z = uiZoom(), g = _slkAsideSize(), b = document.getElementById('bs-panel').getBoundingClientRect();
  const page = document.getElementById('bs-page').getBoundingClientRect();
  const w = (Number.isFinite(g.width) ? g.width : 440) * z, h = Number.isFinite(g.height) ? g.height * z : b.height;
  let left = b.left - w - 10;
  if (left < 8) left = b.right + 10 + w < dockFreeRight() ? b.right + 10 : Math.max(8, page.left - w - 10);
  _sbkWin.size(left / z, b.top / z, w / z, h / z);
}

// The label's spell as the page shows it, with the creature's system and edition from the page round it.
function _slkRef(el) {
  const page = el.closest('[data-gs]');
  return { name: el.dataset.spell || '', en: el.dataset.spellEn || '', system: page ? page.dataset.gs : 'dnd', edition: page ? page.dataset.ed : '' };
}

function _slkFind(ref) { return sbk.links ? spellFind(sbk.links, ref, ref.system, ref.edition) : null; }

// The record a link to a spell opens, or null: in the Reference's own pages by the page's system alone.
function slkRecord(el) { return _slkFind(_slkRef(el)); }

// Every spell label under `root` dashed or not; nothing until the store has been read once, so none flashes dashed.
function slkMark(root) {
  const labels = root ? root.querySelectorAll('[data-spell]') : [];
  if (!labels.length || !spellBookIndex()) return;
  for (const el of labels) el.classList.toggle('miss', !_slkFind(_slkRef(el)));
}

// The store was read again: the labels on screen, the search and the mentions follow.
function slkIndexed() {
  // A reading page names the Book's spells at their first mention (bestiaryPage.js): drawn again on the new list.
  if (sbk.ready && !sbk.stale && bsIsOpen() && !bs.editing && document.querySelector('#bs-page .bp-read')) _bsRenderPage();
  slkMark(document.getElementById('bs-page'));
  searchRefresh();
  mxBump();
}

// The store changed while the Book is shut: read it again only when something on screen shows its spells.
function slkStale() {
  if (document.querySelector('#bs-page [data-spell], #bs-page .bp-read') || searchIsOpen()) spellBookIndex();
}

// Already open, the Book stays where it is and turns to the spell; shut, it opens beside the Bestiary on it.
async function slkOpen(el) {
  const ref = _slkRef(el);
  if (!sbk.ready || sbk.stale) await _sbkLoad();
  const r = _slkFind(ref);
  slkMark(document.getElementById('bs-page'));
  if (!spellBookIsOpen()) sbk.open = r ? r.uid : null;
  if (!spellBookSetOpen(true, _slkBeside)) return;
  if (r) { _sbkCat.show(r.uid); return; }
  sbk.f = Object.assign(spellNoFilter(gameSystemNow()), { q: ref.name });
  _sbkCat.el('search').value = ref.name;
  _sbkCat.closePage();
}

// A record of the Reference by its uid, beside the Bestiary the same way.
function slkOpenOn(uid) {
  if (!spellBookIsOpen()) sbk.open = uid;
  if (spellBookSetOpen(true, _slkBeside)) _sbkCat.show(uid);
}

// A click on a spell's name, from bestiaryPage.js's listener: true when it was one.
function slkClick(e) {
  const link = !bs.editing && !e.target.closest('.ui-gems') && e.target.closest('[data-spell]');
  if (!link) return false;
  slkOpen(link);
  return true;
}
