'use strict';
// readingPage.js — the parts of a page that is read and typed on (a creature, a hazard, a spell, an article), of the kit
// (kit.js): the page, its cards, lines, sections, entries, a caster's rows, and the notes under it. kit/page.css lays them.

const _kd = (cls, x, attrs) => `<div class="${cls}"${_uiAttrs(attrs)}>${_kh(x)}</div>`;

Object.assign(kit, {
  // The page: `system` and `edition` pick what its links open; editing: each value on it is typed.
  page: (o, body) => _kn(uiPageHtml({ cls: 'bp-read' + (o.system === GS_PF2 ? ' pf2' : '') + (o.editing ? ' bp-ed' : ''),
    attrs: { 'data-no-i18n': true, 'data-gs': o.system, 'data-ed': o.edition || null }, html: _kh(body) })),
  // Its head and what lies under it, for a page with a head of its own; `strip`: a bar of words and a button between them.
  sheet: o => _kn(_kh(o.head) + (o.strip ? uiBarHtml({ kind: ['head', 'strip'], cls: 'bc-strip', html: _kh(o.strip) }) : '') + _kd('bs-page-body', o.page)),
  strip: (words, button) => _kn(`<span class="t" data-no-i18n>${_kh(words)}</span>` + _kh(button)),
  // `shut`: the button that closes the page, past a line.
  head: o => _kn(uiPageHeadHtml({ name: _kh(o.name), sub: o.sub && _kh(o.sub), end: _kh(o.restore) + _kd('bs-tools', o.tools), shut: _kh(o.shut) })),
  editHead: (r, act) => _kn(kitEditHeadHtml(r, _kitAct({ act }))),
  restore: act => _kn(kitRestoreHtml(_kitAct({ act }))),

  // What it is, in a dim line under the head: `lead` stands apart in the main colour.
  meta: (x, lead) => _kn(lead === undefined ? _kd('mt', x) : _kd('mt pfe-meta', _kn(`<span class="pfe-lv n">${_kh(lead)}</span>${_kh(x)}`))),
  tags: list => _kn(_kd('pf-tags', _kitTags(list))),

  // Cards in rows, a row shared equally by what stands in it; null keeps a place empty. A card: a label over a `value`, a
  // `note` under it. kind: 'line' a value of a few words, 'words' one that runs on, 'cell' centred with a `foot` (`strong`).
  // slot: the value's name for kit.redraw, the foot's with '.foot' after it.
  cards(rows) {
    const card = (c, n) => (c ? uiStatHtml({ kind: c.kind, cls: 's' + 6 / n, label: c.label, value: _kh(c.value) || uiIcon('dash', 16), note: c.note === undefined ? undefined : _kh(c.note),
      foot: c.foot && _kh(c.foot), footOn: c.strong, valueAttrs: c.slot && { 'data-slot': c.slot }, footAttrs: c.slot && { 'data-slot': c.slot + '.foot' } }) : `<div class="s${6 / n}"></div>`);
    return _kn(_kd('pg-cards', _kn(rows.map(r => r.map(c => card(c, r.length)).join('')).join(''))));
  },
  // A number whose sign hangs left of its digits, so a column of them centres on the digits.
  signed(v) {
    const m = String(v).match(/^([+\-−])(.*)$/);
    return m ? _kn(`<span class="pg-num"><span class="sg">${m[1] === '-' ? '−' : m[1]}</span>${_uiEsc(m[2])}</span>`) : _kn(_uiEsc(v));
  },

  // Lines that read as one list; `add`: the button that adds one, `slot` its name for kit.redraw. A line with nothing to
  // say is left out.
  lines: (list, o = {}) => _kn(_kd('bp-lines', kit.linesIn(list, o.add), { 'data-slot': o.slot })),
  linesIn: (list, add) => (add === undefined ? list : [list.some(Boolean) && _kn(_kd('bp-kvs', list)), add]),
  line(label, x) { const html = _kh(x); return html ? _kn(uiKvHtml({ label, html })) : null; },

  // A section under a heading that folds it. `counter`: after the heading's last word; remove: { act, at }, its × while editing;
  // sec: its name for the entry editor.
  section(o, body) {
    const shut = _kitShut.has(o.key), end = o.remove ? _kitX('bp-sx', 'Remove section', o.remove) : '';
    return _kn(`<div${_uiAttrs({ class: 'bp-sec' + (shut ? ' shut' : ''), 'data-fold': o.key, 'data-sec': o.sec })}>${uiHeadingHtml({ fold: !shut, label: _kt(o.title), by: _kh(o.counter), count: o.count, end })}${_kd('bp-sec-b', body)}</div>`);
  },
  group: (sec, body) => _kn(_kd('bp-sec', _kn(_kd('bp-sec-b', body)), { 'data-sec': sec })),
  para: x => _kn(`<p>${_kh(x)}</p>`),
  // A text of several paragraphs.
  paras: s => String(s || '').split(/\n{2,}/).filter(Boolean).map(kit.para),
  // Words with their dice lit; `rc`: the rules they name are links.
  dice: s => _kn(_rtDice(_uiEsc(s)).replace(/\n/g, '<br>')),
  linked: (s, rc) => _kn(s ? _rtRules(s, rc, false, _uiEsc) : ''),

  // An entry's text read, with its marks. o: { name, counter (after the name, in its dot's place), key (the name its crystals go by), bold }.
  entry: (text, rc, o = {}) => _kn(`<p>${o.name ? `<span class="n">${_uiEsc(o.name)}${o.counter ? '' : '.'}</span> ` : ''}${o.counter ? _kh(o.counter) + ' ' : ''}${_rtRead(text, rc, o.key || o.name, o.bold)}</p>`),
  heading: x => _kn(uiHeadingHtml({ cls: 'em-hd', label: x })),
  // An entry while it is edited: its handle, what it holds, its ×, which tells `delEntry` its path. `block`: more than a paragraph.
  editEntry(path, x, block) {
    const tag = block ? 'div' : 'p', in_ = block ? _kh(x) : `<span>${_kh(x)}</span>`;
    return _kn(`<${tag} class="bp-ent" data-ent="${_uiEsc(path)}">${_richGripHtml()}${in_}<span class="bp-xc">${_kitX('bp-x', 'Remove', { act: 'delEntry', at: path })}</span></${tag}>`);
  },
  editHeading: (path, value, ph) => _kn(uiHeadingHtml({ cls: 'bp-ent em-hd', attrs: { 'data-ent': path }, before: _richGripHtml(),
    html: _kh(kit.field(path + '.n', value, ph)), end: _kitX('bp-x', 'Remove', { act: 'delEntry', at: path }) })),
  editName: (name, text) => _kn(`<span class="n">${_kh(name)}</span><span class="n bp-dot">.</span> ${_kh(text)}`),

  // An action: its cost's glyph and name, its bonuses, its tags, then its text. The cost is a word like "2", "1-3", "reaction".
  action: (o, text) => _kn(_kd('pf-ab', [_kn(_kd('pf-ah', [_kn(`<span class="n">${o.cost ? `<span class="pf-g">${_kitGlyphs(o.cost)}</span>` : ''}${_kh(o.name)}</span>`), o.hits, _kitTags(o.tags || [])])), text])),
  // The same typed: the glyph opens the menu of costs (`act`, told `at`), dim under the pointer when there is none.
  editAction: (o, text) => _kn(_kd('pf-ab', [_kn(_kd('pf-ah', [_kn(`<span class="n">${uiButtonHtml({ kind: 'tertiary', dense: true, cls: 'inline pf-g pfe-cost' + (o.cost ? '' : ' none'), title: _kt('Actions'),
    icon: _kitGlyphs(o.cost || '1'), attrs: { ..._kitAct(o) } })}${_kh(o.name)}</span>`), o.hits, o.tags])), text])),
  glyphs: cost => _kn(`<span>${_kitGlyphs(cost)}</span>`),
  menuGlyphs: cost => _kn(`<span class="pfe-mg">${cost ? _kitGlyphs(cost) : ''}</span>`),
  // A strike's bonuses, the first in full strength; `slot` names the ones after it.
  hits: (first, rest, slot) => _kn(`<span class="pf-map">${_kh(first)}<span${_uiAttrs({ 'data-slot': slot })}>${_kh(kit.moreHits(rest))}</span></span>`),
  moreHits: rest => rest.map(v => _kn(`<span class="mt">/</span><span>${_uiEsc(v)}</span>`)),

  // What is counted: its words (`label`) and crystals, gems: { key, n, spent }. `what`: what it counts, for its tooltip.
  counter: o => _kn(uiCtlHtml({ cls: 'ctr', what: o.what, label: o.label, gems: _rtGems(o.gems.key, o.gems.n, o.gems.spent) })),
  // A spell in a caster's list: a link going on into its own crystals, a note after it.
  spell: o => _kn(`<span class="sp-ln">${uiMentionHtml({ attrs: _rtSpell(o.name, o.en), html: _uiEsc(uiCapital(o.name)), tail: o.gems && rtCells(o.gems.key, o.gems.n, o.gems.spent) })}${
    o.note ? ` <span class="mt">${_uiEsc(o.note)}</span>` : ''}</span>`),
  // A way of casting as it is read: its `name` and what it says (`lead`), the counters its spells share (`stocks`, `word` over them), which stay
  // in sight while the lists under them scroll, its `lists`, each [label, spells], and what follows them (`tail`).
  casting(o) {
    const list = (label, things) => _kn(_kd('sp-list', [label && _kn(_kd('sp-lb', label)), _kn(_kd('sp-grp', things))]));
    return _kn(_kd('sp-cast', [_kn(_kd('sp-head', [_kn(_kd('sp-name', o.name)), o.lead && kit.para(o.lead)])), o.stocks.length > 0 && _kn(_kd('sp-stock', list(o.word, o.stocks))),
      _kn(_kd('sp-lists', [o.lists.map(([label, spells]) => list(label, spells)), o.tail && kit.para(o.tail)]))]));
  },
  // The same typed, a row a rank: { name, notes, rows: [[label, what stands in it]] }; no row with a label, no label column.
  ranks(o) {
    const bare = o.rows.every(([k]) => !_kh(k)), cell = ([k, v]) => [bare ? '' : _kn(`<div class="pfE-k k"><span>${_kh(k)}</span></div>`), _kn(_kd('pfE-v', v))];
    return _kn(_kd('pfE', [_kn(_kd('pfE-t', [kit.strong(o.name), o.notes.filter(Boolean).map(n => _kn(`<span class="m mt small">${_kh(n)}</span>`))])), _kn(_kd('pfE-g' + (bare ? ' bare' : ''), o.rows.map(cell)))]));
  },

  // The DM's notes and where the notes mention what the page shows: { ph }.
  notes: ph => [kit.section({ key: 'notes', title: 'Your notes' }, _kn(uiTextHtml({ ph: _kt(ph), cls: 'bp-notes', attrs: { 'data-notes': true } }))),
    kit.section({ key: 'appears', title: 'Appears in', count: '' }, _kn(_kd('bp-ap', '', { 'data-appears': '' })))],
});

const _kitTags = list => list.filter(Boolean).map(s => _kn(uiThingHtml({ kind: 'text', inner: `<span class="tx">${_uiEsc(s)}</span>` })));
const _kitGlyphs = cost => String(cost).split('-').map(uiAction).join('<span class="mt small">–</span>');
const _kitX = (cls, title, o) => uiButtonHtml({ kind: 'icon', cls, icon: 'x', title: _kt(title), attrs: { tabindex: -1, ..._kitAct(o) } });

// ── The head ──
// Editing, its strip says how to edit, and the name and the source in it are values too.
const kitEditHeadHtml = (r, attrs) => uiPageHeadHtml({ editing: { word: _kt('Editing'), hint: _kt('Click a value to change it') }, name: _kh(kit.field('name', r.name, 'Name')),
  sub: _kh(kit.field('source', r.source, 'no source')), end: uiButtonHtml({ kind: 'primary', icon: 'check', label: 'Done', attrs }) });
const kitRestoreHtml = attrs => uiButtonHtml({ cls: 'rs', icon: 'reset', label: _kt('Restore all'), noI18n: true, attrs });

// "Restore all" follows the page: the grey plate while a crystal is spent, resting and saying why while none is, and
// gone from a page with no crystal at all. ⚠ aria-disabled, not disabled, so its tooltip shows.
function kitRestoreSync(page) {
  const btn = page.querySelector('.bs-page-head .rs');
  if (!btn) return;
  if (!page.querySelector('.bs-page-body .sp-pp')) { btn.remove(); return; }
  const spent = !!page.querySelector('.bs-page-body .sp-pp > i.off');
  btn.setAttribute('aria-disabled', String(!spent));
  btn.classList.toggle('tertiary', !spent);
  btn.title = _kt(spent ? 'Restore all' : 'All crystals are full');
}

// Its words go only when the name would otherwise take a second line, or, a word too long to wrap, run under the buttons.
function kitFitHead(page) {
  const btn = page.querySelector('.bs-page-head .rs'), h2 = page.querySelector('.bs-page-head h2');
  if (!btn || !h2) return;
  btn.classList.remove('icon-only');
  const r = document.createRange();
  r.selectNodeContents(h2);
  const wraps = new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1;
  if (wraps || h2.scrollWidth > h2.clientWidth + 0.5) btn.classList.add('icon-only');
}

// A page's name and strip as they are now, its body left alone.
kit.headSync = (place, name, strip) => {
  const root = _kitEl(place);
  const h = !root.querySelector('.bp-ed') && root.querySelector('.bs-page-head h2');
  if (h) h.textContent = name;
  root.querySelector('.bc-strip').innerHTML = _kh(strip);
  kitFitHead(root);
};

// A section renamed where it stands, and what its empty entries say.
kit.sectionTitle = (place, key, title, ph) => {
  const sec = _kitEl(place).querySelector(`[data-fold="${key}"]`);
  if (!sec) return;
  sec.querySelector('.ui-heading > .nm').textContent = title;
  sec.querySelectorAll('[data-em]').forEach(f => { f.dataset.ph = _kt(ph); });
};

// The links to a spell in a place: how many there are, and each worn dashed where known(what it links to) is false.
kit.spellLinks = place => _kitEl(place).querySelectorAll('[data-spell]').length;
kit.spellLinksMark = (place, known) => { for (const el of _kitEl(place).querySelectorAll('[data-spell]')) el.classList.toggle('miss', !known(kitLinkOf(el))); };

// ── The notes under it ──
// The field is a note (note.js), filled from the stored text after the page is drawn. o: { about: the thing it is a note of, notes }, and
// where the notes name it: rows() of kit.namedIn, reading(), stamp() new whenever the rows may be, open(i) a row pressed.
const _kitPages = new Map();   // the box of each page's «Appears in», what it lists

kit.mountNotes = (place, o) => {
  const root = _kitEl(place), f = root.querySelector('[data-notes]');
  if (!f) return;
  _noteInit(f);
  f.dataset.about = o.about;
  f.value = o.notes || '';
  _kitPages.set(root, o);
  kit.namedAgain();
};

// Every open page's «Appears in», rebuilt only when what it lists may have changed.
kit.namedAgain = () => {
  for (const [root, o] of _kitPages) {
    const box = root.querySelector('[data-appears]'), stamp = o.about + '|' + o.stamp();
    if (!box || box.dataset.stamp === stamp) continue;
    box.dataset.stamp = stamp;
    const rows = o.rows();
    box.closest('.bp-sec').querySelector('.ui-heading > .mt').textContent = String(rows.length);
    box.innerHTML = _kh(_namedRows(rows, o.reading(), '_named'));
  }
};
