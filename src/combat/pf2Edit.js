'use strict';
// pf2Edit.js — a Pathfinder 2e creature's page in edit mode (BACKLOG 365): the reading page typeable in place, its pills
// and plates turned back into lines of text. A plain value goes through cbWireEditor's path write; one the page derives
// (a path starting "=") goes through pf2EditPlan.js. The record keeps the shape pf2Parse.js writes.

// Short words, so the menu keeps the one menu width; the glyph beside each says the same.
const PF2_COST_WORDS = { '': 'No action', 1: '1 action', 2: '2 actions', 3: '3 actions', free: 'Free', reaction: 'Reaction',
  '1-2': '1–2 actions', '1-3': '1–3 actions', '2-3': '2–3 actions' };
// The lines each group's "Add line" offers, with the path each one types into.
const PF2_LINES = [[['senses', 'Senses'], ['languages', 'Languages'], ['skills', 'Skills'], ['items', 'Items']],
  [['=saves.note', 'Saving Throws'], ['immune', 'Immunities'], ['vuln', 'Weaknesses'], ['resist', 'Resistances']]];

function _pfeWords() {
  return { rarity: { uncommon: t('Uncommon'), rare: t('Rare'), unique: t('Unique') },
    size: Object.fromEntries(Object.entries(PF2_SIZE).map(([k, v]) => [k, _pfSize(v)])),
    melee: t('Melee').toLowerCase(), ranged: t('Ranged').toLowerCase(), cantrips: t('Cantrips'), constant: t('Constant'),
    rank: n => t('{n} rank', { n }), slots: n => t('(slots: {n})', { n }), complex: t('PF2 hazard: Complex').replace(/^PF2 hazard: /, '') };
}

// A value the page derives: typed as text, written back by the kernel.
const _pfeEd = (b, p, ph, cls, tag) => _cbEd('=' + p, pf2EditValue(b, p, _pfeWords()), ph, cls, tag);
const _pfeLineVal = (b, k) => k[0] === '=' ? pf2EditValue(b, k.slice(1), _pfeWords()) : b[k] || '';

function _pfeLines(b, g, shown) {
  const list = PF2_LINES[g].filter(([k]) => _pfeLineVal(b, k).trim() || shown.has(k));
  return bpKvs(list.map(([k, label]) => `<div class="bp-kv" data-pfline="${k}"><b>${t(label)}:</b> ${
    k[0] === '=' ? _pfeEd(b, k.slice(1), '—') : _cbEd(k, b[k] || '', '—')}</div>`))
    + (list.length < PF2_LINES[g].length ? `<button tabindex="-1" class="ui-btn bp-addline" data-pfe="addline" data-g="${g}">${uiIcon('plus')}<span>${t('Add line')}</span><span class="ui-chev"></span></button>` : '');
}

// The action glyph leads the name, as on the reading page; with no cost a dim one shows under the pointer.
function _pfeName(p, e, field) {
  const parts = e.cost ? e.cost.split('-') : ['1'];
  return `<span class="n"><span class="pf-g pfe-cost${e.cost ? '' : ' none'}" data-pfe="cost" data-at="${p}" title="${_cbEsc(t('Actions'))}">${
    parts.map(uiAction).join('<span class="pf-to">–</span>')}</span>${field}</span>`;
}

const _pfeX = p => `<button tabindex="-1" class="ui-btn icon bp-x" data-pfe="delentry" data-at="${p}" title="${_cbEsc(t('Remove'))}">${CB_ICON_X}</button>`;

function _pfeAbility(b, p) {
  const e = pf2EntryAt(b, p);
  if (e.h) return bpHeadEd(p, e, _pfeX(p));
  return `<div class="bp-ent pfe-ent" data-ent="${p}">${emGripHtml()}<div class="bp-ent-t pf-ab"><div class="pf-ah">${_pfeName(p, e, _cbEd(p + '.n', e.n, 'Entry name'))}${_pfeEd(b, p + '.traits', 'traits', 'pfe-tr')}</div>`
    + `<p>${emEdHtml(p + '.t', e.t, 'What it does', _bpRc)}</p></div>${bpXCell(_pfeX(p))}</div>`;
}

// The second and third bonus follow the first as it is typed.
function _pfeMap2(e) {
  return /^[+\-−]?\d+$/.test(String(e.bonus || '').trim()) ? _pfMap(e).slice(1).map(v => `<span class="sl">/</span><span class="pfe-dim">${v}</span>`).join('') : '';
}

function _pfeStrike(b, p) {
  const e = pf2EntryAt(b, p);
  return `<div class="bp-ent pfe-ent" data-ent="${p}">${emGripHtml()}<div class="bp-ent-t pf-ab"><div class="pf-ah">${_pfeName(p, e, _pfeEd(b, p + '.n', 'Entry name'))}<span class="pf-map">${
    _pfeEd(b, p + '.bonus', '+0', 'pfe-bn')}<span class="pfe-map2">${b.noMap ? '' : _pfeMap2(e)}</span></span>${_pfeEd(b, p + '.traits', 'traits', 'pfe-tr')}</div>`
    + `<p><b>${t(e.effect && !e.damage ? 'Effect' : 'Damage')}</b> ${_pfeEd(b, p + '.damage', '1d6 piercing', 'pfe-dmg')}</p></div>${bpXCell(_pfeX(p))}</div>`;
}

function _pfeSpells(b, p) {
  const e = pf2EntryAt(b, p), m = (label, f) => `<span class="m">${_cbEsc(t(label))} ${_pfeEd(b, p + '.' + f, '—', 'pfe-num')}</span>`;
  const rows = e.ranks.map((r, j) => `<div class="pfE-k">${_pfeEd(b, `${p}.ranks.${j}.rank`, 'Rank')}</div><div class="pfE-v pfe-sv">${
    _pfeEd(b, `${p}.ranks.${j}.spells`, 'Spells, comma-separated', 'bp-t')}</div>`).join('');
  return `<div class="bp-ent pfe-ent" data-ent="${p}">${emGripHtml()}<div class="bp-ent-t pfE"><div class="pfE-t">${_pfeEd(b, p + '.n', 'How it casts', 'n')}${m('DC', 'dc')}${m('attack', 'attack')}${m('focus points', 'focus')}</div>`
    + `<div class="pfE-g">${rows}<div class="pfE-k"></div><div class="pfE-v"><button tabindex="-1" class="ui-btn bp-add" data-pfe="addrank" data-at="${p}">${uiIcon('plus')}<span>${t('Rank')}</span></button></div></div></div>${bpXCell(_pfeX(p))}</div>`;
}

// `list` is the page's sections: a creature's, or a hazard's (pf2HazardPage.js).
function _pfeSections(b, shown, list = PF2_EDIT_SECS) {
  const draw = { str: _pfeStrike, sp: _pfeSpells };
  const open = list.filter(([k]) => pf2SecPaths(b, k).length || shown.has('sec:' + k));
  return open.map(([k, title]) => _bpSection('pf-' + k, title, pf2SecPaths(b, k).map(p => (draw[k] || _pfeAbility)(b, p)).join('')
    + `<button tabindex="-1" class="ui-btn bp-add" data-pfe="addentry" data-k="${k}">${uiIcon('plus')}<span>${t('Add')}</span></button>`, false,
  `<button tabindex="-1" class="ui-btn icon bp-sx" data-pfe="delsec" data-k="${k}" title="${_cbEsc(t('Remove section'))}">${CB_ICON_X}</button>`)).join('')
    + (open.length < list.length ? `<button tabindex="-1" class="ui-btn bp-addsec" data-pfe="addsec">${uiIcon('plus')}<span>${t('Add section')}</span></button>` : '');
}

// `ed.lines` holds the lines and sections Add put on the page while it is edited.
function pf2EditHtml(b, noNotes, ed) {
  const card = (k, html) => `<div class="bp-ab-c"><div class="bp-ab-in"><div class="k">${t(k)}</div>${html}</div></div>`;
  const big = (label, k) => `<div class="bp-big"><div class="k">${t(label)}</div>${_pfeEd(b, k + '.n', '—', 'v', 'div')}${_pfeEd(b, k + '.note', '', 'sub', 'div')}</div>`;
  return `<div class="bp-read pf2 bp-ed" data-no-i18n>
    <div class="bp-meta pfe-meta"><span class="pfe-lv">${_cbEsc(t('Level'))} ${_pfeEd(b, 'level', '0', 'pfe-num')}</span>${_pfeEd(b, 'traits', 'Rarity, size and traits, comma-separated', 'pfe-trl')}</div>
    <div class="bp-vitals">${big(_pfWord('PF2: Armor Class'), 'ac')}${big(_pfWord('PF2: Hit Points'), 'hp')}
      <div class="bp-minor"><span class="k">${t('Perception')}</span><b class="bp-hi">${_cbEd('perception', b.perception, '+0')}</b></div>
      <div class="bp-minor"><span class="k">${t('Speed')}</span><b>${_cbEd('speed', b.speed, '—')}</b></div></div>
    <div class="bp-lines" data-pfgrp="0">${_pfeLines(b, 0, ed.lines)}</div>
    <div class="ui-labelled"><span class="ui-sub">${t('Modifiers')}</span><div class="bp-ab pf-mods">${PF2_MODS.map((k, i) => card(k, _cbEd('abil.' + i, (b.abil || [])[i], '+0', 'm', 'div'))).join('')}</div></div>
    <div class="ui-labelled"><span class="ui-sub">${t('Saving Throws')}</span><div class="bp-ab pf-saves">${[['Fortitude', 'fort'], ['Reflex', 'ref'], ['Will', 'will']].map(([k, s]) => card(k, _pfeEd(b, 'saves.' + s, '+0', 'm', 'div'))).join('')}</div></div>
    <div class="bp-lines" data-pfgrp="1">${_pfeLines(b, 1, ed.lines)}</div>
    ${_pfeSections(b, ed.lines)}
    ${_bpLore(b, true)}
    ${_bpTail(b, noNotes)}
  </div>`;
}

// A spell list's crystals are keyed by its name and its rows' places, so a change to it clears that list's spent ones.
function _pfeClearSpent(b, name) {
  const pre = ['pf', name, ''].join('|'), keep = s => Object.fromEntries(Object.entries(s || {}).filter(([k]) => !k.startsWith(pre)));
  const row = bcRow();
  if (row && row.sb === b) { const s = keep(row.spent); if (Object.keys(s).length) row.spent = s; else delete row.spent; return; }
  if (Object.keys(bpEntrySpent(b)).some(k => k.startsWith(pre))) _bpSetEntrySpent(b, keep(bpEntrySpent(b)));
}

function _pfeFocus(el, p, select) {
  const f = el.querySelector(`[data-p="${p}"]`);
  if (!f) return;
  f.focus();
  document.getSelection().selectAllChildren(f);
  if (!select) document.getSelection().collapseToEnd();
}

function _pfeRedrawLines(el, b, g, focus) {
  const box = el.querySelector(`.pf2.bp-ed [data-pfgrp="${g}"]`);
  if (!box) return;
  const a = document.activeElement, k = focus || (a && box.contains(a) && a.dataset.p);
  box.innerHTML = _pfeLines(b, g, bpAddedLines);
  if (k) _pfeFocus(el, k);
}

function _pfeCostMenu(b, at, anchor, changed) {
  const cur = pf2EntryAt(b, at).cost || '';
  const glyph = k => k ? k.split('-').map(uiAction).join('<span class="pf-to">–</span>') : '';
  cbMenu(PF2_EDIT_COSTS.map(k => ({ on: k === cur, icon: `<span class="pfe-mg">${glyph(k)}</span>`, label: t(PF2_COST_WORDS[k]),
    pick: () => { if (pf2EditSet(b, at + '.cost', k)) changed(); } })), anchor.getBoundingClientRect(), anchor);
}

function _pfeClick(el, ed, e) {
  const a = e.target.closest('[data-pfe]'), b = ed.block();
  if (!a || !b || !el.contains(a) || gsOf(b) !== GS_PF2) return;
  const act = a.dataset.pfe, at = a.dataset.at, k = a.dataset.k;
  const changed = () => { ed.edited('secs'); cbSave(); ed.redraw(); };
  const addTo = sec => { const p = pf2SecAdd(b, sec); bpAddedLines.add('sec:' + sec); changed(); _pfeFocus(el, pf2IsStrike(pf2EntryAt(b, p)) || sec === 'sp' ? '=' + p + '.n' : p + '.n'); };
  if (act === 'cost') return _pfeCostMenu(b, at, a, changed);
  if (act === 'delentry') {
    const old = pf2EntryAt(b, at);
    pf2EntryRemove(b, at);
    if (old && old.kind === 'spells') _pfeClearSpent(b, old.n);
    return changed();
  }
  if (act === 'addentry') return addTo(k);
  if (act === 'delsec') { pf2SecRemove(b, k); bpAddedLines.delete('sec:' + k); return changed(); }
  if (act === 'addrank') {
    const sp = pf2EntryAt(b, at);
    sp.ranks.push(pf2BlankRank());
    changed();
    return _pfeFocus(el, `=${at}.ranks.${sp.ranks.length - 1}.rank`);
  }
  if (act === 'addsec') {
    const open = (b.kind === 'hazard' ? pf2HazardSecs() : PF2_EDIT_SECS).filter(([s]) => !el.querySelector(`[data-fold="pf-${s}"]`));
    return cbMenu(open.map(([s, title]) => ({ label: t(title), pick: () => addTo(s) })), a.getBoundingClientRect(), a);
  }
  if (act === 'addline') {
    const g = +a.dataset.g;
    cbMenu(PF2_LINES[g].filter(([l]) => !el.querySelector(`[data-pfline="${l}"]`)).map(([l, label]) => ({ label: t(label), pick: () => {
      bpAddedLines.add(l);
      _pfeRedrawLines(el, b, g, l);
    } })), a.getBoundingClientRect(), a);
  }
}

// Wired by cbWireEditor on both pages, so `ed` is the entry's or the fight copy's.
function pf2EditWire(el, ed) {
  el.addEventListener('input', e => {
    const p = e.target.dataset && e.target.dataset.p, b = ed.block();
    if (!p || p[0] !== '=' || !b) return;
    if (!e.target.textContent && e.target.firstChild) e.target.replaceChildren();
    const path = p.slice(1), r = pf2EditSet(b, path, e.target.textContent.replace(/\n$/, ''));
    if (!r) return;
    if (r.spellsOf !== undefined) _pfeClearSpent(b, r.spellsOf);
    const ent = /^secs\./.test(path) && e.target.closest('.pfe-ent'), map = ent && ent.querySelector('.pfe-map2');
    if (map && !b.noMap) map.innerHTML = _pfeMap2(pf2EntryAt(b, path.split('.').slice(0, 3).join('.')));
    ed.edited(r.field);
    cbSaveSoon();
  });
  el.addEventListener('click', e => _pfeClick(el, ed, e));
  // A line emptied and left goes, once the focus has landed wherever it was going.
  el.addEventListener('focusout', e => {
    const line = e.target.closest && e.target.closest('[data-pfline]'), b = ed.block();
    if (!line || !b || e.target.textContent.trim()) return;
    const g = line.closest('[data-pfgrp]').dataset.pfgrp;
    bpAddedLines.delete(line.dataset.pfline);
    setTimeout(() => { if (ed.block() === b) _pfeRedrawLines(el, b, g); });
  });
}
