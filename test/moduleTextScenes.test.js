'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const { mtHeadingCandidate } = require('../src/content/moduleHeadings.js');
const { parseModuleText, mtSerialize, mtDeserialize } = require('../src/content/moduleText.js');
const { plDocumentLines } = require('../src/content/pdfLayout.js');

// SYNTHETIC text shaped like the headings of real adventures; every name and sentence is invented.

const PROSE = 'The floor is cracked and a cold draught rises from the gaps below.';
const titles = r => r.entries.map(e => e.title);

describe('an encounter threat on a heading', () => {
  test('is cut from a keyed name, spaced, fused or as a range', () => {
    assert.equal(mtHeadingCandidate('C2. Whispering Pines Moderate 6').name, 'Whispering Pines');
    assert.equal(mtHeadingCandidate('B2. Old TowerModerate 8').name, 'Old Tower');
    assert.equal(mtHeadingCandidate('A4. LOWER HALL SEVERE 11').name, 'LOWER HALL');
    assert.equal(mtHeadingCandidate('D1. Gate Low to Severe -1').name, 'Gate');
  });

  test('stays in a name when the word is lower case inside another', () => {
    assert.equal(mtHeadingCandidate('4. The Vault Below 2').name, 'The Vault Below 2');
  });

  test('makes an unkeyed scene of its own, with a leading number as its key', () => {
    const r = parseModuleText([
      'Paper Trouble Low 7', PROSE, 'Wrong Turn Severe 7', PROSE, '2 Parlour Low 2', PROSE,
    ].join('\n'));
    assert.deepEqual(r.entries.map(e => [e.num, e.title]),
      [['', 'Paper Trouble'], ['', 'Wrong Turn'], ['2', '2. Parlour']]);
    assert.ok(r.entries.every(e => e.body === PROSE));
  });
});

describe('a numbered line inside a wrapped sentence', () => {
  test('is no room, and the rooms around it keep their numbers', () => {
    const r = parseModuleText([
      '1. Market', 'A creature breathing the spores must save', 'or fall asleep',
      '2. A sleeper wakes', 'when shaken or hurt.',
      '2. Old Mill', PROSE, '3. Bridge', PROSE,
    ].join('\n'));
    assert.deepEqual(titles(r), ['1. Market', '2. Old Mill', '3. Bridge']);
  });
});

describe('a letter alone as the key', () => {
  test('keys places in a run from A', () => {
    const r = parseModuleText(['A. The Ford', PROSE, 'B. Hollow Oak', PROSE, 'D. Ruined Fort', PROSE,
      'D1. Gatehouse', PROSE].join('\n'));
    assert.deepEqual(titles(r), ['A. The Ford', 'B. Hollow Oak', 'D. Ruined Fort', 'D1. Gatehouse']);
  });

  test('is a lettered list when it runs short, unless a threat marks it', () => {
    assert.deepEqual(titles(parseModuleText(['A. Yes, at once', PROSE, 'B. Never', PROSE].join('\n'))), []);
    assert.deepEqual(titles(parseModuleText(['F. Old Mill Severe 6', PROSE].join('\n'))), ['F. Old Mill']);
  });
});

describe('type sizes from a PDF', () => {
  const lines = ['1. Gate', PROSE, '2. Hall', PROSE, 'Appendix: Creatures', 'Wolf', PROSE, '5. Legal Notice', 'x'];
  const sizes = [12, 9, 12, 9, 20, 14, 9, 6, 6];

  test('end the last room before larger type and drop a heading set smaller than the text', () => {
    const r = parseModuleText(lines.join('\n'), sizes);
    assert.deepEqual(titles(r), ['1. Gate', '2. Hall']);
    assert.equal(r.entries[1].body, PROSE);
  });

  test('change nothing when they do not match the text line for line', () => {
    const r = parseModuleText(lines.join('\n'), sizes.slice(1));
    assert.ok(r.entries[1].body.includes('Wolf'));
    assert.deepEqual(titles(r), titles(parseModuleText(lines.join('\n'))));
  });
});

describe('a room too long for its notes', () => {
  const room = parts => ['K9. Catacombs', ...parts.flatMap(p => [p, ...Array(120).fill(PROSE)])];
  const sizes = lines => lines.map(l => (/^K9\.|^\w+ \d$/.test(l) ? 13 : 9));

  test('is split at its own numbered parts, each keyed like the room', () => {
    const lines = room(['Intro', 'Crypt 1', 'Crypt 2', 'Crypt 3']);
    assert.deepEqual(titles(parseModuleText(lines.join('\n'), sizes(lines))),
      ['K9. Catacombs', 'K9. Crypt 1', 'K9. Crypt 2', 'K9. Crypt 3']);
  });

  test('keeps its parts when it fits, so the rounds of a fight stay in their room', () => {
    const lines = ['K9. Arena', 'Round 1', PROSE, 'Round 2', PROSE, 'Round 3', PROSE];
    assert.deepEqual(titles(parseModuleText(lines.join('\n'), sizes(lines))), ['K9. Arena']);
  });
});

describe('saved module text with an unkeyed scene', () => {
  test('reads back without a stray period, in the format the previous release reads', () => {
    const json = mtSerialize([{ num: '', name: 'Wrong Turn', body: PROSE }], 'x.pdf');
    assert.equal(JSON.parse(json).v, 1);
    assert.equal(JSON.parse(json).e[0].length, 3);
    assert.equal(mtDeserialize(json).entries[0].title, 'Wrong Turn');
  });
});

describe('the page edge in a PDF', () => {
  // A page of 120 body runs in two columns, a chapter tab in the outer margin level with them, a page
  // number below it and a hyphen hanging past the justified edge.
  const body = [];
  for (let k = 0; k < 60; k++) {
    body.push({ str: 'body text left ' + k, x: 50, y: 700 - k * 10, w: 230, s: 9 });
    body.push({ str: 'body text right ' + k, x: 300, y: 700 - k * 10, w: 230, s: 9 });
  }
  const page = { width: 603, items: [...body,
    { str: 'Chapter 2:', x: 545, y: 600, w: 40, s: 10 },
    { str: '-', x: 541, y: 400, w: 3, s: 9 },
    { str: '29', x: 560, y: 20, w: 10, s: 14 }] };

  test('loses the tab words and keeps the page number and the hyphen', () => {
    const { text } = plDocumentLines([page]);
    assert.ok(!text.includes('Chapter'));
    assert.ok(text.includes('29'));
    assert.ok(text.includes('-'));
  });

  test('gives one size per line, the size most of the line is set in', () => {
    const p = { width: 603, items: [
      { str: 'T', x: 50, y: 700, w: 20, s: 30 }, { str: 'he drop cap opens this line', x: 70, y: 700, w: 200, s: 9 },
      { str: '1. Gate', x: 50, y: 680, w: 60, s: 12 }] };
    const { text, sizes } = plDocumentLines([p, { width: 603, items: [] }]);
    assert.equal(text.split('\n').length, sizes.length);
    assert.deepEqual(sizes, [9, 12, 0]);
  });
});
