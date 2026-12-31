'use strict';

// contrast.js — what look.js on a screen and test/designContrast.test.js in the stylesheets take for a text that can be read: the pairs of a
// text and its ground, which stand in `contrast` of closed-screens/settings.json alone, and what is kept dim on purpose.

const { contrast } = require('../../closed-screens/settings.json');

// WCAG 2, to one: text that is read; state text, labels and meta; icons and thin indicators.
const LEAST = { main: 7, rest: 4.5, drawing: 3 };
// Each pair as [text, ground, least].
const PAIRS = Object.entries(LEAST).flatMap(([as, least]) => Object.entries(contrast[as]).flatMap(([text, grounds]) => grounds.map((on) => [text, on, least])));

// What is dim on purpose, by its selectors; `mute`: it may take --g-mute, a grey nothing else wears.
const KEPT_DIM = [
  // It cannot be pressed, and says why.
  { marks: [':disabled', '[aria-disabled="true"]'], mute: true },
  // A long text that takes no typing now: dimmed whole, and says why under the pointer.
  { marks: ['.ui-text[contenteditable="false"]'], mute: false },
  // Spent, or nothing to type: it is over, and only its place is kept.
  { marks: ['.off', '.done', '.gone'], mute: true },
  // The dot between the names of the rows under a sub-header, no word.
  { marks: ['.ui-sub > .key > span + span::before'], mute: true },
  // The fight table's HP sample ("-12 damage"), so it never reads as real damage.
  { marks: ['.ui-cell.field input.sample'], mute: true },
  // Over a picture: a faint control at rest, which comes up whole under the pointer, and one not seen until the pointer is on its picture.
  { marks: ['.ui-btn.over.faint:not(.on, .active, .hot)', '.ui-pic .ui-btn.over.peek'], mute: false },
  // The dashes round a link to nothing: a line round a word that can be read.
  { marks: ['.ui-mention.miss'], mute: true },
];

module.exports = { PAIRS, KEPT_DIM };
