'use strict';
// spellPage.js — a spell's page in the Reference, read and in edit mode, built from the Bestiary page's parts
// (bestiaryPage.js): the meta line, the boxes, the lines, the sections, «Your notes» and «Appears in». D&D shows level and
// school, casting time, range, components and duration, material and classes; Pathfinder its kind and rank and traits as
// pills, casting, range, area and defense, targets, duration and traditions. Edit mode is the same page with each value
// typeable, as a creature's is. Every value reaches the DOM escaped.

// A Pathfinder spell's cast as glyphs: "two-actions to three-actions" → ◆◆–◆◆◆.
const SPG_ACT_KEY = { 'one-action': '1', 'two-actions': '2', 'three-actions': '3', 'free-action': 'free', reaction: 'reaction' };
const SPG_CAST_WORD = { free: 'PF2 cast: free', reaction: 'PF2 cast: reaction' };
const SPG_ACT_WORD = { 1: '1', 2: '2', 3: '3', free: 'free', reaction: 'reaction' };
const _spgActKeys = a => String(a || '').split(/\s+to\s+/).map(s => SPG_ACT_KEY[s.trim()]).filter(Boolean);
const _spgActHtml = a => `<span>${_spgActKeys(a).map(uiAction).join('<span class="mt small">–</span>')}</span>`;
// Typed as "2", "1-3", "free" or "reaction" (or the Russian words), read back into the record's form.
function spgActionsText(a) { return _spgActKeys(a).map(k => (k === 'free' || k === 'reaction' ? t(SPG_CAST_WORD[k]).replace(/^PF2 cast: /, '') : k)).join('–'); }
function spgActionsParse(text) {
  const keys = String(text || '').toLowerCase().split(/\s*(?:–|-|to|до)\s*/).map(s => s.trim()).filter(Boolean).map(s =>
    /^[123]$/.test(s) ? s : /^(free|своб)/.test(s) ? 'free' : /^(reaction|реакц)/.test(s) ? 'reaction' : null);
  if (!keys.length || keys.includes(null)) return null;
  const back = Object.fromEntries(Object.entries(SPG_ACT_KEY).map(([k, v]) => [v, k]));
  return keys.map(k => back[SPG_ACT_WORD[k]]).join(' to ');
}

const _spgList = v => (Array.isArray(v) ? v : String(v || '').split(/\s*,\s*/)).filter(Boolean);
// A label's English key, its Russian in ru.js; the prefix keeps a spell's word apart from a creature's.
const _spgW = k => t(k).replace(/^Spell: /, '');

function _spgMinor(label, html) { return uiStatHtml({ kind: 'line', label: _spgW(label), value: html }); }
function _spgKv(label, html) { return uiKvHtml({ label: _spgW(label), html }); }

// Read, a field with no value is left out; editing, every field shows and types.
function _spgField(r, k, ed, ph, multi) {
  if (ed) return _cbEd(k, Array.isArray(r[k]) ? r[k].join(', ') : r[k] == null ? '' : r[k], ph || '—', multi ? 'long' : '');
  const v = Array.isArray(r[k]) ? r[k].join(', ') : r[k];
  return v === '' || v == null ? '' : _uiEsc(v);
}

const _spgSec = (key, label, body, count) => `<div class="bp-sec" data-fold="sp-${key}">${uiHeadingHtml({ fold: true, label, count })}<div class="bp-sec-b">${body}</div></div>`;

// The last section's title and its hint, by the kind of spell.
const _spgHigher = r => (gsOf(r) === GS_PF2 ? ['Spell: Heightened', 'What a higher slot adds']
  : r.level === 0 ? ['Spell: Cantrip upgrade', 'What it gains as the caster levels up'] : ['Spell: At higher levels', 'What a higher slot adds']);

const spgHigherWord = r => _spgW(_spgHigher(r)[0]);

function _spgSections(r, b) {
  const sec = (key, title, k, ph) => (b || r[k] ? _spgSec(key, _spgW(title), refTextHtml(r, k, b, ph)).replace('<div ', `<div data-sec="${k}" `) : '');
  return sec('text', 'Spell: Description', 'text', 'What the spell does') + sec('higher', _spgHigher(r)[0], 'higher', _spgHigher(r)[1]);
}

function _spgTail(article) {
  return _spgSec('notes', t('Your notes'), uiTextHtml({ ph: t(article ? 'How your table plays it' : 'Who casts it in your campaign, how it went at the table'), cls: 'bp-notes', attrs: { 'data-notes': true } }))
    + _spgSec('appears', t('Appears in'), '<div class="bp-ap" data-appears></div>', 0);
}

function _spgDnd(r, ed) {
  const lv = ed ? `${_spgW('Spell: Level')} ${_cbEd('level', r.level == null ? '' : r.level, '0–9')}, ${_spgField(r, 'school', true, 'School')}`
    : _uiEsc(!r.school ? (r.level === 0 ? t('Cantrip') : t('Level {n}', { n: r.level == null ? '—' : r.level }))
      : r.level === 0 ? t('Cantrip, {school}', { school: _spnCap(r.school) }) : t('Level {n}, {school}', { n: r.level, school: _spnCap(r.school) }));
  const minors = [['Spell: Casting time', 'castTime'], ['Spell: Range', 'range'], ['Spell: Components', 'components'], ['Spell: Duration', 'duration']]
    .filter(([, k]) => ed || r[k]).map(([l, k]) => _spgMinor(l, _spgField(r, k, ed))).join('');
  const lines = [['Spell: Material', 'material'], ['Spell: Classes', 'classes']].filter(([, k]) => ed || r[k]).map(([l, k]) => _spgKv(l, _spgField(r, k, ed))).join('');
  return `<div class="mt">${lv}</div><div class="bp-vitals">${minors}</div>${lines ? `<div class="bp-lines">${lines}</div>` : ''}`;
}

const SPG_PF_KIND = { cantrip: 'Spell: Cantrip', focus: 'Spell: Focus', ritual: 'Spell: Ritual' };

function _spgPf2(r, ed) {
  const kind = _spgW(SPG_PF_KIND[r.kind] || 'Spell: Spell');
  const tags = ed
    ? `<div class="mt">${_spgW('Spell: Rank')} ${_cbEd('level', r.level == null ? '' : r.level, '1–10')}, ${_spgW('Spell: Traits')}: ${_spgField(r, 'traits', true, 'Fire, Manipulate')}</div>`
    : `<div class="pf-tags">${[`${kind} ${r.level == null ? '' : r.level}`, ..._spgList(r.traits).map(_spnCap)].map(s => uiThingHtml({ kind: 'text', inner: `<span class="tx">${_uiEsc(s)}</span>` })).join('')}</div>`;
  const cast = ed ? _cbEd('actions', spgActionsText(r.actions) || r.cast || '', '1, 2, 3, 1–3, ' + spgActionsText('reaction'))
    : _spgActKeys(r.actions).length ? _spgActHtml(r.actions) : _uiEsc(r.cast || '');
  const minors = [_spgMinor('Spell: Cast', cast || '—')].concat([['Spell: Range', 'range'], ['Spell: Area', 'area'], ['Spell: Defense', 'defense']]
    .filter(([, k]) => ed || r[k]).map(([l, k]) => _spgMinor(l, _spgField(r, k, ed)))).join('');
  const lines = [['Spell: Targets', 'targets'], ['Spell: Duration', 'duration'], ['Spell: Trigger', 'trigger'], ['Spell: Requirements', 'requirements'], ['Spell: Cost', 'cost'], ['Spell: Traditions', 'traditions']]
    .filter(([, k]) => ed || _spgList(r[k]).length).map(([l, k]) => _spgKv(l, _spgField(r, k, ed))).join('');
  return `${tags}<div class="bp-vitals">${minors}</div>${lines ? `<div class="bp-lines">${lines}</div>` : ''}`;
}

// The page under its head (ui/catalogue.js): the body as a creature's page lays it out, an article's by articlePage.js. `b`
// is refBlock's while the page is edited, else null.
function spgBody(r, b) {
  const pf = gsOf(r) === GS_PF2, own = articleIs(r) ? refArticleHtml(r, b) : (pf ? _spgPf2 : _spgDnd)(r, !!b) + _spgSections(r, b);
  return uiPageHtml({ cls: 'bp-read' + (pf ? ' pf2' : '') + (b ? ' bp-ed' : ''), attrs: { 'data-gs': gsOf(r), 'data-no-i18n': true }, html: own + _spgTail(articleIs(r)) });
}

// The notes field is the Notes window's editor; «Appears in» lists the notes that mention the spell.
function spgMount(page, r) {
  const f = page.querySelector('[data-notes]');
  if (!f) return;
  neInit(f);
  f.dataset.neKey = (articleIs(r) ? 'article:' : 'spell:') + r.uid;
  f.value = r.notes || '';
  page.querySelector('[data-appears]').dataset.uid = r.uid;
  spgAppearsSync();
}

// The Book's page's «Appears in», rebuilt only when a note changed (mentionIndex.js `mxBump`).
function spgAppearsSync() {
  const box = document.querySelector('#sb-page [data-appears]'), uid = box && box.dataset.uid;
  if (!uid) return;
  const reading = searchReading(), sig = uid + '|' + mxRev() + '|' + (reading ? 1 : 0);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  const kind = articleIs({ uid }) ? 'article' : 'spell', rows = mxAppearsIn(mpRef(kind, uid), kind + ':' + uid);
  box.closest('.bp-sec').querySelector('.ui-heading > .mt').textContent = String(rows.length);
  box.textContent = '';
  naFill(box, rows, reading);
}

// A spell's level and school, or rank, or an article's kind and book, where a search row or the @ picker names it.
function spellWhere(r) {
  if (articleIs(r)) return [r.kind, r.source].filter(Boolean).join(', ');
  if (gsOf(r) === GS_PF2) return r.level == null ? '' : t('{n} rank', { n: r.level });
  const school = _spnCap(r.school);
  if (r.level === 0) return school ? t('Cantrip, {school}', { school }) : t('Cantrip');
  return r.level == null ? school : school ? t('Level {n}, {school}', { n: r.level, school }) : t('Level {n}', { n: r.level });
}

// A typed value into the record: a list field split at its commas, the level a number from 0 to 9, 10 in Pathfinder (letters leave it as it was), the cast read as glyphs.
function spgInput(r, field, text) {
  const v = text.replace(/\n$/, '');
  if (field === 'level') {
    if (!v.trim()) r.level = null;
    // An article's is an item's or a feat's too: up to 30.
    else if (/^\s*[+-]?\d+\s*$/.test(v)) r.level = Math.max(0, Math.min(articleIs(r) ? 30 : gsOf(r) === GS_PF2 ? 10 : 9, parseInt(v, 10)));
    return;
  }
  if (field === 'traits' || field === 'traditions') { r[field] = v.split(/\s*,\s*/).map(s => s.trim()).filter(Boolean); return; }
  if (field === 'actions') { const a = spgActionsParse(v); r.actions = a || ''; r.cast = a ? '' : v.trim(); return; }
  r[field] = v;
}

// `ed`: { spell() the record on the page, block() its text's blocks while it is edited, edited(field) after each change,
// save(), redraw() }.
function spgWire(page, ed) {
  page.addEventListener('input', e => {
    const p = e.target.dataset && e.target.dataset.p, r = ed.spell();
    if (!r) return;
    if (e.target.dataset.notes !== undefined) { r.notes = neStoredText(e.target); ed.edited('notes'); return; }
    if (!p) return;
    if (!e.target.textContent && e.target.firstChild && !e.target.querySelector('[contenteditable="false"], .em-bk')) e.target.replaceChildren();
    if (p.startsWith('secs.')) { refTextInput(ed.block(), p, e.target); ed.edited('text'); return; }
    spgInput(r, p, e.target.textContent);
    if (p === 'level' && !articleIs(r)) {
      const [title, hint] = _spgHigher(r);
      page.querySelector('[data-fold="sp-higher"] .ui-heading > .nm').textContent = _spgW(title);
      page.querySelectorAll('[data-fold="sp-higher"] [data-em]').forEach(f => { f.dataset.ph = t(hint); });
    }
    ed.edited(p);
  });
  // What the level kept, once it is left.
  page.addEventListener('focusout', e => {
    const r = ed.spell();
    if (r && e.target.dataset && e.target.dataset.p === 'level') e.target.textContent = r.level == null ? '' : String(r.level);
  });
  page.addEventListener('click', e => {
    if (e.target.closest('.bp-ap') && naClick(e)) return;
    if (!ed.block() && refPillClick(e, gsOf(ed.spell()))) return;
    const h = !e.target.closest('button') && e.target.closest('.ui-heading:not(.em-hd)');
    if (h) h.setAttribute('aria-expanded', String(!h.closest('.bp-sec').classList.toggle('shut')));
  });
  refTextWire(page, ed);
}
