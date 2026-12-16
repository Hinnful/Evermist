'use strict';

// Pathfinder 2e creatures found in a book (BACKLOG 360): the page read by each stat block's box, then each box cut
// to its creature. Synthetic pages with an invented creature; the geometry copies a bestiary's two-page spread.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { plDocumentBoxText } = require('../src/content/pdfLayout.js');
const { pf2BlocksInText, pf2BoxLines } = require('../src/combat/pf2Book.js');

const { pf2LevelRun: levelAt } = require('../src/combat/pf2Book.js');
// One run: H heads, L labels, B text, I action glyphs, R lore, S a sidebar's text. No space runs, as in the books.
const r = (str, x, y, w, f) => ({ str, x, y, w, f });
const row = (y, x, parts) => parts.map(([str, w, f]) => { const it = r(str, x, y, w, f); x += w + 3; return it; });

// Page one: a sidebar on the left, the box on the right, cut at the foot.
const PAGE1 = { width: 603, items: [
  r('A sidebar about bog water that', 86, 600, 140, 'S'), r('Stage 1', 200, 588, 30, 'L'), r('runs beside the box.', 86, 576, 140, 'S'),
  r('FEN LURKER', 243, 560, 60, 'H'), r('CREATURE 5', 495, 560, 48, 'H'),
  ...row(548, 248, [['LARGE', 24, 'H'], ['BEAST', 26, 'H']]),
  ...row(536, 243, [['Perception', 38, 'L'], ['+12; darkvision', 70, 'B']]),
  ...row(524, 243, [['Str', 11, 'L'], ['+5,', 11, 'B'], ['Dex', 14, 'L'], ['+2,', 11, 'B'], ['Con', 14, 'L'], ['+4,', 11, 'B'],
    ['Int', 10, 'L'], ['–2,', 9, 'B'], ['Wis', 14, 'L'], ['+3,', 11, 'B'], ['Cha', 13, 'L'], ['–1', 8, 'B']]),
  ...row(512, 243, [['AC', 10, 'L'], ['22;', 10, 'B'], ['Fort', 15, 'L'], ['+14,', 13, 'B'], ['Ref', 12, 'L'], ['+10,', 13, 'B'], ['Will', 15, 'L'], ['+12', 10, 'B']]),
  ...row(500, 243, [['HP', 10, 'L'], ['90', 10, 'B']]),
  ...row(488, 243, [['Speed', 22, 'L'], ['20 feet, swim 40 feet', 80, 'B']]),
] };

// Page two: the box goes on at the top of the left column, then the family's heading and its lore; a column of
// lore stands beside it, lower down.
const PAGE2 = { width: 603, items: [
  ...row(700, 60, [['Melee', 22, 'L'], ['[one-action]', 9, 'I'], ['jaws +15 (reach 10 feet),', 110, 'B'], ['Damage', 29, 'L'], ['2d8+7 piercing', 60, 'B']]),
  ...row(688, 60, [['Drag Under', 40, 'L'], ['[two-actions]', 9, 'I'], ['The lurker swims down with a creature it', 180, 'B']]),
  r('has grabbed.', 69, 676, 50, 'B'),
  r('Fen Lurker Elder', 60, 652, 70, 'L'), r('Elders keep to the deepest pools of the fen.', 60, 640, 290, 'R'),
  r('Lurkers nest under floating mats', 374, 600, 160, 'B'),
] };

describe('plDocumentBoxText', () => {
  const text = plDocumentBoxText([PAGE1, PAGE2], levelAt);
  const lines = text.split('\n').map(l => l.split('\u0001').pop());
  it('reads the box to its own width and leaves the sidebar beside it out', () => {
    assert.equal(lines[0], 'FEN LURKER CREATURE 5');
    assert.ok(!text.includes('sidebar') && !text.includes('Stage 1'), text);
  });
  it('sets a space between runs that touch no space run, and marks where a label ends', () => {
    assert.equal(lines[2], 'Perception\u0003 +12; darkvision');
  });
  it('goes on at the top of the next page\'s column', () => {
    const at = lines.indexOf('\u0002');
    assert.ok(at > 0);
    assert.equal(lines[at + 1], 'Melee\u0003 [one-action] jaws +15 (reach 10 feet), Damage 2d8+7 piercing');
    assert.ok(!text.includes('floating mats'), text);
  });
});

describe('pf2BlocksInText on a book', () => {
  const [b, ...more] = pf2BlocksInText(plDocumentBoxText([PAGE1, PAGE2], levelAt));
  it('finds the one creature, read across the page break and clean', () => {
    assert.equal(more.length, 0);
    assert.deepEqual([b.name, b.level, b.ac, b.hp, b.speed, b.unclean], ['Fen Lurker', 5, '22', '90', '20 feet, swim 40 feet', '']);
    assert.deepEqual(b.secs.Offense.map(e => e.kind || e.n), ['melee', 'Drag Under']);
  });
  it('ends the creature at the family heading over the lore', () => {
    assert.equal(b.secs.Offense[1].t, 'The lurker swims down with a creature it has grabbed.');
  });
  it('skips a creature whose last ability goes on where the box could not be followed', () => {
    const [cut] = pf2BlocksInText(plDocumentBoxText([PAGE1, { width: 603, items: PAGE2.items.slice(0, -4).filter(i => i.y > 680) }], levelAt));
    assert.equal(cut.unclean, 'cut off at the foot of a page');
  });
});

describe('pf2BoxLines', () => {
  const L = (font, lead, text) => `${font}\u0001${lead}\u0001${text}`;
  it('takes an encounter line pointing at a creature printed elsewhere for no creature', () => {
    assert.equal(pf2BoxLines([L('H', 'H', 'BOG WOLVES (2) CREATURE 1'), L('B', 'B', 'Page 12'), L('B', 'B', 'Initiative Perception +7')]), null);
  });
  it('skips an aside set into the box before the creature\'s Speed, and a caption in capitals', () => {
    const out = pf2BoxLines([L('H', 'H', 'REED IMP CREATURE 1'), L('H', 'H', 'TINY FEY'), L('B|L', 'L', 'Perception\u0003 +6'),
      L('B|L', 'L', 'AC\u0003 16; Fort +5, Ref +8, Will +6'), L('B|L', 'L', 'HP\u0003 15'), L('H', 'H', 'WHAT ARE REED IMPS?'),
      L('B', 'B', 'Players who ask learn this.'), L('B|L', 'L', 'Success\u0003 They know more.'), L('L', 'L', 'MARSH'),
      L('B|L', 'L', 'Speed\u0003 20 feet'), L('R', 'R', 'Reed imps nest in rushes.')]);
    assert.deepEqual(out.map(l => l.split('\u0001').pop()), ['REED IMP CREATURE 1', 'TINY FEY', 'Perception\u0003 +6',
      'AC\u0003 16; Fort +5, Ref +8, Will +6', 'HP\u0003 15', 'Speed\u0003 20 feet']);
  });
});

describe('pf2BlocksInText on pasted text', () => {
  it('reads each creature a paste holds', () => {
    const one = n => [`${n} CREATURE 1`, 'SMALL FEY', 'Perception +6', 'Str +0, Dex +3, Con +1, Int +0, Wis +2, Cha +1',
      'AC 16; Fort +5, Ref +8, Will +6', 'HP 15', 'Speed 20 feet'];
    const found = pf2BlocksInText(one('REED IMP').concat('', one('MOSS IMP')).join('\n'));
    assert.deepEqual(found.map(b => [b.name, b.unclean]), [['Reed Imp', ''], ['Moss Imp', '']]);
  });
});
