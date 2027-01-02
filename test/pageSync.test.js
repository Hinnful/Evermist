'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { pgRead, pgWrite, pgMerge, pgFresh, pgClean, pgAdjusted } = require('../src/combat/pageSync.js');
const { pmRuns, pmPlain } = require('../src/combat/pageMarks.js');
const { spellcastingRead } = require('../src/combat/spellcasting.js');
const { legendaryPool } = require('../src/combat/limitedUses.js');
const { combatCleanBlock, combatSetFirstNum, combatRowIsFresh, combatBlankBlock } = require('../src/combat/combatPlan.js');
const { mcpReplacedEntry } = require('../src/mcp/mcpCombatPlan.js');
const { pf2Adjust } = require('../src/combat/pf2Adjust.js');
const made = require('./pageFixtures.js');

const copy = x => JSON.parse(JSON.stringify(x));
const at = (list, re) => list.find(x => re.test(pmPlain(x.t || '')));
const keys = list => list.flatMap(x => [x.t, ...(x.rows || []).flat()]).flatMap(t => pmRuns(t || '').filter(r => r.k === 'ctr').map(r => r.key));
const words = s => String(s).replace(/\\n/g, ' ').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const edit = (b, fn) => { const list = copy(pgRead(b).blocks), out = fn(list) || list; return pgWrite(b, out); };
// Every piece written again, as an edit of each would write it.
const forced = b => { const c = copy(b), p = pgRead(c); for (const k of Object.keys(p.w)) p.w[k] = [p.w[k][0], '!']; c.page = p; pgWrite(c, p.blocks); return c; };

describe('a page and the old fields', () => {
  for (const [name, make] of Object.entries(made)) test(`${name}: opening changes nothing, a written page reads back`, () => {
    const b = make(), before = JSON.stringify(b);
    pgRead(b);
    assert.equal(JSON.stringify(b), before);
    const c = forced(b), { page, ...rest } = c;
    const lost = words(JSON.stringify(b)).filter(w => !words(JSON.stringify(rest)).includes(w));
    assert.deepEqual(lost, []);
    assert.deepEqual(pgRead(c).blocks, page.blocks);
    assert.deepEqual(keys(pgRead(rest).blocks), keys(page.blocks));
  });

  test('an edit leaves every other piece byte for byte', () => {
    const b = made.dnd(), was = copy(b);
    edit(b, l => { at(l, /^Серп/).t += ' Ещё.'; });
    assert.equal(b.secs.Actions[1].t, was.secs.Actions[1].t + ' Ещё.');
    was.secs.Actions[1] = b.secs.Actions[1];
    delete b.page;
    assert.deepEqual(b, was);
  });

  test('every word of any order of blocks is in the old fields, and undo brings all back', () => {
    for (const make of Object.values(made)) for (let n = 1; n < 12; n++) {
      const b = make(), was = copy(b), first = pgRead(b).blocks, list = copy(first);
      for (let i = 0; i < 9; i++) list.splice((i * 7 * n) % list.length, 0, list.splice((i * n * 5 + n) % list.length, 1)[0]);
      pgWrite(b, list);
      const { page, ...rest } = b, has = new Set(words(JSON.stringify(rest)));
      for (const x of list) if (x.t && !x.sec && x.k !== 'lv') for (const w of words(pmPlain(x.t))) assert.ok(has.has(w) || /^(melee|creature|hazard|focus|points|dc|attack|damage)$/.test(w), w);
      assert.deepEqual(keys(page.blocks).sort(), keys(first).sort());
      pgWrite(b, first);
      assert.deepEqual(pgRead(b).blocks, first);
      for (const w of words(JSON.stringify(was))) assert.ok(words(JSON.stringify(b)).includes(w), w);
    }
  });

  test('a trait after a caster stays an entry of its own', () => {
    const b = made.dnd();
    edit(b, l => { const [x] = l.splice(l.indexOf(at(l, /^Серп/)), 1); l.splice(l.indexOf(at(l, /^Чуткий/)), 0, x); });
    assert.deepEqual(b.secs.Traits.map(e => e.n), ['Использование заклинаний', 'Серп', 'Чуткий нюх']);
    assert.ok(spellcastingRead(b.secs.Traits[0].n, b.secs.Traits[0].t));
    assert.deepEqual(b.secs.Actions.map(e => e.n).includes('Серп'), false);
  });

  test('a ready heading renamed or moved feeds its list, its word kept for the previous release', () => {
    const b = made.dnd();
    edit(b, l => { const h = l.find(x => x.sec === 'Actions'); h.t = 'Приёмы'; });
    assert.deepEqual(b.secs.Actions.slice(0, 2).map(e => [e.n, e.h]), [['Приёмы', 1], ['Мультиатака', undefined]]);
    edit(b, l => { l.push({ k: 'h', t: 'Своё' }, { k: 'act', t: 'Крик. Громко.' }); });
    assert.equal(at(pgRead(b).blocks, /^Крик/).k, 'act');
  });

  test('a second line or card of one field is joined to the first', () => {
    const b = made.dnd();
    edit(b, l => { l.push({ k: 'line', f: 'skills', t: 'Скрытность +7' }); });
    assert.equal(b.skills, 'Обман +5; Скрытность +7');
  });

  test('a new creature is an empty page, and text above every section goes to the first list', () => {
    const b = combatBlankBlock('b9', 'Новый');
    assert.deepEqual(pgRead(b).blocks.map(x => [x.k, x.t]), [['p', '']]);
    edit(b, l => { l[0].t = 'Просто текст'; });
    assert.deepEqual(b.secs, { Traits: [{ n: '', t: 'Просто текст' }] });
  });
});

describe('counters', () => {
  const ctr = (n, key = 'k' + n) => `{@counter ${n} ${key}}`;
  test('slots, a level with none, crystals and a number on a spell of a level', () => {
    for (const [make, level, slots, none, name] of [[made.dnd, /^1 уровень/, /1 уровень \(2 ячейки\): приказ/, /1 уровень: приказ/, 'приказ'], [made.english, /^1st level/, /1st level \(2 slots\): command/, /1st level: command/, 'command']]) {
      const b = make(), say = () => (b.secs.Traits || b.secs.Actions)[0];
      edit(b, l => { const x = at(l, level); x.t = x.t.replace(/counter 4/, 'counter 2'); });
      assert.match(say().t, slots);
      edit(b, l => { const x = l[l.indexOf(at(l, level)) + 1]; x.t = x.t.replace(`{@spell ${name}}`, `{@spell ${name}}${ctr(1)}{@val 2}`); });
      assert.match(say().t, new RegExp(name + ' \\(x1\\) \\(2\\), '));
      const r = spellcastingRead(say().n, say().t);
      assert.ok(r && r.groups.find(g => g.kind === 'slots').spells[0].note.startsWith('(x1)'));
      edit(b, l => { const x = at(l, level); x.t = x.t.replace(/ \{@counter[^}]*\}/, ''); });
      assert.match(say().t, none);
    }
  });

  test('a spell of an «N/day each» list moves to its count\'s list, or to At will', () => {
    for (const [make, one, more, will] of [[made.dnd, 'полёт', '5/день каждое', /Неограниченно: невидимость/], [made.english, 'fly', '5/day each', /At will: hold person|light, hold person/i]]) {
      const b = make(), say = () => (b.secs.Traits || b.secs.Actions)[0];
      const before = keys(pgRead(b).blocks);
      edit(b, l => { const x = at(l, new RegExp('^' + one)); x.t = x.t.replace(/counter \d/, 'counter 5'); });
      assert.ok(say().t.includes(`${more}: ${one}`), say().t);
      assert.deepEqual(keys(pgRead(b).blocks), before);
      edit(b, l => { const x = at(l, new RegExp('^' + one)); x.t = x.t.replace(/(\{@counter[^}]*\})([^{]*\{@spell [^}]*\})\{@counter[^}]*\}/, '$1$2'); });
      assert.match(say().t, will);
      assert.ok(spellcastingRead(say().n, say().t));
    }
  });

  test('on a link, alone in a text, a state number', () => {
    const b = made.dnd();
    edit(b, l => { at(l, /^Плач/).t = `Плач. Она кричит @[Страх](spell:s2)${ctr(2)}, все испуганы @[Испуг](article:a1){@val 2} раунда ${ctr(4)}`; });
    assert.equal(b.secs.Actions.find(e => e.n === 'Плач').t.split('\n')[0], 'Она кричит @[Страх](spell:s2){@counter 2}, все испуганы @[Испуг](article:a1) 2 раунда {@counter 4}');
  });

  test('an ability\'s uses keep their period', () => {
    const b = made.english(), set = (re, n) => edit(b, l => { const x = at(l, re); x.t = x.t.replace(/counter \d/, 'counter ' + n); });
    set(/^Wail/, 3); set(/^Breath/, 2);
    assert.deepEqual(b.secs.Actions.slice(1).map(e => e.n), ['Wail (3/Day)', 'Breath (2/Day) (Recharges after a Short or Long Rest)']);
    const d = made.dnd();
    edit(d, l => { const x = at(l, /^Дети/); x.t = x.t.replace(/ \{@counter 1[^}]*\}/, ''); at(l, /^Серп/).t = `Серп ${ctr(5)}. Урон 7.`; });
    assert.deepEqual(d.secs.Actions.slice(1, 3).map(e => e.n), ['Серп (5/день)', 'Дети ночи']);
  });

  test('the legendary heading and its opening sentence say one number', () => {
    const b = made.dnd(), h = l => l.find(x => x.sec === 'Legendary actions');
    edit(b, l => { h(l).t = h(l).t.replace(/counter 3/, 'counter 5'); });
    assert.equal(b.secs['Legendary actions'][0].t, 'Она может совершить 5 легендарных действия.');
    edit(b, l => { const x = l[l.indexOf(h(l)) + 1]; x.t = x.t.replace('5', '2'); });
    assert.match(h(pgRead(b).blocks).t, /counter 2 legendary/);
    const c = made.dnd();
    c.secs['Legendary actions'].shift();
    edit(c, l => { h(l).t += ' ' + ctr(4, 'legendary'); });
    assert.equal(legendaryPool(c.secs['Legendary actions'][0].t), 4);
    edit(c, l => { h(l).t = 'Legendary actions'; });
    assert.deepEqual(c.secs['Legendary actions'].map(e => e.n), ['Шаг']);
  });

  test('a Pathfinder rank, a prepared spell and focus points', () => {
    const b = made.pf2(), off = () => b.secs.Offense.filter(e => e.kind === 'spells');
    edit(b, l => {
      const x = at(l, /^fear/);
      x.t = x.t.replace('counter 3', 'counter 2').replace(/(fly\})\{@counter[^}]*\}/, '$1');
      const r = at(l, /^2nd/); r.t = r.t.replace('counter 3', 'counter 4');
      const f = at(l, /^DC 28/); f.t = f.t.replace('counter 1', 'counter 2');
    });
    assert.deepEqual(off()[1].ranks[0].spells, ['fear (×2)', 'fly (at will)', 'status (at will)']);
    assert.equal(off()[1].ranks[1].slots, '4');
    assert.equal(off()[0].focus, '2');
  });

  test('a spent crystal stays with its spell moved, joined and undone; a pasted copy takes its own', () => {
    const b = made.dnd(), first = pgRead(b).blocks, key = at(first, /^полёт/).t.match(/counter 2 ([^}]*)\}/)[1];
    edit(b, l => { const a = at(l, /^полёт/), z = at(l, /^приказ/), pill = a.t.match(/^\{@spell[^}]*\}\{@counter[^}]*\}/)[0]; a.t = a.t.slice(pill.length + 1); z.t += ' ' + pill; });
    assert.ok(at(pgRead(b).blocks, /^приказ/).t.includes(key));
    const twin = pgFresh([at(pgRead(b).blocks, /^приказ/)]);
    assert.ok(!twin[0].t.includes(key) && keys(twin).length === 1);
    pgWrite(b, first);
    assert.deepEqual(pgRead(b).blocks, first);
  });
});

describe('a piece another writer changed', () => {
  // A page with a renamed section, one of the DM's own, and a spell moved with its crystal and a state number.
  const worked = () => {
    const b = made.dnd();
    edit(b, l => {
      l.find(x => x.sec === 'Actions').t = 'Приёмы';
      at(l, /^Плач/).t = 'Плач. Все пугаются @[Испуг](article:a1){@val 2}.';
      const a = at(l, /^полёт/), pill = a.t.match(/^\{@spell[^}]*\}\{@counter[^}]*\}/)[0];
      a.t = a.t.slice(pill.length + 1);
      at(l, /^Серп/).t += ' ' + pill;
      l.splice(l.indexOf(at(l, /^Чуткий/)), 0, { k: 'h', t: 'Логово ведьмы' });
    });
    return b;
  };
  const shape = b => pgRead(b).blocks.map(x => x.id + x.k + (x.t || ''));

  test('AC, HP, the name and the attacks line from the fight table', () => {
    const b = worked(), was = shape(b);
    b.ac = combatSetFirstNum(b.ac, '17'); b.hp = '60'; b.name = 'Гоблин'; b.quick = 'серп +5';
    const now = pgRead(b).blocks;
    assert.deepEqual(now.find(x => x.k === 'big').v, { ac: '17 (кольчуга)', hp: '60', speed: '30 фт.' });
    assert.equal(now.find(x => x.f === 'quick').t, 'серп +5');
    assert.deepEqual(now.filter(x => x.f !== 'quick').map(x => x.id + x.k + (x.t || '')), was);
  });

  test('new text from Claude keeps the headings, the attack line and the keys of what it did not touch', () => {
    const b = worked(), key = at(pgRead(b).blocks, /^Серп/).t.match(/counter 2 ([^}]*)\}/)[1];
    b.quick = 'серп';
    const parsed = made.dnd();
    parsed.secs.Actions[1].t = 'Рукопашная атака: +9 к попаданию, полёт {@counter 2}.';
    delete parsed.id; delete parsed.uid;
    const { entry } = mcpReplacedEntry({ b1: b }, b, parsed), now = pgRead(entry).blocks;
    assert.equal(entry.quick, 'серп');
    assert.equal(now.find(x => x.sec === 'Actions').t, 'Приёмы');
    assert.match(at(now, /^Серп/).t, /\+9/);
    assert.ok(keys(now).includes('use|дети ночи'));
    assert.ok(at(now, /^Серп/).t.includes(key));
  });

  test('the previous release: an entry deleted and the next edited, one put first, two of one name', () => {
    const b = worked(), ids = Object.fromEntries(pgRead(b).blocks.map(x => [pmPlain(x.t || '').slice(0, 5), x.id]));
    const list = b.secs.Actions;
    list.splice(1, 1);                              // «Мультиатака», after the renamed heading's word
    list[1] = { ...list[1], t: 'Теперь иначе.' };   // «Серп»
    list.unshift({ n: 'Первый', t: 'Новый.' });
    list.push({ n: 'Плач', t: 'Второй плач.' });
    const now = pgRead(b).blocks, names = now.filter(x => x.k === 'act').map(x => pmPlain(x.t).split('.')[0].trim());
    assert.deepEqual(names, ['Чуткий нюх', 'Первый', 'Серп', 'Дети ночи', 'Плач', 'Плач', 'Шаг']);
    assert.equal(at(now, /^Серп/).id, ids['Серп.']);
    assert.match(now.filter(x => /^Плач/.test(x.t))[0].t, /val 2/);
    assert.ok(at(now, /^Логово ведьмы/) && !at(now, /^Логово ведьмы/).sec);
    // Followed, the page writes the same entries back.
    const c = copy(b), entries = x => x.secs.Actions.filter(e => !e.h);
    pgWrite(c, now);
    assert.deepEqual(entries(c), entries(b));
  });

  test('an edit under the DM\'s hands: what the DM left alone follows, what is typed stays', () => {
    const b = made.dnd(), page = pgRead(b), base = copy(page.blocks), mine = copy(base);
    at(mine, /^Серп/).t += ' Моё.';
    mine.push({ id: 'new', k: 'act', t: 'Моё. Новое.' });
    b.secs.Actions[0].t = 'Иначе.'; b.secs.Actions[1].t = 'Чужое.'; b.secs.Actions.push({ n: 'Их', t: 'Текст.' });
    b.secs.Traits.pop();
    const out = pgMerge(base, mine, pgRead({ ...b, page }).blocks), says = out.filter(x => x.k === 'act').map(x => pmPlain(x.t).slice(0, 18));
    assert.ok(says.includes('Мультиатака. Иначе') && says.includes('Их. Текст.') && says.includes('Моё. Новое.') && !says.some(x => /^Чуткий/.test(x)), says.join('|'));
    assert.match(at(out, /^Серп/).t, /Моё\.$/);
    assert.equal(pgMerge(base, mine, copy(base)), mine);
  });

  test('two computers: the other one\'s edit of a spell keeps the crystals of the rest', () => {
    const b = worked();
    b.secs.Traits[0] = { ...b.secs.Traits[0], t: b.secs.Traits[0].t.replace('приказ', 'щит') };
    const now = pgRead(b).blocks;
    assert.match(at(now, /^щит/).t, /^\{@spell щит\} @\[Сон\]/);
    assert.ok(keys(now).includes('cast|slots:1') && keys(now).includes('cast|day:2:невидимость'));
  });

  test('an elite row lays its numbers over the blocks and keeps nothing', () => {
    const b = made.pf2();
    edit(b, l => { l.find(x => x.sec === 'Top').t = 'Своё имя'; });
    const before = JSON.stringify(b), p = pgAdjusted(b, 'elite'), c = pf2Adjust(b, 'elite');
    assert.equal(JSON.stringify(b), before);
    assert.equal(p.blocks.find(x => x.k === 'big').v.ac, c.ac);
    assert.match(at(p.blocks, /fist/).t, /\+22 \(agile\), Damage 2d8\+10/);
    assert.match(at(p.blocks, /^DC 30/).t, /attack \+22/);
    assert.match(p.blocks.find(x => x.k === 'tags').t, /^Creature 10,/);
    assert.equal(p.blocks.find(x => x.sec === 'Top').t, 'Своё имя');
  });
});

describe('a page kept with its record', () => {
  test('a backup\'s page that can be drawn stays, a broken one goes', () => {
    const b = made.dnd();
    edit(b, l => { at(l, /^Серп/).t += ' Ещё.'; });
    assert.deepEqual(combatCleanBlock(copy(b)).page, b.page);
    for (const page of [7, { v: 1 }, { ...b.page, blocks: [{ id: 'x', k: 'tb' }] }, { ...b.page, blocks: [{ id: 'x', k: '?', t: '' }] }]) assert.equal('page' in combatCleanBlock({ ...copy(b), page }), false);
    assert.equal(pgClean(b.page), b.page);
  });

  test('a row with an untouched page is still a fresh one', () => {
    const sb = combatBlankBlock(undefined, 'Волк');
    delete sb.id;
    sb.page = pgRead(sb);
    assert.ok(combatRowIsFresh({ sb, sbChanged: true, hp: '' }));
  });
});
