'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { statListOfPage, statListFresh, statListPace } = require('../src/combat/statBlockList.js');

// Small synthetic pages in each site's shape; the sites' own pages stay out of the repo.
const dndSu = `<input type="text" class="if filter" name="source" data-list="{&quot;10&quot;:{&quot;title&quot;:&quot;Core&quot;,&quot;list&quot;:[{&quot;title&quot;:&quot;Monster Manual&quot;,&quot;value&quot;:103}]},&quot;20&quot;:{&quot;title&quot;:&quot;Books&quot;,&quot;list&quot;:{&quot;6&quot;:{&quot;title&quot;:&quot;Volo's Guide&quot;,&quot;value&quot;:111}}}}">
  <div class="col list-item__beast for_filter hidden" data-search="Гоблин,Goblin," data-id="7" data-letter="г">
    <a href="/bestiary/7-goblin/" class="list-item-wrapper"><span class="list-mark__danger">[<span>1/4</span>]</span><div class="list-item-title">Гоблин</div></a></div>
  <div class="col list-item__beast for_filter" data-search="Кобольд,Kobold," data-id="9" data-letter="к">
    <a href="/bestiary/9-kobold/" class="list-item-wrapper"><div class="list-item-title">Кобольд</div></a></div>
  <script>window.filterItems = {"7":{"size":["3"],"source":["103"]},"9":{"size":["2"],"source":["111","103"]}};</script>`;

const pf2Ru = (rows) => `<pf2-table items='${JSON.stringify(rows).replace(/'/g, '&#39;')}' columns='[]'></pf2-table>`;
const PF_ROWS = [
  { item_url: '/creatures/goblin warrior', rus_name: 'Гоблин-воин', name: 'Goblin Warrior', original_source: '[[source/1|Monster Core]]', source: 'Ядро монстров', level: '-1' },
  { item_url: '/creatures/wolf', rus_name: 'Волк', name: 'Wolf', original_source: '[[source/1|Monster Core]]', source: 'Ядро монстров', level: '1' },
  { item_url: '/creatures/cyclops', rus_name: 'Циклоп', name: 'Cyclops', original_source: '[[source/7|Howl of the Wild]]', source: 'Вой дикой природы', level: '5' },
];

const aon = (body) => `<html><body><nethys-search no-ui="true"></nethys-search><nethys-search data-shadow>${body}</nethys-search></body></html>`;
const AON_TABLE = `<table><tr><th>Name</th><th>Source</th></tr>
  <tr><td><a href="/Monsters.aspx?ID=2826" class="">Aolaz</a></td><td><p><a href="/Sources.aspx?ID=9" class="">Monster Core</a> pg. 22</p></td></tr>
  <tr><td><a href="/NPCs.aspx?ID=1966" class="">&quot;Lucky&quot; Lanks</a></td><td><p><a href="/Sources.aspx?ID=122" class="">Pathfinder #179: Cradle of Quartz</a> pg. 24</p></td></tr>
  <tr><td><a href="/Hazards.aspx?ID=132" class="">Locking Door</a></td><td><p><a href="/Sources.aspx?ID=118">Book of the Dead</a> pg. 64</p></td></tr></table>`;

const ttg = `<div class="overflow-y-auto">
  <a href="/bestiary/beldora" class="border-default flex lazy-render-tile"><span class="contents"><span>—</span></span><div class="flex"><span class="min-w-0 flex-auto truncate text-highlighted">Белдора <span class="text-muted"> [Beldora] </span></span><span class="contents"><span class="_badge_1khel_3">SKT</span></span></div></a>
  <a href="/bestiary/sea_horse" class="border-default flex lazy-render-tile"><div class="flex"><span class="min-w-0 flex-auto truncate text-highlighted">Морской конёк <span class="text-muted"> [Sea Horse] </span></span><span class="contents"><span class="_badge_1khel_3">MM</span></span></div></a></div>
  <div class="stat-block">Класс доспеха 12</div>`;

describe('statListOfPage', () => {
  it('reads a dnd.su list, each creature under its book by the source filter\'s label', () => {
    assert.deepEqual(statListOfPage(dndSu, 'https://dnd.su/bestiary/').items, [
      { url: 'https://dnd.su/bestiary/7-goblin/', name: 'Гоблин', book: 'Monster Manual' },
      { url: 'https://dnd.su/bestiary/9-kobold/', name: 'Кобольд', book: "Volo's Guide" },
    ]);
  });

  it('reads the dnd.su books from the dropdowns the site\'s script draws, once it has dropped the filter\'s list', () => {
    const drop = (items) => '<div class="if-dropdown-block dropdown"><ul class="if-list">' + items.map(([v, t]) =>
      `<li class="if-list__item" data-value="${v}"><div class="if-list__item-title">${t}</div></li>`).join('') + '</ul></div>';
    const drawn = dndSu.replace(/ data-list="[^"]*"/, '') + drop([['2', 'Маленький'], ['3', 'Средний']])
      + drop([['103', 'Monster Manual'], ['111', 'Volo&#039;s Guide']]);
    assert.deepEqual(statListOfPage(drawn, 'https://dnd.su/bestiary/').items.map(i => i.book), ['Monster Manual', "Volo's Guide"]);
  });

  it('keeps the dnd.su book the link filters to, and that book on a creature in two', () => {
    assert.deepEqual(statListOfPage(dndSu, 'https://dnd.su/bestiary/?source=103').items.map(i => [i.name, i.book]),
      [['Гоблин', 'Monster Manual'], ['Кобольд', 'Monster Manual']]);
    assert.deepEqual(statListOfPage(dndSu, 'https://dnd.su/bestiary/?source=111').items.map(i => i.name), ['Кобольд']);
  });

  it('reads a pf2.ru list with the English book from original_source, and keeps a field the link filters on', () => {
    const page = pf2Ru(PF_ROWS);
    assert.deepEqual(statListOfPage(page, 'https://pf2.ru/creatures').items[0],
      { url: 'https://pf2.ru/creatures/goblin%20warrior', name: 'Гоблин-воин', book: 'Monster Core' });
    assert.deepEqual(statListOfPage(page, 'https://pf2.ru/creatures?original_source=Howl').items.map(i => i.book), ['Howl of the Wild']);
    // The page as a browser hands it back: the attribute in double quotes.
    const served = `<pf2-table items="${JSON.stringify(PF_ROWS).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></pf2-table>`;
    assert.equal(statListOfPage(served, 'https://pf2.ru/creatures').items.length, 3);
  });

  it('reads Archives of Nethys results as a table or as cards, each under its own book', () => {
    assert.deepEqual(statListOfPage(aon(AON_TABLE), 'https://2e.aonprd.com/Creatures.aspx').items, [
      { url: 'https://2e.aonprd.com/Monsters.aspx?ID=2826', name: 'Aolaz', book: 'Monster Core' },
      { url: 'https://2e.aonprd.com/NPCs.aspx?ID=1966', name: '"Lucky" Lanks', book: 'Pathfinder #179: Cradle of Quartz' },
      { url: 'https://2e.aonprd.com/Hazards.aspx?ID=132', name: 'Locking Door', book: 'Book of the Dead' },
    ]);
    const cards = `<article><h1><p><a href="/Monsters.aspx?ID=1949" class="">Daelum</a></p></h1><p><strong>Source</strong> <a href="/Sources.aspx?ID=122">Cradle of Quartz</a> pg. 82</p></article>`;
    assert.deepEqual(statListOfPage(aon(cards), 'https://2e.aonprd.com/Creatures.aspx').items.map(i => [i.name, i.book]), [['Daelum', 'Cradle of Quartz']]);
  });

  it('takes the Archives of Nethys link\'s one book when the table has no Source column', () => {
    const bare = '<table><tr><td><a href="/Monsters.aspx?ID=5">Wolf</a></td></tr></table>';
    assert.equal(statListOfPage(aon(bare), 'https://2e.aonprd.com/Creatures.aspx?include-sources=Monster%20Core').items[0].book, 'Monster Core');
  });

  it('reads a ttg.club list, its book the tile\'s badge', () => {
    assert.deepEqual(statListOfPage(ttg, 'https://ttg.club/bestiary').items, [
      { url: 'https://ttg.club/bestiary/beldora', name: 'Белдора', book: 'SKT' },
      { url: 'https://ttg.club/bestiary/sea_horse', name: 'Морской конёк', book: 'MM' },
    ]);
  });

  it('reads one monster\'s own page as no list, though the list stands beside it', () => {
    assert.equal(statListOfPage(ttg, 'https://ttg.club/bestiary/beldora'), null);
    assert.equal(statListOfPage('<h1>Goblin</h1><p>Armor Class 15</p>', 'https://example.com/goblin'), null);
  });

  it('reads a ttg.club list whole from the site\'s list the fetch wrote in, each book by its name', () => {
    const all = [{ url: '/bestiary/aarakocra', name: 'Ааракокра', book: 'Бестиарий' },
      { url: '/bestiary/beldora', name: 'Белдора', book: 'Гром королей бурь' }];
    const page = '<a href="/bestiary/x"><div class="lazy-render-tile">X</div></a><script type="application/json" id="evermist-list">'
      + JSON.stringify(all) + '</script>';
    assert.deepEqual(statListOfPage(page, 'https://new.ttg.club/bestiary').items, [
      { url: 'https://new.ttg.club/bestiary/aarakocra', name: 'Ааракокра', book: 'Бестиарий' },
      { url: 'https://new.ttg.club/bestiary/beldora', name: 'Белдора', book: 'Гром королей бурь' },
    ]);
  });

  it('answers an empty list when the list is there with nothing in it', () => {
    assert.deepEqual(statListOfPage(aon('<p>No results</p>'), 'https://2e.aonprd.com/Creatures.aspx'), { items: [] });
  });
});

describe('statListFresh', () => {
  const items = [{ name: 'Гоблин', book: 'Monster Manual' }, { name: 'Кобольд', book: 'Monster Manual' }, { name: 'Волк', book: '' }];
  it('leaves out what the Bestiary has under the same name and book, the English name and book tag aside', () => {
    assert.deepEqual(statListFresh(items, [{ name: 'Гоблин [Goblin]MM', source: 'Monster Manual' }, { name: 'Кобольд', source: 'dnd.su' }]).map(i => i.name),
      ['Кобольд', 'Волк']);
  });
});

describe('statListPace', () => {
  it('waits 3 seconds between pf2.ru pages and 1 second elsewhere', () => {
    assert.equal(statListPace('https://pf2.ru/creatures/wolf'), 3000);
    assert.equal(statListPace('https://dnd.su/bestiary/7-goblin/'), 1000);
  });
});
