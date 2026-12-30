'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spellsOfBook } = require('../src/spells/spellPdf.js');

// Synthetic books shaped like each layout: [font, lead, text] rows as plDocumentBlockText writes them. Real books stay
// on the DM's machine.
const book = rows => rows.map(r => (typeof r === 'string' ? ['b', 'b', r] : r).join('\u0001')).join('\n');
const NAME = t => ['n', 'n', t], LEVEL = t => ['l', 'l', t], FIELD = t => ['f', 'f', t], BOLD = t => ['b', 'k', t];
const PROSE = ['Long prose that fills the whole column with ordinary words', 'and carries on to the next line of the very same column.'];

describe('spellsOfBook, D&D', () => {
  it('reads the 2024 Russian layout: both names, a cantrip, its classes, the fields and its upgrade', () => {
    const { spells, unread } = spellsOfBook(book([
      ...PROSE, NAME('Брызги искр'), NAME('[Spark Splash]'), LEVEL('Заговор, воплощение'), LEVEL('(Чародей, волшебник,'),
      LEVEL('круг земли)'), FIELD('Время накладывания: 1 действие'), FIELD('Дистанция: 60 футов'),
      ['b', 'f', 'Компоненты: Вербальный, cоматический'], FIELD('Длительность: Мгновенная'),
      'Вы бросаете искристый шарик в точку в пределах дально-', 'сти, где он рассыпается искрами по всей округе.',
      BOLD('Улучшение заговора. Урон увеличивается на 1к6.'),
    ]));
    assert.equal(unread.length, 0);
    const [s] = spells;
    assert.deepEqual([s.system, s.name, s.nameEn, s.level, s.school, s.edition], ['dnd', 'Брызги искр', 'Spark Splash', 0, 'воплощение', '2024']);
    assert.deepEqual([s.castTime, s.range, s.components, s.duration, s.classes],
      ['1 действие', '60 футов', 'В, С', 'Мгновенная', 'Чародей, волшебник, круг земли']);
    assert.equal(s.text, 'Вы бросаете искристый шарик в точку в пределах дальности, где он рассыпается искрами по всей округе.');
    assert.equal(s.higher, 'Урон увеличивается на 1к6.');
  });

  it('reads the 2014 English layout: SRD hyphens, a ritual, a wrapped material and At Higher Levels', () => {
    const { spells } = spellsOfBook(book([
      ...PROSE, NAME('Bell Ward'), LEVEL('2nd-­‐‑level abjuration (ritual)'), FIELD('Casting Time: 1 minute'),
      FIELD('Range: 30 feet'), FIELD('Components: V, S, M (a tiny bell and a piece of fine'), 'silver wire)',
      FIELD('Duration: 8 hours'), 'You set a ward against intrusion that rings out loud.', BOLD('At Higher Levels. The ward grows by 10 feet.'),
    ]));
    const [s] = spells;
    assert.deepEqual([s.name, s.level, s.school, s.edition, s.classes], ['Bell Ward', 2, 'abjuration (ritual)', '2014', '']);
    assert.deepEqual([s.components, s.material], ['V, S, M', 'a tiny bell and a piece of fine silver wire']);
    assert.equal(s.text, 'You set a ward against intrusion that rings out loud.');
    assert.equal(s.higher, 'The ward grows by 10 feet.');
  });

  it('reads the 2024 English layout: the classes in the level line\'s parenthesis, wrapped', () => {
    const { spells } = spellsOfBook(book([
      ...PROSE, NAME('Ember Burst'), LEVEL('Level 3 Evocation (Sorcerer,'), LEVEL('Wizard)'), FIELD('Casting Time: Action'),
      FIELD('Range: 150 feet'), FIELD('Components: V, S'), FIELD('Duration: Instantaneous'), 'Embers burst at a point you choose.',
      BOLD('Using a Higher-Level Spell Slot. The damage increases by 1d6.'),
    ]));
    const [s] = spells;
    assert.deepEqual([s.name, s.level, s.school, s.classes, s.edition], ['Ember Burst', 3, 'Evocation', 'Sorcerer, Wizard', '2024']);
    assert.equal(s.higher, 'The damage increases by 1d6.');
  });

  it('keeps page numbers and a running head out of a spell, and ends the last one at a chapter title', () => {
    const spell = (name, page) => [NAME(name), LEVEL('1st-level divination'), FIELD('Casting Time: 1 action'), FIELD('Range: Self'),
      FIELD('Components: V'), FIELD('Duration: 1 hour'), 'You sense the hidden things that lie around you in',
      ['h', 'h', 'Spells ' + page], ['p', 'p', String(page)], 'every direction for as long as it lasts.'];
    const { spells } = spellsOfBook(book([...PROSE, ...spell('Sense One', 210), ...spell('Sense Two', 211), ...spell('Sense Three', 212),
      ['t', 't', 'Appendix A: Conditions'], 'Conditions alter a creature in many ways.']));
    assert.deepEqual(spells.map(s => s.name), ['Sense One', 'Sense Two', 'Sense Three']);
    for (const s of spells) assert.equal(s.text, 'You sense the hidden things that lie around you in every direction for as long as it lasts.');
  });

  it('names a spell that does not read clean, its record kept', () => {
    const { spells, unread } = spellsOfBook(book([...PROSE, NAME('Bare'), LEVEL('1st-level illusion'), FIELD('Casting Time: 1 action'),
      FIELD('Range: Self'), FIELD('Components: V'), FIELD('Duration: 1 hour'), NAME('Next Heading')]));
    assert.deepEqual([spells.length, unread.map(s => s.name), unread[0].level], [0, ['Bare'], 1]);
  });

  it('finds no spell in a monster\'s spell list or in prose', () => {
    const { spells, unread } = spellsOfBook(book([
      NAME('Cult Mage'), 'Medium Humanoid, Neutral Evil', 'Armor Class 12', 'Hit Points 40 (9d8)', 'Speed 30 ft.',
      'Spellcasting. The mage casts one of the following spells, using Intelligence:',
      'Cantrips (at will): fire bolt, light', '1st level (4 slots): magic missile, shield', '3rd level (2 slots): fireball',
      'The cultists cast fireball, a 3rd-level evocation, at anyone who enters the hall.',
    ]));
    assert.deepEqual([spells.length, unread.length], [0, 0]);
  });

  it('keeps a spell\'s own table, and gives a summon\'s creature, boxed beside another spell, to the spell naming it', () => {
    const spell = (name, text) => [NAME(name), LEVEL('3 уровень, вызов'), FIELD('Время накладывания: 1 действие'),
      FIELD('Дистанция: 30 футов'), FIELD('Компоненты: В, С'), FIELD('Длительность: 1 час'), text];
    const { spells } = spellsOfBook(book([...PROSE,
      ...spell('Знамение', 'Мастер выбирает знак из таблицы.'), NAME('Знаки'), 'Благо Хороший', 'Горе Плохой',
      ...spell('Порыв', 'Линия ветра бьёт из вашей руки.'),
      NAME('Дух волка'), LEVEL('Средний зверь, без мировоззрения'), FIELD('КД 13'), FIELD('Хиты 20'), 'Укус. Попадание: 1к8 колющего урона.',
      ...spell('Призыв волка', 'Вы призываете дух волка, он использует блок Дух волка.'),
      ...spell('Последнее', 'Конец главы.')]));
    const by = n => spells.find(s => s.name === n);
    assert.match(by('Знамение').text, /Знаки\nБлаго Хороший/);
    assert.equal(by('Порыв').text, 'Линия ветра бьёт из вашей руки.');
    assert.equal(by('Призыв волка').text, 'Вы призываете дух волка, он использует блок Дух волка.');
    assert.deepEqual(by('Призыв волка').creatures, ['Дух волка']);
    assert.equal(by('Порыв').creatures, undefined);
  });
});

describe('spellsOfBook, Pathfinder 2e', () => {
  const PF = (head, ...rest) => [...PROSE, ['h', 'h', head], ...rest];
  it('reads the remaster: the name in Title Case, actions, traits, two fields on a line, Heightened', () => {
    const { spells } = spellsOfBook(book(PF('SHARD OF THE MOON [one-action] TO [three-actions] SPELL 1',
      ['h', 'h', 'CONCENTRATE FORCE MANIPULATE'], ['b', 'k', 'Traditions arcane, occult'], ['b', 'k', 'Range 120 feet; Targets 1 creature'],
      'You fire a shard of moonlight at a creature you can see.', ['b', 'k', 'Heightened (+2) You fire one more shard.'])));
    const [s] = spells;
    assert.deepEqual([s.system, s.name, s.level, s.kind, s.actions, s.edition], ['pf2', 'Shard of the Moon', 1, 'spell', 'one-action to three-actions', 'remaster']);
    assert.deepEqual([s.traits, s.traditions, s.range, s.targets], [['Concentrate', 'Force', 'Manipulate'], ['arcane', 'occult'], '120 feet', '1 creature']);
    assert.equal(s.text, 'You fire a shard of moonlight at a creature you can see.');
    assert.equal(s.higher, 'Heightened (+2) You fire one more shard.');
  });

  it('reads a legacy spell: a school among the traits, the actions and components in Cast', () => {
    const { spells } = spellsOfBook(book(PF('EMBER SPELL 3', ['h', 'h', 'EVOCATION FIRE'], ['b', 'k', 'Traditions arcane, primal'],
      ['b', 'k', 'Cast [two-actions] somatic, verbal'], ['b', 'k', 'Saving Throw basic Reflex'], 'A blast of embers fills the area.')));
    const [s] = spells;
    assert.deepEqual([s.actions, s.cast, s.defense, s.edition], ['two-actions', 'somatic, verbal', 'basic Reflex', 'legacy']);
  });

  it('never reads a creature\'s head as a spell', () => {
    const { spells } = spellsOfBook(book(PF('MOON HOUND CREATURE 3', ['h', 'h', 'N MEDIUM BEAST'], 'Perception +9; darkvision')));
    assert.equal(spells.length, 0);
  });
});
