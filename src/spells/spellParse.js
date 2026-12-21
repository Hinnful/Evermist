'use strict';

// spellParse.js — one spell page, as the hidden window hands it back drawn, into a spell record: dnd.su and next.dnd.su
// cards, ttg.club's 2014 and 2024 pages (an article, or the detail beside a list), Archives of Nethys and pf2.ru. The
// D&D pages are read by their labels, the Pathfinder ones by their bold labels; the host only names the D&D edition.
// Plain text out: the page's markup never reaches the record.

const SPR_DECODE = (typeof module !== 'undefined' && module.exports) ? require('../combat/statBlockParse.js').statBlockDecode
  : statBlockDecode;

const _sprText = s => SPR_DECODE(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

// A page into lines: a block tag or a break ends one, a heading opens with "## ", a bold label is wrapped in \u0001 and
// \u0002 so a line that runs two fields ("Range 500 feet; Area 20-foot burst") can be cut at each.
function _sprLines(html) {
  const s = String(html || '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg|noscript|nav|footer|button|form|select|textarea)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, n, inner) => '\n\u0003' + inner.replace(/<(?:br|div|p)\b[^>]*>/gi, ' ').replace(/\s+/g, ' ') + '\n')
    .replace(/<(?:b|strong)\b[^>]*>([\s\S]*?)<\/(?:b|strong)>/gi, (m, inner) => '\u0001' + inner + '\u0002')
    .replace(/<(?:br|hr)\b[^>]*>/gi, '\n')
    .replace(/<\/?(?:p|li|ul|ol|tr|table|div|section|article|main|dl|dt|dd|header|aside|details|summary)\b[^>]*>/gi, '\n')
    .replace(/<\/?(?:td|th)\b[^>]*>/gi, ' ');
  return s.split('\n').map(l => {
    const head = l.includes('\u0003');
    const t = SPR_DECODE(l.replace(/\u0003/g, '').replace(/<[^>]*>/g, '')).replace(/[ \t ]+/g, ' ')
      .replace(/\u0001\s*\u0002/g, '').trim();
    return t && (head ? '## ' + t.replace(/[\u0001\u0002]/g, '') : t);
  }).filter(Boolean);
}

// The same link from any page that names it: the host without www (5e14.dnd.su is dnd.su), the path without its
// slash, Archives of Nethys's ID, dnd.su's number without its slug.
function spellLinkKey(href, base) {
  let u;
  try { u = new URL(SPR_DECODE(href), base || undefined); } catch (_) { return ''; }
  const host = u.hostname.replace(/^www\./, '').replace(/^5e14\.dnd\.su$/, 'dnd.su');
  let p = decodeURIComponent(u.pathname).replace(/\/+$/, '').toLowerCase();
  const su = /dnd\.su$/.test(host) && p.match(/^(\/spells\/\d+)-/);
  if (su) p = su[1];
  // ttg.club opens a spell's link as the list with the spell beside it.
  const detail = u.searchParams.get('detail');
  if (detail) p += '/' + detail.toLowerCase();
  const id = u.searchParams.get('ID') || u.searchParams.get('id');
  const legacy = u.searchParams.get('legacy') === 'true' ? '?legacy' : '';
  return host + p + (id ? '?id=' + id : '') + legacy;
}

// ── D&D ─────────────────────────────────────────────────────────────────────

const SPR_DND_FIELDS = [
  ['castTime', /^(?:Время (?:накладывания|сотворения)|Casting Time)\s*:?\s*/i],
  ['range', /^(?:Дистанция|Range)\s*:?\s*/i],
  ['components', /^(?:Компоненты|Components)\s*:?\s*/i],
  ['duration', /^(?:Длительность|Duration)\s*:?\s*/i],
  ['classes', /^(?:Классы|Classes)\s*:?\s*/i],
  ['subclasses', /^(?:Подклассы|Subclasses)\s*:?\s*/i],
];
// What closes the description: the class lists printed after it, a feat list, the comments, the next heading.
const SPR_DND_STOP = /^(?:## |(?:Классы|Подклассы|Черты|Комментарии|Classes|Subclasses|Source|Источник)\s*(?::|\s|$))/i;
const SPR_DND_HIGHER = /^(?:На больших уровнях|На более высоких уровнях|Используя ячейку заклинания большего уровня|Накладывание более высокой ячейкой|Усиление заговора|At Higher Levels|Using a Higher-Level Spell Slot|Cantrip Upgrade)\s*[.:]?\s*/i;
const SPR_LEVEL_RU = /^(?:(\d)[-‑]?(?:й|ый|ой)?\s*уровень|(заговор))\s*,?\s*(.+)$/i;
const SPR_LEVEL_EN = /^(?:(\d)(?:st|nd|rd|th)-level\s+(.+)|level\s+(\d)\s+(.+)|(.+?)\s+cantrip)$/i;

function _sprLevel(line) {
  const l = line.replace(/[\u0001\u0002]/g, '');
  let m = l.match(SPR_LEVEL_RU);
  if (m) return { level: m[2] ? 0 : +m[1], school: m[3] };
  m = l.match(SPR_LEVEL_EN);
  if (!m) return null;
  if (m[5]) return { level: 0, school: m[5] };
  return { level: +(m[1] || m[3]), school: m[2] || m[4] };
}

const SPR_COMP_WORDS = { вербальный: 'В', соматический: 'С', материальный: 'М', verbal: 'V', somatic: 'S', material: 'M' };

// "В, С, М (крошечный шарик…)" into the letters and the material.
function _sprComponents(text) {
  const m = String(text).match(/^([^()]*?)\s*\(([\s\S]*)\)\s*\.?$/);
  const head = (m ? m[1] : text).replace(/[,\s]+$/, '');
  const letters = head.split(/\s*,\s*/).map(w => SPR_COMP_WORDS[w.toLowerCase()] || w).filter(Boolean).join(', ');
  return { components: letters.replace(/\bC\b/g, 'С'), material: m ? m[2].trim() : '' };
}

function _sprDnd(html, url) {
  const lines = _sprLines(html);
  const cast = lines.findIndex(l => SPR_DND_FIELDS[0][1].test(l.replace(/[\u0001\u0002]/g, '')));
  if (cast < 0) return null;
  let head = cast;
  while (head >= 0 && !lines[head].startsWith('## ')) head--;
  if (head < 0) return null;
  const rec = { system: 'dnd', name: '', nameEn: '', level: null, school: '', castTime: '', range: '', components: '',
    material: '', duration: '', classes: '', text: '', higher: '' };
  const title = lines[head].slice(3).replace(/(?:\s*[A-Z]{2,5}\d{0,2})+$/, '');
  const br = title.match(/^(.*?)\s*\[([^\]]+)\]/);
  rec.name = (br ? br[1] : title).trim();
  if (br) rec.nameEn = br[2].trim();
  for (let i = head + 1; i < cast; i++) {
    const l = lines[i].replace(/[\u0001\u0002]/g, '');
    const lv = _sprLevel(l);
    if (lv && rec.level === null) { rec.level = lv.level; rec.school = lv.school.trim(); continue; }
    if (!rec.nameEn && /^[A-Za-z][A-Za-z' ’/-]*$/.test(l)) rec.nameEn = l;
  }
  // The fields, each on its line or with its value on the next (a dt and its dd), up to the description.
  let i = cast;
  const field = l => SPR_DND_FIELDS.find(([, re]) => re.test(l));
  for (; i < lines.length; i++) {
    const l = lines[i].replace(/[\u0001\u0002]/g, '');
    const f = field(l);
    if (!f) break;
    let v = l.replace(f[1], '').trim();
    if (!v && lines[i + 1] && !field(lines[i + 1].replace(/[\u0001\u0002]/g, ''))) v = lines[++i].replace(/[\u0001\u0002]/g, '');
    if (f[0] !== 'subclasses') rec[f[0]] = v.replace(/^:\s*/, '');
  }
  const body = [], higher = [];
  let into = body;
  for (; i < lines.length; i++) {
    const l = lines[i].replace(/[\u0001\u0002]/g, '').trim();
    const cls = !rec.classes && /^(?:Классы|Classes)\s*:?\s*\S/i.test(l);
    if (cls) { rec.classes = l.replace(SPR_DND_FIELDS[4][1], ''); continue; }
    if (SPR_DND_STOP.test(l) && (body.length || l.startsWith('## '))) break;
    if (SPR_DND_HIGHER.test(l)) { into = higher; const rest = l.replace(SPR_DND_HIGHER, ''); if (rest) higher.push(rest); continue; }
    into.push(l);
  }
  Object.assign(rec, _sprComponents(rec.components));
  rec.classes = rec.classes.replace(/\s*,\s*/g, ', ');
  rec.text = body.join('\n');
  rec.higher = higher.join('\n');
  // The book from the header between the name and the casting time: dnd.su's tag (a tag that is a link is the other
  // edition's page), ttg.club's badge, its title the book's name when it has one.
  // ⚠ A TAG IS READ BY ITS QUOTES: ttg.club's class names can hold ">", its text sits between Vue's comments, and the
  // page's head and scripts can name the casting time before the card does.
  const page = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<head\b[\s\S]*?<\/head>/i, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  const castAt = page.search(/Время (?:накладывания|сотворения)|Casting Time/i);
  const top = page.slice(Math.max(0, page.lastIndexOf('<h2', castAt)), castAt);
  const plaque = top.match(/<span class="source-plaque[^"]*" title="([^"]+)"/);
  const badge = [...top.matchAll(/<span\b((?:[^>"']|"[^"]*"|'[^']*')*)>\s*([A-Z][A-Z0-9]{1,6})\s*<\/span>/g)].find(m => /data-slot="base"/.test(m[1]));
  const named = badge && badge[1].match(/\btitle="([^"[\]]+?)(?:\s*\[[^\]]*\])?"/);
  rec.source = plaque ? SPR_DECODE(plaque[1]) : named ? SPR_DECODE(named[1]).trim() : badge ? badge[2] : '';
  rec.aliases = [...top.matchAll(/<a href="([^"]+)" class="source-plaque[^"]*"/g)].map(m => spellLinkKey(m[1], url)).filter(Boolean);
  const host = (() => { try { return new URL(url).hostname; } catch (_) { return ''; } })();
  rec.edition = /^(?:next\.dnd\.su|new\.ttg\.club)$/.test(host) || /\b2024\b/.test(rec.source) ? '2024'
    : /(?:^|\.)(?:dnd\.su|ttg\.club)$/.test(host) ? '2014' : '';
  return rec;
}

// ── Pathfinder 2e ───────────────────────────────────────────────────────────

const SPR_PF_FIELDS = {
  source: /^(?:Source|Источник)$/i, traditions: /^(?:Traditions?|Традиции|Традиция)$/i, range: /^(?:Range|Дистанция)$/i,
  area: /^(?:Area|Область)$/i, targets: /^(?:Targets?|Цели|Цель)$/i, defense: /^(?:Defense|Saving Throw|Защита|Спасбросок)$/i,
  duration: /^(?:Duration|Длительность)$/i, cast: /^(?:Cast|Сотворение|Время сотворения)$/i, trigger: /^(?:Trigger|Триггер)$/i,
  requirements: /^(?:Requirements?|Требования)$/i, cost: /^(?:Cost|Стоимость)$/i,
};
const SPR_PF_HEIGHT = /^(?:Heightened|Усиление|Усиленное|Усиленная|Усилено)(?=[\s(:]|$)/i;
const SPR_PF_SKIP = /^(?:Catalysts?|Deities|Mystery|Patron Theme|Lesson|Bloodlines?|Domain|Spell Lists?|Катализаторы|Божества|Мистерия|Урок|Родословная|Домен|Recall Knowledge|Вспомнить информацию|Legacy Content)$/i;
// An action glyph's title ("Two Actions") by its first word.
const SPR_GLYPHS = { single: 'one-action', one: 'one-action', two: 'two-actions', three: 'three-actions', reaction: 'reaction',
  free: 'free-action' };
const _sprGlyph = title => SPR_GLYPHS[String(title).toLowerCase().split(/\s+/)[0]];
const SPR_RU_ICON = { 1: 'one-action', 2: 'two-actions', 3: 'three-actions', r: 'reaction', f: 'free-action' };

// A field line's segments: [[label, value]] for each bold label in it, or null for a line that opens with none.
function _sprSegments(line) {
  if (!line.startsWith('\u0001')) return null;
  return line.split('\u0001').slice(1).map(seg => {
    const [label, rest] = seg.split('\u0002');
    return [label.replace(/[:\s]+$/, '').trim(), (rest || '').replace(/^\s*:\s*/, '').replace(/[;.]\s*$/, '').trim()];
  });
}

// The block after the title as fields, the description and the heightened entries.
function _sprPfBody(lines, rec) {
  const body = [], higher = [];
  let fields = true;
  for (const l of lines) {
    const segs = _sprSegments(l);
    const lab = segs && segs[0][0];
    if (segs && SPR_PF_HEIGHT.test(lab)) { higher.push(l.replace(/[\u0001\u0002]/g, '').replace(/\s+/g, ' ').trim()); fields = false; continue; }
    if (higher.length) { higher[higher.length - 1] += '\n' + l.replace(/[\u0001\u0002]/g, ''); continue; }
    if (fields && segs && segs.every(([k]) => SPR_PF_SKIP.test(k) || Object.values(SPR_PF_FIELDS).some(re => re.test(k)))) {
      for (const [k, v] of segs) {
        const key = Object.keys(SPR_PF_FIELDS).find(f => SPR_PF_FIELDS[f].test(k));
        if (key && !rec[key]) rec[key] = v;
      }
      continue;
    }
    fields = false;
    body.push(l.replace(/[\u0001\u0002]/g, ''));
  }
  rec.text = body.join('\n');
  rec.higher = higher.join('\n');
}

function _sprPfRecord() {
  return { system: 'pf2', name: '', nameEn: '', level: null, kind: 'spell', actions: '', traits: [], traditions: '', source: '',
    range: '', area: '', targets: '', defense: '', duration: '', cast: '', trigger: '', requirements: '', cost: '', text: '',
    higher: '' };
}

function _sprPfFinish(rec) {
  rec.traditions = String(rec.traditions || '').split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
  rec.source = rec.source.replace(/\s+pg\.\s*\d+.*$/i, '').replace(/\.$/, '').trim();
  const kind = rec.traits.map(t => t.toLowerCase());
  if (kind.includes('cantrip') || kind.includes('фокус')) rec.kind = 'cantrip';
  for (const k of Object.keys(rec)) if (typeof rec[k] === 'string') rec[k] = rec[k].trim();
  return rec;
}

// Archives of Nethys: the title "Fireball [two-actions] Spell 3", its traits, then lines cut at breaks and rules.
function _sprAon(html, url) {
  const src = String(html || '');
  const at = src.search(/<h1 class="title"[^>]*>(?:(?!<\/h1>)[\s\S])*?\b(?:Spell|Cantrip|Focus|Ritual)\s+\d+\s*(?:<[^>]*>\s*)*<\/h1>/i);
  if (at < 0) return null;
  const end = src.slice(at).search(/<div class="(?:footer|spell-effects)"|<h[23][\s>]/i);
  const region = src.slice(at, end < 0 ? undefined : at + end);
  const h1 = region.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const rec = _sprPfRecord();
  const glyphs = [...h1[1].matchAll(/<span class="action"[^>]*title="([^"]+)"/g)].map(m => _sprGlyph(m[1])).filter(Boolean);
  // The glyph prints as "[two-actions]" where its span is not drawn as an icon.
  const title = _sprText(h1[1].replace(/<span class="action"[\s\S]*?<\/span>/g, ' ').replace(/<span style="float:left;?">[\s\S]*?<\/span>/g, ''))
    .replace(/\[(?:one|two|three)-actions?\]|\[(?:reaction|free-action)\]/g, ' ').replace(/\s+/g, ' ').trim();
  const tm = title.match(/^(.*?)\s*((?:to|or|\s)*)\s*(Spell|Cantrip|Focus|Ritual)\s+(\d+)$/i);
  if (!tm) return null;
  rec.name = rec.nameEn = tm[1].trim();
  rec.level = +tm[4];
  rec.kind = tm[3].toLowerCase();
  rec.actions = glyphs.join(' to ') || (h1[1].match(/\b(\d+) to (\d+) actions?\b/i) || [''])[0];
  const head = region.slice(h1.index + h1[0].length);
  const firstB = head.search(/<b>/i);
  rec.traits = [...head.slice(0, firstB < 0 ? head.length : firstB).matchAll(/<span class="trait[^"]*"[^>]*>([\s\S]*?)<\/span>/g)]
    .map(m => _sprText(m[1])).filter(Boolean);
  _sprPfBody(_sprLines(head.slice(firstB < 0 ? head.length : firstB)), rec);
  // The other version's page, "There is a Legacy version here" or "… Remastered version …", sits above the title.
  const above = src.slice(Math.max(0, at - 1500), at);
  const other = above.match(/There is an? (Legacy|Remastered?) version <a href="([^"]+)"/i);
  rec.aliases = other ? [spellLinkKey(other[2], url)].filter(Boolean) : [];
  rec.edition = /legacy-content-warning|Legacy Content/i.test(region) || (other && /^Remaster/i.test(other[1])) ? 'legacy' : 'remaster';
  return _sprPfFinish(rec);
}

// pf2.ru: the Russian block before the hidden English one; the name in the heading, the English one beside it, the
// kind and rank in its type tag.
function _sprPf2Ru(html, url) {
  const src = String(html || '');
  const h1 = src.match(/<h1 class="h1-header">([\s\S]*?)<\/h1>/);
  const type = h1 && _sprText((h1[1].match(/<span class="item-type">([\s\S]*?)<\/span>/) || [])[1]);
  const lv = type && type.match(/^(Заклинание|Фокус|Чары|Сосредоточение|Ритуал|Spell|Cantrip|Focus|Ritual)\s+(\d+)$/i);
  if (!lv) return null;
  const rec = _sprPfRecord();
  rec.name = _sprText(h1[1].replace(/<span class="(?:sr-only|item-type)"[\s\S]*?<\/span>/g, '').replace(/<span class="action-icon"[\s\S]*?<\/span>/g, ''));
  rec.nameEn = _sprText((h1[1].match(/<span class="sr-only"[^>]*>([\s\S]*?)<\/span>/) || [])[1]);
  rec.level = +lv[2];
  const k = lv[1].toLowerCase();
  rec.kind = /фокус|cantrip/.test(k) ? 'cantrip' : /сосредоточение|focus/.test(k) ? 'focus' : /ритуал|ritual/.test(k) ? 'ritual' : 'spell';
  const from = src.indexOf('class="item-output"', h1.index), to = src.indexOf('<div id="item-content-en"');
  if (from < 0) return null;
  const top = src.slice(h1.index, from);
  rec.traits = [...src.slice(src.indexOf('class="item-traits"', h1.index), from).matchAll(/<span class="item-trait[^"]*">([\s\S]*?)<\/span>/g)]
    .map(m => _sprText(m[1])).filter(t => t && !/^\d+$/.test(t));
  let body = src.slice(src.indexOf('>', from) + 1, to > from ? to : undefined);
  const icons = [...(top + body.slice(0, 600)).matchAll(/<span class="action-icon[^"]*">\s*([^<]*?)\s*<\/span>|aria-label="(Single Action|Two Actions|Three Actions|Reaction|Free Action)"/g)];
  rec.actions = icons.map(m => (m[2] ? _sprGlyph(m[2]) : SPR_RU_ICON[m[1].toLowerCase()])).filter(Boolean).join(' to ');
  body = body.replace(/<span class="action-icon[^"]*">[^<]*<\/span>/g, '').replace(/<span[^>]*aria-label="[^"]+"[^>]*>[^<]*<\/span>/g, '');
  _sprPfBody(_sprLines(body), rec);
  const box = src.match(/class="legacy-remaster-box">\s*<a[^>]*href="([^"]+)"/);
  rec.aliases = box ? [spellLinkKey(box[1], url)].filter(Boolean) : [];
  const here = (() => { try { return new URL(url).searchParams.get('legacy') === 'true'; } catch (_) { return false; } })();
  rec.edition = here || (box && !/legacy=true/.test(box[1])) ? 'legacy' : 'remaster';
  return _sprPfFinish(rec);
}

// The spell on a drawn page as a record without its uid or edit time, `url` its own link key; null for a page that
// holds none. ⚠ Pathfinder first: a pf2.ru or Archives of Nethys page has no D&D casting-time line, and a D&D
// card has no Pathfinder title, so the order only saves work.
function spellPageRead(html, url) {
  const src = String(html || '');
  const rec = (/class="h1-header"/.test(src) && _sprPf2Ru(src, url)) || _sprAon(src, url) || _sprDnd(src, url);
  if (!rec) return null;
  rec.url = spellLinkKey(url);
  rec.aliases = [...new Set((rec.aliases || []).filter(a => a && a !== rec.url))];
  return rec;
}

// Why a record did not read cleanly, or '' when it did.
function spellUnclean(rec) {
  if (!rec || !rec.name) return 'no name';
  if (!Number.isInteger(rec.level) || rec.level < 0 || rec.level > 10) return 'no level';
  if (rec.system === 'dnd' && !rec.castTime) return 'no casting time';
  if (!rec.text) return 'no description';
  const all = [rec.name, rec.text, rec.higher, rec.range, rec.duration].join('\n');
  if (/https?:|www\.|©|Комментарии|Comments\b/.test(all)) return 'page text inside it';
  return '';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { spellPageRead, spellUnclean, spellLinkKey, _sprLines, _sprLevel, _sprComponents, SPR_DND_FIELDS, SPR_DND_HIGHER,
    SPR_PF_FIELDS, _sprPfRecord, _sprPfFinish };
}
