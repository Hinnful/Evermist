'use strict';
// articlePage.js — an article's page in the reference, and the text of an article and of a spell, read and edited block by
// block with a creature's own editor (combat/entryEditor.js, entryDrag.js). The text is one string on the record; while it
// is edited its blocks stand in `secs`, as a creature's entries do, and every change writes the string again.

// The record's fields that are such texts.
const ARP_TEXTS = ['text', 'higher'];

// What the editor works on while `r` is edited: `ref` tells it from a creature.
const refBlock = r => ({ ref: true, id: '', name: r.name, system: r.system, rec: r, secs: Object.fromEntries(ARP_TEXTS.map(k => [k, emEntries(r[k])])) });

// A block changed: the record's text is written from its blocks.
function refBlockWrite(b) {
  for (const k of ARP_TEXTS) if (b.secs[k].length || b.rec[k]) b.rec[k] = emFromEntries(b.secs[k]);
}

const _arpRc = b => ({ idx: _bpMentionIdx(b), seen: new Set(), spent: null, n: '', ci: 0, ...ruleRc(b.rec || b) });

// A text in reading: each block a paragraph, a sub-heading the page's own heading. `rc` links a name's first mention.
function _arpRead(text, rc) {
  return emEntries(text).map(e => (e.h ? uiHeadingHtml({ cls: 'em-hd', label: e.n })
    : `<p>${bpBlocksHtml(emParse(e.t), runs => _bpRunsHtml(runs, rc, false), false)}</p>`)).join('');
}

function _arpBlock(e, i, sec, ph, rc) {
  const p = `secs.${sec}.${i}`, x = bpXHtml({ 'data-delentry': i });
  return e.h ? bpHeadEd(p, e, x, 'Sub-heading')
    : `<p class="bp-ent" data-ent="${p}">${emGripHtml()}<span>${emEdHtml(p + '.t', e.t, ph, rc)}</span>${bpXCell(x)}</p>`;
}

// A text of the page: `b` is refBlock's while it is edited, null in reading.
function refTextHtml(r, sec, b, ph) {
  if (!b) return _arpRead(r[sec], _arpRc(r));
  const rc = _arpRc(b);
  return b.secs[sec].map((e, i) => _arpBlock(e, i, sec, ph, rc)).join('') + bpAddHtml({ 'data-addentry': '' }, 'Add text');
}

function refArticleHtml(r, b) {
  const ed = !!b, level = r.level == null ? '' : r.level;
  const meta = ed ? `${_cbEd('kind', r.kind, 'What it is')}, ${t('Level')} ${_cbEd('level', level, '—')}`
    : _uiEsc([r.nameEn, r.kind, level === '' ? '' : t('Level {n}', { n: level })].filter(Boolean).join(', '));
  const line = (label, k) => `<div class="mt">${t(label)} ${_cbEd(k, r[k], '—')}</div>`;
  const en = ed ? line('English name', 'nameEn') + line('Also known in a text as', 'also') : '';
  return `<div class="mt">${meta}</div>${en}<div class="bp-sec" data-sec="text"><div class="bp-sec-b">${refTextHtml(r, 'text', b, 'Text, or «/» for the menu')}</div></div>`;
}

// A name in the text pressed in reading: a spell's page in this window, a creature's in the Bestiary, an article's here. True when it was one.
function refPillClick(e, system) {
  if (ruleClick(e)) return true;
  const at = k => e.target.closest(`[data-${k}]`), mon = at('mon'), spell = at('spell'), art = at('art');
  if (art) spellBookOpenOn(art.dataset.art);
  if (mon && mon.dataset.mon) bestiaryOpenOn(mon.dataset.mon);
  if (spell) spellBookOpenNamed(spell.dataset, system);
  return !!(mon || spell || art);
}

// The page's typing beyond its plain values (spellPage.js spgWire): its blocks added and taken away, and the editor. `ed`:
// { block() refBlock's or null, edited(), save(), redraw() }.
function refTextWire(page, ed) {
  page.addEventListener('click', e => {
    const b = ed.block(), sec = b && e.target.closest('[data-sec]'), list = sec && b.secs[sec.dataset.sec];
    if (!list) return;
    const del = e.target.closest('[data-delentry]'), add = e.target.closest('[data-addentry]');
    if (!del && !add) return;
    if (del) list.splice(+del.dataset.delentry, 1); else list.push({ n: '', t: '' });
    emSaved(ed);
    ed.redraw();
    const field = add && [...page.querySelectorAll(`[data-sec="${sec.dataset.sec}"] [data-em]`)].pop();
    if (field) field.focus();
  });
  emWire(page, ed);
  emDragWire(page, ed);
}

// A value typed in a block, `path` as the page names it.
function refTextInput(b, path, el) {
  const [, sec, i, k] = path.split('.');
  b.secs[sec][+i][k] = (el.dataset.em !== undefined ? emEdValue(el) : el.textContent).replace(/\n$/, '');
  refBlockWrite(b);
}
