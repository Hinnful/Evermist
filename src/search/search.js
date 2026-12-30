'use strict';
// search.js — the search box: one field over a veil, from any view, that finds maps, rooms, groups, roads, notes,
// monsters, fights, music and pictures. Empty it lists what was opened lately; typing lists groups by their strongest
// result, five each. Arrow keys move, Enter picks, Esc or a click outside closes. The matching is searchPlan.js,
// what it can find searchIndex.js, what a pick does searchPick.js.
//
// ⚠ NAMES AND NOTES REACH THE DOM THROUGH textContent ONLY: they are the DM's own text.

// A kind's icon from icons.js: a group is the pin, a monster the horned head.
const SR_ICON_KEY = { article: 'book', place: 'pin', monster: 'beast' };

let _srList = null, _srInput = null;
let _srRows = [];                 // the picks on screen, in key order: { entry, rank }
let _srAt = 0;
let _srOpenGroups = new Set();    // groups shown whole
let _srProgress = null;           // { done, total } while the scenes are read
let _srFailedIds = [];

function searchInit() {
  _srList = document.getElementById('sr-list');
  _srInput = document.getElementById('sr-input');
  for (const id of ['tb-find', 'wm-find']) {
    document.getElementById(id).addEventListener('click', () => (searchIsOpen() ? searchClose() : searchOpen()));
  }
  document.getElementById('sr-x').addEventListener('click', searchClose);
  uiSearchWire(_srInput, _srTyped, { keys: _srKey, enter: () => _srPick(_srRows[_srAt]) });
  // A press on a row must not take the focus from the field, or the keys stop walking the rows.
  _srList.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });
  _srList.addEventListener('mousemove', e => {
    const row = e.target.closest('.sr-row');
    if (row && +row.dataset.i !== _srAt) { _srAt = +row.dataset.i; _srPaintOn(); }
  });
  _srList.addEventListener('click', e => {
    if (e.target.closest('[data-retry]')) { _srLoad(); return; }
    const more = e.target.closest('[data-more]');
    if (more) { _srOpenGroups.add(more.dataset.more); _srShow(); return; }
    const row = e.target.closest('.sr-row');
    if (row) _srPick(_srRows[+row.dataset.i]);
  });
}

function searchIsOpen() { return document.body.classList.contains('searching'); }

// Something the search finds was read again (the Reference's spells): the rows follow, the pick kept.
function searchRefresh() { if (searchIsOpen()) _srShow(true); }

function searchOpen() {
  if (isPlayer || isPane || searchIsOpen()) return;
  document.body.classList.add('searching');
  uiVeilOpen(document.getElementById('sr-box'), searchClose, { whole: true, kind: 'dialog',
    again: e => (e.ctrlKey || e.metaKey) && e.code === 'KeyF' });
  for (const id of ['tb-find', 'wm-find']) document.getElementById(id).classList.add('active');
  _srInput.value = '';
  _srOpenGroups = new Set();
  _srShow();
  _srInput.focus();
  _srLoad();
}

function searchClose() {
  if (!searchIsOpen()) return;
  document.body.classList.remove('searching');
  uiVeilShut(document.getElementById('sr-box'), { done: () => {
    _srInput.value = '';
    _srList.textContent = '';
  } });
  for (const id of ['tb-find', 'wm-find']) document.getElementById(id).classList.remove('active');
  _srRows = [];
  if (_wmQuery) { _wmQuery = ''; worldMapRefresh(); }
}

// Reads the scenes' rooms and notes in the background; what is found meanwhile already shows.
async function _srLoad() {
  if (_srProgress) return;
  _srProgress = { done: 0, total: 0 };
  uiProgressSet(document.getElementById('sr-bar'), 'wait');
  _srFailedIds = await searchReadScenes((done, total) => { _srProgress = { done, total }; if (searchIsOpen()) _srShow(true); });
  _srProgress = null;
  uiProgressSet(document.getElementById('sr-bar'), 0);
  if (searchIsOpen()) _srShow(true);
}

function _srQuery() { return uiFold(_srInput.value); }

function _srTyped() {
  _srOpenGroups = new Set();
  _srAt = 0;
  if (worldMapOpen) { _wmQuery = _srQuery(); worldMapRefresh(); }
  _srShow();
}

// `text` with the query in bold, as markup.
function _srBold(text, q) {
  let out = '', from = 0;
  for (const h of wfHits(text, q)) if (h.at >= from) { out += _srMark(text.slice(from, h.at), text.slice(h.at, h.at + h.len), ''); from = h.at + h.len; }
  return out + _uiEsc(text.slice(from));
}
const _srMark = (pre, hit, post) => _uiEsc(pre) + '<b>' + _uiEsc(hit) + '</b>' + _uiEsc(post);

function _srRow(row, q, i) {
  const e = row.entry, map = e.kind === 'map', snip = q && row.rank === SP_NOTE ? spSnippet(e.text, q) : null;
  return uiRow({ cls: 'sr-row', found: true, lines: true, two: !!snip, pic: map ? thumbURLs.get(e.id) || '' : undefined, icon: map ? '' : SR_ICON_KEY[e.kind] || e.kind,
    nmHtml: _srBold(e.label || e.name, q && wfRank(e.name, q) >= 0 ? q : ''), status: map && sceneOnTv(e.id) && { kind: 'live', label: t('Live') },
    meta: e.where || undefined, sub: snip && _srMark(snip.pre, snip.hit, snip.post), act: searchActionWord(row), attrs: { 'data-i': i } });
}

const _srHead = (label, more) => uiSection({ tag: 'div', kind: 'row', label, end: more ? uiButtonHtml(more) : '' });

// `keep` repaints with the keys where they were: a read finishing must not move the pick.
function _srShow(keep) {
  const q = _srQuery(), all = searchEntries(), at = keep ? _srAt : 0;
  _srList.textContent = '';
  _srRows = [];
  if (_srProgress && _srProgress.total) _srList.append(uiRow({ still: true, none: true, label: t('Reading maps, {done} of {total}', _srProgress) }));
  else if (_srFailedIds.length) _srList.append(uiRow({ still: true, warn: true, icon: 'warn',
    label: t.plural(_srFailedIds.length, '{n} map could not be read', '{n} maps could not be read'), end: uiButtonHtml({ kind: 'link', label: t('Try again'), attrs: { 'data-retry': '1' } }) }));
  const add = row => { const el = _srRow(row, q, _srRows.length); _srRows.push(row); return el; };
  if (!q) {
    const rec = spRecentRows(searchRecentKeys(), all);
    if (!rec.length) _srList.append(uiEmpty({ label: t('Type a name or words from a note') }));
    else { _srList.append(_srHead(t('Recent'))); rec.forEach(en => _srList.append(add({ entry: en, rank: 0 }))); }
  } else {
    const found = spSearch(q, all, _srOpenGroups);
    if (!found.total) _srList.append(uiNoMatch());
    found.groups.forEach((g, n) => {
      if (n) _srList.insertAdjacentHTML('beforeend', uiSepHtml());
      _srList.append(_srHead(t(g.label), g.more && { kind: 'link', label: t('{n} more', { n: g.more }), attrs: { 'data-more': g.id } }));
      g.rows.forEach(r => _srList.append(add(r)));
    });
  }
  _srAt = Math.min(at, Math.max(0, _srRows.length - 1));
  _srPaintOn();
}

function _srPaintOn() {
  for (const el of _srList.querySelectorAll('.sr-row')) el.classList.toggle('hot', +el.dataset.i === _srAt);
  const on = _srList.querySelector('.sr-row.hot');
  if (on) on.scrollIntoView({ block: 'nearest' });
}

function _srPick(row) {
  if (!row) return;
  searchClose();
  searchPick(row);
}

function _srKey(e) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.code];
  if (!step) return false;
  if (_srRows.length) { _srAt = Math.max(0, Math.min(_srRows.length - 1, _srAt + step)); _srPaintOn(); }
  return true;
}
