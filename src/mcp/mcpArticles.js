'use strict';
// mcpArticles.js — Claude's Reference tools for its articles (rules, tables, parts of chapters): search and read them, add,
// change and delete one, and import a book's or a site page's the way Load text reads them. Every write goes through
// reference/articleStore.js, and the window redraws from its change. Rules in mcpArticlesPlan.js.

const MCP_ARTICLE_ASK = 20;

async function _mcpArticleOf(args) {
  if (args.system !== undefined && args.system !== GS_DND && args.system !== GS_PF2) return { no: _mcpNo(_MCP_SYSTEM_BAD) };
  const found = mcpFindArticle(await articleStore.all(), args);
  return found.error ? { no: _mcpNo(found.error) } : found;
}

async function _mcpListArticles(args) {
  const system = _mcpSystem(args.system);
  if (!system) return _mcpNo(_MCP_SYSTEM_BAD);
  const all = (await articleStore.all()).filter(r => gsOf(r) === system && (!args.kind || uiFold(r.kind) === uiFold(args.kind))), q = String(args.query || '').trim();
  const named = r => [r.name, r.nameEn].some(uiFind(q)), says = uiFindWords(q);
  const names = spellSorted(all.filter(named), 'name', 1), texts = q ? spellSorted(all.filter(r => !named(r) && says(catWords(r, refTextOf(r)))), 'name', 1) : [];
  return _mcpOk({ system, total: names.length + texts.length, articles: names.slice(0, 60).map(mcpArticleRow), inTheText: texts.slice(0, Math.max(0, 60 - names.length)).map(mcpArticleRow) });
}

async function _mcpReadArticle(args) {
  const got = await _mcpArticleOf(args);
  if (got.no) return got.no;
  const r = got.article;
  return _mcpOk({ ...mcpArticleRow(r), text: await mcpeShow(r.text), url: r.url || null, notes: await mcpeShow(r.notes || '') });
}

// Undone only while nobody has changed them since.
async function _mcpArticlesDrop(saved) {
  const now = await articleStore.all(), changed = mcpSpellsChanged(now, mcpSpellsLeft(saved));
  if (changed.length) throw new Error('Not undone: the DM has changed ' + changed.map(n => '"' + n + '"').join(', ') + ' in the Reference since Claude added it.');
  const uids = await articleStore.remove(saved.map(r => r.uid));
  await articleStore.purge(uids);
}

async function _mcpAddArticle(args) {
  const system = _mcpSystem(args.system);
  if (!system) return _mcpNo(_MCP_SYSTEM_BAD);
  const made = mcpArticleNew(args, system);
  if (made.error) return _mcpNo(made.error);
  const saved = await articleStore.save([made.rec]);
  return mcpDone('added the article "' + saved[0].name + '" to the Reference', () => _mcpArticlesDrop(saved), 'Added "' + saved[0].name + '" (' + gsLabel(system) + ') to the Reference, source "' + saved[0].source + '".');
}

async function _mcpEditArticle(args) {
  const got = await _mcpArticleOf(args);
  if (got.no) return got.no;
  const old = got.article, made = mcpArticlePatch(old, args.fields);
  if (made.error) return _mcpNo(made.error);
  const [saved] = await articleStore.save([made.rec]);
  return mcpDone('changed the article "' + old.name + '"', async () => {
    const now = await articleStore.get(old.uid);
    if (!now || now.edited !== saved.edited) throw new Error('Not undone: the article "' + saved.name + '" has changed or gone since Claude\'s change.');
    await articleStore.save([old]);
  }, 'Changed ' + Object.keys(args.fields).join(', ') + ' of "' + saved.name + '".');
}

async function _mcpDeleteArticle(args) {
  const got = await _mcpArticleOf(args);
  if (got.no) return got.no;
  const r = got.article;
  if (args.confirmed !== true) return _mcpOk(mcpWouldDeleteArticle(r));
  await articleStore.remove([r.uid]);
  return mcpDone('deleted the article "' + r.name + '"', async () => {
    if (!await articleStore.restore(r.uid)) throw new Error('Not undone: "' + r.name + '" is no longer in Recently deleted.');
  }, 'Deleted the article "' + r.name + '" from the Reference; it is in Recently deleted.');
}

// The rules behind links, or a book's articles, as records with their source: { list, failed }.
async function _mcpArticlesFrom(args) {
  if (args.path) {
    const read = await _mcpModuleFileText(String(args.path));
    if (read.error) return { list: [], failed: [read.error] };
    const parts = bookParts(read), source = combatSourceName(_mcpFileName(String(args.path)));
    return { list: parts.articles.map(({ page, spell, ...a }) => ({ ...a, source, system: parts.system })), failed: [] };
  }
  const list = [], failed = [];
  for (const url of [].concat(args.urls || []).map(String).filter(Boolean).slice(0, MCP_MAX_LINKS)) {
    const got = await impFetch(url), rules = got.why ? null : rulesOfPage(got.html, got.url.href);
    if (rules) list.push(...rules.map(r => ({ ...r, source: r.source || impHost(got.url.href) }))); else failed.push(url + ': ' + (got.why || 'no rule on that page.'));
  }
  return { list, failed };
}

async function _mcpImportArticles(args) {
  if (!args.path && ![].concat(args.urls || []).length) return _mcpNo('Give urls (pages of rules, up to ' + MCP_MAX_LINKS + ') or path (a PDF book).');
  const { list, failed } = await _mcpArticlesFrom(args), key = r => [_mslFold(r.name), _mslFold(r.source), gsOf(r)].join('\u0001');
  const have = new Set((await articleStore.all()).map(key)), fresh = list.filter(r => !have.has(key(r)));
  const tail = (list.length > fresh.length ? ' ' + (list.length - fresh.length) + ' already in the Reference, skipped.' : '') + (failed.length ? ' Not read: ' + failed.join('; ') : '');
  if (!fresh.length) return _mcpNo('Nothing was added.' + tail);
  if (fresh.length > MCP_ARTICLE_ASK && args.confirmed !== true) return _mcpOk(mcpArticlesAsk(fresh.length, '"' + fresh[0].source + '"') + tail);
  const saved = await articleStore.save(fresh);
  return mcpDone('imported ' + saved.length + ' article(s) into the Reference', () => _mcpArticlesDrop(saved),
    'Added ' + saved.length + ' article(s) from "' + saved[0].source + '": ' + saved.slice(0, 40).map(r => r.name).join(', ') + (saved.length > 40 ? ', …' : '') + '.' + tail);
}

const MCP_ARTICLES_TOOLS = { list_articles: _mcpListArticles, read_article: _mcpReadArticle, add_article: _mcpAddArticle, edit_article: _mcpEditArticle,
  delete_article: _mcpDeleteArticle, import_articles: _mcpImportArticles };
