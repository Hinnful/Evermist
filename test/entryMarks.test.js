'use strict';

// An entry's marks (BACKLOG 378): every mark read and written back to the same text, and a name linked at its first
// mention on a page only. Every sample is written for the test; no book text.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { emInline, emParse, emWrite, emCounterKey, emIndex, emMentions, emSee, emTrimEnds, emMove, emTurn, emPlain, emEntries, emFromEntries, EM_SEL, emStyle } = require('../src/combat/entryMarks.js');

const trip = s => emWrite(emParse(s));

describe('an entry text with marks', () => {
  it('writes every mark back as it was read', () => {
    const texts = [
      'Плевок кислотой {@counter 3} в день.',
      '{@as 2} Удар хвостом: {@as reaction} и {@as free}, затем {@as 1}{@as 3}.',
      'Список:\n- первый {@counter 2}\n- второй {@as 1}\nи дальше текст',
      '| к6 | Что происходит |\n| 1–3 | Маг остаётся {@counter 1} |\n| 4–6 | |',
      'Носит @[Щит](spell:ab12) и зовёт @[Волк](monster:x-9) {@counter 2}',
      'одна строка\n\nпосле пустой',
      '### Подзаголовок\nтекст\n> врезка {@b жирно}\n> - ещё строка\n>> Вы видите {@i старый} замок.\nдальше',
      '{@b Ловушка.} Урон {@b {@i огнём}} и {@i холодом}{@as 1}, {@b @[Щит](spell:ab12)}',
      '| Оружие | Урон |\n| Простое |\n| Дубинка | {@b 1к4} |',
      '',
    ];
    for (const s of texts) assert.equal(trip(s), s, s);
  });

  it('reads each mark as its run', () => {
    assert.deepEqual(emInline('a {@counter 3} b {@as reaction}'), [
      { k: 'text', s: 'a ' }, { k: 'ctr', n: 3 }, { k: 'text', s: ' b ' }, { k: 'glyph', g: 'reaction' }]);
    const b = emParse('x\n- a\n- b\n| 1 | 2 |');
    assert.deepEqual(b.map(x => x.k), ['p', 'list', 'table']);
    assert.equal(b[1].items.length, 2);
    assert.deepEqual(b[2].rows[0].map(r => r[0].s), ['1', '2']);
  });

  it('leaves a mark that does not read as text', () => {
    for (const s of ['{@counter 0}', '{@counter x}', '{@counter 99}', '{@as 4}', '{@as  1}', '{@spell Fireball}']) {
      assert.deepEqual(emInline(s), [{ k: 'text', s }], s);
      assert.equal(trip(s), s);
    }
  });

  it('reads a spell or creature picked with «@» as its mention, any other mention as text', () => {
    assert.deepEqual(emInline('@[Щит](spell:ab12) {@counter 1}'), [
      { k: 'mn', name: 'Щит', kind: 'spell', id: 'ab12' }, { k: 'text', s: ' ' }, { k: 'ctr', n: 1 }]);
    assert.deepEqual(emInline('@[Комната](room:a:b)'), [{ k: 'text', s: '@[Комната](room:a:b)' }]);
  });

  it('keeps a counted name and a slash as text', () => {
    assert.deepEqual(emInline('Дыхание (2/день)'), [{ k: 'text', s: 'Дыхание (2/день)' }]);
  });

  it('keys a counter by its entry and its place', () => {
    assert.equal(emCounterKey('Плевок', 0), 'ctr|Плевок|0');
    assert.notEqual(emCounterKey('Плевок', 0), emCounterKey('Плевок', 1));
  });
});

describe('first mentions', () => {
  const idx = emIndex([{ name: 'Огненный шар' }, { name: 'Малый щит' }, { name: 'Щит' }, { name: 'Гоблин' }]);
  const names = (text, seen) => emMentions(text, idx, seen).map(m => text.slice(m.start, m.end));

  it('links only the first mention on a page, across entries', () => {
    const seen = new Set();
    assert.deepEqual(names('Огненный шар, потом снова огненный шар', seen), ['Огненный шар']);
    assert.deepEqual(names('А тут Огненный шар и малый щит', seen), ['малый щит']);
  });

  it('leaves a one-word name as a word', () => {
    assert.deepEqual(names('Носит щит. Гоблин рядом.', new Set()), []);
  });

  it('matches whole words, ignoring case and ё', () => {
    assert.deepEqual(names('малый щитом не считается, МАЛЫЙ ЩИТ считается', new Set()), ['МАЛЫЙ ЩИТ']);
    const ё = emIndex([{ name: 'Тёмный гоблин' }]);
    assert.equal(emMentions('темный гоблин', ё, new Set()).length, 1);
  });

  it('prefers the longest name and needs space between its words', () => {
    const two = emIndex([{ name: 'Огненный шар' }, { name: 'Огненный шар льда' }]), hit = t => emMentions(t, two, new Set()).map(m => t.slice(m.start, m.end));
    assert.deepEqual(hit('огненный шар льда'), ['огненный шар льда']);
    assert.deepEqual(hit('огненный шар, льда'), ['огненный шар']);
    assert.deepEqual(hit('огненный, шар'), []);
  });

  it('counts a name already shown as met', () => {
    const seen = new Set();
    emSee(seen, 'Малый щит');
    assert.deepEqual(names('малый щит', seen), []);
  });
});

describe('an entry moved or turned into another block', () => {
  const secs = () => ({ Traits: [{ n: 'А', t: '' }, { n: 'Логово', t: '', h: 1 }, { n: 'Б', t: '' }], Actions: [{ n: 'В', t: '' }] });
  const names = s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.map(e => e.n)]));

  it('moves an entry inside its section and into another, a heading entry like any other', () => {
    const a = secs();
    assert.equal(emMove(a, { s: 'Traits', i: 0 }, { s: 'Traits', i: 3 }), true);
    assert.deepEqual(names(a).Traits, ['Логово', 'Б', 'А']);
    const b = secs();
    assert.equal(emMove(b, { s: 'Traits', i: 1 }, { s: 'Actions', i: 0 }), true);
    assert.deepEqual(names(b), { Traits: ['А', 'Б'], Actions: ['Логово', 'В'] });
    assert.equal(b.Actions[0].h, 1);
    const c = secs();
    assert.equal(emMove(c, { s: 'Actions', i: 0 }, { s: 'Reactions', i: 5 }), true);
    assert.deepEqual(names(c).Reactions, ['В']);
  });

  it('moves nothing onto its own place', () => {
    const a = secs();
    assert.equal(emMove(a, { s: 'Traits', i: 1 }, { s: 'Traits', i: 1 }), false);
    assert.equal(emMove(a, { s: 'Traits', i: 1 }, { s: 'Traits', i: 2 }), false);
    assert.deepEqual(names(a), names(secs()));
  });

  it('turns an entry into a heading entry, its text following as an entry of its own', () => {
    assert.deepEqual(emTurn({ n: 'Логово', t: 'Дракон спит.', cost: '1' }, 'head'), [{ n: 'Логово', t: '', h: 1 }, { n: '', t: 'Дракон спит.', cost: '1' }]);
    assert.deepEqual(emTurn({ n: '', t: '- Логово\nДракон спит.' }, 'head'), [{ n: 'Логово', t: '', h: 1 }, { n: '', t: 'Дракон спит.' }]);
    assert.deepEqual(emTurn({ n: 'Логово', t: '', h: 1 }, 'head'), [{ n: 'Логово', t: '', h: 1 }]);
  });

  it('turns the text into a list, a table or plain text, and a heading back into an entry', () => {
    const e = { n: 'Удар', t: 'раз\n| два | три |\n- четыре' };
    assert.equal(emTurn(e, 'list')[0].t, '- раз\n- два три\n- четыре');
    assert.equal(emTurn(e, 'table')[0].t, '| раз |\n| два три |\n| четыре |');
    assert.equal(emTurn(e, 'text')[0].t, 'раз\nдва три\nчетыре');
    assert.deepEqual(trip(emTurn(e, 'table')[0].t), emTurn(e, 'table')[0].t);
    assert.deepEqual(emTurn({ n: 'Логово', t: '', h: 1 }, 'list'), [{ n: 'Логово', t: '- ' }]);
  });

  it('drops a space at a line end but keeps an empty item open', () => {
    assert.equal(emTrimEnds('Удар {@as 2} \n- \n- раз \nдва'), 'Удар {@as 2}\n- \n- раз\nдва');
  });

  it('keeps a style on the words alone: spaces outside it, a brace never inside', () => {
    assert.deepEqual(emInline('{@b {@i x}} y'), [{ k: 'text', s: 'x', b: true, i: true }, { k: 'text', s: ' y' }]);
    assert.equal(emWrite([{ k: 'p', lines: [[{ k: 'text', s: 'a' }, { k: 'text', s: ' b {c} ', b: true }]] }]), 'a {@b b} {{@b c}} ');
    assert.equal(emPlain('### Имя\n>> Вы {@b видите} @[Щит](spell:ab12){@counter 2}\n- раз'), 'Имя\nВы видите Щит\nраз');
  });

  it('turns lines into a sidebar, a sub-heading or words for the players, and back', () => {
    const e = { n: '', t: 'раз\n- два' };
    assert.equal(emTurn(e, 'side')[0].t, '> раз\n> два');
    assert.equal(emTurn(e, 'read')[0].t, '>> раз\n>> два');
    assert.equal(emTurn(emTurn(e, 'sub')[0], 'text')[0].t, 'раз\nдва');
  });

  it('cuts a whole text into entries and writes the same text back', () => {
    const t = 'Абзац {@b раз}.\nАбзац два.\n### Таблица\n| а | б |\n| 1 | 2 |\n- раз\n- два\n\n- другой список\n>> Вы видите.\n>> И слышите.\n> Врезка.';
    const list = emEntries(t);
    assert.deepEqual(list.map(e => (e.h ? '#' + e.n : e.t.split('\n').length)), [1, 1, '#Таблица', 2, 2, 1, 2, 1]);
    assert.equal(emFromEntries(list), t);
    assert.equal(emFromEntries(emEntries('')), '');
  });

  it('turns a selection bold and back, across lines and other styles, and keeps the selection', () => {
    const [a, z] = EM_SEL, text = `- при${a}вет {@i мир}\n- и д${z}ень`;
    const bold = emStyle(text, 'b');
    assert.equal(bold, `- при${a}{@b вет} {@b {@i мир}}\n- {@b и д}${z}ень`);
    assert.equal(emStyle(bold, 'b'), text);
    assert.equal(emStyle(`${a}{@as 1} удар${z}`, 'i'), `${a}{@as 1} {@i удар}${z}`);
  });
});
