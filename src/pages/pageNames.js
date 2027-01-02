'use strict';
// pageNames.js — what the texts of one page name: the Reference's spells and articles, the Bestiary's creatures. Data
// only; kit/richText.js draws the links.

// A creature's page names its system's spells and creatures, itself left out.
function _pnIndex(b) {
  const sys = gsOf(b), items = [];
  for (const r of spellBookIndex() || []) if (gsOf(r) === sys) items.push({ name: r.name, kind: 'spell' });
  for (const x of Object.values(cbState.blocks)) if (x && x.name && x.id !== b.id && gsOf(x) === sys) items.push({ name: x.name, kind: 'monster', id: x.id });
  return emIndex(items);
}

// The rules a page of `system` links, one of the page's own book first; null until the Reference has been read.
let _pnRulesOf = null, _pnRules = new Map();
function _pnRulesNow(system, source) {
  if (!spellBookIndex()) return null;
  if (_pnRulesOf !== sbk.all) { _pnRulesOf = sbk.all; _pnRules = new Map(); }
  const key = system + '\u0001' + (source || '');
  if (!_pnRules.has(key)) {
    const all = articleIndex().filter(r => gsOf(r) === system);
    _pnRules.set(key, rtIndex(all.filter(r => r.source === source).concat(all.filter(r => r.source !== source))));
  }
  return _pnRules.get(key);
}

// What one drawing of the page of `r` shares: the names it links and the ones met so far, and `spent`, whose crystals show.
// A spell's or an article's text is edited as a creature's entries (articlePage.js refBlock): `rec` is its record.
function pageNames(r, spent = null) {
  const of = r.rec || r;
  return { idx: _pnIndex(r), seen: new Set(), spent, n: '', ci: 0, rules: _pnRulesNow(gsOf(of), of.source), ruled: new Set([of.uid]) };
}

// A «@» mention's spell or creature as it is now: a rename shows the new name; one since deleted keeps the stored one.
function pageMention(r) {
  if (r.kind === 'spell') { const x = (spellBookIndex() || []).find(s => s.uid === r.id); return { kind: 'spell', name: x ? x.name : r.name, gone: !x && !!spellBookIndex() }; }
  if (r.kind === 'article') { const x = articleIndex().find(s => s.uid === r.id); return { kind: 'article', id: r.id, name: x ? x.name : r.name, gone: !x }; }
  // A creature a spell summons may come in after the spell: then its name finds it.
  const all = Object.values(cbState.blocks), b = all.find(x => x && x.uid === r.id) || all.find(x => x && articleName(x.name) === articleName(r.name));
  return { kind: 'monster', id: b ? b.id : '', name: b ? b.name : r.name, gone: !b };
}

// The rule one of `names` calls in the open fight's system: its uid, for the card over a condition there.
function ruleNamed(names) {
  const idx = _pnRulesNow(gameSystemOfOpenFight());
  return names.map(n => rtNamed(idx, n)).find(Boolean);
}

// ── Crystals spent on an entry ──
// They belong to this computer: a key of their own, outside sync and backup, never an edit of the entry. A fight copy's
// live on the row, `spent`, and travel with the fight.
const ENTRY_SPENT_KEY = 'evermist.entrySpent';
let _pnSpent = null;   // read once, so a write the disk refused keeps its crystals on screen

function _pnSpentAll() {
  if (!_pnSpent) try { _pnSpent = JSON.parse(localStorage.getItem(ENTRY_SPENT_KEY)); } catch (_) { /* unreadable: none spent */ }
  return _pnSpent && typeof _pnSpent === 'object' ? _pnSpent : (_pnSpent = {});
}

function _pnSpentWrite(all) {
  try { localStorage.setItem(ENTRY_SPENT_KEY, JSON.stringify(all)); } catch (err) { uiSaveFailed('spent', err); }
}

function bpEntrySpent(b) { return (b && b.uid && _pnSpentAll()[b.uid]) || {}; }

function entrySpentSet(b, spent) {
  if (!b || !b.uid) return;
  const all = _pnSpentAll();
  if (Object.keys(spent).length) all[b.uid] = spent; else delete all[b.uid];
  _pnSpentWrite(all);
}

// At start-up: a deleted entry's crystals go with it.
function bpPruneEntrySpent(blocks) {
  const all = _pnSpentAll(), uids = new Set(Object.values(blocks).map(b => b.uid));
  const gone = Object.keys(all).filter(u => !uids.has(u));
  if (!gone.length) return;
  for (const u of gone) delete all[u];
  _pnSpentWrite(all);
}
