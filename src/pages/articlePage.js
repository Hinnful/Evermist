'use strict';
// articlePage.js — an article's page in the Reference, and the text of an article and of a spell, read and edited block by
// block with a creature's own editor (kit/rich.js, combat/entryEditor.js). The text is one string on the record; while it
// is edited its blocks stand in `secs`, as a creature's entries do, and every change writes the string again.

// The record's fields that are such texts.
const ARP_TEXTS = ['text', 'higher'];

// What the editor works on while `r` is edited: `ref` tells it from a creature.
const refBlock = r => ({ ref: true, id: '', name: r.name, system: r.system, rec: r, secs: Object.fromEntries(ARP_TEXTS.map(k => [k, emEntries(r[k])])) });

// A block changed: the record's text is written from its blocks.
function refBlockWrite(b) {
  for (const k of ARP_TEXTS) if (b.secs[k].length || b.rec[k]) b.rec[k] = emFromEntries(b.secs[k]);
}

// A text of the page: `b` is refBlock's while it is edited, null in reading, when a sub-heading is the page's own heading.
function refText(r, sec, b, ph) {
  const rc = pageNames(b || r);
  if (!b) return emEntries(r[sec]).map(e => (e.h ? kit.heading(e.n) : kit.entry(e.t, rc)));
  return [b.secs[sec].map((e, i) => { const p = `secs.${sec}.${i}`; return e.h ? kit.editHeading(p, e.n, 'Sub-heading') : kit.editEntry(p, kit.rich(p + '.t', e.t, ph, rc)); }), kit.add('Add text', 'addEntry', sec)];
}

function articleBody(r, b) {
  const level = r.level === null || r.level === undefined ? '' : r.level, line = (label, k) => kit.meta([t(label), ' ', kit.field(k, r[k], '—')]);
  return [
    kit.meta(b ? [kit.field('kind', r.kind, 'What it is'), ', ', t('Level'), ' ', kit.field('level', level, '—')] : [r.nameEn, r.kind, level !== '' && t('Level {n}', { n: level })].filter(Boolean).join(', ')),
    b && [line('English name', 'nameEn'), line('Also known in a text as', 'also')],
    kit.group('text', refText(r, 'text', b, 'Text, or «/» for the menu'))];
}

// A name in the text pressed in reading: a spell's or an article's page in this window, a creature's in the Bestiary.
function refLink(ref) {
  if (ref.kind === 'article') spellBookOpenOn(ref.id);
  else if (ref.kind === 'spell') spellBookOpenNamed(ref, ref.system);
  else if (ref.id) bestiaryOpenOn(ref.id);
}

function refTextTyped(b, path, text) {
  const [, sec, i, k] = path.split('.');
  b.secs[sec][+i][k] = text;
  refBlockWrite(b);
}

// Its blocks added and taken away. `ed`: { block(), edited(), save(), redraw() }.
function refTextActs(page, ed) {
  const changed = () => { emSaved(ed); ed.redraw(); };
  return {
    addEntry: sec => { const list = ed.block().secs[sec]; list.push({ n: '', t: '' }); changed(); kit.focus(page, `secs.${sec}.${list.length - 1}.t`); },
    delEntry: p => { const [, sec, i] = p.split('.'); ed.block().secs[sec].splice(+i, 1); changed(); },
  };
}
