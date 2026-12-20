'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spellPageRead, spellUnclean, spellLinkKey } = require('../src/spells/spellParse.js');

// Synthetic pages in each site's shape (test/fixtures/spells); the sites' own pages stay out of the repo.
const page = (site) => fs.readFileSync(path.join(__dirname, 'fixtures', 'spells', site, 'spell.html'), 'utf8');
const read = (site, url) => spellPageRead(page(site), url);

describe('spellPageRead, D&D', () => {
  it('reads a dnd.su card: both names, level and school, the fields, the material, the description and higher levels', () => {
    const r = read('dndsu', 'https://dnd.su/spells/205-sparkle-orb/');
    assert.equal(spellUnclean(r), '');
    assert.deepEqual([r.system, r.name, r.nameEn, r.level, r.school], ['dnd', 'Искристый шар', 'Sparkle orb', 3, 'воплощение']);
    assert.deepEqual([r.castTime, r.range, r.components, r.material, r.duration, r.classes],
      ['1 действие', '90 футов', 'В, С, М', 'стеклянная бусина и щепоть соли', 'Мгновенная', 'волшебник, чародей']);
    assert.match(r.text, /^Шар из пляшущих искр[\s\S]*\nИскры гаснут в конце хода\.$/);
    assert.match(r.higher, /^Урон увеличивается на 1к8/);
    assert.deepEqual([r.source, r.edition, r.url, r.aliases], ["Player's Handbook", '2014', 'dnd.su/spells/205', ['next.dnd.su/spells/10514']]);
  });

  it('reads a next.dnd.su card, its higher levels under their own head, and links back to the 2014 page', () => {
    const r = read('nextdndsu', 'https://next.dnd.su/spells/10514-sparkle-orb/');
    assert.equal(spellUnclean(r), '');
    assert.deepEqual([r.name, r.nameEn, r.castTime, r.components, r.classes], ['Искристый шар', 'Sparkle Orb', 'Действие', 'В, С, М', 'Волшебник, Чародей']);
    assert.match(r.higher, /выше 3-го\.$/);
    assert.deepEqual([r.source, r.edition, r.aliases], ["Player's Handbook 2024", '2024', ['dnd.su/spells/205']]);
  });

  it('reads a 2014 ttg.club article: its fields as terms, words for components, classes after the description', () => {
    const r = read('ttg14', 'https://5e14.ttg.club/spells/sparkle_orb');
    assert.equal(spellUnclean(r), '');
    assert.deepEqual([r.name, r.nameEn, r.level, r.components, r.material], ['Искристый шар', 'Sparkle Orb', 3, 'В, С, М', 'стеклянная бусина и щепоть соли']);
    assert.equal(r.text.split('\n').length, 2);
    assert.doesNotMatch(r.higher + r.text, /Подклассы|Комментарии/);
    assert.deepEqual([r.classes, r.source, r.edition], ['Волшебник, Чародей', 'PHB', '2014']);
  });

  it('reads the 2024 ttg.club spell beside its list, and only the spell', () => {
    const r = read('ttg24', 'https://new.ttg.club/spells?detail=sparkle-orb-phb');
    assert.equal(spellUnclean(r), '');
    assert.deepEqual([r.name, r.nameEn, r.level, r.school, r.castTime], ['Искристый шар', 'Sparkle Orb', 3, 'Воплощение', 'Действие']);
    assert.doesNotMatch(r.text, /Тихий шаг|Накладывание/);
    assert.match(r.higher, /^Урон увеличивается/);
    assert.deepEqual([r.source, r.edition, r.url], ['Книга игрока', '2024', 'new.ttg.club/spells/sparkle-orb-phb']);
    assert.equal(spellLinkKey('https://new.ttg.club/spells/sparkle-orb-phb'), r.url);
  });
});

describe('spellPageRead, Pathfinder', () => {
  it('reads an Archives of Nethys page: actions, rank, traits, traditions, the fields, heightened and the legacy link', () => {
    const r = read('aon', 'https://2e.aonprd.com/Spells.aspx?ID=1530');
    assert.equal(spellUnclean(r), '');
    assert.deepEqual([r.system, r.name, r.level, r.kind, r.actions], ['pf2', 'Ember Lance', 3, 'spell', 'two-actions']);
    assert.deepEqual(r.traits, ['Concentrate', 'Fire', 'Manipulate']);
    assert.deepEqual(r.traditions, ['arcane', 'primal']);
    assert.deepEqual([r.source, r.range, r.targets, r.defense], ['Player Core', '120 feet', '1 creature', 'basic Reflex']);
    assert.equal(r.text.split('\n').length, 2);
    assert.match(r.higher, /^Heightened \(\+1\) The damage/);
    assert.deepEqual([r.edition, r.aliases], ['remaster', ['2e.aonprd.com/spells.aspx?id=119']]);
  });

  it('reads an Archives of Nethys title whose action glyph is printed as text', () => {
    const bare = page('aon').replace(/<span class="action"[^>]*>\[two-actions\]<\/span>/, '[two-actions]');
    assert.deepEqual([spellPageRead(bare, 'https://2e.aonprd.com/Spells.aspx?ID=1530').name], ['Ember Lance']);
  });

  it('reads a pf2.ru page: the Russian block with the English name, its labels, heightened, and not the hidden English one', () => {
    const r = read('pf2ru', 'https://pf2.ru/spells/ember lance');
    assert.equal(spellUnclean(r), '');
    assert.deepEqual([r.name, r.nameEn, r.level, r.actions], ['Угольное копьё', 'Ember Lance', 3, 'two-actions']);
    assert.deepEqual(r.traits, ['Концентрация', 'Огонь', 'Манипуляция']);
    assert.deepEqual(r.traditions, ['мистическая', 'первобытная']);
    assert.deepEqual([r.source, r.range, r.targets], ['Основная книга игрока', '120 футов', '1 существо']);
    assert.match(r.higher, /^Усиление \(\+1\)/);
    assert.doesNotMatch(r.text, /Ember|Source/);
    assert.deepEqual([r.edition, r.aliases], ['remaster', ['pf2.ru/spells/ember lance?legacy']]);
  });

  it('reads a pf2.ru legacy page as legacy, its link to the remaster as its alias', () => {
    const legacy = page('pf2ru').replace('spells/ember lance?legacy=true">Открыть Legacy', 'spells/ember lance">Открыть Remaster');
    const r = spellPageRead(legacy, 'https://pf2.ru/spells/ember lance?legacy=true');
    assert.deepEqual([r.edition, r.url, r.aliases], ['legacy', 'pf2.ru/spells/ember lance?legacy', ['pf2.ru/spells/ember lance']]);
  });
});

describe('spellPageRead on what is not a spell', () => {
  it('finds no spell on a creature page or a list', () => {
    const creature = '<h2 class="card-title"><span>Гоблин [Goblin]</span></h2><ul><li><strong>Класс Доспеха</strong> 15</li></ul>';
    assert.equal(spellPageRead(creature, 'https://dnd.su/bestiary/7-goblin/'), null);
    assert.equal(spellPageRead(fs.readFileSync(path.join(__dirname, 'fixtures/spells/dndsu/list.html'), 'utf8'), 'https://dnd.su/spells/'), null);
  });

  it('calls a spell with no description or with page text in it unclean', () => {
    const r = read('dndsu', 'https://dnd.su/spells/205-sparkle-orb/');
    assert.equal(spellUnclean({ ...r, text: '' }), 'no description');
    assert.equal(spellUnclean({ ...r, text: r.text + ' https://dnd.su' }), 'page text inside it');
    assert.equal(spellUnclean({ ...r, castTime: '' }), 'no casting time');
  });
});
