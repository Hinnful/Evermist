'use strict';
// pf2HazardPage.js — a Pathfinder 2e hazard's page (BACKLOG 364), read and in edit mode: the tags, one grid of cards two
// to a row (Notice | Disable, Armor Class | Hit Points, the saves), the description, the lines, then its Strikes,
// reactions and actions, routine and reset. Built from the creature page's helpers (bestiaryPage.js, pf2Edit.js); the
// record is pf2Hazard.js's.

// A hazard's words keep their own keys: "Reset" and "Routine" mean other things elsewhere.
const _pfhW = (k, v) => t(k, v).replace(/^PF2(?: hazard)?: /, '');
const pf2HazardSecs = () => [['str', 'Strikes'], ['act', 'Reactions and actions'], ['rt', _pfhW('PF2 hazard: Routine')]];

// A card spans three of the grid's six columns, two to a row; an odd last card takes the whole row, and three saves
// share one.
function _pfhGrid(cards, saves) {
  const span = (list, n) => list.map((c, i) => c.replace('<div class="bp-big', `<div class="pfh-s${i === list.length - 1 && list.length % 2 ? 6 : n} bp-big`));
  return `<div class="pfh-grid">${span(cards, 3).join('')}${(saves.length === 3 ? saves.map(c => c.replace('<div class="bp-big', '<div class="pfh-s2 bp-big')) : span(saves, 3)).join('')}</div>`;
}

const _pfhCard = (label, v, sub) => `<div class="bp-big"><div class="k">${_cbEsc(label)}</div>${v}${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
// "DC 23" or «СЛ 23» in the interface's words; a modifier as it is.
const _pfhStealth = s => { const m = String(s || '').match(/^(?:DC|СЛ)\s*\+?(\d+)$/); return m ? t('DC {n}', { n: m[1] }) : String(s || ''); };
// A second part's numbers, its labels in the interface's words: «Твёрдость трубы 8; ОЗ трубы 32 (ПП 16)».
const _pfhPart = s => String(s || '').replace(/\bHardness\b/g, _pfhW('PF2 hazard: Hardness')).replace(/\bHP\b/g, _pfhW('PF2 hazard: HP')).replace(/\bBT\b/g, _pfhW('PF2 hazard: BT'));

function _pfhTags(b) {
  return _pfTags([t('Level {n}', { n: bsRank(b) }), b.complex && _pfhW('PF2 hazard: Complex'), PF2_RARITY[b.rarity] && t(PF2_RARITY[b.rarity]), ...(b.traits || [])]);
}

function _pfhRead(b, noNotes) {
  const off = (b.secs && b.secs.Offense) || [], sv = _pfSaves(b.saves);
  const line = (label, v) => v ? `<div class="bp-kv"><b>${_cbEsc(label)}:</b> ${_cbEsc(v)}</div>` : '';
  const sec = (key, title, list, fn) => list.length ? _bpSection(key, title, list.map(fn).join('')) : '';
  const hp = pf2BigRead(b.hp), num = v => `<div class="v">${_pfNum(v)}</div>`;
  const hpSub = [hp.note, b.hardness && _pfhW('PF2 hazard: hardness {n}', { n: b.hardness }), b.bt && _pfhW('PF2 hazard: broken threshold {n}', { n: b.bt })].filter(Boolean).join(', ');
  const cards = [
    b.stealth && _pfhCard(_pfhW('PF2 hazard: Notice'), num(_pfhStealth(b.stealth)), _cbEsc([b.complex && _pfhW('PF2 hazard: Stealth'), b.stealthNote].filter(Boolean).join(', '))),
    b.disable && `<div class="bp-big pfh-dis"><div class="k">${_cbEsc(_pfhW('PF2 hazard: Disable'))}</div><p>${_cbEsc(b.disable)}</p></div>`,
    b.ac && _pfhCard(_pfhW('PF2: Armor Class'), num(pf2BigRead(b.ac).n), _cbEsc(pf2BigRead(b.ac).note)),
    b.hp && _pfhCard(_pfhW('PF2: Hit Points'), num(hp.n), _cbEsc(hpSub)),
  ].filter(Boolean);
  const saves = [['Fortitude', sv.fort], ['Reflex', sv.ref], ['Will', sv.will]].filter(([, v]) => v !== '—').map(([k, v]) => _pfhCard(t(k), num(v)));
  const strike = e => e.kind === 'melee' || e.kind === 'ranged';
  return `<div class="bp-read pf2 pfh" data-no-i18n>
    <div class="pf-tags">${_pfhTags(b)}</div>
    ${cards.length || saves.length ? _pfhGrid(cards, saves) : ''}
    ${String(b.lore || '').split(/\n{2,}/).filter(Boolean).map(p => `<p class="pfh-desc">${_cbEsc(p)}</p>`).join('')}
    <div class="bp-lines">${line(t('Saving Throws'), sv.note)}${line(t('Immunities'), b.immune)}${line(t('Weaknesses'), b.vuln)}${line(t('Resistances'), b.resist)}${
      line(_pfhW('PF2 hazard: Also'), _pfhPart(b.hp2))}${line(t('Speed'), b.speed)}</div>
    ${sec('pf-str', 'Strikes', off.filter(strike), s => _pfStrikeHtml(s, b.noMap))}${sec('pf-act', 'Reactions and actions', off.filter(e => !e.kind), _pfAbility)}
    ${sec('pf-rt', _pfhW('PF2 hazard: Routine'), off.filter(e => e.kind === 'routine'), e => _pfAbility(Object.assign({}, e, { n: '' })))}
    ${b.reset ? `<div class="bp-lines">${line(_pfhW('PF2 hazard: Reset'), b.reset)}</div>` : ''}
    ${_bpTail(b, noNotes)}
  </div>`;
}

// Edit mode: the same page, every value typeable; the tags line carries «Сложная» for a complex hazard.
function _pfhEdit(b, noNotes, ed) {
  const ce = (k, ph, cls, tag) => _cbEd(k, b[k] || '', ph, cls, tag);
  const big = (label, k) => `<div class="bp-big"><div class="k">${_cbEsc(label)}</div>${_pfeEd(b, k + '.n', '—', 'v', 'div')}${_pfeEd(b, k + '.note', '', 'sub', 'div')}</div>`;
  const cards = [
    `<div class="bp-big"><div class="k">${_cbEsc(_pfhW('PF2 hazard: Notice'))}</div>${ce('stealth', 'DC 20', 'v', 'div')}${ce('stealthNote', '', 'sub', 'div')}</div>`,
    `<div class="bp-big pfh-dis"><div class="k">${_cbEsc(_pfhW('PF2 hazard: Disable'))}</div><p>${ce('disable', '—', 'bp-t')}</p></div>`,
    big(_pfhW('PF2: Armor Class'), 'ac'),
    `<div class="bp-big"><div class="k">${_cbEsc(_pfhW('PF2: Hit Points'))}</div>${_pfeEd(b, 'hp.n', '—', 'v', 'div')}<div class="sub">${_pfeEd(b, 'hp.note', '')} ${
      _cbEsc(_pfhW('PF2 hazard: hardness {n}', { n: '' }).trim())} ${ce('hardness', '—')}, ${_cbEsc(_pfhW('PF2 hazard: broken threshold {n}', { n: '' }).trim())} ${ce('bt', '—')}</div></div>`,
  ];
  const saves = [['Fortitude', 'fort'], ['Reflex', 'ref'], ['Will', 'will']].map(([k, s]) => `<div class="bp-big"><div class="k">${_cbEsc(t(k))}</div>${_pfeEd(b, 'saves.' + s, '—', 'v', 'div')}</div>`);
  const line = (k, label) => `<div class="bp-kv"><b>${_cbEsc(label)}:</b> ${ce(k, '—')}</div>`;
  return `<div class="bp-read pf2 pfh bp-ed" data-no-i18n>
    <div class="bp-meta pfe-meta"><span class="pfe-lv">${_cbEsc(t('Level'))} ${_pfeEd(b, 'level', '0', 'pfe-num')}</span>${_pfeEd(b, 'traits', 'Complex, rarity and traits, comma-separated', 'pfe-trl')}</div>
    ${_pfhGrid(cards, saves)}
    <p class="pfh-desc">${_cbEd('lore', b.lore || '', 'What the hazard is and how it is found', 'bp-t')}</p>
    <div class="bp-lines">${line('immune', t('Immunities'))}${line('vuln', t('Weaknesses'))}${line('resist', t('Resistances'))}${line('hp2', _pfhW('PF2 hazard: Also'))}${line('speed', t('Speed'))}</div>
    ${_pfeSections(b, ed.lines, pf2HazardSecs())}
    <div class="bp-lines">${line('reset', _pfhW('PF2 hazard: Reset'))}</div>
    ${_bpTail(b, noNotes)}
  </div>`;
}

function pf2HazardHtml(b, noNotes, ed) { return ed ? _pfhEdit(b, noNotes, ed) : _pfhRead(b, noNotes); }
