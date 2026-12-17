'use strict';

// pf2Traits.js — the Pathfinder 2e trait vocabulary: each trait's English key and the Russian words pf2.ru and the fan
// translation print for it, which traits are creature types, and a creature's traits read to those keys. No DOM.
// Unit-tested; see test/pf2Traits.test.js.

// The creature types, then the common other traits. A word in no row is kept as the source wrote it.
const PF2_TYPES = [['Aberration', 'аберрация'], ['Animal', 'животное'], ['Astral', 'астральный'], ['Beast', 'зверь', 'чудовище'],
  ['Celestial', 'небожитель'], ['Construct', 'конструкт'], ['Dragon', 'дракон'], ['Dream', 'сновидение'], ['Elemental', 'элементаль'],
  ['Ethereal', 'эфириал', 'эфирный'], ['Fey', 'фея'], ['Fiend', 'исчадие', 'бес'], ['Fungus', 'грибковый', 'гриб'], ['Giant', 'великан'],
  ['Humanoid', 'гуманоид'], ['Monitor', 'наблюдатель'], ['Ooze', 'слизь'], ['Petitioner', 'проситель'], ['Plant', 'растение'],
  ['Spirit', 'дух'], ['Time', 'время'], ['Undead', 'нежить']];
const PF2_OTHER = [['Acid', 'кислота'], ['Air', 'воздух'], ['Amphibious', 'земноводный', 'амфибия'], ['Angel', 'ангел'], ['Aquatic', 'водный'],
  ['Cold', 'холод'], ['Daemon', 'даймон'], ['Demon', 'демон'], ['Devil', 'дьявол'], ['Dinosaur', 'динозавр'], ['Dwarf', 'дворф'],
  ['Earth', 'земля'], ['Electricity', 'электричество'], ['Elf', 'эльф'], ['Fire', 'огонь'], ['Ghost', 'привидение', 'призрак'], ['Ghoul', 'упырь', 'гуль'],
  ['Gnome', 'гном'], ['Goblin', 'гоблин'], ['Golem', 'голем'], ['Hobgoblin', 'хобгоблин'], ['Hag', 'карга'], ['Halfling', 'полурослик'], ['Holy', 'святой'],
  ['Human', 'человек'], ['Incorporeal', 'бестелесный'], ['Kobold', 'кобольд'], ['Leshy', 'леший'], ['Metal', 'металл'],
  ['Mindless', 'неразумный', 'безмозглый'], ['Mummy', 'мумия'], ['Ogre', 'огр'], ['Orc', 'орк'], ['Poison', 'яд'], ['Shadow', 'тень'],
  ['Skeleton', 'скелет'], ['Sonic', 'звук'], ['Swarm', 'рой'], ['Troll', 'тролль'], ['Troop', 'отряд'], ['Unholy', 'нечестивый'],
  ['Vampire', 'вампир'], ['Water', 'вода'], ['Werecreature', 'оборотень'], ['Wraith', 'рэйф'], ['Wood', 'дерево'], ['Zombie', 'зомби']];

// A hazard's kinds (GM Core), filed in the Type filter after the creature types; pf2.ru calls a haunt «Видение».
const PF2_HAZARD_KINDS = [['Trap', 'ловушка'], ['Haunt', 'видение'], ['Environmental', 'окружение']];
const PF2_HAZARD_OTHER = 'Other hazard';
const PF2_HAZARD_KEYS = new Set(PF2_HAZARD_KINDS.map(r => r[0]).concat(PF2_HAZARD_OTHER));

const _pf2Low = w => String(w).trim().toLowerCase().replace(/ё/g, 'е');
const PF2_TRAIT_KEY = new Map();
for (const row of PF2_TYPES.concat(PF2_OTHER, PF2_HAZARD_KINDS)) for (const w of row) PF2_TRAIT_KEY.set(_pf2Low(w), row[0]);
const PF2_TYPE_KEYS = new Set(PF2_TYPES.map(r => r[0]));

function pf2TraitKey(word) { return PF2_TRAIT_KEY.get(_pf2Low(word)) || String(word).trim(); }
function pf2IsType(key) { return PF2_TYPE_KEYS.has(key); }
// A known trait's name goes through t() under its own prefix, so a word that means something else elsewhere keeps both.
function pf2TraitLabel(key) { return PF2_TRAIT_KEY.get(_pf2Low(key)) === key ? 'PF2 trait: ' + key : key; }

function _pf2Keys(b) {
  return [...new Set((Array.isArray(b && b.traits) ? b.traits : []).map(pf2TraitKey).filter(Boolean))];
}
// A creature with no type trait is filed under Other; a hazard under its kinds, else Other hazard, never Other.
function pf2IsHazardKind(key) { return PF2_HAZARD_KEYS.has(key); }
const _pf2Hazard = b => !!b && b.kind === 'hazard';
function pf2Types(b) {
  if (_pf2Hazard(b)) { const k = _pf2Keys(b).filter(pf2IsHazardKind); return k.length ? k : [PF2_HAZARD_OTHER]; }
  const ty = _pf2Keys(b).filter(pf2IsType);
  return ty.length ? ty : ['Other'];
}
function pf2OtherTraits(b) { return _pf2Keys(b).filter(k => !pf2IsType(k) && !(_pf2Hazard(b) && pf2IsHazardKind(k))); }

// Recall Knowledge (GM Core): the DC by level from -1 to 25, more for a rarer creature, and the skills each type is
// recalled with. A type in no row (Giant, Petitioner, Time) names no skill.
const PF2_RK_DC = [13, 14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
const PF2_RK_RARITY = { uncommon: 2, rare: 5, unique: 10 };
const PF2_RK_SKILLS = { Aberration: ['Occultism'], Animal: ['Nature'], Astral: ['Occultism'], Beast: ['Arcana', 'Nature'],
  Celestial: ['Religion'], Construct: ['Arcana', 'Crafting'], Dragon: ['Arcana'], Dream: ['Occultism'], Elemental: ['Arcana', 'Nature'],
  Ethereal: ['Occultism'], Fey: ['Nature'], Fiend: ['Religion'], Fungus: ['Nature'], Humanoid: ['Society'], Monitor: ['Religion'],
  Ooze: ['Occultism'], Plant: ['Nature'], Spirit: ['Occultism'], Undead: ['Religion'] };

// { dc, types: [{ type, skills }] } for a creature with a level in the table, else null.
function pf2RecallKnowledge(b) {
  const dc = b && Number.isInteger(b.level) ? PF2_RK_DC[b.level + 1] : undefined;
  if (dc === undefined) return null;
  const types = _pf2Keys(b).filter(k => PF2_RK_SKILLS[k]).map(type => ({ type, skills: PF2_RK_SKILLS[type] }));
  return { dc: dc + (PF2_RK_RARITY[b.rarity] || 0), types };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PF2_TYPES, PF2_HAZARD_OTHER, pf2TraitKey, pf2IsType, pf2IsHazardKind, pf2TraitLabel, pf2Types, pf2OtherTraits, pf2RecallKnowledge };
}
