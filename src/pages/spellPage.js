'use strict';
// spellPage.js — a spell's page in the Reference, read and in edit mode: the meta line, the cards, the lines, the sections,
// «Your notes» and «Appears in». D&D shows level and school, casting time, range, components and duration, material and
// classes; Pathfinder its kind and rank and traits as tags, casting, range, area and defense, targets, duration and
// traditions. An article's own part is articlePage.js; the typing of both is wired here.

// A Pathfinder spell's cast as glyphs: "two-actions to three-actions" → ◆◆–◆◆◆.
const SPG_ACT_KEY = { 'one-action': '1', 'two-actions': '2', 'three-actions': '3', 'free-action': 'free', reaction: 'reaction' };
const SPG_CAST_WORD = { free: 'PF2 cast: free', reaction: 'PF2 cast: reaction' };
const _spgActKeys = a => String(a || '').split(/\s+to\s+/).map(s => SPG_ACT_KEY[s.trim()]).filter(Boolean);
// Typed as "2", "1-3", "free" or "reaction" (or the Russian words), read back into the record's form.
function spgActionsText(a) { return _spgActKeys(a).map(k => (SPG_CAST_WORD[k] ? pf2Word(SPG_CAST_WORD[k]) : k)).join('–'); }
function spgActionsParse(text) {
  const keys = String(text || '').toLowerCase().split(/\s*(?:–|-|to|до)\s*/).map(s => s.trim()).filter(Boolean).map(s =>
    /^[123]$/.test(s) ? s : /^(free|своб)/.test(s) ? 'free' : /^(reaction|реакц)/.test(s) ? 'reaction' : null);
  if (!keys.length || keys.includes(null)) return null;
  const back = Object.fromEntries(Object.entries(SPG_ACT_KEY).map(([k, v]) => [v, k]));
  return keys.map(k => back[k]).join(' to ');
}

const _spgList = v => (Array.isArray(v) ? v : String(v || '').split(/\s*,\s*/)).filter(Boolean);
// A label's English key, its Russian in ru.js; the prefix keeps a spell's word apart from a creature's.
const _spgW = k => t(k).replace(/^Spell: /, '');
const _spgText = v => (Array.isArray(v) ? v.join(', ') : v === null || v === undefined ? '' : String(v));

// Read, a field with no value is left out; editing, every field shows and types.
const _spgField = (r, k, ed, ph) => (ed ? kit.field(k, _spgText(r[k]), ph || '—') : _spgText(r[k]));
const _spgShown = (r, ed, list) => list.filter(([, k]) => ed || _spgText(r[k]));
const _spgLines = (r, ed, list) => { const on = _spgShown(r, ed, list); return on.length > 0 && kit.lines(on.map(([l, k]) => kit.line(_spgW(l), _spgField(r, k, ed)))); };
// Cards two to a row; an odd last one keeps its half.
const _spgCards = list => kit.cards(list.flatMap((c, i) => (i % 2 ? [] : [[c, list[i + 1] || null]])));
const _spgCard = (r, ed) => ([l, k]) => ({ kind: 'line', label: _spgW(l), value: _spgField(r, k, ed) });

// The last section's title and its hint, by the kind of spell.
const _spgHigher = r => (gsOf(r) === GS_PF2 ? ['Spell: Heightened', 'What a higher slot adds']
  : r.level === 0 ? ['Spell: Cantrip upgrade', 'What it gains as the caster levels up'] : ['Spell: At higher levels', 'What a higher slot adds']);
const spgHigherWord = r => _spgW(_spgHigher(r)[0]);

function _spgSections(r, b) {
  const sec = (k, title, ph) => (b || r[k]) && kit.section({ key: 'sp-' + k, title: _spgW(title), sec: k }, refText(r, k, b, ph));
  return [sec('text', 'Spell: Description', 'What the spell does'), sec('higher', ..._spgHigher(r))];
}

// "Level 3, Evocation", "Cantrip, Evocation"; without a school the level alone.
function spellLevelLine(r, none) {
  const school = _spnCap(r.school), n = r.level === null || r.level === undefined ? none : r.level;
  if (r.level === 0) return school ? t('Cantrip, {school}', { school }) : t('Cantrip');
  return n === undefined ? school : school ? t('Level {n}, {school}', { n, school }) : t('Level {n}', { n });
}

function _spgDnd(r, ed) {
  return [
    kit.meta(ed ? [_spgW('Spell: Level'), ' ', _spgField(r, 'level', true, '0–9'), ', ', _spgField(r, 'school', true, 'School')] : spellLevelLine(r, '—')),
    _spgCards(_spgShown(r, ed, [['Spell: Casting time', 'castTime'], ['Spell: Range', 'range'], ['Spell: Components', 'components'], ['Spell: Duration', 'duration']]).map(_spgCard(r, ed))),
    _spgLines(r, ed, [['Spell: Material', 'material'], ['Spell: Classes', 'classes']])];
}

const SPG_PF_KIND = { cantrip: 'Spell: Cantrip', focus: 'Spell: Focus', ritual: 'Spell: Ritual' };
const SPG_PF_LINES = [['Spell: Targets', 'targets'], ['Spell: Duration', 'duration'], ['Spell: Trigger', 'trigger'], ['Spell: Requirements', 'requirements'], ['Spell: Cost', 'cost'], ['Spell: Traditions', 'traditions']];

function _spgPf2(r, ed) {
  const cast = ed ? kit.field('actions', spgActionsText(r.actions) || r.cast || '', '1, 2, 3, 1–3, ' + spgActionsText('reaction'))
    : _spgActKeys(r.actions).length ? kit.glyphs(_spgActKeys(r.actions).join('-')) : r.cast || '—';
  return [
    ed ? kit.meta([_spgW('Spell: Rank'), ' ', _spgField(r, 'level', true, '1–10'), ', ', _spgW('Spell: Traits'), ': ', _spgField(r, 'traits', true, 'Fire, Manipulate')])
      : kit.tags([`${_spgW(SPG_PF_KIND[r.kind] || 'Spell: Spell')} ${_spgText(r.level)}`, ..._spgList(r.traits).map(_spnCap)]),
    _spgCards([{ kind: 'line', label: _spgW('Spell: Cast'), value: cast }, ..._spgShown(r, ed, [['Spell: Range', 'range'], ['Spell: Area', 'area'], ['Spell: Defense', 'defense']]).map(_spgCard(r, ed))]),
    _spgLines(r, ed, SPG_PF_LINES)];
}

// `b` is refBlock's while the page is edited, else null.
function spellPage(r, b) {
  const own = articleIs(r) ? articleBody(r, b) : [(gsOf(r) === GS_PF2 ? _spgPf2 : _spgDnd)(r, !!b), _spgSections(r, b)];
  return kit.page({ system: gsOf(r), editing: !!b }, [own, kit.notes(articleIs(r) ? 'How your table plays it' : 'Who casts it in your campaign, how it went at the table')]);
}

function spellNotes(page, r) {
  const about = mpRef(articleIs(r) ? 'article' : 'spell', r.uid);
  kit.mountNotes(page, { about, notes: r.notes, ...notesNamedIn(() => about, about) });
}

// A spell's level and school, or rank, or an article's kind and book, where a search row or the @ picker names it.
function spellWhere(r) {
  if (articleIs(r)) return [r.kind, r.source].filter(Boolean).join(', ');
  if (gsOf(r) === GS_PF2) return _spgText(r.level) && t('{n} rank', { n: r.level });
  return spellLevelLine(r);
}

// A typed value into the record: a list field split at its commas, the level a number from 0 to 9, 10 in Pathfinder, 30 for
// an article, an item's or a feat's too (letters leave it as it was), the cast read as glyphs.
function _spgSet(r, field, v) {
  if (field === 'level') {
    if (!v.trim()) r.level = null;
    else if (/^\s*[+-]?\d+\s*$/.test(v)) r.level = Math.max(0, Math.min(articleIs(r) ? 30 : gsOf(r) === GS_PF2 ? 10 : 9, parseInt(v, 10)));
  } else if (field === 'traits' || field === 'traditions') r[field] = v.split(/\s*,\s*/).map(s => s.trim()).filter(Boolean);
  else if (field === 'actions') { const a = spgActionsParse(v); r.actions = a || ''; r.cast = a ? '' : v.trim(); } else r[field] = v;
}

// `ed`: { spell() the record on the page, block() its text's blocks while it is edited, edited(field) after each change,
// save(), redraw(), acts: what the buttons of its head do }.
function spellWire(page, ed) {
  const typed = (path, text) => {
    const r = ed.spell();
    if (path.startsWith('secs.')) refTextTyped(ed.block(), path, text);
    else {
      _spgSet(r, path, text);
      // The last section is named for the level: drawn again as soon as a cantrip becomes a spell or back.
      if (path === 'level' && !articleIs(r)) kit.sectionTitle(page, 'sp-higher', spgHigherWord(r), _spgHigher(r)[1]);
    }
    ed.edited(path.startsWith('secs.') ? 'text' : path);
  };
  kit.wire(page, {
    on: () => !!ed.spell(), rich: entryRich(ed), typed, acts: { ...refTextActs(page, ed), ...ed.acts }, link: ref => refLink(ref),
    left: path => (path === 'level' ? _spgText(ed.spell().level) : undefined),
    noted: () => ed.spell().notes || '', notes: text => { ed.spell().notes = notesNamed(text); ed.edited('notes'); },
  });
}
