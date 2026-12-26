'use strict';
// spellPage.js — a spell's page in the Spell Book, read and in edit mode, built from the Bestiary page's parts
// (bestiaryPage.js): the meta line, the boxes, the lines, the sections, «Your notes» and «Appears in». D&D shows level and
// school, casting time, range, components and duration, material and classes; Pathfinder its kind and rank and traits as
// pills, casting, range, area and defense, targets, duration and traditions. Edit mode is the same page with each value
// typeable, as a creature's is. Every value reaches the DOM escaped.

// A Pathfinder spell's cast as glyphs: "two-actions to three-actions" → ◆◆–◆◆◆.
const SPG_ACT_KEY = { 'one-action': '1', 'two-actions': '2', 'three-actions': '3', 'free-action': 'free', reaction: 'reaction' };
const SPG_CAST_WORD = { free: 'PF2 cast: free', reaction: 'PF2 cast: reaction' };
const SPG_ACT_WORD = { 1: '1', 2: '2', 3: '3', free: 'free', reaction: 'reaction' };
const _spgActKeys = a => String(a || '').split(/\s+to\s+/).map(s => SPG_ACT_KEY[s.trim()]).filter(Boolean);
const _spgActHtml = a => `<span class="bk-acts">${_spgActKeys(a).map(uiAction).join('<span class="pf-to">–</span>')}</span>`;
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
const _spgCap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const _spgParas = s => String(s || '').split(/\n+/).filter(l => l.trim()).map(l => `<p>${_cbEsc(l)}</p>`).join('');
// A label's English key, its Russian in ru.js; the prefix keeps a spell's word apart from a creature's.
const _spgW = k => t(k).replace(/^Spell: /, '');

function _spgMinor(label, html) { return `<div class="bp-minor"><span class="k">${_spgW(label)}</span><b>${html}</b></div>`; }
function _spgKv(label, html) { return `<div class="bp-kv"><b>${_spgW(label)}:</b> ${html}</div>`; }

// Read, a field with no value is left out; editing, every field shows and types.
function _spgField(r, k, ed, ph, multi) {
  if (ed) return _cbEd(k, Array.isArray(r[k]) ? r[k].join(', ') : r[k] == null ? '' : r[k], ph || '—', multi ? 'bp-t' : '');
  const v = Array.isArray(r[k]) ? r[k].join(', ') : r[k];
  return v === '' || v == null ? '' : _cbEsc(v);
}

function _spgSections(r, ed) {
  const higherTitle = gsOf(r) === GS_PF2 ? 'Spell: Heightened' : r.level === 0 ? 'Spell: Cantrip upgrade' : 'Spell: At higher levels';
  const sec = (key, title, k, ph) => (ed || r[k] ? `<div class="bp-sec" data-fold="sp-${key}"><div class="bp-sec-h"><span class="car">▼</span><span class="tl">${_spgW(title)}</span></div>`
    + `<div class="bp-sec-b">${ed ? `<p class="bp-lore-ed">${_spgField(r, k, true, ph, true)}</p>` : _spgParas(r[k])}</div></div>` : '');
  return sec('text', 'Spell: Description', 'text', 'What the spell does') + sec('higher', higherTitle, 'higher', 'What a higher slot adds');
}

function _spgTail() {
  return `<div class="bp-sec" data-fold="sp-notes"><div class="bp-sec-h"><span class="car">▼</span><span class="tl">${t('Your notes')}</span></div>`
    + `<div class="bp-sec-b"><div class="bp-notes" data-notes placeholder="${_cbEsc(t('Who casts it in your campaign, how it went at the table'))}"></div></div></div>`
    + `<div class="bp-sec" data-fold="sp-appears"><div class="bp-sec-h"><span class="car">▼</span><span class="tl">${t('Appears in')}</span><span class="n">0</span></div>`
    + '<div class="bp-sec-b"><div class="bp-ap" data-appears></div></div></div>';
}

function _spgDnd(r, ed) {
  const lv = ed ? `${_spgW('Spell: Level')} ${_cbEd('level', r.level == null ? '' : r.level, '0–9')}, ${_spgField(r, 'school', true, 'School')}`
    : _cbEsc(!r.school ? (r.level === 0 ? t('Cantrip') : t('{n} level', { n: r.level == null ? '—' : r.level }))
      : r.level === 0 ? t('Cantrip, {school}', { school: _spgCap(r.school) }) : t('{n} level, {school}', { n: r.level, school: _spgCap(r.school) }));
  const minors = [['Spell: Casting time', 'castTime'], ['Spell: Range', 'range'], ['Spell: Components', 'components'], ['Spell: Duration', 'duration']]
    .filter(([, k]) => ed || r[k]).map(([l, k]) => _spgMinor(l, _spgField(r, k, ed))).join('');
  const lines = [['Spell: Material', 'material'], ['Spell: Classes', 'classes']].filter(([, k]) => ed || r[k]).map(([l, k]) => _spgKv(l, _spgField(r, k, ed))).join('');
  return `<div class="bp-meta">${lv}</div><div class="bp-vitals">${minors}</div>${lines ? `<div class="bp-lines">${lines}</div>` : ''}`;
}

const SPG_PF_KIND = { cantrip: 'Spell: Cantrip', focus: 'Spell: Focus', ritual: 'Spell: Ritual' };

function _spgPf2(r, ed) {
  const kind = _spgW(SPG_PF_KIND[r.kind] || 'Spell: Spell');
  const tags = ed
    ? `<div class="bp-meta">${_spgW('Spell: Rank')} ${_cbEd('level', r.level == null ? '' : r.level, '1–10')}, ${_spgW('Spell: Traits')}: ${_spgField(r, 'traits', true, 'Fire, Manipulate')}</div>`
    : `<div class="pf-tags">${[`${kind} ${r.level == null ? '' : r.level}`, ..._spgList(r.traits).map(_spgCap)].map(s => uiThingHtml({ kind: 'text', inner: `<span class="tx">${_cbEsc(s)}</span>` })).join('')}</div>`;
  const cast = ed ? _cbEd('actions', spgActionsText(r.actions) || r.cast || '', '1, 2, 3, 1–3, ' + spgActionsText('reaction'))
    : _spgActKeys(r.actions).length ? _spgActHtml(r.actions) : _cbEsc(r.cast || '');
  const minors = [_spgMinor('Spell: Cast', cast || '—')].concat([['Spell: Range', 'range'], ['Spell: Area', 'area'], ['Spell: Defense', 'defense']]
    .filter(([, k]) => ed || r[k]).map(([l, k]) => _spgMinor(l, _spgField(r, k, ed)))).join('');
  const lines = [['Spell: Targets', 'targets'], ['Spell: Duration', 'duration'], ['Spell: Trigger', 'trigger'], ['Spell: Requirements', 'requirements'], ['Spell: Cost', 'cost'], ['Spell: Traditions', 'traditions']]
    .filter(([, k]) => ed || _spgList(r[k]).length).map(([l, k]) => _spgKv(l, _spgField(r, k, ed))).join('');
  return `${tags}<div class="bp-vitals">${minors}</div>${lines ? `<div class="bp-lines">${lines}</div>` : ''}`;
}

// The page under its head: the body as a creature's page lays it out.
function spgBody(r, ed) {
  const pf = gsOf(r) === GS_PF2;
  return `<div class="bp-read${pf ? ' pf2' : ''}${ed ? ' bp-ed' : ''}" data-no-i18n>${(pf ? _spgPf2 : _spgDnd)(r, ed)}${_spgSections(r, ed)}${_spgTail()}</div>`;
}

// The head: name and source over the page's tools as the Bestiary's; editing, the strip that says so and Done.
function spgHtml(r, ed) {
  const head = ed
    ? `<div class="bs-page-head editing"><div class="t">${bpEditHead(r)}</div>
        <button class="ui-btn primary" data-a="edit">${BS_ICONS.done}<span>Done</span></button></div>`
    : `<div class="bs-page-head"><div class="t"><h2 data-no-i18n>${_cbEsc(r.name)}</h2><div class="bs-src" data-no-i18n>${_cbEsc(r.source || t('no source'))}</div></div>
        <div class="bs-tools"><button class="ui-btn icon" data-a="edit" title="Edit">${BS_ICONS.edit}</button>
          <button class="ui-btn icon" data-a="dup-open" title="Duplicate (Ctrl+D)">${uiIcon('dup')}</button>
          <button class="ui-btn icon danger" data-a="del-open" title="Delete (Del)">${uiIcon('trash')}</button></div>
        <span class="bs-div"></span><button class="ui-btn icon" data-a="unpage" title="Close the page (Esc)">${uiIcon('collapse')}</button></div>`;
  return `${head}<div class="bs-page-body">${spgBody(r, ed)}</div>`;
}

// The notes field is the Notes window's editor; «Appears in» lists the notes that mention the spell.
function spgMount(page, r) {
  const f = page.querySelector('[data-notes]');
  if (!f) return;
  neInit(f);
  f.dataset.neKey = 'spell:' + r.uid;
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
  const rows = mxAppearsIn(mpRef('spell', uid), 'spell:' + uid);
  box.closest('.bp-sec').querySelector('.bp-sec-h .n').textContent = String(rows.length);
  box.textContent = '';
  naFill(box, rows, reading);
}

// A spell's level and school, or rank, where a search row or the @ picker names it.
function spellWhere(r) {
  if (gsOf(r) === GS_PF2) return r.level == null ? '' : t('{n} rank', { n: r.level });
  const school = _spgCap(r.school);
  if (r.level === 0) return school ? t('Cantrip, {school}', { school }) : t('Cantrip');
  return r.level == null ? school : school ? t('{n} level, {school}', { n: r.level, school }) : t('{n} level', { n: r.level });
}

// A typed value into the record: a list field split at its commas, the level a number, the cast read as glyphs.
function spgInput(r, field, text) {
  const v = text.replace(/\n$/, '');
  if (field === 'level') { const n = parseInt(v, 10); r.level = Number.isInteger(n) && n >= 0 && n <= 10 ? n : null; return; }
  if (field === 'traits' || field === 'traditions') { r[field] = v.split(/\s*,\s*/).map(s => s.trim()).filter(Boolean); return; }
  if (field === 'actions') { const a = spgActionsParse(v); r.actions = a || ''; r.cast = a ? '' : v.trim(); return; }
  r[field] = v;
}

// `ed`: { spell() the record on the page, edited(field) after each change }. A one-line value ends on Enter.
function spgWire(page, ed) {
  page.addEventListener('input', e => {
    const p = e.target.dataset && e.target.dataset.p, r = ed.spell();
    if (!r) return;
    if (e.target.dataset.notes !== undefined) { r.notes = neStoredText(e.target); ed.edited('notes'); return; }
    if (!p) return;
    if (!e.target.textContent && e.target.firstChild) e.target.replaceChildren();
    spgInput(r, p, e.target.textContent);
    ed.edited(p);
  });
  page.addEventListener('keydown', e => {
    const p = e.target.dataset && e.target.dataset.p;
    if (e.key === 'Enter' && p && p !== 'text' && p !== 'higher') { e.preventDefault(); e.target.blur(); }
  });
  page.addEventListener('click', e => {
    if (e.target.closest('.bp-ap') && naClick(e)) return;
    const h = !e.target.closest('button') && e.target.closest('.bp-sec-h');
    if (h) h.closest('.bp-sec').classList.toggle('shut');
  });
}
