'use strict';
// rulePage.js — pure: a site's page of rules read into articles, told apart by structure: next.dnd.su's glossary (every term
// on one page, a term's own link showing the same), a dnd.su article, a pf2.ru chapter and its cards (conditions), a rule of
// Archives of Nethys, a ttg.club term (its API's answer, which electron/statBlockFetch.js writes into the page). Menus,
// comments and settings round a rule are left out. The text is entryMarks.js's. Tested.

const _RPG = typeof module !== 'undefined' && module.exports ? { ...require('../combat/entryMarks.js'), ...require('../combat/statBlockParse.js') }
  : { emInlineText, emWrite, emParse, emPlain, statBlockDecode };

const _rpgWords = html => _RPG.statBlockDecode(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// "Истощение [Exhaustion] # ⇱" as its two names.
function _rpgNames(html) {
  const s = _rpgWords(html).replace(/\s*#.*$/, ''), m = /^(.*?)\s*\[([^\]]+)\]\s*$/.exec(s), up = t => t.charAt(0).toUpperCase() + (/\p{Ll}/u.test(t) ? t.slice(1) : t.slice(1).toLowerCase());
  return m ? { name: up(m[1]), nameEn: m[2] } : { name: up(s), nameEn: '' };
}

// ── Markup into marked text ─────────────────────────────────────────────────

const _RPG_SKIP = /<(script|style|svg|button|select|noscript|template)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi;
const _RPG_BREAK = /^(p|div|section|ul|ol|dl|dt|dd|blockquote|br|hr|h[1-6])$/;

// Blocks of runs: { k: 'p' | 'sub' | 'li' | 'table', runs or rows, h: a heading's level }.
function _rpgBlocks(html) {
  const out = [], open = { b: 0, i: 0 };
  let runs = [], kind = 'p', level = 0, rows = null, row = null;
  const put = s => { if (s) runs.push({ k: 'text', s, ...(open.b && { b: true }), ...(open.i && { i: true }) }); };
  const close = () => {
    const text = runs.map(r => r.s).join('').trim();
    if (text && !row) out.push({ k: kind, runs, h: level });
    runs = [];
  };
  for (const x of String(html).replace(_RPG_SKIP, ' ').split(/(<[^>]+>)/)) {
    const m = /^<(\/?)([a-z][a-z0-9]*)([^>]*)/i.exec(x);
    if (!m) { put(_RPG.statBlockDecode(x).replace(/\s+/g, ' ')); continue; }
    const end = !!m[1], t = m[2].toLowerCase();
    if (/^(b|strong|i|em)$/.test(t)) { const k = t === 'b' || t === 'strong' ? 'b' : 'i'; open[k] = Math.max(0, open[k] + (end ? -1 : 1)); continue; }
    // dnd.su names a feature in a span of its own.
    if (t === 'span') { if (!end && /feature-name/.test(m[3])) { open.b++; open.span = 1; } else if (end && open.span) { open.span = 0; open.b--; } continue; }
    if (t === 'table') { if (end) { if (rows && rows.length) out.push({ k: 'table', rows }); rows = null; } else { close(); rows = []; } continue; }
    if (rows) {
      if (t === 'tr') { if (!end) row = []; else if (row) { if (row.length) rows.push(row); row = null; } }
      else if (t === 'td' || t === 'th') { if (end && row) row.push(runs); runs = []; } else if (_RPG_BREAK.test(t)) put(' ');
      continue;
    }
    if (t === 'li') { close(); kind = end ? 'p' : 'li'; continue; }
    if (!_RPG_BREAK.test(t)) continue;
    const item = kind === 'li';
    close();
    if (t[0] === 'h' && t !== 'hr') { kind = end ? 'p' : 'sub'; level = end ? 0 : +t[1]; } else if (!item || /^[uo]l$/.test(t)) kind = 'p';
  }
  close();
  return out;
}

const _rpgTrim = runs => runs.map((r, i) => ({ ...r, s: i ? r.s : r.s.trimStart() })).filter(r => r.s);
function _rpgWrite(blocks) {
  const cell = runs => _rpgTrim(runs).map(r => ({ ...r, s: r.s.replace(/\|/g, '/') }));
  const lines = blocks.map(b => (b.k === 'table' ? _RPG.emWrite([{ k: 'table', rows: b.rows.map(r => r.map(cell)) }])
    : (b.k === 'li' ? '- ' : b.k === 'sub' ? '### ' : '') + _RPG.emInlineText(_rpgTrim(b.runs)).replace(/\s+/g, ' ').trim()));
  return lines.filter(l => l.replace(/^(- |### )/, '')).join('\n');
}
const _rpgText = html => _rpgWrite(_rpgBlocks(html));

// ── The sites ───────────────────────────────────────────────────────────────

const _RPG_SECTION = { conditions: 'Состояние', actions: 'Действие', hazards: 'Опасность', attitudes: 'Отношение', areas: 'Область действия' };

// A page of glossary cards; a link to one term takes that one.
function _rpgGlossary(html, url) {
  const parts = html.split(/<div class="[^"]*\bglossary__entry(?=[\s"])/).slice(1);
  if (!parts.length) return null;
  const own = /\/glossary\/([^/?#]+)/.exec(url), of = (p, a) => (new RegExp(`${a}="([^"]*)"`).exec(p) || [])[1] || '';
  return parts.filter(p => !own || own[1] === 'toc' || of(p, 'data-uri') === own[1]).map(p => {
    const head = /<h\d[^>]*card-title[^>]*>([\s\S]*?)<\/h\d>/.exec(p), body = /itemprop="articleBody"[^>]*>([\s\S]*)$/.exec(p);
    return head && body && { ..._rpgNames(head[1]), kind: _RPG_SECTION[of(p, 'data-section')] || 'Правило', text: _rpgText(body[1].replace(/<hr>[\s\S]*$/, '')), system: 'dnd',
      url: new URL('/glossary/' + of(p, 'data-uri') + '/', url).href };
  });
}

function _rpgDndArticle(html, url) {
  const at = html.search(/<div class="desc card__article-body"/), head = at >= 0 && /<h2 class="card-title"[^>]*>([\s\S]*?)<\/h2>/.exec(html.slice(0, at));
  if (!head || !/\/articles\//.test(url)) return null;
  const end = html.slice(at).search(/<ul class="params|<div class="card__footer|class="comments-block/), source = /Источник:<\/strong>([\s\S]*?)<\/li>/.exec(html.slice(0, at));
  return [{ ..._rpgNames(head[1]), kind: 'Правило', text: _rpgText(html.slice(at, end < 0 ? undefined : at + end)), system: 'dnd', url,
    source: source ? _rpgWords(source[1]).replace(/^«\s*|\s*»$/g, '') : '' }];
}

// A card's cost as its glyph, and its traits, on the text's first line.
const _RPG_COST = { 1: '1', 2: '2', 3: '3', 4: 'free', 5: 'reaction' };   // the letters of the site's own icon font
function _rpgPfCost(head) {
  const cost = _RPG_COST[_rpgWords((/<span class="action-icon">([\s\S]*?)<\/span>/.exec(head) || [])[1]).toLowerCase()];
  const traits = [...head.matchAll(/<span class="item-trait\b[^>]*>([\s\S]*?)<\/span>/g)].map(m => _rpgWords(m[1])).join(', ');
  return [cost && '{@as ' + cost + '}', traits && '{@i ' + traits + '}'].filter(Boolean).join(' ');
}

// pf2.ru: cards (its conditions and actions), or a chapter cut at its headings.
function _rpgPf2Ru(html, url) {
  const at = html.search(/<div class="content-window"/);
  if (at < 0) return null;
  const body = html.slice(at).replace(/<div class="content-table">[\s\S]*?<\/div>\s*<\/div>/, ' ').split(/<footer|class="footer/)[0];
  const cards = body.split(/<div class="item-output--card--header\s*">/).slice(1);
  if (cards.length) {
    return cards.map(c => {
      const head = /class="header-link\s*"\s*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/.exec(c), from = c.search(/<div class="item-output--body\s*">/);
      const src = /<b>Источник:<\/b>\s*<a[^>]*>([\s\S]*?)<\/a>\.?/.exec(c);
      return head && from >= 0 && { ..._rpgNames(head[2]), kind: /\/conditions/.test(head[1]) ? 'Состояние' : /\/actions/.test(head[1]) ? 'Действие' : 'Правило',
        text: [_rpgPfCost(c.slice(0, from)), _rpgText(c.slice(from).replace(src ? src[0] : '\u0000', ''))].filter(Boolean).join('\n'), source: src ? _rpgWords(src[1]) : '', system: 'pf2', url: new URL(head[1], url).href };
    });
  }
  const out = [];
  for (const b of _rpgBlocks(body)) if (b.k === 'sub') out.push({ head: b, blocks: [] }); else if (out.length) out[out.length - 1].blocks.push(b);
  const words = runs => runs.map(r => r.s).join('');
  return out.filter(a => a.blocks.length).map(a => ({ ..._rpgNames(words(a.head.runs).replace(/</g, '')), kind: 'Правило', text: _rpgWrite(a.blocks), system: 'pf2', url }));
}

const _RPG_AON = { rules: 'Rule', conditions: 'Condition', actions: 'Action', traits: 'Trait', skills: 'Skill', feats: 'Feat', equipment: 'Item' };
function _rpgAon(html, url) {
  const page = /\/([A-Za-z]+)\.aspx/.exec(url), kind = page && _RPG_AON[page[1].toLowerCase()];
  const at = html.search(/<h1 class="title">(?:(?!<\/h1>)[\s\S])*?\.aspx\?ID=/);
  if (!kind || at < 0) return null;
  const end = html.slice(at).search(/<div class="(?:clear|footer)"/), region = html.slice(at, end < 0 ? undefined : at + end);
  const head = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(region), src = /<(?:strong|b)>Source<\/(?:strong|b)>\s*<a[^>]*>([\s\S]*?)<\/a>/.exec(region);
  const text = _rpgText(region.slice(head[0].length).replace(/<div class="sources">[\s\S]*?<\/div>/g, ' ').replace(src ? src[0] : '\u0000', ' '));
  return [{ ..._rpgNames(head[1]), kind, text, source: src ? _rpgWords(src[1]).replace(/\s+pg\.\s*\d+.*$/, '') : '', system: 'pf2', url }];
}

// ttg.club's own words are marked much as entryMarks.js marks them; a link's mark keeps its words.
const _rpgTtgLine = s => String(s).replace(/\{@(?!b |i |as |counter )\w+ ([^{}|]*)(?:\|[^{}]*)?\}/g, '$1');
function _rpgTtg(html, url) {
  const m = /<script[^>]*id="evermist-rule"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) return null;
  let d;
  try { d = JSON.parse(m[1]); } catch (_) { return null; }
  if (!d || !d.name || !Array.isArray(d.description)) return null;
  const line = x => {
    if (typeof x === 'string') return _rpgTtgLine(x);
    if (Array.isArray(x)) return x.map(line).join('\n');
    if (x && x.type === 'list') return (x.content || []).map(i => '- ' + line(i).replace(/\n/g, ' ')).join('\n');
    if (x && x.type === 'table') return [x.colLabels || x.header, ...(x.rows || x.content || [])].filter(Array.isArray).map(r => '| ' + r.map(c => line(c).replace(/\n/g, ' ')).join(' | ') + ' |').join('\n');
    return x && x.content ? line(x.content) : '';
  };
  const s = d.source && d.source.name;
  return [{ name: d.name.rus || d.name.eng, nameEn: d.name.rus ? d.name.eng || '' : '', kind: d.tagCategory && d.tagCategory !== 'Общее' ? d.tagCategory : 'Правило',
    text: d.description.map(line).filter(Boolean).join('\n'), source: (s && (s.rus || s.eng)) || '', system: 'dnd', url }];
}

// Every article of the page, or null when it holds none.
function rulesOfPage(html, url) {
  for (const read of [_rpgTtg, _rpgGlossary, _rpgDndArticle, _rpgPf2Ru, _rpgAon]) {
    const found = (read(String(html || ''), url) || []).filter(a => a && a.name && a.text);
    if (found.length) return found;
  }
  return null;
}

// ttg.club's glossary as a list of links: electron/statBlockFetch.js writes the site's whole list into the page.
function ruleListOfPage(html, url) {
  const m = /\/glossary\/?$/.test(new URL(url).pathname) && /<script[^>]*id="evermist-list"[^>]*>([\s\S]*?)<\/script>/.exec(String(html || ''));
  if (!m) return null;
  return { items: JSON.parse(m[1]).map(i => ({ url: new URL(i.url, url).href, name: i.name, book: i.book })) };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { rulesOfPage, ruleListOfPage };
