'use strict';
// richText.js — a text drawn with its marks (entryMarks.js, pure, holds their stored form): counters, action glyphs, links at a
// name's first mention, bold and italic, lists, tables, sidebars. Reading and typing (rich.js) draw one shape. `rc` is what the
// texts of one page share: { idx, seen: the names it links and the ones met so far, rules, ruled, spent: whose crystals show, n, ci }.

// `system` and `edition` of the page a link stands on pick a spell's version; kitLinkOf reads both back with it.
const _rtSpell = (name, en) => ({ 'data-spell': name, 'data-spell-en': en || null });
function kitLinkOf(el) {
  const d = el.dataset, page = el.closest('[data-gs]');
  const on = { system: page ? page.dataset.gs : 'dnd', edition: page ? page.dataset.ed || '' : '' };
  if (d.spell) return { kind: 'spell', name: d.spell, en: d.spellEn || '', ...on };
  return d.rule || d.art ? { kind: 'article', id: d.rule || d.art, ...on } : { kind: 'monster', id: d.mon || '', ...on };
}

// A first mention's link, which goes on into the counter right after a spell's (`cells`), as a caster's row shows it. In edit `tok` is
// the «@» mention it stands for, written back as that token.
function _rtLink(item, shown, cells, ed, tok) {
  // The words as the text has them, which edit writes back.
  const atom = Object.assign({ contenteditable: ed ? 'false' : null, 'data-said': ed ? shown : null }, tok ? { 'data-mk': tok.kind, 'data-mid': tok.id, 'data-mnm': item.name } : {});
  const to = item.kind === 'spell' ? _rtSpell(item.name) : item.kind === 'article' ? { 'data-art': item.id } : { 'data-mon': item.id || '', 'data-kind': 'monster' };
  const link = { kind: item.gone && 'miss', html: _uiEsc(uiCapital(shown)) };
  return uiMentionHtml(cells ? { ...link, attrs: to, tail: cells, whole: { cls: 'em-mn', attrs: atom } } : { ...link, cls: 'em-mn', attrs: { ...atom, ...to } });
}

// A rule's name as a link, a condition's value in it. In edit such a value is an atom whose bar changes the number
// (richTyping.js), kept as the words it was read from.
function _rtRule(s, m, ed) {
  const name = m.value ? s.slice(m.start, m.name) : s.slice(m.start, m.end), atom = ed && { contenteditable: 'false', 'data-nm': name, 'data-gap': m.gap, 'data-n': m.value };
  return uiMentionHtml({ cls: atom ? 'em-cv em-ctr' : '', attrs: { 'data-rule': m.uid, ...atom },
    html: _uiEsc(uiCapital(name)) + (m.value ? ` <span class="v">${_uiEsc(m.value)}</span>` : '') + (atom ? _rtStepsHtml() : '') });
}

// A run's words with the rules they name; `say` draws the words between. Edit links only a value: its words are typed in.
function _rtRules(s, rc, ed, say) {
  if (!rc || !rc.rules) return say(s);
  let h = '', at = 0;
  for (const m of rtFind(s, rc.rules, ed ? new Set() : rc.ruled)) {
    if (ed && !m.value) continue;
    h += say(s.slice(at, m.start)) + _rtRule(s, m, ed);
    at = m.end;
  }
  return h + say(s.slice(at));
}

// What is reached for in a text: its dice and to-hits.
const _rtDice = h => h.replace(/(\d+\s*[dк]\s*\d+(\s*[+\-−]\s*\d+)?)/g, '<span class="hi">$1</span>')
  .replace(/([+\-−]\d+)(?=\s(to hit|к попаданию))/g, '<span class="hi">$1</span>');

const rtGlyph = (g, ed) => `<span class="em-g"${ed ? ` contenteditable="false" data-g="${g}"` : ''}>${uiAction(g)}</span>`;
const _rtStyled = (r, h) => { const i = r.i && h ? `<i>${h}</i>` : h; return r.b && h ? `<b>${i}</b>` : i; };

// A key's crystals: how many, and how many of them are out. uiGemsHtml's option.
const _rtGems = (key, n, spent) => ({ n, spent: emSpent(spent, key, n), cls: 'sp-pp', attrs: { 'data-sk': key, 'data-sn': n } });
const rtCells = (key, n, spent) => uiGemsHtml(_rtGems(key, n, spent));

// A counter while it is typed: the pill it has in reading, and the bar under its crystals from their left edge, so a count that
// changes never moves it. After a spell's link (`bare`) it is that link's tail, as in reading.
function _rtStepsHtml() {
  const b = (icon, d, title) => uiButtonHtml({ kind: 'icon', dense: true, icon, title: _kt(title), attrs: { 'data-d': d, tabindex: -1 } });
  return uiToolsHtml({ tag: 'span', kind: 'over dense', cls: 'em-pm', html: b('dash', -1, 'One fewer') + b('plus', 1, 'One more') });
}
function _rtCounterHtml(n, bare) {
  const bar = _rtStepsHtml(), attrs = { contenteditable: 'false', 'data-n': n };
  return bare ? `<span class="em-ctr"${_uiAttrs(attrs)}>${rtCells('', n, null)}${bar}</span>` : uiCtlHtml({ cls: 'em-ctr', attrs, gems: _rtGems('', n, null), end: bar });
}

// One line's runs. Reading, `rc.n` keys the counters; editing (`ed`), every mark is an atom the caret steps over and the
// text stays raw, so what is reached for (dice, or the words `bold` finds) is lit only when reading.
function rtRuns(runs, rc, ed, bold) {
  const parts = [], lit = bold ? h => h.replace(bold, '$1<b>$2</b>') : _rtDice;
  for (const r of runs) {
    if (r.k === 'ctr') { parts.push({ ctr: r.n }); continue; }
    if (r.k === 'glyph') { parts.push({ h: rtGlyph(r.g, ed) }); continue; }
    if (r.k === 'mn') { const it = _kitAsk.links.point(r); if (rc) emSee(rc.seen, it.name); parts.push({ link: it, shown: it.name, tok: r }); continue; }
    let at = 0;
    for (const m of rc ? emMentions(r.s, rc.idx, rc.seen) : []) {
      parts.push({ ...r, s: r.s.slice(at, m.start) }, { link: m.item, shown: r.s.slice(m.start, m.end) });
      at = m.end;
    }
    parts.push({ ...r, s: r.s.slice(at) });
  }
  let h = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.s !== undefined) { h += _rtStyled(p, _rtRules(p.s, rc, ed, s => (ed ? _uiEsc(s) : lit(_uiEsc(s))))); continue; }
    if (p.h) { h += p.h; continue; }
    if (p.ctr) { h += ed ? _rtCounterHtml(p.ctr) : uiCtlHtml({ what: rc.n, gems: _rtGems(emCounterKey(rc.n, rc.ci++), p.ctr, rc.spent) }); continue; }
    const gap = parts[i + 1], next = gap && gap.s !== undefined && !gap.s.trim() ? parts[i + 2] : gap;
    // A counter right after a spell is its link's tail, editing too; the stored gap between them comes back on save.
    const inside = p.link.kind === 'spell' && next && next.ctr;
    const cells = !inside ? '' : ed ? _rtCounterHtml(next.ctr, true) : rtCells(emCounterKey(rc.n, rc.ci++), next.ctr, rc.spent);
    let link = _rtLink(p.link, p.shown, cells, ed, ed && p.tok);
    if (inside && ed) link = link.replace('<span ', `<span data-gap="${next === gap ? '' : _uiEsc(gap.s)}" `);
    h += link;
    if (inside) i = parts.indexOf(next);
  }
  return h;
}

// A sidebar's and a reading's mark over their words.
const _RT_BOX = { side: ['boxed', 'Sidebar'], read: ['volume', 'Read to the players'] };
const _rtBox = (k, lines) => `<span class="em-bk"><span class="em-box ${k}">${uiNoteHtml({ cls: 'em-lb', attrs: { contenteditable: 'false' }, html: uiIcon(_RT_BOX[k][0], 12) + `<span>${_kt(_RT_BOX[k][1])}</span>` })}${
  lines.map(h => `<span class="em-bl">${h}</span>`).join('')}</span></span>`;

// A table: a row of one cell in a wider one names the rows under it, and a column of numbers stands centred.
const _RT_NUM = /^(?:[+\-−–—]?\d[\d\s–\-—+кd%.,/]*|—|–|-)?$/;
function _rtTable(rows, cell) {
  const n = Math.max(...rows.map(r => r.length)), body = rows.slice(1).filter(r => r.length === n), text = r => emWords(r).trim();
  const num = [...Array(n).keys()].map(i => body.length > 0 && body.some(r => text(r[i])) && body.every(r => _RT_NUM.test(text(r[i]))));
  return `<span class="em-bk"><span class="em-tb">${rows.map(r => `<span class="em-tr${n > 1 && r.length === 1 ? ' g' : ''}">${
    r.map((c, i) => `<span class="em-td${num[i] && r.length > 1 ? ' num' : ''}">${cell(c)}</span>`).join('')}</span>`).join('')}</span></span>`;
}

// An entry's blocks inside one paragraph: a list, a table, a sidebar and the like are block spans in it, so no parser splits
// the paragraph round them. Editing, an empty item, cell or last line holds a <br> for the caret.
function rtBlocks(blocks, rc, ed, bold) {
  const line = runs => rtRuns(runs, rc, ed, bold), hold = h => h || (ed ? '<br>' : '');
  return blocks.map((b, i) => {
    if (b.k === 'p') { const h = b.lines.map(line).join(ed ? '\n' : '<br>'); return i ? hold(h) : h; }
    if (b.k === 'list') return `<span class="em-bk em-ul">${b.items.map(it => `<span class="em-li">${hold(line(it))}</span>`).join('')}</span>`;
    if (b.k === 'sub') return b.lines.map(l => `<span class="em-bk em-sub">${hold(line(l))}</span>`).join('');
    if (b.k !== 'table') return _rtBox(b.k, b.lines.map(l => hold(line(l))));
    return _rtTable(b.rows, c => hold(line(c)));
  }).join('');
}

// An entry's text as it is read; `n` is the entry's name, which keys its counters.
function _rtRead(text, rc, n, bold) { return rtBlocks(emParse(text), rc ? Object.assign(rc, { n: n || '', ci: 0 }) : null, false, bold); }
