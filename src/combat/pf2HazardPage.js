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
  const card = (c, n) => uiStatHtml(Object.assign({}, c, { cls: 'pfh-s' + n })), span = list => list.map((c, i) => card(c, i === list.length - 1 && list.length % 2 ? 6 : 3));
  return `<div class="pfh-grid">${span(cards).join('')}${(saves.length === 3 ? saves.map(c => card(c, 2)) : span(saves)).join('')}</div>`;
}

// A card, uiStatHtml's option.
const _pfhCard = (label, value, sub) => ({ label, value, note: sub || undefined });
const _pfhDisable = value => ({ kind: 'words', label: _pfhW('PF2 hazard: Disable'), value: `<p>${value}</p>` });
// "DC 23" or «СЛ 23» in the interface's words; a modifier as it is.
const _pfhStealth = s => { const m = String(s || '').match(/^(?:DC|СЛ)\s*\+?(\d+)$/); return m ? t('DC {n}', { n: m[1] }) : String(s || ''); };
// A second part's numbers, its labels in the interface's words: «Твёрдость трубы 8; ОЗ трубы 32 (ПП 16)».
const _pfhPart = s => String(s || '').replace(/\bHardness\b/g, _pfhW('PF2 hazard: Hardness')).replace(/\bHP\b/g, _pfhW('PF2 hazard: HP')).replace(/\bBT\b/g, _pfhW('PF2 hazard: BT'));

function _pfhTags(b) {
  return _pfTags([t('Level {n}', { n: bsRank(b) }), b.complex && _pfhW('PF2 hazard: Complex'), PF2_RARITY[b.rarity] && t(PF2_RARITY[b.rarity]), ...(b.traits || [])]);
}

function _pfhRead(b, noNotes) {
  const off = (b.secs && b.secs.Offense) || [], sv = _pfSaves(b.saves);
  const line = (label, v) => v ? uiKvHtml({ label, html: _uiEsc(v) }) : '';
  const hp = pf2BigRead(b.hp), num = _pfNum;
  const hpSub = [hp.note, b.hardness && _pfhW('PF2 hazard: hardness {n}', { n: b.hardness }), b.bt && _pfhW('PF2 hazard: broken threshold {n}', { n: b.bt })].filter(Boolean).join(', ');
  const cards = [
    b.stealth && _pfhCard(_pfhW('PF2 hazard: Notice'), num(_pfhStealth(b.stealth)), _uiEsc([b.complex && _pfhW('PF2 hazard: Stealth'), b.stealthNote].filter(Boolean).join(', '))),
    b.disable && _pfhDisable(_uiEsc(b.disable)),
    b.ac && _pfhCard(_pfhW('PF2: Armor Class'), num(pf2BigRead(b.ac).n), _uiEsc(pf2BigRead(b.ac).note)),
    b.hp && _pfhCard(_pfhW('PF2: Hit Points'), num(hp.n), _uiEsc(hpSub)),
  ].filter(Boolean);
  const saves = [['Fortitude', sv.fort], ['Reflex', sv.ref], ['Will', sv.will]].filter(([, v]) => v !== '—').map(([k, v]) => _pfhCard(t(k), num(v)));
  return uiPageHtml({ cls: 'bp-read pf2 pfh', attrs: { 'data-no-i18n': true }, html: `<div class="pf-tags">${_pfhTags(b)}</div>
    ${cards.length || saves.length ? _pfhGrid(cards, saves) : ''}
    ${String(b.lore || '').split(/\n{2,}/).filter(Boolean).map(p => `<p>${_uiEsc(p)}</p>`).join('')}
    <div class="bp-lines">${line(t('Saving Throws'), sv.note)}${line(t('Immunities'), b.immune)}${line(t('Weaknesses'), b.vuln)}${line(t('Resistances'), b.resist)}${
      line(_pfhW('PF2 hazard: Also'), _pfhPart(b.hp2))}${line(t('Speed'), b.speed)}</div>
    ${_pfSec('pf-str', 'Strikes', off.filter(_pfIsStrike), s => _pfStrikeHtml(s, b.noMap))}${_pfSec('pf-act', 'Reactions and actions', off.filter(e => !e.kind), _pfAbility)}
    ${_pfSec('pf-rt', _pfhW('PF2 hazard: Routine'), off.filter(e => e.kind === 'routine'), e => _pfAbility(Object.assign({}, e, { n: '' })))}
    ${b.reset ? `<div class="bp-lines">${line(_pfhW('PF2 hazard: Reset'), b.reset)}</div>` : ''}
    ${_bpTail(b, noNotes)}` });
}

// Edit mode: the same page, every value typeable; the tags line carries «Сложная» for a complex hazard.
function _pfhEdit(b, noNotes, ed) {
  const ce = (k, ph, cls) => _cbEd(k, b[k] || '', ph, cls), hpNote = _pfeEd(b, 'hp.note', ''), noted = !!pf2BigRead(b.hp).note;
  const cards = [
    _pfhCard(_pfhW('PF2 hazard: Notice'), ce('stealth', 'DC 20'), ce('stealthNote', '')),
    _pfhDisable(ce('disable', '—', 'long')),
    _pfhCard(_pfhW('PF2: Armor Class'), _pfeEd(b, 'ac.n', '—'), _pfeEd(b, 'ac.note', '')),
    _pfhCard(_pfhW('PF2: Hit Points'), _pfeEd(b, 'hp.n', '—'), `${noted ? hpNote + ' ' : ''}${
      _uiEsc(_pfhW('PF2 hazard: hardness {n}', { n: '' }).trim())} ${ce('hardness', '—')}, ${_uiEsc(_pfhW('PF2 hazard: broken threshold {n}', { n: '' }).trim())} ${ce('bt', '—')}${noted ? '' : ' ' + hpNote}`),
  ];
  const saves = [['Fortitude', 'fort'], ['Reflex', 'ref'], ['Will', 'will']].map(([k, s]) => _pfhCard(t(k), _pfeEd(b, 'saves.' + s, '—')));
  const line = (k, label) => uiKvHtml({ label, html: ce(k, '—') });
  return uiPageHtml({ cls: 'bp-read pf2 pfh bp-ed', attrs: { 'data-no-i18n': true }, html: `<div class="mt pfe-meta"><span class="pfe-lv n">${_uiEsc(t('Level'))} ${_pfeEd(b, 'level', '0')}</span>${_pfeEd(b, 'traits', 'Complex, rarity and traits, comma-separated')}</div>
    ${_pfhGrid(cards, saves)}
    <p>${_cbEd('lore', b.lore || '', 'What the hazard is and how it is found', 'long')}</p>
    <div class="bp-lines">${line('immune', t('Immunities'))}${line('vuln', t('Weaknesses'))}${line('resist', t('Resistances'))}${line('hp2', _pfhW('PF2 hazard: Also'))}${line('speed', t('Speed'))}</div>
    ${_pfeSections(b, ed.lines, pf2HazardSecs())}
    <div class="bp-lines">${line('reset', _pfhW('PF2 hazard: Reset'))}</div>
    ${_bpTail(b, noNotes)}` });
}

function pf2HazardHtml(b, noNotes, ed) { return ed ? _pfhEdit(b, noNotes, ed) : _pfhRead(b, noNotes); }
