'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spellListOfPage, spellListFresh, spellListPace } = require('../src/spells/spellList.js');
const { pageListOf, pageDrawn, pageRetry, pageTimedOut } = require('../electron/pageKind.js');

// Synthetic pages in each site's shape (test/fixtures/spells); the sites' own pages stay out of the repo.
const file = (site, name) => fs.readFileSync(path.join(__dirname, 'fixtures', 'spells', site, name), 'utf8');
// ttg.club's list as the fetch hands it back: the site's whole list written into the page from its API.
const ttgFetched = (site, base) => file(site, 'list.html').replace('</body>', '<script type="application/json" id="evermist-list">' +
  JSON.stringify(JSON.parse(file(site, 'api.json')).map(r => ({ url: r.url.startsWith('/') ? r.url : base + '/' + r.url,
    name: r.name.rus, en: r.name.eng, book: typeof r.source.name === 'string' ? r.source.name : r.source.name.rus }))) + '</script></body>');
// Archives of Nethys's list as the fetch hands it back: the results written inside the search element.
const aonFetched = () => file('aon', 'list.html').replace(/<nethys-search page-id[^>]*><\/nethys-search>/,
  '<nethys-search data-shadow>' + file('aon', 'list.html').match(/<template id="results">([\s\S]*?)<\/template>/)[1] + '</nethys-search>');

describe('spellListOfPage', () => {
  it('reads a dnd.su list from the page\'s own list, each spell under its book by the source filter\'s labels', () => {
    assert.deepEqual(spellListOfPage(file('dndsu', 'list.html'), 'https://dnd.su/spells/').items, [
      { url: 'https://dnd.su/spells/205-sparkle-orb/', name: 'Искристый шар', nameEn: 'Sparkle orb', book: "Player's Handbook" },
      { url: 'https://dnd.su/spells/206-quiet-step/', name: 'Тихий шаг', nameEn: 'Quiet step', book: 'Acquisitions Inc' },
    ]);
    assert.deepEqual(spellListOfPage(file('dndsu', 'list.html'), 'https://dnd.su/spells/?source=115').items.map(i => i.name), ['Тихий шаг']);
  });

  it('reads a next.dnd.su list the same way', () => {
    const items = spellListOfPage(file('nextdndsu', 'list.html'), 'https://next.dnd.su/spells/').items;
    assert.deepEqual(items.map(i => [i.url, i.book]), [['https://next.dnd.su/spells/10514-sparkle-orb', "Player's Handbook 2024"],
      ['https://next.dnd.su/spells/10515-quiet-step', 'Heroes of Faerun']]);
  });

  it('reads both ttg.club lists from the whole list the fetch wrote, never from the tiles shown', () => {
    assert.deepEqual(spellListOfPage(ttgFetched('ttg14', '/spells'), 'https://5e14.ttg.club/spells').items[1],
      { url: 'https://5e14.ttg.club/spells/sparkle_orb', name: 'Искристый шар', nameEn: 'Sparkle Orb', book: 'Книга игрока' });
    assert.deepEqual(spellListOfPage(ttgFetched('ttg24', '/spells'), 'https://new.ttg.club/spells').items.map(i => i.url),
      ['https://new.ttg.club/spells/quiet-step-phb', 'https://new.ttg.club/spells/sparkle-orb-phb']);
    assert.equal(spellListOfPage(file('ttg24', 'list.html'), 'https://new.ttg.club/spells'), null);
  });

  it('reads an Archives of Nethys list whose results are grouped lines with no book', () => {
    assert.deepEqual(spellListOfPage(aonFetched(), 'https://2e.aonprd.com/Spells.aspx').items, [
      { url: 'https://2e.aonprd.com/Spells.aspx?ID=1530', name: 'Ember Lance', nameEn: 'Ember Lance', book: '' },
      { url: 'https://2e.aonprd.com/Spells.aspx?ID=1531', name: 'Frost Veil', nameEn: 'Frost Veil', book: '' },
    ]);
  });

  it('reads a pf2.ru list: each link from the table\'s base path and the English name, the book from original_source', () => {
    const items = spellListOfPage(file('pf2ru', 'list.html'), 'https://pf2.ru/spells').items;
    assert.deepEqual(items[0], { url: 'https://pf2.ru/spells/ember%20lance', name: 'Угольное копьё', nameEn: 'Ember Lance', book: 'Player Core' });
    assert.equal(items[1].book, 'Core Rulebook');
    assert.deepEqual(spellListOfPage(file('pf2ru', 'list.html'), 'https://pf2.ru/spells?original_source=Core%20Rulebook').items.map(i => i.nameEn), ['Ember Spear']);
  });

  it('finds no list on one spell\'s page, a spell page beside its list included, nor in a monster list', () => {
    assert.equal(spellListOfPage(file('dndsu', 'spell.html'), 'https://dnd.su/spells/205-sparkle-orb/'), null);
    assert.equal(spellListOfPage(file('ttg24', 'spell.html'), 'https://new.ttg.club/spells/sparkle-orb-phb'), null);
    const monsters = `<pf2-table items='[{"item_url":"/creatures/wolf","rus_name":"Волк","name":"Wolf"}]' columns='[{"id":"name","baseUrl":"creatures"}]'></pf2-table>`;
    assert.deepEqual(spellListOfPage(monsters, 'https://pf2.ru/creatures').items, []);
  });

  it('keeps the spells not yet in the book, by name and book, and paces pf2.ru slower', () => {
    const items = spellListOfPage(file('dndsu', 'list.html'), 'https://dnd.su/spells/').items;
    assert.deepEqual(spellListFresh(items, [{ name: 'Искристый шар', source: "Player's Handbook" }]).map(i => i.name), ['Тихий шаг']);
    assert.equal(spellListPace('https://pf2.ru/spells'), 3000);
    assert.equal(spellListPace('https://dnd.su/spells/'), 1000);
  });
});

describe('the fetch never takes a spell list still loading for a spell page', () => {
  const detail = file('ttg24', 'spell.html').replace(/<[^>]*>/g, ' ');

  it('knows a drawn spell page by its casting time or its Pathfinder title', () => {
    assert.ok(pageDrawn(detail));
    assert.ok(pageDrawn('Ember Lance [two-actions] Spell 3 Source Player Core'));
    assert.ok(pageDrawn('Угольное копьё Заклинание 3'));
    assert.ok(!pageDrawn('Заклинания D&D 5 Искристый шар Тихий шаг'));
  });

  it('waits on ttg.club\'s list path while the site opened its first spell beside it and drew no tiles yet', () => {
    const facts = { tilesAt: { at: '/spells', detail: true, count: 0, under: true } };
    assert.deepEqual(pageListOf(facts, detail, '/spells', false), { n: 0, loading: true, waiting: true });
    assert.deepEqual(pageListOf({ tilesAt: { ...facts.tilesAt, count: 40 } }, detail, '/spells', false), { n: 40, loading: false, tiles: true });
  });

  it('reads a spell\'s own link, opened as the list with it beside, as the page', () => {
    assert.equal(pageListOf({ tilesAt: { at: '/spells', detail: true, count: 40, under: true } }, detail, '/spells/sparkle-orb-phb', false), null);
    assert.equal(pageListOf({ tilesAt: { at: '/spells', detail: true, count: 0, under: true } }, detail, '/spells', true), null);
  });

  it('keeps dnd.su\'s spell list a list though its text is drawn, and its spell card with the filter a page', () => {
    assert.deepEqual(pageListOf({ n: 524, loading: false }, detail, '/spells', false), { n: 524, loading: false });
    assert.equal(pageListOf({ n: 0, loading: true }, 'Время накладывания: 1 действие', '/spells/205-sparkle-orb', false), null);
    assert.deepEqual(pageListOf({ n: 0, loading: true }, 'Заклинания', '/spells', false), { n: 0, loading: true });
  });
});

describe('a page that never answered', () => {
  it('is read once more, and only once; a page that answered without a spell is not', () => {
    assert.equal(pageRetry({ ok: false, error: 'The page did not load in 20 seconds.', late: true }, 0), true);
    assert.equal(pageRetry({ ok: true, text: '', late: true }, 0), true);
    assert.equal(pageRetry({ ok: true, text: '', late: true }, 1), false);
    assert.equal(pageRetry({ ok: true, text: '<p>no spell</p>', late: false }, 0), false);
    assert.equal(pageRetry({ ok: false, error: 'The list did not load in 2 minutes.' }, 0), false);
  });

  it('counts a connection timeout as no answer, and a refused one as an answer', () => {
    assert.equal(pageTimedOut(-118), true);
    assert.equal(pageTimedOut(-7), true);
    assert.equal(pageTimedOut(-102), false);
  });
});
