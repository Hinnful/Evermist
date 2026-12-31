'use strict';
// views.js — the catalog's views, each drawn on demand into the main area: a section's tiles, one item's page, the
// role tables of the values, the motion, the review and the search results. CAT (catalog.js) holds what the source
// said at open: the items, the counts, the values and the rules of components.css.

const _ve = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const _vPlural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'место' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'места' : 'мест');
const _vSum = (places) => (places || []).reduce((a, p) => a + p.count, 0);
const catSlug = (k) => String(k).replace(/^--/, '').replace(/[^\w-]+/g, '-');

// ── Counts and places ──
// The count as a tertiary button that opens its places; nothing used reads so in yellow.
function catCountHtml(places, id) {
  const n = _vSum(places);
  CAT.places[id] = places || [];
  if (!n) return '<span class="cx-zero">не используется</span>';
  return uiButtonHtml({ kind: 'tertiary', dense: true, label: n + ' ' + _vPlural(n), chevron: true, attrs: { 'data-places': id } });
}
// The places by screen, most first; a place inside a component links to that component's page.
function catPlacesHtml(places) {
  const by = new Map();
  for (const p of places) {
    const k = p.atom ? 'i:' + p.atom : p.molecule ? 'i:' + p.molecule : catScreenOf(p.file) || 'Другое';
    by.set(k, (by.get(k) || 0) + p.count);
  }
  return [...by].sort((a, b) => b[1] - a[1]).map(([k, n]) => '<div class="pl">' + (k.startsWith('i:') ? uiButtonHtml({ kind: 'link', label: 'В компоненте «' + CAT.byKey[k.slice(2)].ru + '»',
    attrs: { 'data-go': '#i-' + catSlug(k.slice(2)) } }) : '<span>' + _ve(k) + '</span>') + '<span class="k">' + n + '</span></div>').join('');
}

// ── Drawings ──
// An item at rest, small: its own tile drawing, its first variant, or the molecule whole.
function catTileDraw(it) {
  if (CAT_TILES[it.key]) return CAT_TILES[it.key]();
  if (it.atom) return CAT_DRAW_ATOMS[it.key](Object.keys(it.atom.variants)[0], 'rest');
  return CAT_DRAW_MOLECULES[it.key]();
}
const _vTpl = new Map();
// One drawing parsed once, to ask which of the atom's rules it meets.
function _vParsed(html) {
  if (!_vTpl.has(html)) { const t = document.createElement('template'); t.innerHTML = html; _vTpl.set(html, t.content); }
  return _vTpl.get(html);
}
// A rule's selector as the frozen classes the drawings carry; pseudo-elements dropped, they match no element.
const _vFrozenSel = (s) => s.replace(/::?(?:before|after|placeholder|selection|marker|-webkit-[\w-]+)(?:\([^)]*\))?/g, '')
  .replace(/:hover/g, '.st-hover').replace(/:active/g, '.st-press').replace(/:focus-visible|:focus-within|:focus\b/g, '.st-focus');
const catStateOf = (s) => (/:active/.test(s) ? 'press' : /:hover/.test(s) ? 'hover' : /:focus/.test(s) ? 'focus' :
  /aria-disabled|:disabled|\.off\b/.test(s) ? 'off' : /\.on\b|aria-pressed="?true|aria-checked="?true|\.active\b/.test(s) ? 'on' : 'rest');
// The atom drawn in the variant whose markup meets the rule, in the state the rule names.
function catAtomFor(key, sel) {
  const draw = CAT_DRAW_ATOMS[key], vs = Object.keys(CAT_ATOMS[key].variants), want = catStateOf(sel), css = _vFrozenSel(sel);
  for (const s of [want, 'rest']) for (const v of vs) {
    const h = draw(v, s);
    if (h === null) continue;
    try { if (_vParsed(h).querySelector(css)) return h; } catch { break; }
  }
  for (const s of [want, 'rest']) { const h = draw(vs[0], s); if (h !== null) return h; }
  return '';
}
// A value at work: up to two components whose rules use it, else the screens that use it, in words.
function catTokenExample(t) {
  const out = [], seen = new Set();
  for (const r of CAT.rules) {
    if (out.length === 2) break;
    if (!r.vars.has(t) || !r.part) continue;
    const key = r.part.atom || r.part.molecule;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r.part.atom ? catAtomFor(key, r.sel) : CAT_TILES[key] ? CAT_TILES[key]() : CAT_DRAW_MOLECULES[key]());
  }
  if (out.length) return '<span class="exw">' + out.join('') + '</span>';
  const screens = [...new Set((CAT.use.tokens[t] || []).map((p) => catScreenOf(p.file)).filter(Boolean))];
  return '<span class="k">' + (screens.length ? 'На экране: ' + screens.slice(0, 3).join(', ') : 'Нигде не используется') + '</span>';
}
// The sample of a value: a swatch, a bar, a word in the style.
function catTokenSample(t, g) {
  if (g === 'shadow') return t === '--veil' ? '<span class="cx-sw" style="background:var(--veil)"></span>' : '<span class="cx-shadow" style="box-shadow:var(' + t + ')"></span>';
  if (g === 'space') return '<span class="cx-bar" style="width:var(' + t + ')"></span>';
  if (g === 'height') return '<span class="cx-h" style="height:var(' + t + ')"></span>';
  if (g === 'radius' || t === '--plate-radius') return '<span class="cx-rad" style="border-radius:var(' + t + ')"></span>';
  if (g === 'icon') return '<span class="cx-ic" style="--ic:var(' + t + ')">' + uiIcon('beast') + '</span>';
  if (g === 'line') return '<span class="cx-ic cx-big">' + uiIcon('map') + '</span>';
  if (g === 'picker') return '<span class="cx-sw" style="background:' + (t === '--hues' ? 'linear-gradient(to right, var(--hues))' : 'var(--shades), var(--b-solid)') + '"></span>';
  if (g === 'chev') return '<span class="ui-chev cx-chev"></span>';
  if (g === 'text') return '<span class="cx-txt" style="font:var(' + t + ')">' + (CAT_SAMPLES[t] || 'Гоблин') + '</span>';
  if (g === 'face') return '<span class="cx-txt" style="font:var(--t-section)">Аа Бб 123</span>';
  return catKind(t) === 'colour' ? '<span class="cx-sw" style="background:var(' + t + ')"></span>' : '';
}
// A sample word for each text style.
const CAT_SAMPLES = { '--t-rail': 'Музыка', '--t-meta': '12 комнат', '--t-meta-strong': '+5', '--t-sample': '-12 урон', '--t-control': 'Добавить карту',
  '--t-plain': 'Карта откроется на ТВ', '--t-strong': 'Гоблин-лучник', '--t-reading': 'Дверь заперта, ключ у стражника.', '--t-reading-strong': 'Мультиатака.',
  '--t-section': 'Комнаты', '--t-field-large': 'паук', '--t-wtitle': 'Корзина', '--t-heading': 'Действия', '--t-page': 'Вампир',
  '--t-number': '15' };
// A value in words: sizes and times as numbers, a font by its size and weight, never a code name.
function catValue(tok, v) {
  v = String(v || '').trim();
  if (/^--(?:chev|hues|shades)$/.test(tok)) return 'рисунок';
  if (/^--t-|font$/.test(tok) && tok !== '--t-face') {
    const m = v.match(/(italic\s+)?(\d+)\s+([\d.]+)px(?:\/([\d.]+(?:px)?))?/);
    return m ? m[3] + ' / ' + m[2] + (m[1] ? ', курсив' : '') + (m[4] ? ', строка ' + m[4].replace('px', '') : '') : v;
  }
  if (/family|face/.test(tok)) return 'системный';
  if (/var\(--/.test(v)) return 'как «' + ((CAT_TOKENS[v.match(/var\((--[\w-]+)/)[1]] || ['другое'])[0]) + '»';
  return v.replace(/cubic-bezier\(([^)]*)\)/, 'кривая $1').replace(/(\d)ms\b/g, '$1 мс').replace(/(\d)px\b/g, '$1');
}

// ── A section: its tiles ──
function catTileHtml(it) {
  return '<div class="tl" role="button" tabindex="0" data-go="#i-' + catSlug(it.key) + '"><div class="tl-ex">' + catTileDraw(it) + '</div><div class="tl-hd"><span class="nm">' + _ve(it.ru) +
    '</span><span class="cnt">' + (it.count ? it.count + ' ' + _vPlural(it.count) : it.places ? 'не используется' : '') + '</span></div><span class="tl-use">' + _ve(it.use) + '</span></div>';
}
function catSectionView(sec) {
  const [, title, note, keys] = sec;
  return '<div class="pg-hd"><span class="ui-wtitle">' + title + '</span><span class="ui-note">' + note + '</span></div><div class="tls">' + keys.map((k) => catTileHtml(CAT.byKey[k])).join('') + '</div>';
}

// ── How it behaves ──
// The live example (stage.html, a page of its own in a frame, so its keys and edges are not the catalog's) with its
// rules beside it (behaviour.js). The stage tells which rule it saw happen, and that rule takes its tick.
function catBehaviourHtml(it) {
  const { id, rules } = CAT_BEHAVIOUR[it.key];
  return '<div class="bh"><div class="bh-hd"><span class="ui-stitle">Как ведёт себя</span><span class="k bh-n">' + _vTried(0, rules.length) + '</span></div><div class="bh-cols"><div class="bh-stage"><iframe src="catalog/stage.html#' + id +
    '" title="Живой пример"></iframe></div><div class="bh-side">' + rules.map((r) => '<div class="rl" data-rule="' + id + '.' + r.id + '"><span class="mk">' + uiIcon('check', 14) + '</span><span class="do">' + _ve(r.do) +
    '</span><span class="so">' + _ve(r.see) + '</span></div>').join('') + '</div></div></div>';
}
const _vTried = (n, of) => 'Попробовано ' + n + ' из ' + of;
function catRuleSeen(e) {
  const frame = [...document.querySelectorAll('.bh-stage > iframe')].find((f) => f.contentWindow === e.source), bh = frame && frame.closest('.bh');
  const row = bh && e.data && bh.querySelector('[data-rule="' + CSS.escape(e.data.stage + '.' + e.data.rule) + '"]');
  if (!row) return;
  row.classList.add('done', 'now');
  clearTimeout(row._now);
  row._now = setTimeout(() => row.classList.remove('now'), 1200);
  bh.querySelector('.bh-n').textContent = _vTried(bh.querySelectorAll('.rl.done').length, bh.querySelectorAll('.rl').length);
}

// ── One item's page ──
// `samples` is a page read for a part it holds: its drawings with no list of its own words, its table only when `table` says.
// They are left out whole: board-check cannot place a hidden box.
function catItemView(it, all, samples, table) {
  const sec = CAT_SECTIONS.find((s) => s[0] === it.sec), id = 'i-' + catSlug(it.key);
  const vr = (pairs) => '<div class="vr">' + pairs.map(([h, n]) => '<div class="vr-i"><div class="cx-cell">' + h + '</div><span class="k">' + _ve(n) + '</span></div>').join('') + '</div>';
  const block = (title, html) => '<div class="ui-labelled"><span class="ui-sub">' + title + '</span>' + html + '</div>';
  let body = '';
  if (it.atom) {
    const draw = CAT_DRAW_ATOMS[it.key], vs = Object.entries(it.atom.variants), main = vs[0][0];
    body += block('Варианты', vr(vs.map(([v, n]) => [draw(v, 'rest'), n]).concat(it.mol ? [[CAT_DRAW_MOLECULES[it.key](), 'Целиком']] : [])));
    const states = CAT_STATES.map(([s, n]) => [draw(main, s), n]).filter(([h]) => h !== null);
    if (states.length > 1) body += block('Состояния', vr(states));
  } else body += block('Как выглядит', vr([[CAT_DRAW_MOLECULES[it.key](), 'Целиком']]));
  if (!samples) body += block('Из чего сделана', '<div class="pts">' + catPartsHtml(it) + '</div>');
  if (it.atom && (!samples || table)) {
    body += '<div class="el-acts">' + uiButtonHtml({ kind: 'tertiary', icon: 'table', label: 'Все сочетания', chevron: true, cls: all ? 'open' : '', attrs: { 'data-matrix': id } }) + '</div>' +
      '<div class="cx-mxs" data-mx="' + id + '"' + (all ? '' : ' hidden') + '>' + (all ? catMatrixHtml(it) : '') + '</div>';
  }
  return '<div class="el" data-item="' + _ve(it.key) + '"><div class="crumb">' + uiButtonHtml({ kind: 'link', label: sec[1], attrs: { 'data-go': '#s-' + sec[0] } }) +
    '<span class="crumb-sep">' + uiIcon('next', 12) + '</span><span class="k">' + _ve(it.ru) + '</span></div>' +
    // The still example gives its place to a live one, and stays with every view stacked, where board-check measures it.
    (CAT_BEHAVIOUR[it.key] ? catBehaviourHtml(it) : '') +
    (CAT_BEHAVIOUR[it.key] && !all ? '' : '<span class="ui-sub">Так это выглядит в приложении</span><div class="ex-row">' + CAT_EXAMPLES[it.key]() + '</div>') +
    '<div class="el-hd"><span class="nm">' + _ve(it.ru) + '</span>' + (it.places ? catCountHtml(it.places, id) : '') + '</div>' + (samples ? '' : '<div class="el-places"' + (all ? '' : ' hidden') + '>' + (all ? catPlacesHtml(it.places || []) : '') + '</div>') +
    '<div class="el-use">' + _ve(it.use[0].toUpperCase() + it.use.slice(1)) + '.</div>' + body + catNoteFormHtml(it) + '</div>';
}
// The values its drawings really wear (of two rules of components.css that set one property, the winner's), and those of
// its own rules no drawing meets, each a link to its row; a molecule's atoms, each a link to its page.
function catPartsHtml(it) {
  const draws = [catTileDraw(it)];
  if (it.atom) {
    const d = CAT_DRAW_ATOMS[it.key], main = Object.keys(it.atom.variants)[0];
    draws.push(...Object.keys(it.atom.variants).map((v) => d(v, 'rest')), ...CAT_STATES.map(([s]) => d(main, s)).filter((h) => h !== null));
  } else if (it.mol) draws.push(CAT_DRAW_MOLECULES[it.key]());
  const frag = _vParsed(draws.join(''));
  const met = (r) => { try { return [...frag.querySelectorAll(_vFrozenSel(r.sel) || '*:not(*)')]; } catch { return []; } };
  const own = CAT.rules.filter((r) => r.part && (r.part.atom === it.key || r.part.molecule === it.key));
  const hits = CAT.rules.map((r) => [r, met(r)]), won = _cuWinners(hits.filter(([, els]) => els.length));
  const toks = [...new Set(own.filter((r) => !hits.find(([h]) => h === r)[1].length).flatMap((r) => [...r.vars]).concat(won))].filter((t) => CAT_TOKENS[t]);
  const parts = toks.map((t) => '<span class="pt">' + (catKind(t) === 'colour' ? catTokenSample(t, CAT_TOKENS[t][2]) : '<span class="cx-dotk"></span>') +
    uiButtonHtml({ kind: 'link', label: CAT_TOKENS[t][0], attrs: { 'data-go': '#v-' + catSlug(t) } }) + '</span>');
  if (it.mol && !it.atom) {
    const found = new Set();
    for (const el of frag.querySelectorAll('[class]')) for (const a of _cuAtomsOf([...el.classList], CAT.marks.atomMarks.filter((m) => m.sel))) if (a !== it.key) found.add(a);
    for (const a of found) parts.push('<span class="pt"><span class="k">компонент</span>' + uiButtonHtml({ kind: 'link', label: CAT_ATOMS[a].ru, attrs: { 'data-go': '#i-' + catSlug(a) } }) + '</span>');
  }
  return parts.join('') || '<span class="k">Своих правил нет: собрана из других частей приложения</span>';
}
// Every variant in every state.
function catMatrixHtml(it) {
  const draw = CAT_DRAW_ATOMS[it.key];
  return '<table class="cx-mx"><thead><tr><th></th>' + CAT_STATES.map(([, n]) => '<th>' + n + '</th>').join('') + '</tr></thead><tbody>' +
    Object.entries(it.atom.variants).map(([v, vn]) => '<tr><td class="vn">' + _ve(vn) + '</td>' + CAT_STATES.map(([s]) => {
      const h = draw(v, s);
      return '<td>' + (h === null ? '<span class="cx-na">не бывает</span>' : '<div class="cx-cell">' + h + '</div>') + '</td>';
    }).join('') + '</tr>').join('') + '</tbody></table>';
}

// ── Values: tables by role ──
function catValueRow(t) {
  const [name, use, g] = CAT_TOKENS[t];
  return '<tr class="vrow" data-row="v-' + catSlug(t) + '" data-tok="' + t + '"><td class="sw-c' + (g === 'text' || g === 'face' ? ' wide' : '') + '">' + catTokenSample(t, g) + '</td><td class="nmc"><span class="nm-b">' + _ve(name) + '</span><span class="k">' +
    _ve(use) + '</span><span class="k val">' + _ve(catValue(t, CAT.val(t))) + '</span></td><td class="exc">' + catTokenExample(t) + '</td><td class="n">' + catCountHtml(CAT.use.tokens[t], 'v-' + catSlug(t)) +
    '</td><td class="ed-c">' + uiButtonHtml({ kind: 'tertiary', dense: true, icon: 'edit', label: 'Править', attrs: { 'data-edit': t } }) + '</td></tr>';
}
const _vTable = (title, rows) => '<div class="ui-labelled vt-blk"><span class="ui-sub">' + title + '</span><table class="tok vt"><tbody>' + rows + '</tbody></table></div>';
function catValuesView(id) {
  const [, title, groups] = CAT_GROUPS.find((g) => g[0] === id);
  let html = '<div class="pg-hd"><span class="ui-wtitle">' + title + '</span><span class="ui-note">' + CAT_BASE_NOTES[id] + '</span></div>';
  if (id === 'motion') html += catMotionHtml();
  for (const [g, gt] of groups) {
    const toks = Object.keys(CAT_TOKENS).filter((t) => CAT_TOKENS[t][2] === g);
    if (toks.length) html += _vTable(gt, toks.map(catValueRow).join(''));
  }
  if (id === 'icons') {
    html += _vTable('Все иконки: 12, 14, 16, 18', Object.entries(CAT_ICONS).map(([k, name]) => '<tr class="vrow" data-row="v-icon-' + k + '"><td class="sw-c icons"><span class="cx-icrow">' +
      [12, 14, 16, 18].map((n) => uiIcon(k, n)).join('') + '</span></td><td class="nmc"><span class="nm-b">' + _ve(name) + '</span></td><td class="exc"></td><td class="n">' + catCountHtml(CAT.use.icons[k], 'v-icon-' + k) +
      '</td><td class="ed-c"></td></tr>').join(''));
  }
  return html;
}
const CAT_BASE_NOTES = { colors: 'Каждый цвет с примером в деле: рядом видно, где он и с кем его можно спутать.', text: 'Стили текста: размер, толщина и где каждый стоит.',
  sizes: 'Отступы, высоты, скругления и размеры иконок.', icons: 'Каждая иконка на всех четырёх размерах.', motion: 'Как открывается и закрывается каждый вид поверхности.' };

// Motion: each kind with its times and a sample it plays, the curves drawn, the loops listed.
function catMotionHtml() {
  const cs = getComputedStyle(document.documentElement);
  const rows = Object.entries(CAT_MOTION).map(([k, [name, u]]) => {
    const toks = Object.keys(CAT_TOKENS).filter((t) => t === '--m-' + k || t.startsWith('--m-' + k + '-') && /-(in|out)$/.test(t));
    const times = toks.map((t) => (t.endsWith('-out') ? 'закрытие ' : t.endsWith('-in') ? 'открытие ' : '') + catValue(t, cs.getPropertyValue(t))).join(', ');
    const play = k === 'still' ? '' : '<span class="cx-play"><span class="cx-stage"><span class="cx-surface" data-kind="' + k + '">' + (k === 'list' ? '<span>1</span><span>2</span><span>3</span>' : 'Окно') + '</span></span>' +
      uiButtonHtml({ kind: 'tertiary', dense: true, icon: 'reset', label: 'Повторить', attrs: { 'data-play': k } }) + '</span>';
    return '<tr class="vrow" data-row="v-kind-' + k + '"><td class="sw-c"></td><td class="nmc"><span class="nm-b">' + name + '</span><span class="k">' + u + '</span><span class="k val">' + (times || 'не движется') +
      '</span></td><td class="exc">' + play + '</td><td class="n">' + (toks.length ? catCountHtml([].concat(...toks.map((t) => CAT.use.tokens[t] || [])), 'v-kind-' + k) : '') + '</td><td class="ed-c"></td></tr>';
  }).join('');
  const curve = (v) => {
    const p = (v.match(/cubic-bezier\(([^)]*)\)/) || [0, '0,0,1,1'])[1].split(',').map(parseFloat);
    return '<svg class="cx-curve" viewBox="-4 -4 108 108"><path d="M0 100 L100 0" class="lin"/><path d="M0 100 C' + p[0] * 100 + ' ' + (100 - p[1] * 100) + ' ' + p[2] * 100 + ' ' + (100 - p[3] * 100) + ' 100 0"/></svg>';
  };
  return _vTable('Виды движения', rows) + '<div class="ui-labelled"><span class="ui-sub">Кривые нарисованы</span><div class="cx-curves">' + ['--m-enter', '--m-move'].map((t) => '<div class="cx-cv">' +
    curve(cs.getPropertyValue(t)) + '<span>' + CAT_TOKENS[t][0] + '</span></div>').join('') + '<div class="cx-cv">' + curve('') + '<span>' + CAT_OPACITY[0] + ': ' + CAT_OPACITY[1] + '</span></div></div></div>' +
    '<div class="ui-labelled"><span class="ui-sub">Повторяются, пока идёт дело</span><div class="cx-loops">' + Object.values(CAT_LOOPS).map((n) => '<span>' + n + '</span>').join('') +
    '<span>Рамка режима: облака и звёзды</span></div></div>';
}

// ── Search: tiles and value rows ──
function catResultsView(q) {
  const hit = (s) => String(s || '').toLowerCase().includes(q);
  const items = CAT.items.filter((it) => hit(it.ru) || hit(it.use) || (it.atom && Object.values(it.atom.variants).some(hit)));
  const toks = Object.keys(CAT_TOKENS).filter((t) => hit(CAT_TOKENS[t][0]) || hit(CAT_TOKENS[t][1]));
  const icons = Object.entries(CAT_ICONS).filter(([, n]) => hit(n));
  let html = '<div class="pg-hd"><span class="ui-wtitle">Найдено: ' + (items.length + toks.length + icons.length) + '</span><span class="ui-note">По имени и по тому, для чего это.</span></div>';
  if (items.length) html += '<div class="tls">' + items.map(catTileHtml).join('') + '</div>';
  if (toks.length) html += _vTable('Значения', toks.map(catValueRow).join(''));
  if (icons.length) html += _vTable('Иконки', icons.map(([k, n]) => '<tr class="vrow"><td class="sw-c icons"><span class="cx-icrow">' + uiIcon(k, 16) + '</span></td><td class="nmc">' +
    uiButtonHtml({ kind: 'link', label: n, attrs: { 'data-go': '#v-icon-' + k } }) + '</td><td class="exc"></td><td class="n">' + catCountHtml(CAT.use.icons[k], 'v-icon-' + k) + '</td><td class="ed-c"></td></tr>').join(''));
  return html;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { catValue, catStateOf };
