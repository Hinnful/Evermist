'use strict';

// statBlockList.js — a site's list of monsters read off its page: each one's link, name and book. Told apart by the
// page's structure, never its host; only the pace between pages goes by host.

// Where a tag closes after `at`, or -1.
function _sblEnd(html, tag, at) { const i = html.slice(at).search(tag); return i < 0 ? -1 : at + i; }
const SBL_DECODE = (typeof module !== 'undefined' && module.exports) ? require('./statBlockParse.js').statBlockDecode
  : statBlockDecode;

const sblText = s => SBL_DECODE(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const sblHref = (href, base) => { try { return new URL(SBL_DECODE(href), base).href; } catch (_) { return null; } };
const sblHolds = (r, k, v) => [r[k], r[k + '_search']].some(f => f != null && String(f).toLowerCase().includes(v.toLowerCase()));
const sblPath = u => { try { return new URL(u).pathname.replace(/\/+$/, ''); } catch (_) { return ''; } };

// dnd.su: the tiles, the filter JSON keyed by id with `source` ids, the source filter's labels; `?source=` keeps a book.
function _sblDndSu(html, base) {
  const tiles = [...html.matchAll(/<div class=['"][^'"]*\blist-item__beast\b[^'"]*['"][^>]*?data-id=['"](\d+)['"][^>]*>\s*<a href=['"]([^'"]+)['"][\s\S]*?class=['"]list-item-title['"]>([\s\S]*?)<\/div>/g)];
  if (!tiles.length) return null;
  let filters = {};
  const at = html.indexOf('window.filterItems = ');
  if (at >= 0) {
    const end = _sblEnd(html, /<\/script>/, at);
    try { filters = JSON.parse(html.slice(at + 21, end).trim().replace(/;$/, '')); } catch (_) { filters = {}; }
  }
  const labels = {};
  const input = (html.match(/<input\b(?:[^>"']|"[^"]*"|'[^']*')*\bname=["']source["'](?:[^>"']|"[^"]*"|'[^']*')*>/) || [''])[0];
  const list = input.match(/\bdata-list=(?:"([^"]*)"|'([^']*)')/);
  const walk = o => { if (!o || typeof o !== 'object') return; if (o.title && o.value !== undefined && !o.list) labels[o.value] = o.title; Object.values(o).forEach(walk); };
  if (list) { try { walk(JSON.parse(SBL_DECODE(list[1] !== undefined ? list[1] : list[2]))); } catch (_) { /* no labels: the ids stay unnamed */ } }
  // The site's script moves the labels into one dropdown per filter at the page's end: the source one is the dropdown
  // that names every source id the tiles use.
  if (!Object.keys(labels).length) {
    const used = new Set(Object.values(filters).flatMap(f => ((f || {}).source || []).map(String)));
    for (const block of html.split(/class=["']if-dropdown-block\b/).slice(1)) {
      const named = {};
      for (const [, v, title] of block.matchAll(/<li class=["']if-list__item[^"']*["'] data-value=["']([^"']+)["']><div class=["']if-list__item-title["']>([\s\S]*?)<\/div>/g)) named[v] = sblText(title);
      if (used.size && [...used].every(id => id in named)) { Object.assign(labels, named); break; }
    }
  }
  const want = (new URL(base).searchParams.get('source') || '').match(/\d+/g) || [];
  const items = [];
  for (const [, id, href, name] of tiles) {
    const src = ((filters[id] || {}).source || []).map(String);
    if (want.length && !src.some(s => want.includes(s))) continue;
    const pick = src.find(s => want.includes(s)) || src[0];
    items.push({ url: sblHref(href, base), name: sblText(name), book: (pick && labels[pick]) || '' });
  }
  return items;
}

// pf2.ru: a table element carrying its entries as JSON; the English book's name rides in `original_source`.
// A URL parameter named after an entry's field keeps the entries whose field (or its search twin) holds it.
function _sblPf2Ru(html, base) {
  const attrs = [...html.matchAll(/<pf2-table\b[^>]*?\bitems=(?:'([^']*)'|"([^"]*)")/g)];
  if (!attrs.length) return null;
  const rows = [];
  for (const m of attrs) {
    try { rows.push(...JSON.parse(SBL_DECODE(m[1] !== undefined ? m[1] : m[2]))); } catch (_) { /* a table that is not JSON holds nothing */ }
  }
  const params = [...new URL(base).searchParams].filter(([k, v]) => v && rows.some(r => r && k in r));
  return rows.filter(r => r && r.item_url && params.every(([k, v]) => sblHolds(r, k, v))).map(r => {
    const book = String(r.original_source || '').match(/\[\[[^|\]]*\|([^\]]+)\]\]/);
    return { url: sblHref(r.item_url, base), name: String(r.rus_name || r.name || '').trim(), book: book ? book[1].trim() : String(r.source || '').trim() };
  });
}

// Archives of Nethys: the search element's results, which the fetch writes inside it; each result is a table row or a
// card holding the creature's link and its book's. A table with no Source column falls back on the URL's one book.
function _sblAon(html, base) {
  const at = html.indexOf('<nethys-search data-shadow');
  if (at < 0) return null;
  const end = _sblEnd(html, /<\/nethys-search>/, at);
  const inner = html.slice(at, end < 0 ? html.length : end);
  const one = (new URL(base).searchParams.get('include-sources') || '').split('~');
  const seen = new Set(), items = [];
  for (const part of inner.split(/<(?=tr[\s>]|article[\s>])/i)) {
    const link = part.match(/<a href="(\/(?:Monsters|NPCs|Hazards)\.aspx\?ID=\d+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) continue;
    const url = sblHref(link[1], base);
    if (seen.has(url)) continue;
    seen.add(url);
    const src = part.match(/<a href="\/Sources\.aspx\?ID=\d+"[^>]*>([\s\S]*?)<\/a>/);
    items.push({ url, name: sblText(link[2]), book: src ? sblText(src[1]) : one.length === 1 ? one[0].trim() : '' });
  }
  return items;
}

// ttg.club, 2014 and 2024: the whole list the fetch wrote into the page from the site's API, each with its book's full
// name; else the 2014 site's tiles drawn, the book their badge.
function _sblTtg(html, base) {
  const whole = html.match(/<script type="application\/json" id="evermist-list">([\s\S]*?)<\/script>/);
  if (whole) {
    return JSON.parse(whole[1]).map(r => ({ url: sblHref(r.url, base), name: String(r.name || '').trim(),
      book: String(r.book || '').trim() }));
  }
  const tiles = [...html.matchAll(/<a href="([^"]+)" class="[^"]*\blazy-render-tile\b[^"]*">([\s\S]*?)<\/a>/g)];
  if (!tiles.length) return null;
  return tiles.map(([, href, body]) => {
    const name = body.match(/class="[^"]*\btext-highlighted\b[^"]*">([^<]*)/);
    const badge = body.match(/class="_badge_[^"]*">([^<]*)</);
    return { url: sblHref(href, base), name: sblText(name ? name[1] : ''), book: badge ? sblText(badge[1]) : '' };
  });
}

// `{ items: [{ url, name, book }] }` for a list page, an empty list when its structure is there with nothing in it,
// null for a page that is not a list or is one monster's own page that shows the list beside it.
function statListOfPage(html, url) {
  const src = String(html || '');
  for (const read of [_sblDndSu, _sblPf2Ru, _sblAon, _sblTtg]) {
    const found = read(src, url);
    if (!found) continue;
    const items = found.filter(i => i.url && i.name);
    if (items.some(i => sblPath(i.url) === sblPath(url))) return null;
    return { items };
  }
  return null;
}

// A name as a list and a page both print it: dnd.su's page adds the English name and the book's tag,
// «Душитель [Choker]TYP».
const _sblKey = s => String(s || '').replace(/\s*\[.*$/, '').replace(/\s+/g, ' ').trim().toLowerCase();

// The list's items not yet in `existing` (records with name and source), by name and book; one with no book is
// judged only once its page is read.
function statListFresh(items, existing) {
  const have = new Set(existing.map(b => _sblKey(b.name) + '\u0001' + (b.source || '')));
  return items.filter(i => !i.book || !have.has(_sblKey(i.name) + '\u0001' + i.book));
}

// Milliseconds between two pages: pf2.ru asks for a slower pace than the others.
function statListPace(url) {
  let host = '';
  try { host = new URL(url).hostname; } catch (_) {}
  return /(^|\.)pf2\.ru$/i.test(host) ? 3000 : 1000;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { statListOfPage, statListFresh, statListPace, sblText, sblHref, sblPath, sblHolds };
}
