'use strict';
// pageImport.js — the pages behind pasted links, whatever they hold: a monster, a spell, a page of rules or a site's list of
// any of them, through one queue (ui/importQueue.js) that the Bestiary and the Reference both show.

const _pgiKey = r => [String(r.name || '').trim().toLowerCase(), String(r.source || '').trim(), gsOf(r)].join('\u0001');

// A page's rules into the articles, under the book the page names, else the site. A page of many asks first, as a book does.
async function _pgiSaveRules({ rules }, book, host, many) {
  const list = rules.map(r => ({ ...r, source: r.source || book || host })), all = await articleStore.all(), have = new Map(all.map(r => [_pgiKey(r), r]));
  const fresh = list.filter(r => !have.has(_pgiKey(r)));
  if (!fresh.length) { const had = have.get(_pgiKey(list[0])); return { ids: [], had: list.length, at: { id: had.uid, name: list.length > 1 ? list[0].source : had.name } }; }
  if (list.length > 1 && !many && !await loadAsk({ source: list[0].source, found: { articles: list.length }, fresh: { articles: fresh.length }, replaces: '' })) return { ids: [] };
  const saved = await articleStore.save(fresh);
  return { ids: saved.map(r => r.uid), system: gsOf(saved[0]), had: list.length - fresh.length };
}

const PGI_RULES = {
  list: ruleListOfPage, pace: spellListPace,
  read(html, url) {
    let rules = null;
    try { rules = rulesOfPage(html, url); } catch (err) { console.error('Reading the rules failed:', err); }
    return rules ? { rules } : { none: true, why: 'No monster, spell or rule on that page, so nothing was added.' };
  },
  save: _pgiSaveRules,
  fresh: async items => { const urls = new Set((await articleStore.all()).map(r => r.url)); return items.filter(i => !urls.has(i.url)); },
  forget: ids => articleStore.remove(ids).then(() => articleStore.purge(ids)),
  landed: (id, fromList, had) => spellBookLanded(id, fromList, had),
  said: (system, n) => spellBookSaid(system, n),
  words: { many: n => t.plural(n, '{n} article', '{n} articles'), empty: 'No rules on that list page, so nothing was added.', had: name => t('“{name}” is already in the Reference', { name }) },
};

const PGI_KINDS = [CB_PAGES, SBI_PAGES, PGI_RULES];
// A page of rules says «Класс доспеха» too, and a stat block's reader would answer for it: its address goes first.
const _PGI_RULE_PAGE = /^\/(?:glossary|articles|rules|conditions|actions)(?:\/|$)|^\/(?:Rules|Conditions|Actions)\.aspx$/i;
// Whose an id is: a spell's begins with s, an article's with a, a monster's is the Bestiary's own.
const _pgiOf = id => (/^a[0-9a-z]{8}/.test(id) ? PGI_RULES : /^s[0-9a-z]{8}/.test(id) ? SBI_PAGES : CB_PAGES);
let _pgiList = CB_PAGES;   // whose list is being read

const pageImport = importQueue({
  list(html, url) {
    // Rules first: a glossary's list looks like a list of monsters.
    for (const k of [PGI_RULES, CB_PAGES, SBI_PAGES]) {
      const found = k.list(html, url);
      if (found) { _pgiList = k; return found; }
    }
    return null;
  },
  pace: url => _pgiList.pace(url), fresh: items => _pgiList.fresh(items),
  // The first kind that knows the page answers for it, an unclean read included.
  read(html, url) {
    let got = null;
    for (const k of _PGI_RULE_PAGE.test(new URL(url).pathname) ? [PGI_RULES, CB_PAGES, SBI_PAGES] : PGI_KINDS) { got = k.read(html, url); if (!got.none) return { got, why: got.why, of: k }; }
    return got;
  },
  save: ({ got, of }, ...a) => of.save(got, ...a),
  forget: async ids => { for (const k of PGI_KINDS) { const own = ids.filter(i => _pgiOf(i) === k); if (own.length) await k.forget(own); } },
  landed(id, fromList, had) {
    if (id) _pgiOf([].concat(id)[0]).landed(id, fromList, had);
    bestiaryRender();
    spellBookRender();
  },
  said: (system, n) => bestiarySaid(system, n),
  done: job => { if (job.full) CB_PAGES.done(job); else for (const [system, n] of Object.entries(job.systems)) bestiarySaid(system, n); },
  words: { many: n => _pgiList.words.many(n), empty: 'Nothing on that list page, so nothing was added.', had: name => t('“{name}” is already here', { name }) },
});

// What the two windows show of an import, a book's too (bookImport.js).
const loadImport = { ...pageImport, reading: bookReading };
