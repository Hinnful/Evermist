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
  return _cbEsc(text)
    .replace(/(\d+\s*[dк]\s*\d+(\s*[+\-−]\s*\d+)?)/g, '<span class="bp-hi">$1</span>')
    .replace(/([+\-−]\d+)(?=\s(to hit|к попаданию))/g, '<span class="bp-hi">$1</span>')
    .replace(/\n/g, '<br>');
}

// ── Spells as rows (BACKLOG 304) ──
// A crystal spent on an entry belongs to this computer: its own key, outside sync and backup, never an edit of the
// entry. A fight copy's live on the row, `spent`, and travel with the fight.
const BP_SPENT_KEY = 'evermist.entrySpent';
const BP_GEM = '<svg viewBox="0 0 9 13"><polygon class="f" points="4.5,0.6 8.4,4 8.4,9 4.5,12.4 0.6,9 0.6,4"/><polygon class="t" points="4.5,0.6 8.4,4 4.5,5.4 0.6,4"/><polygon class="o" points="4.5,0.8 8.3,4.05 8.3,8.95 4.5,12.2 0.7,8.95 0.7,4.05"/></svg>';

function _bpSpentAll() {
  try { const v = JSON.parse(localStorage.getItem(BP_SPENT_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; }
}

function bpEntrySpent(b) { return (b && b.uid && _bpSpentAll()[b.uid]) || {}; }

function _bpWriteSpent(all) {
  try { localStorage.setItem(BP_SPENT_KEY, JSON.stringify(all)); } catch (err) { console.error('Saving spent spell slots failed:', err); }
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

function _bpCellClass(i, n, s) { return i >= n - s ? 'off' : ''; }

function _bpCells(key, n, spent) {
  const s = spellSpent(spent, key, n);
  let h = `<span class="sp-pp" data-sk="${_cbEsc(key)}" data-sn="${n}">`;
  for (let i = 0; i < n; i++) h += `<i class="${_bpCellClass(i, n, s)}">${BP_GEM}</i>`;
  return h + '</span>';
}

function _bpChip(g) {
  const n = g.kind === 'slots' ? (g.label.replace(/^l/, '1').match(/\d/) || [''])[0] : g.n;
  const chip = g.kind === 'will' ? '∞' : t(g.kind === 'slots' ? '{n} lvl' : g.kind === 'day' ? '{n}/day' : '{n}/day each', { n });
  return g.qual ? chip + ' ' + g.qual : chip;
}

// A spell's label names what the Spell Book opens on (spellLinks.js): its name, and the English one a Russian book prints.
const _bpSpellRef = (name, en) => ` data-spell="${_cbEsc(name)}"${en ? ` data-spell-en="${_cbEsc(en)}"` : ''}`;
// The creature's system and edition, which pick a spell's version.
const _bpSpellEd = b => ` data-gs="${gsOf(b)}" data-ed="${_cbEsc(spellEditionOf(b))}"`;

function _bpSpells(e, r, spent) {
  const keys = spellKeys(e.n, r.groups);
  const rows = r.groups.map((g, gi) => {
    const key = keys[gi].key;
    const lv = `<span class="ui-thing-ctl sp-lv" title="${_cbEsc(g.label)}"><span class="tx">${_cbEsc(_bpChip(g))}</span>${g.kind === 'slots' || g.kind === 'day' ? _bpCells(key, g.n, spent) : ''}</span>`;
    return `<div class="sp-grp">${lv}${g.spells.map((sp, si) => {
      const each = g.kind === 'dayEach', k = each ? keys[gi].spells[si] : '';
      return `<span class="ui-thing text sp-sp${each && spellSpent(spent, k, g.n) >= g.n ? ' done' : ''}"${_bpSpellRef(sp.name, sp.en)}><span class="tx">${_cbEsc(sp.name)}${
        sp.note ? ` <span class="tag">${_cbEsc(sp.note)}</span>` : ''}</span>${each ? _bpCells(k, g.n, spent) : ''}</span>`;
    }).join('')}</div>`;
  }).join('');
  return `<div class="sp-cast"><p class="lead">${e.n ? `<span class="n">${_cbEsc(e.n)}.</span> ` : ''}${_bpMarked(r.lead)}</p>${rows}${
    r.tail ? `<p>${_bpMarked(r.tail)}</p>` : ''}</div>`;
}

// ── Counters (BACKLOG 308): a limited ability's plate and crystals, spent where a spell's are ──
const BP_USE_LABEL = { day: '{n}/day', shortRest: '{n}/short rest', longRest: '{n}/long rest', round: '{n}/round' };

function _bpCtr(key, n, kind, printed, spent) {
  return `<span class="ui-thing-ctl sp-lv ctr" title="${_cbEsc(printed)}"><span class="tx">${_cbEsc(t(BP_USE_LABEL[kind], { n }))}</span>${_bpCells(key, n, spent)}</span>`;
}

// Every counter on the page with its key, so a repeated name keys the same on every render.
function _bpCounters(b, secs) {
  const found = [];
  for (const s of secs) for (const e of b.secs[s]) {
    const u = !spellcastingRead(e.n, e.t) && usesFromName(e.n);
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

// Editing, a caster's spells are its text again, so the rows come back from what was typed. `ctr` is the entry's counter.
function _bpEntry(e, spent, ed, ctr) {
  if (ed) {
    const p = `secs.${ed.sec}.${ed.i}`;
    return `<p class="bp-ent">${_cbEd(p + '.n', e.n, 'Entry name', 'n')}<span class="n bp-dot">.</span> ${_cbEd(p + '.t', e.t, 'What it does', 'bp-t')}`
      + `<button tabindex="-1" class="ui-btn icon bp-x" data-delentry="${ed.i}" title="${_cbEsc(t('Remove'))}">${CB_ICON_X}</button></p>`;
  }
  const r = spellcastingRead(e.n, e.t);
  if (r) return _bpSpells(e, r, spent);
  const n = ctr ? ctr.u.name : e.n;
  return `<p>${ctr ? _bpCtr(ctr.key, ctr.u.n, ctr.u.kind, ctr.u.printed, spent) : ''}${n ? `<span class="n">${_cbEsc(n)}.</span> ` : ''}${_bpMarked(e.t)}</p>`;
}

// One listener for both pages, so a click is counted once: the open page says whose crystals they are.
function bpWireSpells(el) {
  el.addEventListener('click', e => {
    if (slkClick(e)) return;
    const cell = e.target.closest('.sp-pp > i');
    if (!cell || bs.editing) return;
    const pp = cell.parentElement, key = pp.dataset.sk, n = +pp.dataset.sn, row = bcRow(), b = !row && cbState.blocks[bs.open];
    if (!row && !b) return;
    const spent = spellToggle(row ? row.spent : bpEntrySpent(b), key, n, !cell.classList.contains('off'));
    if (row) { if (Object.keys(spent).length) row.spent = spent; else delete row.spent; cbSave(); } else _bpSetEntrySpent(b, spent);
    const s = spellSpent(spent, key, n);
    [...pp.children].forEach((c, i) => { c.className = _bpCellClass(i, n, s); });
    if (pp.parentElement.classList.contains('sp-sp')) pp.parentElement.classList.toggle('done', s >= n);
    bpRestoreSync(el);
  });
}

// "Restore all" follows the page: the grey plate while a crystal is spent, resting and saying why while none is, and
// gone from a page with no crystal at all. ⚠ aria-disabled, not disabled, so its tooltip shows.
function bpRestoreSync(page) {
  const btn = page.querySelector('.bs-tools .rs');
  if (!btn) return;
  if (!page.querySelector('.bs-page-body .sp-pp')) { btn.remove(); return; }
  const spent = !!page.querySelector('.bs-page-body .sp-pp > i.off');
  btn.setAttribute('aria-disabled', String(!spent));
  btn.classList.toggle('tertiary', !spent);
  btn.title = t(spent ? 'Restore all' : 'All crystals are full');
}

function bpRestoreHtml(attr) {
  return `<button class="ui-btn rs" ${attr}="restore">${uiIcon('reset')}<span data-no-i18n>${_cbEsc(t('Restore all'))}</span></button>`;
}

// The words go only when the name would otherwise take a second line, or, a word too long to wrap, run under the buttons.
function bpFitHead(page) {
  const btn = page.querySelector('.bs-tools .rs'), h2 = page.querySelector('.bs-page-head h2');
  if (!btn || !h2) return;
  btn.classList.remove('icon-only');
  const r = document.createRange();
  r.selectNodeContents(h2);
  const wraps = new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1;
  if (wraps || h2.scrollWidth > h2.clientWidth + 0.5) btn.classList.add('icon-only');
}

function _bpSection(key, title, body, del, plate) {
  return `<div class="bp-sec ${_bpShut.has(key) ? 'shut' : ''}" data-fold="${key}"${del ? ` data-sec="${key}"` : ''}>
    <div class="bp-sec-h"><span class="car">▼</span><span class="tl">${t(title)}</span>${plate || ''}${del
  ? `<button tabindex="-1" class="ui-btn icon bp-sx" data-delsec title="${_cbEsc(t('Remove section'))}">${CB_ICON_X}</button>` : ''}</div><div class="bp-sec-b">${body}</div></div>`;
}

// The sign hangs to the left of the digits, so a column of numbers centres on the digits alone.
function _bpSigned(v) {
  const m = String(v).match(/^([+\-−])(.*)$/);
  return m ? `<span class="bp-sn"><span class="sg">${m[1]}</span>${_cbEsc(m[2])}</span>` : _cbEsc(v);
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
  return `<div class="bp-ab-cap"><span class="t">${t('Abilities')}</span>
      <span class="bp-key"><span class="km">${t('Modifier')}</span><span class="ks">${t('Score')}</span><span class="kv">${t('Save')}</span></span></div>
    <div class="bp-ab">${CB_ABILITIES.map((k, i) => {
    const s = bsSave(b, i);
    return `<div class="bp-ab-c"><div class="k">${t(k)}</div><div class="m" data-mod="${i}">${_bpAbMod(b, i)}</div>
      ${ed ? _cbEd('abil.' + i, b.abil[i], '10', 'sc', 'div') : `<div class="sc">${_cbEsc(b.abil[i])}</div>`}<div class="s ${s.listed ? 'pro' : ''}" data-save="${i}">${_bpSigned(s.value)}</div></div>`;
  }).join('')}</div>`;
}

// AC and HP are the numbers reached for mid-fight: large, the armour or the dice under them.
// Editing, the number and the note are two values that combatJoinBig puts back into one line.
function _bpBig(label, v, key) {
  if (key) {
    const p = combatSplitBig(v);
    return `<div class="bp-big"><div class="k">${t(label)}</div>${_cbEd(key + '.n', p.n, '—', 'v', 'div')}${_cbEd(key + '.note', p.note, '', 'sub', 'div')}</div>`;
  }
  const m = String(v || '').match(/^\s*(\d+)\s*(.*)$/);
  return `<div class="bp-big"><div class="k">${t(label)}</div><div class="v">${_cbEsc(m ? m[1] : v || '—')}</div>${
    m && m[2] ? `<div class="sub">${_bpMarked(m[2].replace(/^\((.*)\)$/, '$1'))}</div>` : ''}</div>`;
}

function _bpNotes(b) {
  return `<div class="bp-notes" data-notes placeholder="${_cbEsc(t('Tactics, where it lives in your campaign, what it knows'))}"></div>`;
}

// Every line the page shows editing: one with a value, or one "Add line" just put there.
function _bpEditLines(b, shown) {
  const has = k => k === 'quick' ? b.quick !== undefined : !!String(b[k] || '').trim();
  const lines = BP_EDIT_LINES.filter(([k]) => has(k) || shown.has(k));
  const ph = k => k === 'quick' ? combatAttackLine(b) || '—' : '—';
  return lines.map(([k, label]) => `<div class="bp-kv" data-line="${k}"><b>${t(label)}:</b> ${_cbEd(k, b[k] === undefined ? '' : b[k], ph(k))}</div>`).join('')
    + (lines.length < BP_EDIT_LINES.length ? `<button tabindex="-1" class="ui-btn bp-addline" data-addline>${uiIcon('plus')}<span>${t('Add line')}</span><span class="ui-chev"></span></button>` : '');
}

function _bpEditSecs(b) {
  const secs = CB_SECTIONS.filter(s => b.secs[s]);
  const add = `<button tabindex="-1" class="ui-btn bp-add" data-addentry>${uiIcon('plus')}<span>${t('Add')}</span></button>`;
  return secs.map(s => _bpSection(s, s, b.secs[s].map((e, i) => _bpEntry(e, null, { sec: s, i })).join('') + add, true)).join('')
    + (secs.length < CB_SECTIONS.length ? `<button tabindex="-1" class="ui-btn bp-addsec" data-addsec>${uiIcon('plus')}<span>${t('Add section')}</span></button>` : '');
}

// `ed` is edit mode: the same page with each value typeable, and the lines "Add line" has put there.
function _bpRead(b, noNotes, spent, ed) {
  const line = (label, v) => v ? `<div class="bp-kv"><b>${t(label)}:</b> ${_cbEsc(v)}</div>` : '';
  const secs = CB_SECTIONS.filter(s => b.secs[s] && b.secs[s].length);
  const ctrs = ed ? null : _bpCounters(b, secs);
  const meta = ed ? `<div class="bp-meta">${_cbEd('meta', b.meta, 'Size, type, alignment')}</div>` : b.meta ? `<div class="bp-meta">${_cbEsc(b.meta)}</div>` : '';
  return `<div class="bp-read${ed ? ' bp-ed' : ''}"${_bpSpellEd(b)} data-no-i18n>
    ${meta}
    <div class="bp-vitals">${_bpBig('Armor Class', b.ac, ed && 'ac')}${_bpBig('Hit Points', b.hp, ed && 'hp')}
      <div class="bp-minor"><span class="k">${t('Initiative')}</span><b class="bp-hi" data-init>${_bpSigned(combatInitMod(b))}</b></div>
      <div class="bp-minor"><span class="k">${t('Speed')}</span><b>${ed ? _cbEd('speed', b.speed, '—') : b.speed ? _cbEsc(b.speed) : uiIcon('dash', 16, 2.4)}</b></div></div>
    ${_bpAbilities(b, ed)}
    <div class="bp-lines">${ed ? _bpEditLines(b, ed.lines) : BP_LINES.map(([k, label]) => line(label, b[k])).join('')
      + `<div class="bp-kv"><b>${t('Challenge')}:</b> <span class="bp-hi">${_cbEsc(b.cr || '—')}</span></div>`}</div>
    ${ed ? _bpEditSecs(b) : secs.map(s => _bpSection(s, s, b.secs[s].map(e => _bpEntry(e, spent, null, ctrs.get(e))).join(''), false,
      s === 'Legendary actions' && _bpPoolPlate(b, spent))).join('')}
    ${_bpLore(b, ed)}
    ${_bpTail(b, noNotes)}
  </div>`;
}

// What the monster is, on both systems' pages: its paragraphs, or the field while editing.
function _bpLore(b, ed) {
  if (ed) return _bpSection('lore', 'Lore', `<p class="bp-lore-ed">${_cbEd('lore', b.lore, 'What the monster is, where it lives, how it fights', 'bp-t')}</p>`);
  const lore = String(b.lore || '').split(/\n{2,}/).filter(Boolean);
  return lore.length ? _bpSection('lore', 'Lore', lore.map(p => `<p>${_cbEsc(p)}</p>`).join('')) : '';
}

function _bpTail(b, noNotes) {
  return noNotes ? '' : _bpSection('notes', 'Your notes', _bpNotes(b)) + _bpSection('appears', 'Appears in', '<div class="bp-ap" data-appears></div>', false, '<span class="n"></span>');
}

// ── A Pathfinder 2e creature (BACKLOG 360): the book's order, every trait a tag. Its edit mode is pf2Edit.js. ──
// Pathfinder's Russian names a size its own way (Крупный, Небольшой), so its sizes carry keys of their own.
const PF2_SIZE = { tiny: 'PF2 size: Tiny', small: 'PF2 size: Small', medium: 'PF2 size: Medium', large: 'PF2 size: Large', huge: 'PF2 size: Huge', gargantuan: 'PF2 size: Gargantuan' };
const _pfSize = k => t(k).replace(/^PF2 size: /, '');
// Pathfinder's own words where D&D's differ: pf2.ru's «Класс брони» and «Пункты здоровья».
const _pfWord = k => t(k).replace(/^PF2: /, '');
const PF2_RARITY = { uncommon: 'Uncommon', rare: 'Rare', unique: 'Unique' };
const PF2_MODS = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'];
const PF2_SUB = /(^|[.;]\s+)(Frequency|Trigger|Requirements?|Effect|Critical Success|Success|Critical Failure|Failure|Stage \d+|Saving Throw|Maximum Duration|Частота|Триггер|Условие|Требования|Эффект|Критический успех|Успех|Критический провал|Провал|Стадия \d+|Испытание|Максимальная длительность)(?=\s)/g;
const PF2_AT_WILL = /\s*\((?:at will|неограниченно)\)/i, PF2_TIMES = /\s*\([×x](\d+)\)/;

const _pfCap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const _pfTags = list => list.filter(Boolean).map(s => `<span class="ui-thing text"><span class="tx">${_cbEsc(_pfCap(s))}</span></span>`).join('');

// The sign's box is a third of its width and overflows to the left, so the number centres as if the sign were half.
function _pfNum(v) {
  const m = String(v || '').match(/^([+\-−])(.*)$/);
  return m ? `<span class="pf-n"><span class="sg">${m[1] === '-' ? '−' : m[1]}</span>${_cbEsc(m[2])}</span>` : _cbEsc(v || '—');
}

function _pfSaves(s) {
  const v = re => (String(s || '').match(re) || [])[1] || '—';
  return { fort: v(/Fort ([+\-−]?\d+)/), ref: v(/Ref ([+\-−]?\d+)/), will: v(/Will ([+\-−]?\d+)/), note: String(s || '').split(';').slice(1).join(';').trim() };
}

// The action glyph hangs in the name's left padding, centred on the name.
function _pfName(n, cost) {
  const parts = cost ? cost.split('-') : [];
  const w = parts.reduce((x, k) => x + (UI_ACTION_W[k] || 0), 0) + (parts.length - 1) * 10;
  return `<span class="n"${w ? ` style="padding-left:${w + 8}px"` : ''}>${w ? `<span class="pf-g">${parts.map(uiAction).join('<span class="pf-to">–</span>')}</span>` : ''}${_cbEsc(n)}</span>`;
}

const _pfText = s => s ? `<p>${_cbEsc(_pfCap(s)).replace(PF2_SUB, '$1<b>$2</b>')}</p>` : '';
const _pfAbility = e => `<div class="pf-ab"><div class="pf-ah">${_pfName(e.n, e.cost)}${_pfTags(e.traits || [])}</div>${_pfText(e.t)}</div>`;

// The multiple attack penalty: -5 and -10, an agile weapon's -4 and -8.
// «+12/7/2»: the plus only on the first bonus, a negative keeps its sign.
function _pfMap(s) {
  const n = parseInt(String(s.bonus).replace('−', '-'), 10), ag = /agile|быстр/i.test((s.traits || []).join(' '));
  return [n, n - (ag ? 4 : 5), n - (ag ? 8 : 10)].map((v, i) => (v < 0 ? '−' : i ? '' : '+') + Math.abs(v));
}

// A hazard's strike that takes no multiple attack penalty (`noMap`) shows one bonus.
function _pfStrikeHtml(s, noMap) {
  const map = s.bonus ? `<span class="pf-map">${_pfMap(s).slice(0, noMap ? 1 : 3).map(v => `<span>${v}</span>`).join('<span class="sl">/</span>')}</span>` : '';
  const hit = s.damage || s.effect;
  return `<div class="pf-ab"><div class="pf-ah">${_pfName(_pfCap(s.n), s.cost)}${map}${_pfTags([t(s.kind === 'ranged' ? 'Ranged' : 'Melee'), ...(s.traits || [])])}</div>${
    hit ? `<p><b>${t(s.damage ? 'Damage' : 'Effect')}</b> ${_cbEsc(hit)}</p>` : _pfText(s.bonus ? '' : s.t)}</div>`;
}
const _pfStrike = s => _pfStrikeHtml(s, false);

// One block per way of casting, a row per rank. A spell cast once per copy is a plate with its crystals; a
// spontaneous rank's slots and a focus pool lead their row as plates; cantrips, constant and at-will spells are pills.
function _pfSpells(sp, spent) {
  const key = (...p) => ['pf', sp.n, ...p].join('|');
  const note = s => { const m = s.match(/^(.*?)\s*\((.+)\)$/); return m ? [m[1], m[2]] : [s, '']; };
  const plate = (s, k, n, spell) => { const [a, b] = note(s); return `<span class="ui-thing-ctl sp-lv"${spell ? _bpSpellRef(a) : ''}><span class="tx">${_cbEsc(a)}</span>${b ? `<span class="pfE-nt"><span>${_cbEsc(b)}</span></span>` : ''}${_bpCells(k, n, spent)}</span>`; };
  const pill = s => { const [a, b] = note(s); return `<span class="ui-thing text sp-sp"${_bpSpellRef(a)}><span class="tx">${_cbEsc(a)}${b ? ` <span class="tag">${_cbEsc(b)}</span>` : ''}</span></span>`; };
  const ranked = new Map(), free = { cantrip: [], constant: [] };
  let pool = !!sp.focus;
  sp.ranks.forEach((r, ri) => {
    const kind = /^(?:Cantrips|Фокусы)/.test(r.rank) ? 'cantrip' : /^(?:Constant|Постоянные)/.test(r.rank) ? 'constant' : '';
    const spells = r.spells.map(x => ({ will: PF2_AT_WILL.test(x), x: +((x.match(PF2_TIMES) || [])[1] || 1), name: _pfCap(x.replace(PF2_AT_WILL, '').replace(PF2_TIMES, '').trim()) }));
    if (kind) { free[kind].push(...spells.map(s => pill(s.name))); return; }
    const n = (r.rank.match(/\d+/) || [''])[0], row = ranked.get(n) || { lead: '', plates: '', pills: '' };
    const spends = s => !s.will && !sp.focus && !r.slots;
    if (r.slots) row.lead += plate(t('Slots'), key(ri), +r.slots);
    else if (pool && spells.some(s => !s.will)) { row.lead = plate(t('Focus points'), key('fp'), +sp.focus); pool = false; }
    spells.forEach((s, si) => { if (spends(s)) row.plates += plate(s.name, key(ri, si), s.x, true); else row.pills += pill(s.name); });
    ranked.set(n, row);
  });
  const cell = (k, v) => `<div class="pfE-k"><span>${k}</span></div><div class="pfE-v">${v}</div>`;
  const rows = [...ranked].sort((a, b) => b[0] - a[0]).map(([n, r]) => cell(n ? _cbEsc(t('{n} rank', { n })) : '', r.lead + r.plates + r.pills));
  if (free.cantrip.length) rows.push(cell(_cbEsc(t('Cantrips')), free.cantrip.join('')));
  if (free.constant.length) rows.push(cell(_cbEsc(t('Constant')), free.constant.join('')));
  const dc = [sp.dc && t('DC {n}', { n: sp.dc }), sp.attack && t('attack {n}', { n: sp.attack })].filter(Boolean).join(', ');
  return `<div class="pfE"><div class="pfE-t"><span class="n">${_cbEsc(sp.n)}</span>${dc ? `<span class="m">${_cbEsc(dc)}</span>` : ''}</div><div class="pfE-g">${rows.join('')}</div></div>`;
}

// «Recall Knowledge: DC 18, Humanoid (Society)», derived from the level, rarity and type (pf2Traits.js); no level, no line.
const PF2_SKILL_WORD = { Arcana: 'PF2 skill: Arcana', Crafting: 'PF2 skill: Crafting', Nature: 'PF2 skill: Nature',
  Occultism: 'PF2 skill: Occultism', Religion: 'PF2 skill: Religion', Society: 'PF2 skill: Society' };
function _pfRecall(b) {
  const rk = pf2RecallKnowledge(b), word = k => t(k).replace(/^PF2 \w+: /, '');
  if (!rk) return '';
  const types = rk.types.map(x => `${word(pf2TraitLabel(x.type))} (${x.skills.map(k => word(PF2_SKILL_WORD[k])).join(', ')})`);
  return `<div class="bp-kv"><b>${t('Recall Knowledge')}:</b> ${_cbEsc([t('DC {n}', { n: rk.dc }), ...types].join(', '))}</div>`;
}

function _bpPf2Read(b, noNotes, spent, ed) {
  if (b.kind === 'hazard') return pf2HazardHtml(b, noNotes, ed);
  if (ed) return pf2EditHtml(b, noNotes, ed);
  const secs = Object.assign({ Top: [], Defense: [], Offense: [] }, b.secs), off = secs.Offense, sv = _pfSaves(b.saves);
  const line = (label, v) => v ? `<div class="bp-kv"><b>${t(label)}:</b> ${_cbEsc(v)}</div>` : '';
  const card = (k, v) => `<div class="bp-ab-c"><div class="k">${t(k)}</div><div class="m">${_pfNum(v)}</div></div>`;
  const sec = (key, title, list, fn) => list.length ? _bpSection(key, title, list.map(fn).join('')) : '';
  const strike = e => e.kind === 'melee' || e.kind === 'ranged';
  return `<div class="bp-read pf2"${_bpSpellEd(b)} data-no-i18n>
    <div class="pf-tags">${_pfTags([t('Level {n}', { n: bsRank(b) }), PF2_RARITY[b.rarity] && t(PF2_RARITY[b.rarity]), PF2_SIZE[b.size] && _pfSize(PF2_SIZE[b.size]), ...(b.traits || [])])}</div>
    <div class="bp-vitals">${_bpBig(_pfWord('PF2: Armor Class'), b.ac)}${_bpBig(_pfWord('PF2: Hit Points'), b.hp)}
      <div class="bp-minor"><span class="k">${t('Perception')}</span><b class="bp-hi">${_pfNum(b.perception)}</b></div>
      <div class="bp-minor"><span class="k">${t('Speed')}</span><b>${b.speed ? _cbEsc(b.speed) : uiIcon('dash', 16, 2.4)}</b></div></div>
    <div class="bp-lines">${_pfRecall(b)}${line('Senses', b.senses)}${line('Languages', b.languages)}${line('Skills', b.skills)}${line('Items', b.items)}</div>
    <div class="bp-ab-cap"><span class="t">${t('Modifiers')}</span></div>
    <div class="bp-ab pf-mods">${PF2_MODS.map((k, i) => card(k, (b.abil || [])[i])).join('')}</div>
    <div class="bp-ab-cap"><span class="t">${t('Saving Throws')}</span></div>
    <div class="bp-ab pf-saves">${card('Fortitude', sv.fort)}${card('Reflex', sv.ref)}${card('Will', sv.will)}</div>
    <div class="bp-lines">${line('Saving Throws', sv.note)}${line('Immunities', b.immune)}${line('Weaknesses', b.vuln)}${line('Resistances', b.resist)}</div>
    ${sec('pf-top', 'Traits', secs.Top, _pfAbility)}${sec('pf-def', 'Defense', secs.Defense, _pfAbility)}
    ${sec('pf-str', 'Strikes', off.filter(strike), _pfStrike)}${sec('pf-sp', 'Spells', off.filter(e => e.kind === 'spells'), e => _pfSpells(e, spent))}
    ${sec('pf-act', 'Actions', off.filter(e => !e.kind), _pfAbility)}
    ${_bpLore(b)}
    ${_bpTail(b, noNotes)}
  </div>`;
}

// Editing, the head's strip says how to edit, and the name and the source in it are values too.
function bpEditHead(b) {
  return `<span class="bs-mode" data-no-i18n><span>${t('Editing')}</span><span class="bs-hint">${t('Click a value to change it')}</span></span>`
    + `<h2 data-no-i18n>${_cbEd('name', b.name, 'Name')}</h2><div class="bs-src" data-no-i18n>${_cbEd('source', b.source, 'no source')}</div>`;
}

// The lines "Add line" put on the page while it is edited; a fresh Edit, or another page, starts with none.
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
  box.closest('.bp-sec').querySelector('.bp-sec-h .n').textContent = String(rows.length);
  box.textContent = '';
  naFill(box, rows, reading);
}

// `noNotes` for a fight's copy with no entry behind it: the notes are an entry's, and it has none. `spent` is whose
// crystals the page shows: the entry's on this computer, or the fight row's.
function bpHtml(b, editing, noNotes, spent) {
  if (!editing || _bpLinesOf !== b) { bpAddedLines.clear(); _bpLinesOf = editing ? b : null; }
  return (gsOf(b) === GS_PF2 ? _bpPf2Read : _bpRead)(b, noNotes, spent, editing && { lines: bpAddedLines });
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
    const h = !e.target.closest('button, .ctr') && e.target.closest('.bp-sec-h');
    const sec = h && h.closest('[data-fold]');
    if (!sec) return;
    const k = sec.dataset.fold;
    if (_bpShut.has(k)) _bpShut.delete(k); else _bpShut.add(k);
    sec.classList.toggle('shut');
  });
}
