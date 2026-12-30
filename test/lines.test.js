'use strict';

// lines.test.js — the alignment rule as the checks read it off the layout (tools/rig/lines.js): for each part of it, a row that
// must fail and one that must pass.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { judgeLine, fieldReads, kindOf } = require('../tools/rig/lines');
const { familyOf } = require('../tools/rig/host');
const { readPlates } = require('../tools/coverage/registry');

// Capitals are 0.7 of the size, as in Segoe UI. A text by its baseline; a box by its middle.
const text = (what, size, base, more) => ({ kind: 'text', what, size, base, c: base - 0.35 * size, x0: 0, x1: 20, from: '', z: 1, ...more });
const box = (kind, what, c, more) => ({ kind, what, c, x0: 0, x1: 20, from: '', z: 1, ...more });
const plate = (what, c, inner, more) => box('plate', what, c, { inner, ...more });
const rules = (items, dpr) => [...new Set(judgeLine({ where: 'row', items }, dpr).map((f) => f.rule))];
const on = (size, c) => c + 0.35 * size;            // the baseline of a text whose capitals centre on c

describe('the alignment rule, read off the layout', () => {
  it('stands texts with no plate on one baseline, whatever their sizes', () => {
    assert.deepEqual(rules([text('Crypt', 12, 20), text('Live', 11, 19.65)]), ['base'], 'two sizes centred on one line');
    assert.deepEqual(rules([text('Crypt', 12, 20), text('Live', 11, 20)]), []);
  });

  it('stands the words of one pill on one baseline', () => {
    const pill = (a, b) => [plate('name', 10, [text('Claws', 11, a)]), plate('to-hit', 10, [text('+5', 12, b)], { joined: 0 })];
    assert.deepEqual(rules(pill(on(11, 10), on(12, 10))), ['pill']);
    assert.deepEqual(rules(pill(on(12, 10), on(12, 10))), [], 'the smaller word leaves its own segment\'s middle for it');
    const damage = (icon) => [plate('to-hit', 10, [text('+5', 12, on(12, 10))]), plate('damage', 10, [box('icon', 'slashing', icon), text('1d6', 11, on(12, 10))], { joined: 0 })];
    assert.deepEqual(rules(damage(10)), [], 'its icon may stay on the segment\'s middle');
    assert.deepEqual(rules(damage(9)), ['centre']);
  });

  it('centres a plate that stands alone on the capitals of the row\'s main text, and lets its word keep its own line', () => {
    assert.deepEqual(rules([text('Music', 16, on(16, 10)), plate('Add', 10, [text('Add', 12, on(12, 10))])]), [], '16 beside 12: the plate centres');
    assert.deepEqual(rules([text('Music', 16, on(16, 10)), plate('Add', 10.4, [text('Add', 12, on(12, 10.4))])]), ['centre']);
    assert.deepEqual(rules([plate('Poisoned', 10, [text('Poisoned', 11, on(11, 10.8))])]), ['centre'], 'a word low in its own plate');
  });

  it('takes the text in a plate for the main one when it is the largest: a name being typed', () => {
    const row = (meta, more = 10) => [plate('field', 10, [text('Crypt', 12, on(12, 10))]), text('4:00', 11, meta), box('icon', 'more', more)];
    assert.deepEqual(rules(row(on(12, 10))), [], 'the meta keeps the name\'s baseline');
    assert.deepEqual(rules(row(on(11, 10))), [], 'or its own middle');
    assert.deepEqual(rules(row(on(11, 11))), ['centre']);
    assert.deepEqual(rules(row(on(12, 10), 10.5)), ['centre']);
  });

  it('judges the playing track by its name, not by its length, while the name is typed', () => {
    // Music's row after Rename: the bars, the input in the name's place, 4:00 on the name's baseline, the ⋯.
    const name = { plate: plate('input.ui-field.name', 10, [text('Catacombs', 12, on(12, 10))]) };
    const row = (reads) => [box('icon', 'span.ui-level', 10), ...reads.map((r) => name[r]).filter(Boolean), text('4:00', 11, on(12, 10)), box('icon', 'more', 10)];
    assert.deepEqual(rules(row(fieldReads(true, true))), []);
    assert.deepEqual(rules(row(['text'])), ['centre'], 'the name read as a text with no plate is lost to its row, as it was');
    assert.deepEqual(fieldReads(false, true), ['text'], 'an input in a box round it: the box is the plate');
  });

  it('stands the texts of one plate on one baseline too, and centres its icon on them', () => {
    const field = (unit, icon = 10) => [plate('field', 10, [box('icon', 'search', icon), text('40', 12, on(12, 10)), text('px', 11, unit)])];
    assert.deepEqual(rules(field(on(11, 10))), ['base']);
    assert.deepEqual(rules(field(on(12, 10))), []);
    assert.deepEqual(rules(field(on(12, 10), 9.5)), ['centre']);
  });

  it('stands a dot by its own word, not by the larger name beside it', () => {
    const row = (dot) => [text('Crypt', 12, 20), box('dot', 'dot', dot, { word: 'Live', wordC: 20 - 0.35 * 11 }), text('Live', 11, 20)];
    assert.deepEqual(rules(row(20 - 0.35 * 11)), []);
    assert.deepEqual(rules(row(20 - 0.35 * 11 - 0.4)), ['centre']);
  });

  it('draws a dot round: as wide as tall and a whole number of device pixels', () => {
    const dot = (w, h) => [box('dot', 'dot', 10, { dw: w, dh: h }), text('Live', 11, on(11, 10))];
    assert.deepEqual(rules(dot(7.2, 7.2)), ['round']);
    assert.deepEqual(rules(dot(6, 7)), ['round']);
    assert.deepEqual(rules(dot(6, 6)), []);
    assert.deepEqual(rules(dot(4.8, 4.8), 1.25), [], 'whole on the screen it is drawn on');
  });

  it('takes a sign alone for a missing icon, and a dash inside a line for none', () => {
    assert.deepEqual(rules([text('Any', 12, 20), text('–', 11, 20, { sign: true, mark: true })]), ['sign']);
    assert.deepEqual(rules([text('Any', 12, 20), text('–', 11, 20, { mark: true })]), []);
  });

  it('reads one kind of row once, wherever it stands and whatever it says', () => {
    const at = (what, size) => ({ where: 'div.ui-row', items: [text(what, size, 20)] });
    assert.equal(kindOf(at('Crypt', 12)), kindOf(at('Mill', 12)));
    assert.notEqual(kindOf(at('Crypt', 12)), kindOf(at('Crypt', 11)));
  });
});

describe('what the reading is told', () => {
  it('takes a component\'s plate from its record', () => {
    const { on: plated, off } = readPlates();
    assert.ok(plated.includes('.ui-key') && plated.includes('.ui-status.over'));
    assert.ok(off.includes('.ui-status:not(.ui-status.over)') && off.includes('.ui-btn.link'));
  });

  it('reads the family out of the desktop\'s font setting', () => {
    assert.equal(familyOf("'Segoe UI  10'\n"), 'Segoe UI');
    assert.equal(familyOf('Segoe UI,  10'), 'Segoe UI');
    assert.equal(familyOf("'Noto Sans Semi-Bold 10.5'"), 'Noto Sans');
    assert.equal(familyOf("''"), null);
  });
});
