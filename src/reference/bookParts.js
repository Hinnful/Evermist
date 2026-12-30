'use strict';
// bookParts.js — pure: what one book holds, every reader run over it once: the rooms, the monsters, the spells and the
// articles that none of them took. A spell's text gets its tables from the article reader, and the creature it summons,
// which the Bestiary takes, as a link. Tested.

const _BKP = typeof module !== 'undefined' && module.exports
  ? { ...require('../content/moduleText.js'), ...require('../combat/statBlockBook.js'), ...require('../spells/spellPdf.js'), ...require('../spells/spellParse.js'),
    ...require('./articlePlan.js'), ...require('../combat/entryMarks.js'), ...require('../notes/mentionPlan.js') }
  : { parseModuleText, statBlocksOfBook, spellsOfBook, SPR_DND_FIELDS, SPR_DND_HIGHER, articlesLeft, articleName, emEntries, emFromEntries, emPlain, mpToken };

// A numbered list in a rulebook reads as a few rooms: rooms are offered only where they are more than the book's spells
// and no handful beside its articles.
const bookHasRooms = (rooms, spells, articles) => rooms > spells && rooms > articles * 0.03;

// The spell's own words with the tables the article reader kept whole: that article's text after the lines of its casting,
// up to what a higher slot adds. Null when it holds no table, or is not the whole of the spell's text.
function _bkpSpellText(rec, article) {
  if (!article || !/(^|\n)\|/.test(article.text)) return null;
  const list = _BKP.emEntries(article.text), line = e => _BKP.emPlain(e.t).trim();
  const from = list.findLastIndex(e => _BKP.SPR_DND_FIELDS.some(([, re]) => re.test(line(e)))) + 1;
  const stop = list.findIndex((e, i) => i >= from && _BKP.SPR_DND_HIGHER.test(line(e)));
  const text = _BKP.emFromEntries(list.slice(from, stop < 0 ? undefined : stop)), letters = s => (s.match(/\p{L}/gu) || []).length;
  return letters(_BKP.emPlain(text)) >= letters(rec.text) * 0.9 ? text : null;
}

// `res` is the extraction's answer (pdfExtract.js), or { text } alone. Answers { system, rooms, monsters: { clean, leftOut },
// spells: { clean, leftOut }, articles }, nothing of it stored.
function bookParts(res) {
  const rooms = _BKP.parseModuleText(res.text, res.sizes).entries;
  const beasts = _BKP.statBlocksOfBook(res.blockText || res.text, res.boxText), spells = _BKP.spellsOfBook(res.blockText || res.text);
  const all = res.articles || [], every = spells.spells.concat(spells.unread), hasRooms = bookHasRooms(rooms.length, every.length, all.length);
  const byName = new Map(all.flatMap(a => [[_BKP.articleName(a.name), a], [_BKP.articleName(a.nameEn), a]]).filter(([k]) => k));
  for (const s of every) {
    const text = _bkpSpellText(s, byName.get(_BKP.articleName(s.name)) || byName.get(_BKP.articleName(s.nameEn)));
    if (text) s.text = text;
  }
  const taken = every.flatMap(s => [s.name, s.nameEn]).concat(beasts.blocks.map(b => b.name), hasRooms ? rooms.map(r => r.title) : []);
  // What the book holds more of says whose it is: the D&D reader finds a false head or two in a Pathfinder book.
  const clean = beasts.blocks.filter(b => !beasts.why(b));
  const system = every.length > clean.length ? every[0].system : clean.length ? beasts.system : all.filter(a => a.level !== undefined).length > 4 ? 'pf2' : 'dnd';
  return { system, rooms: hasRooms ? rooms : [],
    monsters: { clean, leftOut: beasts.system === system ? beasts.blocks.filter(b => beasts.why(b) && b.name) : [] },
    spells: { clean: spells.spells, leftOut: spells.unread }, articles: _BKP.articlesLeft(all, taken) };
}

// The creatures a spell summons as links, where its text first names each, else at its end. `uidOf(name)` a creature's uid; one the Bestiary lacks keeps
// its name, and its link is dashed.
function bookSpellLinks(rec, uidOf) {
  const { creatures, ...spell } = rec;
  if (!creatures) return spell;
  for (const n of creatures) {
    const link = _BKP.mpToken(n, 'monster', uidOf(n) || 'none'), at = spell.text.toLowerCase().indexOf(n.toLowerCase());
    spell.text = at < 0 ? spell.text + '\n' + link : spell.text.slice(0, at) + link + spell.text.slice(at + n.length);
  }
  return spell;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { bookHasRooms, bookParts, bookSpellLinks };
