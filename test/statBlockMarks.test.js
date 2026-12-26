'use strict';

// An entry's marks (BACKLOG 378) through Claude's edit_monster: the text Claude writes back from read_stat_block is
// read by the same parsers an import uses, and every mark comes out as it went in. Every sample is written for the test.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { statBlockFromLines } = require('../src/combat/statBlockParse.js');
const { statBlockUnclean } = require('../src/combat/statBlockBook.js');
const { pf2BlocksInText } = require('../src/combat/pf2Book.js');

const LIST = 'Выбор:\n- проклятие {@counter 2}\n- @[Щит](spell:k3x9a1)';
const TABLE = '| к6 | Что |\n| 1–3 | огонь {@counter 1} |';

describe('a D&D monster written back with marks', () => {
  const b = statBlockFromLines(['Гоблин-шаман', 'Маленький гуманоид, нейтрально-злой', 'Класс доспеха 15', 'Хиты 7 (2к6)', 'Скорость 30 фт.',
    'СИЛ 8 (-1) ЛОВ 14 (+2) ТЕЛ 10 (+0) ИНТ 10 (+0) МДР 8 (-1) ХАР 8 (-1)', 'Опасность 1/4 (50 опыта)',
    'Ловкий побег. Прячется {@counter 3} и зовёт @[Волк](monster:x9b2c).', 'Порча. ' + LIST, TABLE,
    'Действия', 'Скимитар. Рукопашная атака оружием: +4 к попаданию. Попадание: 5 (1к6 + 2) рубящего урона.',
    '{@head Логово}', 'Грохот. Пещера трясётся {@counter 1}.'].join('\n').split('\n'));
  it('keeps every mark in its entry', () => {
    assert.deepEqual(b.secs.Traits, [{ n: 'Ловкий побег', t: 'Прячется {@counter 3} и зовёт @[Волк](monster:x9b2c).' },
      { n: 'Порча', t: LIST + '\n' + TABLE }]);
  });
  it('reads a heading line as a heading entry, the entries after it under it', () => {
    assert.deepEqual(b.secs['Действия'] || b.secs.Actions, [
      { n: 'Скимитар', t: 'Рукопашная атака оружием: +4 к попаданию. Попадание: 5 (1к6 + 2) рубящего урона.' },
      { n: 'Логово', t: '', h: 1 }, { n: 'Грохот', t: 'Пещера трясётся {@counter 1}.' }]);
  });
  it('reads clean', () => assert.equal(statBlockUnclean(b), ''));
});

describe('a Pathfinder monster written back with marks', () => {
  const [b] = pf2BlocksInText(['REED IMP CREATURE 1', 'SMALL FEY', 'Perception +6', 'Str +0, Dex +3, Con +1, Int +0, Wis +2, Cha +1',
    'AC 16; Fort +5, Ref +8, Will +6', 'HP 15', 'Speed 20 feet', 'Melee [one-action] claw +7 (finesse), Damage 1d6 slashing',
    'Hop [reaction] The imp hops {@counter 2} and casts @[Щит](spell:k3x9a1).', 'Swarm {@as 2} Choose:', '- bite {@as 1}', '- sting',
    TABLE.split('\n')[0], TABLE.split('\n')[1], '{@head Lair}', 'Shriek The imp shrieks {@as free} at once.'].join('\n'));
  const ab = b.secs.Offense.slice(1);
  it('keeps every mark in its ability', () => {
    assert.deepEqual(ab.slice(0, 2).map(e => [e.n, e.cost, e.t]), [['Hop', 'reaction', 'The imp hops {@counter 2} and casts @[Щит](spell:k3x9a1).'],
      ['Swarm', '', '{@as 2} Choose:\n- bite {@as 1}\n- sting\n' + TABLE]]);
  });
  it('reads a heading line as a heading entry, the abilities after it under it', () => {
    assert.deepEqual(ab[2], { n: 'Lair', t: '', h: 1 });
    assert.deepEqual([ab[3].n, ab[3].t], ['Shriek', 'The imp shrieks {@as free} at once.']);
  });
  it('reads clean', () => assert.equal(b.unclean, ''));
});
