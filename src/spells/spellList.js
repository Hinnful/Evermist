'use strict';

// spellList.js — a site's list of spells read off its page into each spell's link, name and book, for the import's
// queue. Told apart by the page's structure, never its host: dnd.su's `window.LIST`, pf2.ru's table data, the Archives
// of Nethys results the fetch writes inside its search element, ttg.club's whole list the fetch wrote from its API.
// Which items are already in and the pace between pages are the monster list's (statBlockList.js).

const _SLI = (typeof module !== 'undefined' && module.exports)
  ? Object.assign({}, require('../combat/statBlockList.js'), require('../combat/statBlockParse.js'))
  : { statListFresh, statListPace, statBlockDecode };

const _sliText = s => _SLI.statBlockDecode(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const _sliHref = (href, base) => { try { return new URL(_SLI.statBlockDecode(href), base).href; } catch (_) { return null; } };
const _sliPath = u => { try { return new URL(u).pathname.replace(/\/+$/, ''); } catch (_) { return ''; } };
// A page's own place, its Archives of Nethys ID included: every result there shares the list's path.
const _sliPlace = u => { try { const x = new URL(u); return _sliPath(u) + '?' + (x.searchParams.get('ID') || ''); } catch (_) { return ''; } };
const _sliSpellPath = u => /\/spells\/./i.test(_sliPath(u)) || /\/(?:Spells|Rituals)\.aspx$/i.test(_sliPath(u));

// dnd.su (2014 and 2024): the list in the page's own script, each card's source ids named by the source filter's
// dropdown; `?source=` keeps a book.
function _sliDndSu(html, base) {
  const at = html.search(/window\.LIST\s*=\s*\{/);
  if (at < 0) return null;
  const from = html.indexOf('{', at), end = html.indexOf('</script>', from);
  let list;
  try { list = JSON.parse(html.slice(from, end).trim().replace(/;$/, '')); } catch (_) { return null; }
  const cards = list && Array.isArray(list.cards) ? list.cards : null;
  if (!cards) return null;
  const used = new Set(cards.flatMap(c => (c.filter_source || []).map(String))), labels = {};
  for (const block of html.split(/class=["']if-dropdown-block\b/).slice(1)) {
    const named = {};
    for (const [, v, title] of block.matchAll(/<li class=["']if-list__item[^"']*["'] data-value=["']([^"']+)["']><div class=["']if-list__item-title["']>([\s\S]*?)<\/div>/g)) named[v] = _sliText(title);
    if (used.size && [...used].every(id => id in named)) { Object.assign(labels, named); break; }
  }
  const want = (new URL(base).searchParams.get('source') || '').match(/\d+/g) || [];
  const items = [];
  for (const c of cards) {
    const src = (c.filter_source || []).map(String);
    if (want.length && !src.some(s => want.includes(s))) continue;
    const pick = src.find(s => want.includes(s)) || src[0];
    items.push({ url: _sliHref(c.link, base), name: String(c.title || '').trim(), nameEn: String(c.title_en || '').trim(),
      book: (pick && labels[pick]) || '' });
  }
  return items;
}

// pf2.ru: its tables carry the spells as JSON; a spell's link is the table's base path and its English name, as the
// site's own table builds it. A URL parameter named after a field keeps the rows whose field holds it.
function _sliPf2Ru(html, base) {
  const tables = [...html.matchAll(/<pf2-table\b([^>]*?)\bitems=(?:'([^']*)'|"([^"]*)")([^>]*)>/g)];
  if (!tables.length) return null;
  const rows = [];
  for (const m of tables) {
    const attrs = m[1] + ' ' + m[4];
    const cols = attrs.match(/\bcolumns=(?:'([^']*)'|"([^"]*)")/);
    let path = '';
    try { const c = JSON.parse(_SLI.statBlockDecode(cols[1] !== undefined ? cols[1] : cols[2])); path = ((c.find(x => x.baseUrl) || {}).baseUrl) || ''; } catch (_) {}
    let list = [];
    try { list = JSON.parse(_SLI.statBlockDecode(m[2] !== undefined ? m[2] : m[3])); } catch (_) { list = []; }
    for (const r of list) if (r && typeof r === 'object') rows.push({ r, path });
  }
  const params = [...new URL(base).searchParams].filter(([k, v]) => v && rows.some(x => k in x.r));
  const holds = (r, k, v) => [r[k], r[k + '_search']].some(f => f != null && String(f).toLowerCase().includes(v.toLowerCase()));
  return rows.filter(({ r }) => params.every(([k, v]) => holds(r, k, v))).map(({ r, path }) => {
    const book = String(r.original_source || '').match(/\[\[[^|\]]*\|([^\]]+)\]\]/);
    const link = r.item_url || (path && r.name ? '/' + path + '/' + String(r.name).toLowerCase() : '');
    return { url: link ? _sliHref(link, base) : null, name: String(r.rus_name || r.name || '').trim(),
      nameEn: String(r.name || '').trim(), book: book ? book[1].trim() : String(r.source || '').trim() };
  }).filter(i => i.url && _sliSpellPath(i.url));
}

// Archives of Nethys: each result a table row, a card or a grouped line holding the spell's link and, in a table, its
// book's; a list with no Source column takes the link's one book.
function _sliAon(html, base) {
  const at = html.indexOf('<nethys-search data-shadow');
  if (at < 0) return null;
  const end = html.indexOf('</nethys-search>', at);
  const inner = html.slice(at, end < 0 ? html.length : end);
  const one = (new URL(base).searchParams.get('include-sources') || '').split('~');
  const seen = new Set(), items = [];
  for (const part of inner.split(/<(?=tr[\s>]|article[\s>]|div class="inline")/i)) {
    const link = part.match(/<a href="(\/(?:Spells|Rituals)\.aspx\?ID=\d+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) continue;
    const url = _sliHref(link[1], base);
    if (seen.has(url)) continue;
    seen.add(url);
    const src = part.match(/<a href="\/Sources\.aspx\?ID=\d+"[^>]*>([\s\S]*?)<\/a>/);
    const name = _sliText(link[2]);
    items.push({ url, name, nameEn: name, book: src ? _sliText(src[1]).replace(/\s+pg\.\s*\d+.*$/i, '') : one.length === 1 ? one[0].trim() : '' });
  }
  return items;
}

// ttg.club, 2014 and 2024: the whole list the fetch wrote into the page from the site's API. The tiles drawn are never
// read: they are only the part the list has shown, and a spell's own page draws them beside it.
function _sliTtg(html, base) {
  const whole = html.match(/<script type="application\/json" id="evermist-list">([\s\S]*?)<\/script>/);
  if (!whole) return null;
  let items;
  try { items = JSON.parse(whole[1]); } catch (_) { return null; }
  if (!Array.isArray(items)) return null;
  return items.map(r => ({ url: _sliHref(r && r.url, base), name: String((r && r.name) || '').trim(), nameEn: String((r && r.en) || '').trim(),
    book: String((r && r.book) || '').trim() })).filter(i => i.url && _sliSpellPath(i.url));
}

// `{ items: [{ url, name, nameEn, book }] }` for a spell list page, an empty list when its structure is there with no
// spell in it, null for a page that is no list or is one spell's own page showing the list beside it.
function spellListOfPage(html, url) {
  const src = String(html || '');
  for (const read of [_sliDndSu, _sliPf2Ru, _sliAon, _sliTtg]) {
    const found = read(src, url);
    if (!found) continue;
    const items = found.filter(i => i.url && i.name);
    if (items.some(i => _sliPlace(i.url) === _sliPlace(url))) return null;
    return { items };
  }
  return null;
}

// The list's items not yet in the book (spells with name and source), and the pause between two pages.
const spellListFresh = (items, spells) => _SLI.statListFresh(items, spells);
const spellListPace = url => _SLI.statListPace(url);

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { spellListOfPage, spellListFresh, spellListPace };
}
