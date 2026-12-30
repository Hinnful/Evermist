'use strict';
// What a book and a site's page give the Reference: every reader over one book (reference/bookParts.js) and the pages of the
// five sites (reference/rulePage.js), their markup made up in the shapes the sites print. No site or book text.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { bookHasRooms, bookParts, bookSpellLinks } = require('../src/reference/bookParts.js');
const { rulesOfPage, ruleListOfPage } = require('../src/reference/rulePage.js');
const { articlesLeft } = require('../src/reference/articlePlan.js');

describe('one book through every reader', () => {
  it('offers rooms for an adventure, and none for a rulebook\'s numbered lists', () => {
    assert.equal(bookHasRooms(528, 0, 560), true);
    assert.equal(bookHasRooms(21, 2, 205), true);
    assert.equal(bookHasRooms(7, 391, 830), false);
    assert.equal(bookHasRooms(2, 0, 684), false);
    assert.equal(bookHasRooms(0, 0, 0), false);
  });

  it('takes the system of what the book holds more of, a false creature head aside', () => {
    const line = (size, font, t) => [size, font, t].join('\u0001'), PROSE = ['Long prose that fills the whole column with ordinary words', 'and carries on to the next line of the very same column.'];
    const spell = n => [...PROSE.map(t => line('b', 'b', t)), line('h', 'h', n + ' [one-action] SPELL 1'), line('h', 'h', 'CONCENTRATE'), line('b', 'k', 'Traditions arcane'), line('b', 'b', 'It glows for as long as you look at it.')];
    const p = bookParts({ text: '', blockText: [...['GLOW', 'SPARK'].flatMap(spell), line('n', 'n', 'Odd Box'), ...['Medium beast, neutral', 'Armor Class 12', 'Hit Points 9 (2d8)', 'Speed 30 ft.', 'STR DEX CON INT WIS CHA'].map(t => line('b', 'b', t))].join('\n') });
    assert.deepEqual([p.system, p.spells.clean.length, p.monsters.clean, p.monsters.leftOut], ['pf2', 2, [], []]);
  });
  it('reads a text file\'s rooms, with nothing else in it', () => {
    const p = bookParts({ text: 'The Example Dungeon\n\n1. Cell\nA cold cell with a bench.\n\n2. Guard Hall\nTwo guards by the fire.\n\n3. Treasury\nA chest.' });
    assert.deepEqual(p.rooms.map(r => r.name), ['Cell', 'Guard Hall', 'Treasury']);
    assert.deepEqual([p.monsters.clean, p.spells.clean, p.articles, p.system], [[], [], [], 'dnd']);
  });

  it('leaves out of the articles what another reader took, by either name', () => {
    const list = [{ name: 'Искристый шар', nameEn: '' }, { name: 'Wolf Spirit', nameEn: '' }, { name: 'Туман', nameEn: 'Mist' }, { name: 'X', nameEn: 'Y', spell: true }];
    assert.deepEqual(articlesLeft(list, ['искристый  шар', 'Wolf spirit']).map(a => a.name), ['Туман']);
  });

  it('puts a spell\'s creature in as a link, dashed later when the Bestiary lacks it, and keeps no list of them', () => {
    const rec = { name: 'Призыв', text: 'Вы призываете духа. Он использует блок Дух волка.', creatures: ['Дух волка', 'Дух совы'] };
    const s = bookSpellLinks(rec, n => (n === 'Дух волка' ? 'm1' : ''));
    assert.equal(s.text, 'Вы призываете духа. Он использует блок @[Дух волка](monster:m1).\n@[Дух совы](monster:none)');
    assert.ok(!('creatures' in s));
  });
});

describe('a site\'s page of rules', () => {
  const entry = (id, section, name, body) => `<div class="card-wrapper card__article-body glossary__entry typoable" data-uri="${id}" data-section="${section}">
    <div class="card__header"><h4 class="card-title" itemprop="name">${name} <a href="/glossary/${id}" class="glossary__entry__link">#</a> <a href="/glossary/toc">&UpArrowBar;</a></h4></div>
    <div class="card__body new-article" itemprop="articleBody">${body}</div><hr></div>`;
  const glossary = entry('dazed', 'conditions', 'Оглушение [Dazed]', '<p>Вы оглушены.</p><p class="article-body__feature"><span class=\'article-body__feature-name\' id="x">Без действий</span>. Вы не <a href="/x/">действуете</a>.</p>')
    + entry('weight', 'rules', 'Вес [Weight]', '<p>Сколько вы несёте:</p><table><tr><th>Размер</th><th>Вес</th></tr><tr><td>Малый</td><td>10</td></tr></table><ul><li>раз</li><li>два</li></ul>');

  it('takes every term of a glossary, or the one the link is to', () => {
    const all = rulesOfPage(glossary, 'https://next.dnd.su/glossary/');
    assert.deepEqual(all.map(a => [a.name, a.nameEn, a.kind]), [['Оглушение', 'Dazed', 'Состояние'], ['Вес', 'Weight', 'Правило']]);
    assert.equal(all[0].text, 'Вы оглушены.\n{@b Без действий}. Вы не действуете.');
    assert.equal(all[1].text, 'Сколько вы несёте:\n| Размер | Вес |\n| Малый | 10 |\n- раз\n- два');
    assert.deepEqual(rulesOfPage(glossary, 'https://next.dnd.su/glossary/weight/').map(a => a.name), ['Вес']);
  });

  it('reads a dnd.su article with its book, and none of the comments', () => {
    const html = `<h2 class="card-title" itemprop="name"><a href='/articles/x/'>Погоня [Chase]</a></h2><ul class="params"><li><strong>Источник:</strong> «<span>Книга Мастера</span>»</li></ul>
      <div class="desc card__article-body" itemprop="articleBody"><p>Кто-то бежит.</p><h3 class="smallSectionTitle">Помехи</h3><p>Их много.</p></div><ul class="params card__article-body"></ul>
      <section class="comments-block"><h2 class="card-title">Комментарии</h2><p>Ерунда</p></section>`;
    assert.deepEqual(rulesOfPage(html, 'https://dnd.su/articles/mechanics/1-x/').map(({ name, source, text }) => ({ name, source, text })),
      [{ name: 'Погоня', source: 'Книга Мастера', text: 'Кто-то бежит.\n### Помехи\nИх много.' }]);
  });

  it('cuts a pf2.ru chapter at its headings, and reads its cards as conditions', () => {
    const chapter = `<div class="content-window"><h1 class="h1-header">Глава</h1><div class="content-table"><div class="content-item"><a href="#a">содержание</a></div> </div>
      Вступление.<br /> <h2 class="h2-header"><a href="/rules/x">проверки</a></h2> Бросьте <b>d20</b>.<br /> Готово. <h2>Пусто</h2></div><footer>Подвал</footer>`;
    assert.deepEqual(rulesOfPage(chapter, 'https://pf2.ru/rules/x').map(a => [a.name, a.text]), [['Глава', 'Вступление.'], ['Проверки', 'Бросьте {@b d20}.\nГотово.']]);
    const card = (id, name) => `<div class="item-output--card--header"><a class="header-link" href="https://pf2.ru/conditions/${id}"> ${name} </a></div><div class="item-output--body"><b>Источник:</b> <a class="s" href="/s">Основная книга</a>.<br> Вам плохо.</div>`;
    const cards = rulesOfPage(`<div class="content-window"><h1>Состояния</h1>${card('sick', 'Тошнота')}${card('slow', 'Замедление')}</div>`, 'https://pf2.ru/conditions');
    assert.deepEqual(cards.map(a => [a.name, a.kind, a.source, a.text, a.system]), [['Тошнота', 'Состояние', 'Основная книга', 'Вам плохо.', 'pf2'], ['Замедление', 'Состояние', 'Основная книга', 'Вам плохо.', 'pf2']]);
    const act = '<div class="content-window"><div class="item-output--card--header "><a class="header-link "\n href="https://pf2.ru/actions/x"> Шаг </a><span class="action-icon">5</span></div>'
      + '<span class="item-trait "><a>Движение</a></span><div class="item-output--body "> Вы шагаете. </div></div>';
    assert.deepEqual(rulesOfPage(act, 'https://pf2.ru/actions').map(a => [a.name, a.kind, a.text]), [['Шаг', 'Действие', '{@as reaction} {@i Движение}\nВы шагаете.']]);
  });

  it('takes a rule of Archives of Nethys out from among its settings', () => {
    const html = `<h1>Archives of Nethys</h1><p>News</p><div class="rule"><h1 class="title"><a href="/Rules.aspx?ID=1">Shields</a></h1><div class="sources"><strong>Source</strong> <a href="/S">Player Core pg. 274</a></div>
      <div>A shield helps.</div><h2 class="title"><a href="/Rules.aspx?ID=2">Hardness</a></h2><div>It is hard.</div></div><div class="clear"></div><div class="footer">Owner</div><h2>Shelyn's Corner</h2><h3>Slim Feel</h3>`;
    assert.deepEqual(rulesOfPage(html, 'https://2e.aonprd.com/Rules.aspx?ID=1'), [{ name: 'Shields', nameEn: '', kind: 'Rule', text: 'A shield helps.\n### Hardness\nIt is hard.', source: 'Player Core', system: 'pf2', url: 'https://2e.aonprd.com/Rules.aspx?ID=1' }]);
    assert.equal(rulesOfPage('<h1>Archives of Nethys</h1><p>News</p>', 'https://2e.aonprd.com/Rules.aspx?ID=1'), null);
  });

  it('reads a ttg.club term out of its API\'s answer, and its glossary as a list', () => {
    const d = { description: ['Вам {@i плохо}:', { type: 'list', content: [['{@b Броски.} Бросаете с {@glossary помехой|url:x}.']] }], tagCategory: 'Состояние', name: { rus: 'Тошнота', eng: 'Sick' }, source: { name: { rus: 'Книга игрока' } } };
    const [a] = rulesOfPage(`<p>x</p><script type="application/json" id="evermist-rule">${JSON.stringify(d)}</script>`, 'https://new.ttg.club/glossary/sick-phb');
    assert.deepEqual([a.name, a.nameEn, a.kind, a.source, a.text], ['Тошнота', 'Sick', 'Состояние', 'Книга игрока', 'Вам {@i плохо}:\n- {@b Броски.} Бросаете с помехой.']);
    const list = '<script type="application/json" id="evermist-list">[{"url":"/glossary/sick-phb","name":"Тошнота","book":"Книга игрока"}]</script>';
    assert.deepEqual(ruleListOfPage(list, 'https://new.ttg.club/glossary').items, [{ url: 'https://new.ttg.club/glossary/sick-phb', name: 'Тошнота', book: 'Книга игрока' }]);
    assert.equal(ruleListOfPage(list, 'https://new.ttg.club/spells'), null);
  });
});
