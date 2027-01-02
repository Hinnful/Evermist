'use strict';
// The creatures the page tests share: every kind of entry a record holds, made up for the tests.
const dnd = () => ({ id: 'b1', uid: 'u1', name: 'Мельничиха', source: '', meta: 'Средняя фея, злая', ac: '15 (кольчуга)', hp: '52 (8к8+16)', speed: '30 фт.', abil: ['12', '14', '15', '10', '16', '17'],
  saves: 'Лов +5', skills: 'Обман +5', vuln: '', resist: '', immune: 'яд', senses: 'тёмное зрение 60 фт.', languages: 'Общий', cr: '5', lore: 'Живёт на мельнице.\n\nПечёт пироги.', notes: 'моя заметка',
  secs: {
    Traits: [{ n: 'Использование заклинаний', t: 'Она заклинатель (Сл спасброска 14):\nЗаговоры (неограниченно): свет, волшебная рука\n1 уровень (4 ячейки): приказ, @[Сон](spell:s1)\n2/день каждое: полёт [fly], невидимость (только на себя)\nОна знает их с детства.' },
      { n: 'Чуткий нюх', t: 'Преимущество на запах.' }],
    Actions: [{ n: 'Мультиатака', t: 'Она делает две атаки серпом.' }, { n: 'Серп', t: 'Рукопашная атака: +5 к попаданию, досягаемость 5 фт. Урон: 7 (1к8+3) рубящего урона.' },
      { n: 'Дети ночи (1/День)', t: 'Зовёт волков {@counter 3}.\n- раз\n- два\n| Кость | Итог |\n| 1 | волк |' }, { n: 'Фаза', t: '', h: 1 }, { n: 'Плач', t: 'Все пугаются.\n> Врезка\n>> Читать вслух' }],
    'Legendary actions': [{ n: '', t: 'Она может совершить 3 легендарных действия.' }, { n: 'Шаг', t: 'Она перемещается.' }],
  } });
const english = () => ({ id: 'b2', name: 'Hag', source: '', meta: 'Medium fey', ac: '15', hp: '52', speed: '30 ft.', abil: ['12', '14', '15', '10', '16', '17'], saves: '', skills: '', vuln: '', resist: '', immune: '', senses: '', languages: '', cr: '5', lore: '', notes: '',
  secs: { Actions: [{ n: 'Spellcasting', t: 'The hag casts (save DC 14):\nAt Will: light\n1st level (4 slots): command, sleep\n3/Day: shield\n1/Day Each: fly, hold person' }, { n: 'Wail (2/Day)', t: 'All fear.' }, { n: 'Breath (Recharges after a Short or Long Rest)', t: 'Fire.' }],
    'Legendary actions': [{ n: '', t: 'The hag can take 3 legendary actions.' }] } });
const pf2 = () => ({ id: 'b3', uid: 'u3', name: 'Звонарь', system: 'pf2', edition: 'remaster', source: '', level: 9, rarity: 'uncommon', size: 'medium', alignment: '', traits: ['Undead', 'Unholy'], meta: '', perception: '+17', senses: 'darkvision', languages: 'Common', skills: 'Stealth +14', abil: ['+5', '+2', '+4', '+1', '+6', '+4'],
  items: '', ac: '28', saves: 'Fort +19, Ref +14, Will +20; +1 vs magic', hp: '155', hardness: '', immune: '', vuln: 'holy 10', resist: '', speed: '25 feet',
  secs: { Top: [{ n: 'Aura', cost: '', traits: ['aura', 'fear'], t: '30 feet.' }], Defense: [], Offense: [
    { kind: 'melee', n: 'fist', cost: '1', bonus: '+20', traits: ['agile'], damage: '2d8+8 bludgeoning', effect: '', t: 'fist +20 (agile), Damage 2d8+8 bludgeoning' },
    { kind: 'spells', n: 'Divine Prepared Spells', cost: '', dc: '28', attack: '+20', focus: '1', ranks: [{ rank: '5th', slots: '', spells: ['heal (×2)', 'fireball'] }], t: 'DC 28, attack +20, 1 Focus Points; 5th heal (×2), fireball' },
    { kind: 'spells', n: 'Occult Innate Spells', cost: '', dc: '27', attack: '', focus: '', ranks: [{ rank: '4th', slots: '', spells: ['fear (×3)', 'fly', 'status (at will)'] }, { rank: '2nd', slots: '3', spells: ['calm'] }, { rank: 'Cantrips (5th)', slots: '', spells: ['light'] }], t: 'DC 27; 4th fear (×3), fly, status (at will); 2nd (3 slots) calm; Cantrips (5th) light' },
    { n: 'Toll', cost: '2', traits: ['sonic'], t: 'The bell rings {@counter 2}.' }] }, notes: '' });
const hazard = () => ({ id: 'b4', name: 'Яма', system: 'pf2', kind: 'hazard', edition: 'remaster', source: '', level: 3, complex: true, rarity: 'common', size: '', traits: ['Trap'], stealth: 'DC 20', stealthNote: 'trained', disable: 'Thievery DC 18', ac: '19', saves: 'Fort +12, Ref +8', hp: '40', hardness: '10', bt: '20', immune: 'precision', vuln: '', resist: '', hp2: '', speed: '', reset: 'The pit closes.', lore: 'A hidden pit.', abil: ['', '', '', '', '', ''],
  secs: { Top: [], Defense: [], Offense: [{ n: 'Pitfall', cost: 'reaction', traits: [], t: 'The floor opens.' }, { kind: 'routine', n: 'Routine', cost: '1', traits: [], t: 'It spins.' }] }, notes: '' });
module.exports = { dnd, english, pf2, hazard };
