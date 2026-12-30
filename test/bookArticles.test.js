'use strict';
// A book read into articles (content/bookArticles.js over bookPages.js and bookTables.js), on pages made up for the test in
// the shapes real books set theirs in. No book text.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { articlesOfBook } = require('../src/content/bookArticles.js');
const { bkGrid } = require('../src/content/bookTables.js');

const FONTS = { t: 'AAA+Body-Regular', b: 'AAA+Body-Bold', i: 'AAA+Body-Italic', h: 'AAA+Head-Regular', c: 'AAA+Caption-Bold' };
// A run at x, y: about half its size a letter wide.
const run = (str, x, y, s = 10, f = 't', w = str.length * s * 0.48) => ({ str, x, y, w, s, f });
const LINE = 'Ровная строка текста, набранная на всю колонку';      // 46 letters, 221 wide: a full line

// Pages enough to learn from: ten articles over ten pages, each a heading and full lines of text.
function book(first, head = 18) {
  const pages = [];
  for (let n = 0; n < 12; n++) {
    const items = [run('Статья номер ' + 'абвгдежзиклм'[n], 40, 700, head, 'h')];
    for (let l = 0; l < 14; l++) items.push(run(l === 13 ? 'Конец абзаца.' : LINE, 40, 680 - l * 12));
    for (let l = 0; l < 20; l++) items.push(run(l === 19 ? 'Конец колонки.' : LINE, 310, 700 - l * 12));
    pages.push({ width: 595, height: 842, items });
  }
  pages.splice(5, 0, { width: 595, height: 842, items: first });
  return pages;
}
const read = (items, head) => articlesOfBook(book(items, head), FONTS);

describe('a book\'s articles', () => {
  it('cuts the book at its article headings, with both names of a Russian heading and the kind in its bracket', () => {
    const list = read([run('Ошеломлённый [Stunned] [Состояние]', 40, 700, 18, 'h'), run('Пока вы ошеломлены, вы не можете совершать действия', 40, 680), run('и реакции.', 40, 668)]);
    const a = list.find(x => x.nameEn);
    assert.deepEqual([a.name, a.nameEn, a.kind], ['Ошеломлённый', 'Stunned', 'Состояние']);
    assert.equal(a.text, 'Пока вы ошеломлены, вы не можете совершать действия и реакции.');
    assert.equal(list.length, 13);
  });

  it('keeps bold and italic, joins a word cut at a line\'s end, and starts a paragraph at a bold lead', () => {
    const [a] = read([run('Правило', 40, 700, 18, 'h'), run('Первая часть этого правила о том, что бывает со сло-', 40, 680), run('вом. Конец.', 40, 668),
      run('Урон.', 40, 656, 10, 'b'), run(' Огонь и ', 70, 656), run('холод', 115, 656, 10, 'i'), run(' наносят урон.', 142, 656)]).filter(x => x.name === 'Правило');
    assert.equal(a.text, 'Первая часть этого правила о том, что бывает со словом. Конец.\n{@b Урон.} Огонь и {@i холод} наносят урон.');
  });

  it('takes the English name off a line of its own under the Russian one', () => {
    const list = read([run('Ошеломлённый', 40, 700, 18, 'h'), run('[Stunned]', 40, 684, 14, 'h'), run('Пока вы ошеломлены, вы не можете совершать действия', 40, 664), run('и реакции.', 40, 652)]);
    const a = list.find(x => x.name === 'Ошеломлённый');
    assert.deepEqual([a.nameEn, a.text], ['Stunned', 'Пока вы ошеломлены, вы не можете совершать действия и реакции.']);
  });
  it('gives a drop cap back to its word', () => {
    const [a] = read([run('Туманы', 40, 700, 18, 'h'), run('В', 40, 650, 40, 'h', 20), run('ы стоите в тумане, и он тянется к вам со всех сторон', 64, 680), run('медленно и тихо.', 64, 668)]).filter(x => x.name === 'Туманы');
    assert.match(a.text, /^Вы стоите в тумане/);
  });

  it('reads Pathfinder\'s kind and level off the end of a heading, and leaves creatures to the Bestiary', () => {
    const row = (name, tail, y) => [run(name, 40, y, 14, 'h'), run(' ', 215, y, 14, 'h'), run(tail, 230, y, 14, 'h'), run('This entry has its own text that is long enough to be', 40, y - 16), run('kept as an article.', 40, y - 28)];
    const list = read([...row('QUICK STEP [two-actions]', 'FEAT 4', 700), ...row('MARSH THING', 'CREATURE 6', 600), ...row('FLAMING', 'RUNE 8+', 500)]);
    const feat = list.find(a => a.name === 'Quick step');
    assert.deepEqual([feat.kind, feat.level], ['Feat', 4]);
    assert.match(feat.text, /^\{@as 2\}\n/);
    assert.equal(list.find(a => a.name === 'Flaming').level, 8);
    assert.ok(!list.some(a => /marsh/i.test(a.name)));
  });

  it('gives a sentence its end back when another heading stands between', () => {
    const list = read([run('Первая', 40, 700, 18, 'h'), run(LINE, 40, 680), run(LINE, 40, 668), run('а это предложение обрывается на', 40, 656),
      run('Вторая', 310, 700, 18, 'h'), run('полуслове и кончается здесь.', 310, 680), run('Свой текст второй статьи, он длиннее шестидесяти', 320, 660), run('букв, и он остаётся ей.', 310, 648)]);
    assert.match(list.find(a => a.name === 'Первая').text, /обрывается на полуслове и кончается здесь\.$/);
    assert.match(list.find(a => a.name === 'Вторая').text, /^Свой текст/);
  });

  it('takes a table out before the columns are split, a book\'s title over it', () => {
    const cells = (y, ...t) => t.map((s, i) => run(s, [60, 160, 300, 470][i], y));
    const [a] = read([run('Оружие', 40, 720, 18, 'h'), run('Перед таблицей стоит обычный текст этой статьи о луках.', 40, 700),
      ...cells(660, 'Имя', 'Урон', 'Свойства', 'Цена').map(c => ({ ...c, f: 'b' })), ...cells(646, 'Дубинка', '1к4', 'Лёгкое', '1 зм'),
      ...cells(632, 'Кинжал', '1к4', 'Метательное', '2 зм'), ...cells(618, 'Топор', '1к8', 'Двуручное', '9 зм')]).filter(x => x.name === 'Оружие');
    assert.match(a.text, /\| Имя \| Урон \| Свойства \| Цена \|\n\| Дубинка \| 1к4 \| Лёгкое \| 1 зм \|\n\| Кинжал/);
  });
});

describe('a table\'s cells into rows', () => {
  const cell = (t, x, y, f = 't') => ({ t, x, x1: x + t.length * 5, y, s: 10, f, items: [] });
  const rows = (cells, lead = 13) => bkGrid(cells, lead, FONTS).map(r => r.group || r.cells);

  it('gives each number the lines it stands in the middle of, its rows as close as its lines', () => {
    const cells = [cell('к6', 40, 200, 'b'), cell('Эффект', 80, 200, 'b'),
      cell('1', 40, 182), cell('первая строка', 80, 188), cell('и вторая', 80, 176),
      cell('2', 40, 164), cell('одна строка', 80, 164),
      cell('3', 40, 140), cell('три', 80, 152), cell('строки', 80, 140), cell('подряд', 80, 128)];
    assert.deepEqual(rows(cells), [['к6', 'Эффект'], ['1', 'первая строка и вторая'], ['2', 'одна строка'], ['3', 'три строки подряд']]);
  });

  it('gives each number the lines under it when it stands level with the first', () => {
    const cells = [cell('к4', 40, 200, 'b'), cell('Черта', 80, 200, 'b'),
      cell('1', 40, 188), cell('начало', 80, 188), cell('конец', 80, 176), cell('2', 40, 164), cell('одна', 80, 164),
      cell('3', 40, 152), cell('снова', 80, 152), cell('две', 80, 140), cell('4', 40, 128), cell('последняя', 80, 128)];
    assert.deepEqual(rows(cells), [['к4', 'Черта'], ['1', 'начало конец'], ['2', 'одна'], ['3', 'снова две'], ['4', 'последняя']]);
  });

  it('keeps rows apart by their values, and a head over several columns with the first of them', () => {
    const cells = [cell('Ячейки на уровень', 200, 200, 'b'), cell('Ур', 40, 188, 'b'), cell('Умения', 80, 188, 'b'), cell('1', 200, 188, 'b'), cell('2', 230, 188, 'b'), cell('3', 260, 188, 'b'),
      cell('1', 40, 176), cell('Магия', 80, 176), cell('2', 200, 176), cell('—', 230, 176), cell('—', 260, 176),
      cell('2', 40, 164), cell('Канал', 80, 164), cell('3', 200, 164), cell('1', 230, 164), cell('—', 260, 164)];
    assert.deepEqual(rows(cells).slice(-2), [['1', 'Магия', '2', '—', '—'], ['2', 'Канал', '3', '1', '—']]);
  });
});
