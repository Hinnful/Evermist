'use strict';
// hazardPage.js — a Pathfinder 2e hazard's page, read and in edit mode: the tags, its cards (Notice and Disable, Armor
// Class and Hit Points, the saves), the description, the lines, then its Strikes, reactions and actions, routine and
// reset. The record is pf2Hazard.js's; what it shares with a creature's page is pf2Page.js's.

// A hazard's words keep their own keys: "Reset" and "Routine" mean other things elsewhere.
const hazardSecs = () => [['str', 'Strikes'], ['act', 'Reactions and actions'], ['rt', pf2Word('PF2 hazard: Routine')]];

// Cards two to a row, an odd last one over the whole row; three saves share one.
const _hzPairs = list => list.map((c, i) => (i % 2 ? null : list.slice(i, i + 2))).filter(Boolean);
const _hzCards = (cards, saves) => (cards.length || saves.length) && kit.cards([..._hzPairs(cards), ...(saves.length === 3 ? [saves] : _hzPairs(saves))]);

// "DC 23" or «СЛ 23» in the interface's words; a modifier as it is.
const _hzStealth = s => { const m = String(s || '').match(/^(?:DC|СЛ)\s*\+?(\d+)$/); return m ? t('DC {n}', { n: m[1] }) : String(s || ''); };
// A second part's numbers, its labels in the interface's words: «Твёрдость трубы 8; ОЗ трубы 32 (ПП 16)».
const HZ_PART = { Hardness: 'PF2 hazard: Hardness', HP: 'PF2 hazard: HP', BT: 'PF2 hazard: BT' };
const _hzPart = s => String(s || '').replace(/\b(?:Hardness|HP|BT)\b/g, w => pf2Word(HZ_PART[w]));

function hazardBody(b, rc, noNotes, ed) {
  if (ed) return _hzEdit(b, rc, noNotes);
  const off = (b.secs && b.secs.Offense) || [], sv = pf2SavesOf(b.saves), ac = pf2BigRead(b.ac), hp = pf2BigRead(b.hp);
  const line = (label, v) => kit.line(label, v), able = e => pf2Ability(e, rc);
  const cards = [
    b.stealth && { label: pf2Word('PF2 hazard: Notice'), value: pf2Num(_hzStealth(b.stealth)), note: [b.complex && pf2Word('PF2 hazard: Stealth'), b.stealthNote].filter(Boolean).join(', ') || undefined },
    b.disable && { kind: 'words', label: pf2Word('PF2 hazard: Disable'), value: kit.para(b.disable) },
    b.ac && { label: pf2Word('PF2: Armor Class'), value: pf2Num(ac.n), note: ac.note || undefined },
    b.hp && { label: pf2Word('PF2: Hit Points'), value: pf2Num(hp.n), note: [hp.note, b.hardness && pf2Word('PF2 hazard: hardness {n}', { n: b.hardness }), b.bt && pf2Word('PF2 hazard: broken threshold {n}', { n: b.bt })].filter(Boolean).join(', ') || undefined },
  ].filter(Boolean);
  return [
    pf2Tags(b, [b.complex && pf2Word('PF2 hazard: Complex'), pf2Rarity(b)]),
    _hzCards(cards, PF2_SAVES.filter(([, s]) => sv[s] !== '—').map(([k, s]) => ({ label: t(k), value: pf2Num(sv[s]) }))),
    kit.paras(b.lore),
    kit.lines([line(t('Saving Throws'), sv.note), line(t('Immunities'), b.immune), line(t('Weaknesses'), b.vuln), line(t('Resistances'), b.resist), line(pf2Word('PF2 hazard: Also'), _hzPart(b.hp2)), line(t('Speed'), b.speed)]),
    pf2Sec('str', 'Strikes', off.filter(pf2IsStrike), s => pf2Strike(s, rc, b.noMap)), pf2Sec('act', 'Reactions and actions', off.filter(e => !e.kind), able),
    pf2Sec('rt', pf2Word('PF2 hazard: Routine'), off.filter(e => e.kind === 'routine'), e => pf2Ability(Object.assign({}, e, { n: '' }), rc)),
    b.reset && kit.lines([line(pf2Word('PF2 hazard: Reset'), b.reset)]),
    pageNotes(noNotes)];
}

// The same page, every value typeable; the tags line carries «Сложная» for a complex hazard.
function _hzEdit(b, rc, noNotes) {
  const f = (k, ph, o) => kit.field(k, b[k] || '', ph, o), line = (k, label) => kit.line(label, f(k, '—')), word = k => pf2Word(k, { n: '' }).trim();
  const hpNote = pf2Field(b, 'hp.note', ''), noted = !!pf2BigRead(b.hp).note;
  const cards = [
    { label: pf2Word('PF2 hazard: Notice'), value: f('stealth', 'DC 20'), note: f('stealthNote', '') },
    { kind: 'words', label: pf2Word('PF2 hazard: Disable'), value: kit.para(f('disable', '—', { long: true })) },
    { label: pf2Word('PF2: Armor Class'), value: pf2Field(b, 'ac.n', '—'), note: pf2Field(b, 'ac.note', '') },
    { label: pf2Word('PF2: Hit Points'), value: pf2Field(b, 'hp.n', '—'),
      note: [noted && [hpNote, ' '], word('PF2 hazard: hardness {n}'), ' ', f('hardness', '—'), ', ', word('PF2 hazard: broken threshold {n}'), ' ', f('bt', '—'), !noted && [' ', hpNote]] },
  ];
  return [
    pf2EditMeta(b, 'Complex, rarity and traits, comma-separated'),
    _hzCards(cards, PF2_SAVES.map(([k, s]) => ({ label: t(k), value: pf2Field(b, 'saves.' + s, '—') }))),
    kit.para(kit.field('lore', b.lore || '', 'What the hazard is and how it is found', { long: true, lines: true })),
    kit.lines([line('immune', t('Immunities')), line('vuln', t('Weaknesses')), line('resist', t('Resistances')), line('hp2', pf2Word('PF2 hazard: Also')), line('speed', t('Speed'))]),
    pf2EditSecs(b, rc),
    kit.lines([line('reset', pf2Word('PF2 hazard: Reset'))]),
    pageNotes(noNotes)];
}
