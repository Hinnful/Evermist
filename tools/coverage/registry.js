'use strict';

// registry.js — what the coverage check judges by: the components, their parts and builders (the records of
// docs/design-system/components.json), the closed list of states and the icons drawn on purpose (tables of
// docs/design-system/registry.md, which `table` reads for every other tool). The lists kept here are the content (never
// interface), the components that only hold others and what each must be able to do.

const fs = require('fs');
const path = require('path');
const components = require('../design-registry/components');

const ROOT = path.join(__dirname, '..', '..');
const REGISTRY = 'docs/design-system/registry.md';
// The rules themselves, in prose: what holds in any application, and what is this one's own.
const PROSE = ['.claude/rules/design-method.md', '.claude/rules/design-evermist.md'];

// Not interface: what the app draws for the table, never a box, a plate or a control. `all` passes whole; `own` the element alone,
// and what stands in it is judged; `words` passes the text alone, and a box, a line or a control inside is judged.
const CONTENT = [
  { sel: '#canvas-container', pass: 'all', why: 'the map, its fog, grid, effects and what is drawn over them' },
  { sel: '#scene-fade, #dm-switch-veil', pass: 'all', why: 'the cover a map changes under' },
  { sel: '#landing-fog, #minimap-canvas, #stage-chasm', pass: 'all', why: 'the fog and the map drawn small, or between two maps' },
  { sel: '.pane-frame, .stage-frame', pass: 'all', why: 'a map\'s own page; its interface is judged inside it' },
  { sel: '#wm-bgimg, #wm-mist, #wm-roads, .wmist-veil, .roadcase, .road', pass: 'all', why: 'the Campaign\'s picture, its mist and its roads, drawn in SVG in colours of their own' },
  { sel: '#wm', pass: 'own', why: 'the Campaign\'s ground: dotted paper that pans and zooms under the maps, as the map itself does' },
  { sel: '.wp-here, .wp-shadow, .wp-body', pass: 'all', why: 'the party marker: a star drawn on the Campaign with its glow and its shadow, moved as a map is' },
  { sel: '.stage-col', pass: 'own', why: 'the TV with two maps: the fog\'s own colour, before a half has drawn its fog' },
  { sel: '.tvp', pass: 'all', why: 'the open map as the TV shows it at each turn, drawn small in TV setup' },
  { sel: '#mode-frame', pass: 'all', why: 'the mode frame\'s clouds, a canvas (design-evermist.md, "The mode frame")' },
  { sel: '#tv-picture', pass: 'all', why: 'a picture the DM shows on the TV' },
  { sel: '#companion', pass: 'all', why: 'the crystal companion, a drawing that follows the pointer' },
  { sel: 'img, video', pass: 'all', why: 'a picture' },
  { sel: '.about-mark, #mark, #wordmark, #tagline', pass: 'all', why: 'the brand mark (design-evermist.md, "The domain set")' },
  { sel: '.ne', pass: 'words', why: 'the words of a note' },
  { sel: '.bs-page-body', pass: 'words', why: 'the words of a monster\'s or a spell\'s page' },
  { sel: '#cl-body', pass: 'words', why: 'the words of the release notes' },
];

// Never on screen: the old controls the dock's pane still drives (index.html, .claude/skills/dm-ui, "Map settings pane").
const UNSEEN = ['cp-legacy'];

// A component that only holds others: what stands inside must be a component itself. Inside any other component a plain
// text or an icon is its part.
const FRAMES = ['ui-menu', 'ui-menu-head', 'ui-menu-rows', 'ui-menu-foot', 'ui-menu-pop', 'ui-well', 'ui-whead', 'ui-wfoot', 'ui-wbody', 'ui-labelled', 'ui-hrow', 'ui-pop',
  'ui-bar', 'ui-list', 'ui-win', 'ui-side', 'ui-split', 'ui-pic', 'ui-pill', 'ui-text', 'ui-edit', 'ui-picker', 'ui-page', 'ui-trow', 'ui-screen', 'ui-screen-in', 'ui-pills'];

// What each component must be able to do. A menu row is left out: a list driven by typing keeps the focus in its field, so its
// rows are no buttons on purpose (components.js, uiMenuRow). `press`: a real button, or an element that says it is one. `type`: something
// inside that takes typing, or a button to pick with. `slide`: a range input inside.
const JOBS = {
  'ui-btn': 'press', 'ui-well-item': 'press', 'ui-tool': 'press', 'ui-rail': 'press',
  'ui-switch': 'press', 'ui-tick': 'press', 'ui-swatch': 'press', 'ui-slider': 'slide',
  'ui-field': 'type', 'ui-stepper': 'type', 'ui-text': 'type', 'ui-edit': 'type',
};

// The one function that makes each component, and the file it lives in (`builder` of its record). A component not named here has
// none yet, so every script that uses it writes its classes by hand.
const MAKERS = components.makers(components.readComponents());

// The words the walk leaves out of a control's name beside the State table's: a screen's own states, and the variants a row takes and
// drops as it is used.
const PASSING = ['shown', 'cur', 'dragging', 'shut', 'done', 'gone', 'hide', 'up', 'scenes', 'places', 'paged', 'selecting', 'w-wide', 'w-medium', 'w-narrow',
  'loose', 'placed', 'dead', 'low', 'err', 'cf-on', 'drawing', 'paused', 'part', 'side-ally', 'side-enemy', 'help', 'hidden'];

const ticks = (cell) => [...String(cell || '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
// Each row of the registry's table whose header's first cell is `first`, as its cells.
function table(md, first) {
  const lines = md.split('\n'), at = lines.findIndex((l) => l.startsWith('| ' + first + ' |')), rows = [];
  if (at < 0) throw new Error(REGISTRY + ' has no table headed "' + first + '"');
  for (let i = at + 2; lines[i] && lines[i].startsWith('|'); i++) rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim()));
  return rows;
}

// Drawn by components.css and always inside a component: a part, never a component of its own.
const readParts = (data = components.readComponents()) => components.partClasses(data);
// The one closed list of the words that say what a component is now (the State table); which component may wear which is its record's.
const readStates = (md) => table(md, 'State').flatMap((r) => ticks(r[0]));
// The variants the records give each class, as { 'ui-x': [y] }.
const readVariants = (data = components.readComponents()) => components.variantsByClass(data);

// What stands on a plate of its own (the records' `plate`): the alignment checks take it for a box, any other text for a text.
const readPlates = (data = components.readComponents()) => components.plates(data);

const readRules = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const registryText = () => readRules(REGISTRY);

// The ids of the rules of behaviour one file of prose holds: what its "Behaviour" section writes before the colon.
const behaviourIds = (md) => (md.split('\n## Behaviour\n')[1] || '').split('\n## ')[0].split('\n').filter((l) => l.startsWith('- `')).flatMap((l) => ticks(l.slice(0, l.indexOf(':'))));

function readRegistry(data = components.readComponents(), md = registryText()) {
  return {
    components: components.namesByClass(data), atoms: components.atomSelectors(data),
    iconExempt: table(md, 'Icon exempt').flatMap((r) => ticks(r[1])).filter((t) => /^[.#]/.test(t)),
    content: CONTENT, frames: FRAMES, parts: readParts(data), jobs: JOBS, makers: components.makers(data), states: readStates(md).concat(PASSING),
  };
}

module.exports = { ROOT, REGISTRY, PROSE, registryText, readRules, behaviourIds, readRegistry, readParts, readStates, readVariants, readPlates, table, ticks, CONTENT, UNSEEN, FRAMES, JOBS, MAKERS };
