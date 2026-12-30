'use strict';
// articlePlan.js — pure rules for the reference's articles: a rule, a condition, a table or a chapter's part out of a book
// or a site, cleaned as it comes from a backup or another computer, and one book's articles with their deletion records as
// one text, which is a sync record's and a part of a backup's articles.json. No DOM, no storage. Tested.

const _ARP_NODE = typeof module !== 'undefined' && module.exports;
const _ARP_RC = _ARP_NODE ? require('./recordPlan.js') : { recordClean, recordGoneClean, recordsCanon };
const _ARP_GS = _ARP_NODE ? require('../combat/gameSystemPlan.js') : { gsStamp };

const ARTICLES_FORMAT = 1;

// { uid, name, nameEn, kind (the word the Kind column shows), source, system, level, text (entryMarks.js's marks), notes,
// url, edited }, Pathfinder's stamped as a creature is.
function articleClean(rec) {
  const out = _ARP_RC.recordClean(rec);
  return out && _ARP_GS.gsStamp(out, rec.system);
}

// A record's kind of the reference's two, by its uid's first letter (articleStore.js, spells/spellStore.js).
const articleIs = r => !!r && String(r.uid || '')[0] === 'a';

// One book's articles and deletion records, the same bytes for the same content.
function articlesPayload(list, gone) {
  return JSON.stringify({ format: ARTICLES_FORMAT, articles: _ARP_RC.recordsCanon(list, articleClean), gone: _ARP_RC.recordGoneClean(gone) });
}

// That text, or its object, as { recs, gone }, an article that does not clean left out; null for what is no such thing or
// comes from a newer format.
function articlesParse(text) {
  let d = text;
  if (typeof text === 'string') { try { d = JSON.parse(text); } catch (_) { return null; } }
  if (!d || typeof d !== 'object' || !Array.isArray(d.articles) || !(d.format <= ARTICLES_FORMAT)) return null;
  const recs = {};
  for (const r of d.articles.map(articleClean)) if (r) recs[r.uid] = r;
  return { recs, gone: _ARP_RC.recordGoneClean(d.gone) };
}

// A name as two readers' names of one thing compare.
const articleName = s => String(s || '').normalize('NFC').toLowerCase().replace(/ё/g, 'е').replace(/\[[^\]]*\]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// A book's articles without the ones another reader has taken: `names` are its spells', creatures' and rooms' names.
function articlesLeft(list, names) {
  const taken = new Set(names.map(articleName).filter(Boolean));
  return list.filter(a => !a.spell && !taken.has(articleName(a.name)) && !(a.nameEn && taken.has(articleName(a.nameEn))));
}

if (_ARP_NODE) module.exports = { articleName, articlesLeft, articleIs, ARTICLES_FORMAT, articleClean, articlesPayload, articlesParse };
