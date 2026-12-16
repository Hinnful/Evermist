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

const _pf2Low = w => String(w).trim().toLowerCase().replace(/ё/g, 'е');
const PF2_TRAIT_KEY = new Map();
for (const row of PF2_TYPES.concat(PF2_OTHER)) for (const w of row) PF2_TRAIT_KEY.set(_pf2Low(w), row[0]);
const PF2_TYPE_KEYS = new Set(PF2_TYPES.map(r => r[0]));

function pf2TraitKey(word) { return PF2_TRAIT_KEY.get(_pf2Low(word)) || String(word).trim(); }
function pf2IsType(key) { return PF2_TYPE_KEYS.has(key); }
// A known trait's name goes through t() under its own prefix, so a word that means something else elsewhere keeps both.
function pf2TraitLabel(key) { return PF2_TRAIT_KEY.get(_pf2Low(key)) === key ? 'PF2 trait: ' + key : key; }

function _pf2Keys(b) {
  return [...new Set((Array.isArray(b && b.traits) ? b.traits : []).map(pf2TraitKey).filter(Boolean))];
}
// A creature with no type trait is filed under Other.
function pf2Types(b) { const ty = _pf2Keys(b).filter(pf2IsType); return ty.length ? ty : ['Other']; }
function pf2OtherTraits(b) { return _pf2Keys(b).filter(k => !pf2IsType(k)); }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PF2_TYPES, pf2TraitKey, pf2IsType, pf2TraitLabel, pf2Types, pf2OtherTraits };
}
