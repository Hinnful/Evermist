'use strict';
// pf2Page.js — Pathfinder's own words on a page: its sizes, rarities, saves, costs and labels where they differ from D&D's, and what a creature is
// recognised by. The page itself is creaturePage.js's.

// Pathfinder's Russian names a size its own way (Крупный, Небольшой), so its sizes carry keys of their own.
const PF2_SIZE = { tiny: 'PF2 size: Tiny', small: 'PF2 size: Small', medium: 'PF2 size: Medium', large: 'PF2 size: Large', huge: 'PF2 size: Huge', gargantuan: 'PF2 size: Gargantuan' };
const PF2_RARITY = { uncommon: 'Uncommon', rare: 'Rare', unique: 'Unique' };
const PF2_SAVES = [['Fortitude', 'fort'], ['Reflex', 'ref'], ['Will', 'will']];
const PF2_SKILL_WORD = { Arcana: 'PF2 skill: Arcana', Crafting: 'PF2 skill: Crafting', Nature: 'PF2 skill: Nature',
  Occultism: 'PF2 skill: Occultism', Religion: 'PF2 skill: Religion', Society: 'PF2 skill: Society' };
// Short words, so the menu keeps the one menu width; the glyph beside each says the same.
const PF2_COST_WORDS = { '': 'No action', 1: '1 action', 2: '2 actions', 3: '3 actions', free: 'Free', reaction: 'Reaction',
  '1-2': '1–2 actions', '1-3': '1–3 actions', '2-3': '2–3 actions' };

// Pathfinder's own words where D&D's differ: pf2.ru's «Класс брони» and «Пункты здоровья».
const pf2Word = (k, v) => t(k, v).replace(/^PF2[\w ]*: /, '');
const pf2Num = v => kit.signed(v || '—');

// «Recall Knowledge: DC 18, Humanoid (Society)», derived from the level, rarity and type (pf2Traits.js); no level, no line.
function pf2Recall(b) {
  const rk = pf2RecallKnowledge(b);
  return rk && kit.line(t('Recall Knowledge'), [t('DC {n}', { n: rk.dc }), ...rk.types.map(x => `${pf2Word(pf2TraitLabel(x.type))} (${x.skills.map(k => pf2Word(PF2_SKILL_WORD[k])).join(', ')})`)].join(', '));
}
