'use strict';
// mcpArticlesPlan.js — pure rules behind Claude's Reference tools: an article found by name, a list row, a new article from
// Claude's fields and a patch to one, and the delete and long-import questions. No DOM, no storage. Tested.

const _MAL_GS = typeof module !== 'undefined' && module.exports ? require('../combat/gameSystemPlan.js') : { gsOf };

const MCP_ARTICLE_FIELDS = ['name', 'nameEn', 'also', 'kind', 'level', 'text', 'source'];
const _malFold = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const _malWho = r => [r.kind, r.source || '(no source)'].filter(Boolean).join(', ') + ' (' + _MAL_GS.gsOf(r) + ')';

// One article by either name, narrowed by kind, source and system: { article } or { error }.
function mcpFindArticle(all, { name, kind, source, system }) {
  const q = _malFold(name);
  if (!q) return { error: 'Name the article.' };
  const hits = all.filter(r => (_malFold(r.name) === q || _malFold(r.nameEn) === q) && (!kind || _malFold(r.kind) === _malFold(kind))
    && (!source || _malFold(r.source) === _malFold(source)) && (!system || _MAL_GS.gsOf(r) === system));
  if (!hits.length) return { error: 'No article is called "' + name + '" in the Reference' + (kind || source ? ' with that kind or source' : '') + '. list_articles searches it.' };
  if (hits.length > 1) return { error: 'More than one article is called "' + name + '". Give its kind, source or system: ' + hits.map(_malWho).join('; ') + '.' };
  return { article: hits[0] };
}

const mcpArticleRow = r => ({ name: r.name, nameEn: r.nameEn || null, kind: r.kind || null, level: Number.isInteger(r.level) ? r.level : null, source: r.source || null, system: _MAL_GS.gsOf(r) });

// Claude's fields over `rec`: { rec } or { error } naming the first field refused.
function _malApply(rec, fields) {
  const out = { ...rec };
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    if (k === 'notes') return { error: 'an article\'s note goes through set_notes or add_notes with level article.' };
    if (!MCP_ARTICLE_FIELDS.includes(k)) return { error: 'an article has no field "' + k + '". Its fields: ' + MCP_ARTICLE_FIELDS.join(', ') + '.' };
    if (k === 'level') {
      if (v === null || v === '') { delete out.level; continue; }
      if (!Number.isInteger(+v) || +v < 0 || +v > 30) return { error: 'level is a whole number from 0 to 30, or empty for none.' };
      out.level = +v;
    } else if (typeof v !== 'string') return { error: k + ' is text.' };
    else out[k] = v.trim();
  }
  return !out.name ? { error: 'it needs a name.' } : !out.text ? { error: 'it needs text.' } : { rec: out };
}

function mcpArticleNew(args, system) {
  const fields = Object.fromEntries(Object.entries(args).filter(([k]) => k !== 'system' && k !== '_call')), made = _malApply({ system, kind: 'Rule' }, fields);
  return made.error ? { error: 'Nothing was added: ' + made.error } : { rec: { ...made.rec, source: made.rec.source || 'Claude' } };
}

function mcpArticlePatch(old, fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields) || !Object.keys(fields).length) return { error: 'Nothing was changed: give fields, the values to change.' };
  const made = _malApply(old, fields);
  return made.error ? { error: 'Nothing was changed: ' + made.error } : made;
}

const mcpWouldDeleteArticle = r => 'Would delete the article "' + r.name + '" (' + _malWho(r) + ') from the Reference; it goes to Recently deleted. Nothing was deleted. Tell the DM and, on their yes, call again with confirmed: true.';
const mcpArticlesAsk = (n, from) => n + ' new articles from ' + from + '. Nothing was added. Tell the DM how many, and on their yes call import_articles again with the same links or path and confirmed: true.';

if (typeof module !== 'undefined' && module.exports) module.exports = { MCP_ARTICLE_FIELDS, mcpFindArticle, mcpArticleRow, mcpArticleNew, mcpArticlePatch, mcpWouldDeleteArticle, mcpArticlesAsk };
