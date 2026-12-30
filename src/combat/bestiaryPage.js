// bestiaryPage.js — a bestiary monster's page: AC and HP, the abilities, the lines, its traits and
// actions with a caster's spells as rows of crystals, then its lore, the DM's notes and the notes that mention it. Edit keeps the same page and
// makes each value typeable in place (combatStatBlock.js wires the typing).
const BP_LINES = [['skills', 'Skills'], ['vuln', 'Vulnerabilities'], ['resist', 'Resistances'], ['immune', 'Immunities'],
  ['senses', 'Senses'], ['languages', 'Languages']];

// Every line edit mode can show, in the order "Add line" offers the missing ones.
const BP_EDIT_LINES = [['saves', 'Saving Throws'], ['skills', 'Skills'], ['vuln', 'Vulnerabilities'], ['resist', 'Resistances'],
  ['immune', 'Immunities'], ['senses', 'Senses'], ['languages', 'Languages'], ['cr', 'Challenge'], ['quick', 'Table line']];

const _bpShut = new Set();

function _bpMarked(text) {
  return _uiEsc(text)
    .replace(/(\d+\s*[dк]\s*\d+(\s*[+\-−]\s*\d+)?)/g, '<span class="hi">$1</span>')
    .replace(/([+\-−]\d+)(?=\s(to hit|к попаданию))/g, '<span class="hi">$1</span>')
    .replace(/\n/g, '<br>');
}

// ── An entry's text with its marks (entryMarks.js, BACKLOG 378) ──
// What one page's render shares: the names it links, the ones met so far, whose crystals it shows. Set by bpHtml.
let _bpRc = null;

// The Reference's spells and the Bestiary's creatures of the page's system, the page's own creature left out.
function _bpMentionIdx(b) {
  const sys = gsOf(b), items = [];
  for (const r of spellBookIndex() || []) if (gsOf(r) === sys) items.push({ name: r.name, kind: 'spell' });
  for (const x of Object.values(cbState.blocks)) if (x && x.name && x.id !== b.id && gsOf(x) === sys) items.push({ name: x.name, kind: 'monster', id: x.id });
  return emIndex(items);
}

// A first mention's link; a counter right after a spell's stands inside it, as a caster's row shows it. In edit `tok` is
// the «@» mention it stands for, written back as that token.
function _bpPill(item, shown, cells, ed, tok) {
  // The words as the text has them, which edit writes back.
  const attrs = Object.assign({ contenteditable: ed ? 'false' : null, 'data-said': ed ? shown : null },
    tok ? { 'data-mk': tok.kind, 'data-mid': tok.id, 'data-mnm': item.name } : {},
    item.kind === 'spell' ? _bpSpellAttrs(item.name) : item.kind === 'article' ? { 'data-art': item.id } : { 'data-mon': item.id || '', 'data-kind': 'monster' });
  return uiMentionHtml({ kind: item.gone && 'miss', cls: 'em-mn', attrs, html: _uiEsc(uiCapital(shown)) + (item.kind === 'spell' ? cells : '') });
}

// A «@» mention's spell or creature as it is now: a rename shows the new name; one since deleted keeps the stored one.
function _bpMnItem(r) {
  if (r.kind === 'spell') { const x = (spellBookIndex() || []).find(s => s.uid === r.id); return { kind: 'spell', name: x ? x.name : r.name }; }
  if (r.kind === 'article') { const x = articleIndex().find(s => s.uid === r.id); return { kind: 'article', id: r.id, name: x ? x.name : r.name, gone: !x }; }
  // A creature a spell summons may come in after the spell: then its name finds it.
  const all = Object.values(cbState.blocks), b = all.find(x => x && x.uid === r.id) || all.find(x => x && articleName(x.name) === articleName(r.name));
  return { kind: 'monster', id: b ? b.id : '', name: b ? b.name : r.name, gone: !b };
}

const _bpDice = h => h.replace(/(\d+\s*[dк]\s*\d+(\s*[+\-−]\s*\d+)?)/g, '<span class="hi">$1</span>')
  .replace(/([+\-−]\d+)(?=\s(to hit|к попаданию))/g, '<span class="hi">$1</span>');

const _bpGlyph = (g, ed) => `<span class="em-g"${ed ? ` contenteditable="false" data-g="${g}"` : ''}>${uiAction(g)}</span>`;

const _bpStyled = (r, h) => { const i = r.i && h ? `<i>${h}</i>` : h; return r.b && h ? `<b>${i}</b>` : i; };

// One line's runs as html. Reading, `rc.n` keys the counters; editing (`ed`), every mark is an atom the caret steps over
// and the text stays raw, so `wrap` (dice, Pathfinder's bold words) applies only when reading.
function _bpRunsHtml(runs, rc, ed, wrap) {
  const parts = [];
  for (const r of runs) {
    if (r.k === 'ctr') { parts.push({ ctr: r.n }); continue; }
    if (r.k === 'glyph') { parts.push({ h: _bpGlyph(r.g, ed) }); continue; }
    if (r.k === 'mn') { const it = _bpMnItem(r); if (rc) emSee(rc.seen, it.name); parts.push({ pill: it, shown: it.name, tok: r }); continue; }
    let at = 0;
    for (const m of rc ? emMentions(r.s, rc.idx, rc.seen) : []) {
      parts.push({ ...r, s: r.s.slice(at, m.start) }, { pill: m.item, shown: r.s.slice(m.start, m.end) });
      at = m.end;
    }
    parts.push({ ...r, s: r.s.slice(at) });
  }
  let h = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.s !== undefined) { h += _bpStyled(p, ruleTextHtml(p.s, rc, ed, s => (ed ? _uiEsc(s) : (wrap || _bpDice)(_uiEsc(s))))); continue; }
    if (p.h) { h += p.h; continue; }
    if (p.ctr) { h += ed ? emCtrHtml(p.ctr) : uiCtlHtml({ cls: 'sp-lv em-ctr', gems: _bpGems(emCounterKey(rc.n, rc.ci++), p.ctr, rc.spent) }); continue; }
    const gap = parts[i + 1], next = gap && gap.s !== undefined && !gap.s.trim() ? parts[i + 2] : gap;
    // A counter right after a spell sits inside its link, editing too; the stored gap between them comes back on save.
    const inside = p.pill.kind === 'spell' && next && next.ctr;
    const cells = !inside ? '' : ed ? emCtrHtml(next.ctr, true) : _bpCells(emCounterKey(rc.n, rc.ci++), next.ctr, rc.spent);
    let pill = _bpPill(p.pill, p.shown, cells, ed, ed && p.tok);
    if (inside && ed) pill = pill.replace('<span ', `<span data-gap="${next === gap ? '' : _uiEsc(gap.s)}" `);
    h += pill;
    if (inside) i = parts.indexOf(next);
  }
  return h;
}

// A sidebar's and a reading's mark over their words.
const _BP_BOX = { side: ['boxed', 'Sidebar'], read: ['volume', 'Read to the players'] };
const _bpBox = (k, lines) => `<span class="em-bk"><span class="em-box ${k}">${uiNoteHtml({ cls: 'em-lb', attrs: { contenteditable: 'false' }, html: uiIcon(_BP_BOX[k][0], 12) + `<span>${t(_BP_BOX[k][1])}</span>` })}${
  lines.map(h => `<span class="em-bl">${h}</span>`).join('')}</span></span>`;

// A table: a row of one cell in a wider one names the rows under it, and a column of numbers stands centred.
const _BP_NUM = /^(?:[+\-−–—]?\d[\d\s–\-—+кd%.,/]*|—|–|-)?$/;
function _bpTable(rows, cell) {
  const n = Math.max(...rows.map(r => r.length)), body = rows.slice(1).filter(r => r.length === n), text = r => emPlain(emInlineText(r)).trim();
  const num = [...Array(n).keys()].map(i => body.length > 0 && body.some(r => text(r[i])) && body.every(r => _BP_NUM.test(text(r[i]))));
  return `<span class="em-bk"><span class="em-tb">${rows.map(r => `<span class="em-tr${n > 1 && r.length === 1 ? ' g' : ''}">${
    r.map((c, i) => `<span class="em-td${num[i] && r.length > 1 ? ' num' : ''}">${cell(c)}</span>`).join('')}</span>`).join('')}</span></span>`;
}

// An entry's blocks inside one paragraph: a list, a table, a sidebar and the like are block spans in it, so reading and edit (entryEditor.js)
// draw one shape and no parser splits the paragraph round them. Editing, an empty item, cell or last line holds a <br>
// for the caret.
function bpBlocksHtml(blocks, line, ed) {
  const hold = h => h || (ed ? '<br>' : '');
  return blocks.map((b, i) => {
    if (b.k === 'p') { const h = b.lines.map(line).join(ed ? '\n' : '<br>'); return i ? hold(h) : h; }
    if (b.k === 'list') return `<span class="em-bk em-ul">${b.items.map(it => `<span class="em-li">${hold(line(it))}</span>`).join('')}</span>`;
    if (b.k === 'sub') return b.lines.map(l => `<span class="em-bk em-sub">${hold(line(l))}</span>`).join('');
    if (b.k !== 'table') return _bpBox(b.k, b.lines.map(l => hold(line(l))));
    return _bpTable(b.rows, c => hold(line(c)));
  }).join('');
}

// An entry's text in reading, `lead` (the name, a counter plate) opening it.
function _bpRich(text, n, lead, wrap) {
  const rc = _bpRc ? Object.assign(_bpRc, { n, ci: 0 }) : null;
  return `<p>${lead || ''}${bpBlocksHtml(emParse(text), runs => _bpRunsHtml(runs, rc, false, wrap), false)}</p>`;
}

// ── Spells as rows (BACKLOG 304) ──
// A crystal spent on an entry belongs to this computer: its own key, outside sync and backup, never an edit of the
// entry. A fight copy's live on the row, `spent`, and travel with the fight.
const BP_SPENT_KEY = 'evermist.entrySpent';

let _bpSpent = null;   // read once, so a write the disk refused keeps its crystals on screen

function _bpSpentAll() {
  if (!_bpSpent) try { _bpSpent = JSON.parse(localStorage.getItem(BP_SPENT_KEY)); } catch (_) { /* unreadable: none spent */ }
  return _bpSpent && typeof _bpSpent === 'object' ? _bpSpent : (_bpSpent = {});
}

function bpEntrySpent(b) { return (b && b.uid && _bpSpentAll()[b.uid]) || {}; }

function _bpWriteSpent(all) {
  try { localStorage.setItem(BP_SPENT_KEY, JSON.stringify(all)); } catch (err) { uiSaveFailed('spent', err); }
}

function _bpSetEntrySpent(b, spent) {
  if (!b || !b.uid) return;
  const all = _bpSpentAll();
  if (Object.keys(spent).length) all[b.uid] = spent; else delete all[b.uid];
  _bpWriteSpent(all);
}

// At start-up: a deleted entry's crystals go with it.
function bpPruneEntrySpent(blocks) {
  const all = _bpSpentAll(), uids = new Set(Object.values(blocks).map(b => b.uid));
  const gone = Object.keys(all).filter(u => !uids.has(u));
  if (!gone.length) return;
  for (const u of gone) delete all[u];
  _bpWriteSpent(all);
}

// A key's crystals: how many, and how many of them are out. uiGemsHtml's option.
const _bpGems = (key, n, spent) => ({ n, spent: spellSpent(spent, key, n), cls: 'sp-pp', attrs: { 'data-sk': key, 'data-sn': n } });
const _bpCells = (key, n, spent) => uiGemsHtml(_bpGems(key, n, spent));

function _bpChip(g) {
  const n = g.kind === 'slots' ? (g.label.replace(/^l/, '1').match(/\d/) || [''])[0] : g.n;
  const chip = g.kind === 'will' ? '∞' : t(g.kind === 'slots' ? '{n} lvl' : g.kind === 'day' ? '{n}/day' : '{n}/day each', { n });
  return g.qual ? chip + ' ' + g.qual : chip;
}

// A spell's label names what the Reference opens on (spellLinks.js): its name, and the English one a Russian book prints.
const _bpSpellAttrs = (name, en) => ({ 'data-spell': name, 'data-spell-en': en || null });
// A spell in a caster's row: the link its name is in any text, its own crystals in it, a note after it.
const _bpSpell = (name, en, note, gems) => `<span class="sp-ln"><span>${uiMentionHtml({ attrs: _bpSpellAttrs(name, en), html: _uiEsc(uiCapital(name)) + (gems ? uiGemsHtml(gems) : '') })}${
  note ? ` <span class="mt">${_uiEsc(note)}</span>` : ''}</span></span>`;
// The creature's system and edition, which pick a spell's version.
const _bpSpellEd = b => ({ 'data-gs': gsOf(b), 'data-ed': spellEditionOf(b) });

function _bpSpells(e, r, spent) {
  if (_bpRc) for (const g of r.groups) for (const sp of g.spells) emSee(_bpRc.seen, sp.name);
  const keys = spellKeys(e.n, r.groups);
  const rows = r.groups.map((g, gi) => {
    const key = keys[gi].key;
    const lv = uiCtlHtml({ cls: 'sp-lv', title: g.label, label: _bpChip(g), gems: (g.kind === 'slots' || g.kind === 'day') && _bpGems(key, g.n, spent) });
    return `<div class="sp-grp">${lv}${g.spells.map((sp, si) => _bpSpell(sp.name, sp.en, sp.note, g.kind === 'dayEach' && _bpGems(keys[gi].spells[si], g.n, spent))).join('')}</div>`;
  }).join('');
  return `<div class="sp-cast"><p class="lead">${e.n ? `<span class="n">${_uiEsc(e.n)}.</span> ` : ''}${_bpMarked(r.lead)}</p>${rows}${
    r.tail ? `<p>${_bpMarked(r.tail)}</p>` : ''}</div>`;
}

// ── Counters (BACKLOG 308): a limited ability's plate and crystals, spent where a spell's are ──
const BP_USE_LABEL = { day: '{n}/day', shortRest: '{n}/short rest', longRest: '{n}/long rest', round: '{n}/round' };

// `lead`: the plate opens its paragraph.
function _bpCtr(key, n, kind, printed, spent, lead) {
  return uiCtlHtml({ kind: lead && 'lead', cls: 'sp-lv ctr', title: printed, label: t(BP_USE_LABEL[kind], { n }), gems: _bpGems(key, n, spent) });
}

// Every counter on the page with its key, so a repeated name keys the same on every render.
function _bpCounters(b, secs) {
  const found = [];
  for (const s of secs) for (const e of b.secs[s]) {
    const u = !e.h && !spellcastingRead(e.n, e.t) && usesFromName(e.n);
    if (u) found.push([e, u]);
  }
  const keys = usesKeys(found.map(([, u]) => u.name));
  return new Map(found.map(([e, u], i) => [e, { u, key: keys[i] }]));
}

// The legendary pool's plate sits in its heading; the count is read from the section's opening sentence.
function _bpPoolPlate(b, spent) {
  const intro = (b.secs['Legendary actions'] || [])[0], n = intro && !intro.n && legendaryPool(intro.t);
  return n ? _bpCtr(LU_POOL_KEY, n, 'round', String(intro.t).split(/(?<=\.)\s/)[0], spent) : '';
}

// A heading entry (`h`, a «/» Раздел, entryEditor.js): the section heading's look inside a section, the entries after it
// under it. 6.15.5 reads it as an entry with a name and no text.
const bpHeadHtml = e => uiHeadingHtml({ cls: 'em-hd', label: e.n });
const bpHeadEd = (p, e, x, ph = 'Section') => uiHeadingHtml({ cls: 'bp-ent em-hd', attrs: { 'data-ent': p }, before: emGripHtml(), html: _cbEd(p + '.n', e.n, ph), end: x });

// The page's own buttons while it is edited: an entry's ×, a section's, and what adds one more.
const bpXHtml = (attrs, cls = 'bp-x', title = 'Remove') => uiButtonHtml({ kind: 'icon', cls, icon: 'x', title: t(title), attrs: Object.assign({ tabindex: -1 }, attrs) });
const bpAddHtml = (attrs, label = 'Add', cls = 'bp-add', chevron = false) => uiButtonHtml({ cls, icon: 'plus', label: t(label), chevron, attrs: Object.assign({ tabindex: -1 }, attrs) });
// An entry's × on its first line, in the column after its text.
const bpXCell = x => `<span class="bp-xc">${x}</span>`;

// Editing, a caster's spells are its text again, so the rows come back from what was typed. `ctr` is the entry's counter.
function _bpEntry(e, spent, ed, ctr) {
  if (ed) {
    const p = `secs.${ed.sec}.${ed.i}`, x = bpXHtml({ 'data-delentry': ed.i });
    if (e.h) return bpHeadEd(p, e, x);
    return `<p class="bp-ent" data-ent="${p}">${emGripHtml()}<span>${_cbEd(p + '.n', e.n, 'Entry name', 'n')}<span class="n bp-dot">.</span> ${emEdHtml(p + '.t', e.t, 'What it does', _bpRc)}</span>${bpXCell(x)}</p>`;
  }
  if (e.h) return bpHeadHtml(e);
  const r = spellcastingRead(e.n, e.t);
  if (r) return _bpSpells(e, r, spent);
  const n = ctr ? ctr.u.name : e.n;
  return _bpRich(e.t, e.n, `${ctr ? _bpCtr(ctr.key, ctr.u.n, ctr.u.kind, ctr.u.printed, spent, true) : ''}${n ? `<span class="n">${_uiEsc(n)}.</span> ` : ''}`);
}

// One listener for both pages, so a click is counted once: the open page says whose crystals they are.
function bpWireSpells(el) {
  el.addEventListener('click', e => {
    if (slkClick(e) || ruleClick(e)) return;
    const art = !bs.editing && e.target.closest('[data-art]'), mon = !bs.editing && e.target.closest('[data-mon]');
    if (art) { slkOpenOn(art.dataset.art); return; }
    if (mon) { if (mon.dataset.mon) bestiaryOpenOn(mon.dataset.mon); return; }
    const cell = e.target.closest('.ui-gems > i');
    if (!cell || bs.editing) return;
    const pp = cell.parentElement, key = pp.dataset.sk, n = +pp.dataset.sn, row = bcRow(), b = !row && cbState.blocks[bs.open];
    if (!row && !b) return;
    const spent = spellToggle(row ? row.spent : bpEntrySpent(b), key, n, !cell.classList.contains('off'));
    if (row) { if (Object.keys(spent).length) row.spent = spent; else delete row.spent; cbSave(); } else _bpSetEntrySpent(b, spent);
    uiGemsSet(pp, spellSpent(spent, key, n));
    bpRestoreSync(el);
  });
}

// "Restore all" follows the page: the grey plate while a crystal is spent, resting and saying why while none is, and
// gone from a page with no crystal at all. ⚠ aria-disabled, not disabled, so its tooltip shows.
function bpRestoreSync(page) {
  const btn = page.querySelector('.bs-page-head .rs');
  if (!btn) return;
  if (!page.querySelector('.bs-page-body .sp-pp')) { btn.remove(); return; }
  const spent = !!page.querySelector('.bs-page-body .sp-pp > i.off');
  btn.setAttribute('aria-disabled', String(!spent));
  btn.classList.toggle('tertiary', !spent);
  btn.title = t(spent ? 'Restore all' : 'All crystals are full');
}

function bpRestoreHtml(attr) {
  return uiButtonHtml({ cls: 'rs', icon: 'reset', label: t('Restore all'), noI18n: true, attrs: { [attr]: 'restore' } });
}

// The words go only when the name would otherwise take a second line, or, a word too long to wrap, run under the buttons.
function bpFitHead(page) {
  const btn = page.querySelector('.bs-page-head .rs'), h2 = page.querySelector('.bs-page-head h2');
  if (!btn || !h2) return;
  btn.classList.remove('icon-only');
  const r = document.createRange();
  r.selectNodeContents(h2);
  const wraps = new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1;
  if (wraps || h2.scrollWidth > h2.clientWidth + 0.5) btn.classList.add('icon-only');
}

// `del`: it can be taken off the page; `head`: more of uiHeadingHtml's option (a count, a plate).
function _bpSection(key, title, body, del, head) {
  return `<div class="bp-sec ${_bpShut.has(key) ? 'shut' : ''}" data-fold="${key}"${del ? ` data-sec="${key}"` : ''}>${
    uiHeadingHtml(Object.assign({ fold: !_bpShut.has(key), label: t(title), end: del ? bpXHtml({ 'data-delsec': true }, 'bp-sx', 'Remove section') : '' }, head))}<div class="bp-sec-b">${body}</div></div>`;
}

// The sign hangs to the left of the digits, so a column of numbers centres on the digits alone.
function _bpSigned(v) {
  const m = String(v).match(/^([+\-−])(.*)$/);
  return m ? `<span class="bp-sn"><span class="sg">${m[1]}</span>${_uiEsc(m[2])}</span>` : _uiEsc(v);
}

function _bpAbMod(b, i) { return _bpSigned(combatAbilityMod(b.abil[i])); }
function _bpAbSave(b, i) { return _bpSigned(bsSave(b, i).value); }

// A score typed in edit mode moves its modifier, its save and Initiative at once.
function bpAbilSync(el, b, i) {
  const set = (sel, html) => { const x = el.querySelector(sel); if (x) x.innerHTML = html; };
  set(`[data-mod="${i}"]`, _bpAbMod(b, i));
  set(`[data-save="${i}"]`, _bpAbSave(b, i));
  if (+i === 1) set('[data-init]', _bpSigned(combatInitMod(b)));
}

function _bpAbilities(b, ed) {
  return uiLabelledHtml({ sub: { label: t('Abilities'), key: [t('Modifier'), t('Score'), t('Save')] }, html: `<div class="bp-ab">${CB_ABILITIES.map((k, i) => {
    const s = bsSave(b, i);
    return uiStatHtml({ kind: 'cell', label: t(k), value: _bpAbMod(b, i), valueAttrs: { 'data-mod': i }, note: ed ? _cbEd('abil.' + i, b.abil[i], '10') : _uiEsc(b.abil[i]),
      foot: _bpSigned(s.value), footOn: s.listed, footAttrs: { 'data-save': i } });
  }).join('')}</div>` });
}

// AC and HP are the numbers reached for mid-fight: large, the armour or the dice under them.
// Editing, the number and the note are two values that combatJoinBig puts back into one line.
function _bpBig(label, v, key) {
  if (key) {
    const p = combatSplitBig(v);
    return uiStatHtml({ label: t(label), value: _cbEd(key + '.n', p.n, '—'), note: _cbEd(key + '.note', p.note, '') });
  }
  const m = String(v || '').match(/^\s*(\d+)\s*(.*)$/);
  return uiStatHtml({ label: t(label), value: _uiEsc(m ? m[1] : v || '—'), note: m && m[2] ? _bpMarked(m[2].replace(/^\((.*)\)$/, '$1')) : undefined });
}
// A value of a few words beside the two; no value is a drawn dash.
const _bpMinor = (label, value, valueAttrs) => uiStatHtml({ kind: 'line', label: t(label), value: value || uiIcon('dash', 16), valueAttrs });

function _bpNotes(b) {
  return uiTextHtml({ ph: t('Tactics, where it lives in your campaign, what it knows'), cls: 'bp-notes', attrs: { 'data-notes': true } });
}

// Editing, the lines stand in a box of their own, so Add line keeps 8 under the last.
const bpKvs = rows => rows.length ? `<div class="bp-kvs">${rows.join('')}</div>` : '';

// Every line the page shows editing: one with a value, or one "Add line" just put there.
function _bpEditLines(b, shown) {
  const has = k => k === 'quick' ? b.quick !== undefined : !!String(b[k] || '').trim();
  const lines = BP_EDIT_LINES.filter(([k]) => has(k) || shown.has(k));
  const ph = k => k === 'quick' ? combatAttackLine(b) || '—' : '—';
  return bpKvs(lines.map(([k, label]) => uiKvHtml({ label: t(label), html: _cbEd(k, b[k] === undefined ? '' : b[k], ph(k)), attrs: { 'data-line': k } })))
    + (lines.length < BP_EDIT_LINES.length ? bpAddHtml({ 'data-addline': true }, 'Add line', 'bp-addline', true) : '');
}

function _bpEditSecs(b) {
  const secs = CB_SECTIONS.filter(s => b.secs[s]);
  const add = bpAddHtml({ 'data-addentry': true });
  return secs.map(s => _bpSection(s, s, b.secs[s].map((e, i) => _bpEntry(e, null, { sec: s, i })).join('') + add, true)).join('')
    + (secs.length < CB_SECTIONS.length ? bpAddHtml({ 'data-addsec': true }, 'Add section', 'bp-addsec') : '');
}

const _bpLine = (label, v) => v ? uiKvHtml({ label: t(label), html: ruleTextHtml(v, _bpRc, false, _uiEsc) }) : '';

// `ed` is edit mode: the same page with each value typeable, and the lines "Add line" has put there.
function _bpRead(b, noNotes, spent, ed) {
  const secs = CB_SECTIONS.filter(s => b.secs[s] && b.secs[s].length);
  const ctrs = ed ? null : _bpCounters(b, secs);
  const meta = ed ? `<div class="mt">${_cbEd('meta', b.meta, 'Size, type, alignment')}</div>` : b.meta ? `<div class="mt">${_uiEsc(b.meta)}</div>` : '';
  return uiPageHtml({ cls: 'bp-read' + (ed ? ' bp-ed' : ''), attrs: Object.assign({ 'data-no-i18n': true }, _bpSpellEd(b)), html: `${meta}
    <div class="bp-vitals">${_bpBig('Armor Class', b.ac, ed && 'ac')}${_bpBig('Hit Points', b.hp, ed && 'hp')}${
  _bpMinor('Initiative', _bpSigned(combatInitMod(b)), { 'data-init': true })}${_bpMinor('Speed', ed ? _cbEd('speed', b.speed, '—') : _uiEsc(b.speed || ''))}</div>
    ${_bpAbilities(b, ed)}
    <div class="bp-lines">${ed ? _bpEditLines(b, ed.lines) : BP_LINES.map(([k, label]) => _bpLine(label, b[k])).join('')
      + uiKvHtml({ label: t('Challenge'), html: `<span class="hi">${_uiEsc(b.cr || '—')}</span>` })}</div>
    ${ed ? _bpEditSecs(b) : secs.map(s => _bpSection(s, s, b.secs[s].map(e => _bpEntry(e, spent, null, ctrs.get(e))).join(''), false,
      s === 'Legendary actions' && { end: _bpPoolPlate(b, spent) })).join('')}
    ${_bpLore(b, ed)}
    ${_bpTail(b, noNotes)}` });
}

// What the monster is, on both systems' pages: its paragraphs, or the field while editing.
function _bpLore(b, ed) {
  if (ed) return _bpSection('lore', 'Lore', `<p>${_cbEd('lore', b.lore, 'What the monster is, where it lives, how it fights', 'long')}</p>`);
  const lore = String(b.lore || '').split(/\n{2,}/).filter(Boolean);
  return lore.length ? _bpSection('lore', 'Lore', lore.map(p => `<p>${_uiEsc(p)}</p>`).join('')) : '';
}

function _bpTail(b, noNotes) {
  return noNotes ? '' : _bpSection('notes', 'Your notes', _bpNotes(b)) + _bpSection('appears', 'Appears in', '<div class="bp-ap" data-appears></div>', false, { count: '' });
}

// ── A Pathfinder 2e creature (BACKLOG 360): the book's order, every trait a tag. Its edit mode is pf2Edit.js. ──
// Pathfinder's Russian names a size its own way (Крупный, Небольшой), so its sizes carry keys of their own.
const PF2_SIZE = { tiny: 'PF2 size: Tiny', small: 'PF2 size: Small', medium: 'PF2 size: Medium', large: 'PF2 size: Large', huge: 'PF2 size: Huge', gargantuan: 'PF2 size: Gargantuan' };
const _pfSize = k => t(k).replace(/^PF2 size: /, '');
// Pathfinder's own words where D&D's differ: pf2.ru's «Класс брони» and «Пункты здоровья».
const _pfWord = k => t(k).replace(/^PF2: /, '');
const PF2_RARITY = { uncommon: 'Uncommon', rare: 'Rare', unique: 'Unique' };
const PF2_MODS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'];
const PF2_SUB = /(^|(?<!&#?\w+)[.;]\s+)(Frequency|Trigger|Requirements?|Effect|Critical Success|Success|Critical Failure|Failure|Stage \d+|Saving Throw|Maximum Duration|Частота|Триггер|Условие|Требования|Эффект|Критический успех|Успех|Критический провал|Провал|Стадия \d+|Испытание|Максимальная длительность)(?=\s)/g;
const PF2_AT_WILL = /\s*\((?:at will|неограниченно)\)/i, PF2_TIMES = /\s*\([×x](\d+)\)/;

const _pfTags = list => list.filter(Boolean).map(s => uiThingHtml({ kind: 'text', inner: `<span class="tx">${_uiEsc(_p2Cap(s))}</span>` })).join('');

// The sign's box is a third of its width and overflows to the left, so the number centres as if the sign were half.
function _pfNum(v) {
  const m = String(v || '').match(/^([+\-−])(.*)$/);
  return m ? `<span class="pf-n"><span class="sg">${m[1] === '-' ? '−' : m[1]}</span>${_uiEsc(m[2])}</span>` : _uiEsc(v || '—');
}

function _pfSaves(s) {
  const v = re => (String(s || '').match(re) || [])[1] || '—';
  return { fort: v(/Fort ([+\-−]?\d+)/), ref: v(/Ref ([+\-−]?\d+)/), will: v(/Will ([+\-−]?\d+)/), note: String(s || '').split(';').slice(1).join(';').trim() };
}

// The action glyph leads the name, centred on it.
function _pfName(n, cost) {
  const parts = cost ? cost.split('-') : [];
  return `<span class="n">${parts.length ? `<span class="pf-g">${parts.map(uiAction).join('<span class="mt small">–</span>')}</span>` : ''}${_uiEsc(n)}</span>`;
}

const _pfBold = h => h.replace(PF2_SUB, '$1<b>$2</b>');
const _pfText = (s, n) => s ? _bpRich(_p2Cap(s), n, '', _pfBold) : '';
const _pfAbility = e => e.h ? bpHeadHtml(e) : `<div class="pf-ab"><div class="pf-ah">${_pfName(e.n, e.cost)}${_pfTags(e.traits || [])}</div>${_pfText(e.t, e.n)}</div>`;

// The multiple attack penalty: -5 and -10, an agile weapon's -4 and -8.
// «+12/7/2»: the plus only on the first bonus, a negative keeps its sign.
function _pfMap(s) {
  const n = parseInt(String(s.bonus).replace('−', '-'), 10), ag = /agile|быстр/i.test((s.traits || []).join(' '));
  return [n, n - (ag ? 4 : 5), n - (ag ? 8 : 10)].map((v, i) => (v < 0 ? '−' : i ? '' : '+') + Math.abs(v));
}

// A hazard's strike that takes no multiple attack penalty (`noMap`) shows one bonus.
function _pfStrikeHtml(s, noMap) {
  const map = s.bonus ? `<span class="pf-map">${_pfMap(s).slice(0, noMap ? 1 : 3).map(v => `<span>${v}</span>`).join('<span class="mt">/</span>')}</span>` : '';
  const hit = s.damage || s.effect;
  return `<div class="pf-ab"><div class="pf-ah">${_pfName(_p2Cap(s.n), s.cost)}${map}${_pfTags([t(s.kind === 'ranged' ? 'Ranged' : 'Melee'), ...(s.traits || [])])}</div>${
    hit ? `<p><b>${t(s.damage ? 'Damage' : 'Effect')}</b> ${_uiEsc(hit)}</p>` : _pfText(s.bonus ? '' : s.t)}</div>`;
}
const _pfStrike = s => _pfStrikeHtml(s, false);

// One block per way of casting, a row per rank. Every spell is a link, one cast once per copy with its
// crystals in it; a spontaneous rank's slots and a focus pool lead their row as plates.
function _pfSpells(sp, spent) {
  const key = (...p) => ['pf', sp.n, ...p].join('|');
  const note = s => { const m = s.match(/^(.*?)\s*\((.+)\)$/); return m ? [m[1], m[2]] : [s, '']; };
  const plate = (label, k, n) => uiCtlHtml({ cls: 'sp-lv', label, gems: _bpGems(k, n, spent) });
  const link = (s, k, n) => { const [a, b] = note(s); return _bpSpell(a, null, b, k && _bpGems(k, n, spent)); };
  const ranked = new Map(), free = { cantrip: [], constant: [] };
  if (_bpRc) for (const r of sp.ranks) for (const x of r.spells) emSee(_bpRc.seen, note(x.replace(PF2_AT_WILL, '').replace(PF2_TIMES, '').trim())[0]);
  let pool = !!sp.focus;
  sp.ranks.forEach((r, ri) => {
    const kind = /^(?:Cantrips|Фокусы)/.test(r.rank) ? 'cantrip' : /^(?:Constant|Постоянные)/.test(r.rank) ? 'constant' : '';
    const spells = r.spells.map(x => ({ will: PF2_AT_WILL.test(x), x: +((x.match(PF2_TIMES) || [])[1] || 1), name: _p2Cap(x.replace(PF2_AT_WILL, '').replace(PF2_TIMES, '').trim()) }));
    if (kind) { free[kind].push(...spells.map(s => link(s.name))); return; }
    const n = (r.rank.match(/\d+/) || [''])[0], row = ranked.get(n) || { lead: '', spent: '', free: '' };
    const spends = s => !s.will && !sp.focus && !r.slots;
    if (r.slots) row.lead += plate(t('Slots'), key(ri), +r.slots);
    else if (pool && spells.some(s => !s.will)) { row.lead = plate(t('Focus points'), key('fp'), +sp.focus); pool = false; }
    spells.forEach((s, si) => { if (spends(s)) row.spent += link(s.name, key(ri, si), s.x); else row.free += link(s.name); });
    ranked.set(n, row);
  });
  const rows = [...ranked].sort((a, b) => b[0] - a[0]).map(([n, r]) => [n ? _uiEsc(t('{n} rank', { n })) : '', r.lead + r.spent + r.free]);
  if (free.cantrip.length) rows.push([_uiEsc(t('Cantrips')), free.cantrip.join('')]);
  if (free.constant.length) rows.push([_uiEsc(t('Constant')), free.constant.join('')]);
  // No row with a label, no label column: the spells start under the block's name.
  const bare = rows.every(([k]) => !k);
  const cells = rows.map(([k, v]) => `${bare ? '' : `<div class="pfE-k k"><span>${k}</span></div>`}<div class="pfE-v">${v}</div>`);
  const dc = [sp.dc && t('DC {n}', { n: sp.dc }), sp.attack && t('attack {n}', { n: sp.attack })].filter(Boolean).join(', ');
  return `<div class="pfE"><div class="pfE-t"><span class="n">${_uiEsc(sp.n)}</span>${dc ? `<span class="m mt small">${_uiEsc(dc)}</span>` : ''}</div><div class="pfE-g${bare ? ' bare' : ''}">${cells.join('')}</div></div>`;
}

// «Recall Knowledge: DC 18, Humanoid (Society)», derived from the level, rarity and type (pf2Traits.js); no level, no line.
const PF2_SKILL_WORD = { Arcana: 'PF2 skill: Arcana', Crafting: 'PF2 skill: Crafting', Nature: 'PF2 skill: Nature',
  Occultism: 'PF2 skill: Occultism', Religion: 'PF2 skill: Religion', Society: 'PF2 skill: Society' };
function _pfRecall(b) {
  const rk = pf2RecallKnowledge(b), word = k => t(k).replace(/^PF2 \w+: /, '');
  if (!rk) return '';
  const types = rk.types.map(x => `${word(pf2TraitLabel(x.type))} (${x.skills.map(k => word(PF2_SKILL_WORD[k])).join(', ')})`);
  return uiKvHtml({ label: t('Recall Knowledge'), html: _uiEsc([t('DC {n}', { n: rk.dc }), ...types].join(', ')) });
}

// A section of a page there is something for, and which entries are strikes.
const _pfSec = (key, title, list, fn) => list.length ? _bpSection(key, title, list.map(fn).join('')) : '';
const _pfIsStrike = e => e.kind === 'melee' || e.kind === 'ranged';

function _bpPf2Read(b, noNotes, spent, ed) {
  if (b.kind === 'hazard') return pf2HazardHtml(b, noNotes, ed);
  if (ed) return pf2EditHtml(b, noNotes, ed);
  const secs = Object.assign({ Top: [], Defense: [], Offense: [] }, b.secs), off = secs.Offense, sv = _pfSaves(b.saves);
  const card = (k, v) => uiStatHtml({ kind: 'cell', label: t(k), value: _pfNum(v) });
  return uiPageHtml({ cls: 'bp-read pf2', attrs: Object.assign({ 'data-no-i18n': true }, _bpSpellEd(b)), html: `<div class="pf-tags">${_pfTags([t('Level {n}', { n: bsRank(b) }), PF2_RARITY[b.rarity] && t(PF2_RARITY[b.rarity]), PF2_SIZE[b.size] && _pfSize(PF2_SIZE[b.size]), ...(b.traits || [])])}</div>
    <div class="bp-vitals">${_bpBig(_pfWord('PF2: Armor Class'), b.ac)}${_bpBig(_pfWord('PF2: Hit Points'), b.hp)}${
  _bpMinor('Perception', _pfNum(b.perception))}${_bpMinor('Speed', _uiEsc(b.speed || ''))}</div>
    <div class="bp-lines">${_pfRecall(b)}${_bpLine('Senses', b.senses)}${_bpLine('Languages', b.languages)}${_bpLine('Skills', b.skills)}${_bpLine('Items', b.items)}</div>
    ${uiLabelledHtml({ label: t('Modifiers'), html: `<div class="bp-ab">${PF2_MODS.map((k, i) => card(k, (b.abil || [])[i])).join('')}</div>` })}
    ${uiLabelledHtml({ label: t('Saving Throws'), html: `<div class="bp-ab pf-saves">${card('Fortitude', sv.fort)}${card('Reflex', sv.ref)}${card('Will', sv.will)}</div>` })}
    <div class="bp-lines">${_bpLine('Saving Throws', sv.note)}${_bpLine('Immunities', b.immune)}${_bpLine('Weaknesses', b.vuln)}${_bpLine('Resistances', b.resist)}</div>
    ${_pfSec('pf-top', 'Traits', secs.Top, _pfAbility)}${_pfSec('pf-def', 'Defense', secs.Defense, _pfAbility)}
    ${_pfSec('pf-str', 'Strikes', off.filter(_pfIsStrike), _pfStrike)}${_pfSec('pf-sp', 'Spells', off.filter(e => e.kind === 'spells'), e => _pfSpells(e, spent))}
    ${_pfSec('pf-act', 'Actions', off.filter(e => !e.kind), _pfAbility)}
    ${_bpLore(b)}
    ${_bpTail(b, noNotes)}` });
}

// The lines "Add line" put on the page while it is edited; a fresh Edit, or another page, starts with none.
// Opens the section `f` stands in: folded on one page, it is folded on all, and an entry added to it has to be seen.
function bpUnfold(f) {
  const sec = f.closest('.bp-sec.shut');
  if (!sec) return;
  _bpShut.delete(sec.dataset.fold);
  sec.classList.remove('shut');
  sec.querySelector('.ui-heading').setAttribute('aria-expanded', 'true');
}

const bpAddedLines = new Set();
let _bpLinesOf = null;

// The lines drawn again after one is added or emptied, the caret kept in the value it was in or put in `focus`.
function bpLinesRedraw(el, b, focus) {
  const box = el.querySelector('.bp-ed .bp-lines');
  if (!box) return;
  const a = document.activeElement, k = focus || (a && box.contains(a) && a.dataset.p);
  box.innerHTML = _bpEditLines(b, bpAddedLines);
  const f = k && box.querySelector(`[data-p="${k}"]`);
  if (!f) return;
  f.focus();
  document.getSelection().selectAllChildren(f);
  document.getSelection().collapseToEnd();
}

// The notes field is the Notes window's editor, filled from the stored text after the page is drawn, and "Appears in"
// lists the notes that mention `b`, the entry (a fight row's copy shows its entry's).
function bpMount(page, b) {
  const f = page.querySelector('[data-notes]');
  if (!f) return;
  neInit(f);
  f.dataset.neKey = 'monster:' + b.id;
  f.value = b.notes || '';
  page.querySelector('[data-appears]').dataset.id = b.id;
  bpAppearsSync();
}

// The open page's "Appears in", rebuilt only when what it lists may have changed (mxBump calls it).
function bpAppearsSync() {
  const box = document.querySelector('#bs-page [data-appears]'), b = box && cbState.blocks[box.dataset.id];
  if (!b) return;
  const reading = searchReading(), sig = b.id + '|' + mxRev() + '|' + (reading ? 1 : 0);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  const rows = mxAppearsIn(mxRefOf({ tg: { kind: 'monster', id: b.id }, block: b }), 'monster:' + b.id);
  box.closest('.bp-sec').querySelector('.ui-heading > .mt').textContent = String(rows.length);
  box.textContent = '';
  naFill(box, rows, reading);
}

// `noNotes` for a fight's copy with no entry behind it: the notes are an entry's, and it has none. `spent` is whose
// crystals the page shows: the entry's on this computer, or the fight row's.
function bpHtml(b, editing, noNotes, spent) {
  if (!editing || _bpLinesOf !== b) { bpAddedLines.clear(); _bpLinesOf = editing ? b : null; }
  _bpRc = { idx: _bpMentionIdx(b), seen: new Set(), spent, n: '', ci: 0, ...ruleRc(b) };
  try { return (gsOf(b) === GS_PF2 ? _bpPf2Read : _bpRead)(b, noNotes, spent, editing && { lines: bpAddedLines }); } finally { _bpRc = null; }
}

// `ed` as cbWireEditor takes it, so the values and the notes field report the same way.
function bpWire(el, ed) {
  cbWireEditor(el, ed);
  el.addEventListener('input', e => {
    const b = ed.block(), f = e.target.dataset;
    if (!b || f.notes === undefined) return;
    b.notes = neStoredText(e.target);
    mxBump();
    cbSaveSoon();
  });
  // The notes are read again on focus: the AI assistant or a fight row's copy may have written them since.
  el.addEventListener('focusin', e => {
    const b = ed.block();
    if (b && e.target.dataset && e.target.dataset.notes !== undefined && e.target.value !== (b.notes || '')) e.target.value = b.notes || '';
  });
  el.addEventListener('click', e => {
    if (e.target.closest('.bp-ap') && naClick(e)) return;
    const h = !e.target.closest('button, .ctr') && e.target.closest('.ui-heading:not(.em-hd)');
    const sec = h && h.closest('[data-fold]');
    if (!sec) return;
    const k = sec.dataset.fold;
    if (_bpShut.has(k)) _bpShut.delete(k); else _bpShut.add(k);
    h.setAttribute('aria-expanded', String(!sec.classList.toggle('shut')));
  });
}
