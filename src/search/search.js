'use strict';
// search.js — the search box: one field over a veil, from any view, that finds maps, rooms, groups, roads, notes,
// monsters, fights, music and pictures. Empty it lists what was opened lately; typing lists groups by their strongest
// result, five each. Arrow keys move, Enter picks, Esc or a click outside closes. The matching is searchPlan.js,
// what it can find searchIndex.js, what a pick does searchPick.js.

// A kind's icon from icons.js: a group is the pin, a monster the horned head.
const SR_ICON_KEY = { article: 'book', place: 'pin', monster: 'beast' };

let _srText = '';                 // what is typed
let _srRows = [];                 // the picks on screen, in key order: { entry, rank }
let _srAt = 0;
let _srOpenGroups = new Set();    // groups shown whole
let _srProgress = null;           // { done, total } while the scenes are read
let _srFailedIds = [];

const _srBox = kit.window('sr-box', { size: 'find', level: 'find', grows: true, whole: true, again: (key, e) => (e.ctrlKey || e.metaKey) && e.code === 'KeyF',
  show: () => ({ head: kit.bar({ kind: 'head' }, [
    kit.type({ name: 'sr-input', kind: 'large', icon: 'search', ph: 'Search maps, rooms, notes, monsters, fights, music', value: '', does: { type: 'typed', enter: 'enter', key: 'key' } }),
    kit.press({ name: 'sr-x', kind: 'icon', icon: 'x', title: 'Close (Esc)', act: 'shut' })]),
  under: [kit.progress({ kind: 'line', name: 'sr-bar', value: _srProgress ? 'wait' : 0 }), kit.picks(_srShown(), { name: 'sr-list', own: true }),
    kit.bar({ kind: 'foot' }, [kit.keyNote([{ icon: 'up' }, { icon: 'down' }], 'to move'), kit.keyNote(['Enter'], 'to open')])] }),
  acts: {
    shut: () => searchClose(),
    typed: (at, { value }) => _srTyped(value),
    enter: () => _srPick(_srRows[_srAt]),
    key: (at, { key }) => _srKey(key),
    point: i => { if (+i !== _srAt) { _srAt = +i; _srDraw(); } },
    pick: i => _srPick(_srRows[+i]),
    more: group => { _srOpenGroups.add(group); _srShow(); },
    retry: () => { _srLoad(); },
  },
  esc: () => searchClose() });

// The buttons that open it, on the bar of the map and of the Campaign, are lit while it is up.
const _SR_BUTTONS = ['tb-find', 'wm-find'];
const _srLight = on => _SR_BUTTONS.forEach(name => kit.set(name, { on }));

function searchIsOpen() { return _srBox.isOpen(); }
function searchToggle() { if (searchIsOpen()) searchClose(); else searchOpen(); }

// Something the search finds was read again (the Reference's spells): the rows follow, the pick kept.
function searchRefresh() { if (searchIsOpen()) _srShow(true); }

function searchOpen() {
  if (isPlayer || isPane || searchIsOpen()) return;
  _srText = '';
  _srAt = 0;
  _srOpenGroups = new Set();
  _srBox.open();
  kit.set('sr-input', { value: '' });
  kit.keysTo('sr-input');
  kit.scrolled('sr-list', 0);
  _srLight(true);
  _srLoad();
}

function searchClose() {
  if (!searchIsOpen()) return;
  _srBox.shut();
  _srLight(false);
  _srRows = [];
  if (_wmQuery) { _wmQuery = ''; worldMapRefresh(); }
}

// Reads the scenes' rooms and notes in the background; what is found meanwhile already shows.
async function _srLoad() {
  if (_srProgress) return;
  _srProgress = { done: 0, total: 0 };
  _srBox.draw();
  _srFailedIds = await searchReadScenes((done, total) => { _srProgress = { done, total }; if (searchIsOpen()) _srShow(true); });
  _srProgress = null;
  if (searchIsOpen()) _srShow(true);
}

function _srQuery() { return uiFold(_srText); }

function _srTyped(text) {
  _srText = text;
  _srOpenGroups = new Set();
  if (worldMapOpen) { _wmQuery = _srQuery(); worldMapRefresh(); }
  _srShow();
}

// `text` with the query in bold.
function _srBold(text, q) {
  const out = [];
  let from = 0;
  for (const h of wfHits(text, q)) if (h.at >= from) { out.push(text.slice(from, h.at), kit.bold(text.slice(h.at, h.at + h.len))); from = h.at + h.len; }
  return [...out, text.slice(from)];
}

function _srRow(row, q, i) {
  const e = row.entry, map = e.kind === 'map', snip = q && row.rank === SP_NOTE ? spSnippet(e.text, q) : null;
  return kit.row({ name: 'sr-row-' + i, kind: ['found', snip && 'two', i === _srAt && 'hot'].filter(Boolean), lines: true, pic: map ? thumbURLs.get(e.id) || '' : undefined, icon: map ? '' : SR_ICON_KEY[e.kind] || e.kind,
    label: _srBold(e.label || e.name, q && wfRank(e.name, q) >= 0 ? q : ''), status: map && sceneOnTv(e.id) && { kind: 'live', say: t('Live') },
    meta: e.where || undefined, sub: snip && [snip.pre, kit.bold(snip.hit), snip.post], enterSays: searchActionWord(row), act: 'pick', does: { move: 'point' }, at: i });
}

// What the list says now. It fills the picks on screen as it goes.
function _srShown() {
  const q = _srQuery(), all = searchEntries(), out = [];
  _srRows = [];
  if (_srProgress && _srProgress.total) out.push(kit.row({ kind: ['still', 'none'], label: t('Reading maps, {done} of {total}', _srProgress) }));
  else if (_srFailedIds.length) out.push(kit.row({ kind: ['still', 'warn'], icon: 'warn', label: t.plural(_srFailedIds.length, '{n} map could not be read', '{n} maps could not be read'),
    end: kit.press({ kind: 'link', label: t('Try again'), act: 'retry' }) }));
  const recent = q ? [] : spRecentRows(searchRecentKeys(), all).map(entry => ({ entry, rank: 0 })), found = q ? spSearch(q, all, _srOpenGroups) : null;
  _srRows = q ? found.groups.flatMap(g => g.rows) : recent;
  _srAt = Math.min(_srAt, Math.max(0, _srRows.length - 1));
  if (!q) return [...out, recent.length ? [kit.rowsTitle(t('Recent')), recent.map((r, i) => _srRow(r, q, i))] : kit.empty({ say: t('Type a name or words from a note') })];
  if (!found.total) out.push(kit.empty({ none: true }));
  let i = 0;
  found.groups.forEach((g, n) => out.push(n ? kit.sep() : '', kit.rowsTitle(t(g.label), g.more > 0 && kit.press({ kind: 'link', label: t('{n} more', { n: g.more }), act: 'more', at: g.id })), g.rows.map(r => _srRow(r, q, i++))));
  return out;
}

// `keep` repaints with the keys where they were: a read finishing must not move the pick.
function _srShow(keep) {
  if (!keep) _srAt = 0;
  _srDraw();
}

function _srDraw() {
  _srBox.draw();
  kit.show('sr-row-' + _srAt);
}

function _srPick(row) {
  if (!row) return;
  searchClose();
  searchPick(row);
}

// Answers whether it was a key of the list's.
function _srKey(key) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[key];
  if (!step) return false;
  if (_srRows.length) { _srAt = Math.max(0, Math.min(_srRows.length - 1, _srAt + step)); _srDraw(); }
  return true;
}
