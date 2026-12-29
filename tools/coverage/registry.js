'use strict';

// registry.js — what the coverage check judges by, read from .claude/rules/design-system.md: the components (the Atom
// table and the molecules' classes) and the icons drawn on purpose. The two
// lists kept here are the content (never interface) and the components that only hold others.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const RULES = path.join(ROOT, '.claude', 'rules', 'design-system.md');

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
  { sel: '#mode-frame', pass: 'all', why: 'the mode frame\'s clouds, a canvas (design-system.md, "The mode frame")' },
  { sel: '#tv-picture', pass: 'all', why: 'a picture the DM shows on the TV' },
  { sel: '#companion', pass: 'all', why: 'the crystal companion, a drawing that follows the pointer' },
  { sel: 'img, video', pass: 'all', why: 'a picture' },
  { sel: '.about-mark, #mark, #wordmark, #tagline', pass: 'all', why: 'the brand mark (design-system.md, "The domain set")' },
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

// Drawn by components.css and always inside a component: a part, never a component of its own.
const PARTS = ['ui-icon', 'ui-ic', 'ui-chev', 'ui-mk', 'ui-spin', 'ui-unit', 'ui-field-value', 'ui-scrub', 'ui-picker-area', 'ui-picker-code', 'ui-picker-num', 'ui-menu-head', 'ui-menu-rows', 'ui-menu-foot', 'ui-dock-rail', 'ui-dock-pane'];

// What each component must be able to do. A menu row is left out: a list driven by typing keeps the focus in its field, so its
// rows are no buttons on purpose (components.js, uiMenuRow). `press`: a real button, or an element that says it is one. `type`: something
// inside that takes typing, or a button to pick with. `slide`: a range input inside.
const JOBS = {
  'ui-btn': 'press', 'ui-well-item': 'press', 'ui-tool': 'press', 'ui-rail': 'press',
  'ui-switch': 'press', 'ui-tick': 'press', 'ui-swatch': 'press', 'ui-slider': 'slide',
  'ui-field': 'type', 'ui-stepper': 'type', 'ui-text': 'type', 'ui-edit': 'type',
};

// The one function that makes each component, and the file it lives in. A component not named here has none yet, so every
// script that uses it writes its classes by hand.
const MAKERS = {
  'ui-btn': ['uiButton', 'src/ui/components.js'], 'ui-well': ['uiWellHtml', 'src/ui/components.js'], 'ui-well-item': ['uiWellItem', 'src/ui/components.js'],
  'ui-menu-row': ['uiMenuRow', 'src/ui/components.js'], 'ui-row': ['uiRow', 'src/ui/components.js'], 'ui-thing': ['uiThingHtml', 'src/ui/components.js'],
  'ui-pill': ['uiPillHtml', 'src/ui/components.js'], 'ui-wfoot': ['uiFoot', 'src/ui/components.js'], 'ui-menu': ['uiMenuHtml', 'src/ui/components.js'], 'ui-tip': ['uiTipHtml', 'src/ui/components.js'], 'ui-labelled': ['uiLabelledHtml', 'src/ui/components.js'], 'ui-tool': ['uiToolHtml', 'src/ui/components.js'],
  'ui-field': ['uiFieldHtml', 'src/ui/controls.js'], 'ui-text': ['uiTextHtml', 'src/ui/controls.js'], 'ui-edit': ['uiEditHtml', 'src/ui/controls.js'],
  'ui-cell': ['uiCellHtml', 'src/ui/controls.js'], 'ui-toast': ['uiToastHtml', 'src/ui/components.js'], 'ui-empty': ['uiEmptyHtml', 'src/ui/components.js'], 'ui-status': ['uiStatusHtml', 'src/ui/components.js'], 'ui-sep': ['uiSepHtml', 'src/ui/components.js'],
  'ui-switch': ['uiSwitchHtml', 'src/ui/controls.js'], 'ui-swrow': ['uiSwitchRowHtml', 'src/ui/controls.js'], 'ui-tick': ['uiTickHtml', 'src/ui/controls.js'],
  'ui-slider': ['uiSliderHtml', 'src/ui/controls.js'], 'ui-swatch': ['uiSwatchHtml', 'src/ui/controls.js'], 'ui-picker': ['uiPickerHtml', 'src/ui/controls.js'],
  'ui-progress': ['uiProgressHtml', 'src/ui/controls.js'],
  'ui-win': ['uiWinHtml', 'src/ui/components.js'], 'ui-veil': ['uiOverHtml', 'src/ui/components.js'], 'ui-whead': ['uiHeadHtml', 'src/ui/components.js'],
  'ui-wbody': ['uiBodyHtml', 'src/ui/components.js'], 'ui-side': ['uiSideHtml', 'src/ui/components.js'], 'ui-edge': ['uiEdgeHtml', 'src/ui/components.js'],
  'ui-pop': ['uiPopHtml', 'src/ui/components.js'], 'ui-wtitle': ['uiTitleHtml', 'src/ui/components.js'], 'ui-stitle': ['uiSectionHtml', 'src/ui/components.js'],
  'ui-bar': ['uiBarHtml', 'src/ui/components.js'], 'ui-tools': ['uiToolsHtml', 'src/ui/components.js'], 'ui-crumbs': ['uiCrumbsHtml', 'src/ui/components.js'], 'ui-crumb': ['uiCrumbHtml', 'src/ui/components.js'],
  'ui-key': ['uiKeyHtml', 'src/ui/components.js'], 'ui-pic': ['uiPicHtml', 'src/ui/components.js'], 'ui-tile': ['uiTileHtml', 'src/ui/components.js'], 'ui-dock': ['uiDockHtml', 'src/ui/components.js'], 'ui-sec': ['uiSecHtml', 'src/ui/components.js'], 'ui-hrow': ['uiHrowHtml', 'src/ui/components.js'],
  'ui-card': ['uiCardHtml', 'src/ui/components.js'], 'ui-player': ['uiPlayerHtml', 'src/ui/components.js'], 'ui-level': ['uiLevelHtml', 'src/ui/components.js'],
  'ui-trow': ['uiTrowHtml', 'src/ui/components.js'], 'ui-pills': ['uiPillsHtml', 'src/ui/components.js'], 'ui-frame': ['uiFrameHtml', 'src/ui/components.js'], 'ui-message': ['uiMessageHtml', 'src/ui/components.js'], 'ui-mention': ['uiMentionHtml', 'src/ui/components.js'],
  'ui-plate': ['uiPlateHtml', 'src/ui/components.js'], 'ui-print': ['uiPrintHtml', 'src/ui/components.js'], 'ui-pin': ['uiPinHtml', 'src/ui/components.js'], 'ui-ghost': ['uiGhost', 'src/ui/components.js'],
  'ui-insert': ['uiInsertHtml', 'src/ui/components.js'], 'ui-marquee': ['uiMarqueeHtml', 'src/ui/components.js'], 'ui-mapcard': ['uiMapCardHtml', 'src/ui/components.js'], 'ui-dropzone': ['uiDropzoneHtml', 'src/ui/components.js'],
  'ui-page': ['uiPageHtml', 'src/ui/pageParts.js'], 'ui-kv': ['uiKvHtml', 'src/ui/pageParts.js'], 'ui-phead': ['uiPageHeadHtml', 'src/ui/pageParts.js'], 'ui-stat': ['uiStatHtml', 'src/ui/pageParts.js'],
  'ui-heading': ['uiHeadingHtml', 'src/ui/pageParts.js'], 'ui-gems': ['uiGemsHtml', 'src/ui/pageParts.js'], 'ui-thing-ctl': ['uiCtlHtml', 'src/ui/pageParts.js'],
  'ui-turns': ['_inpEnsure', 'src/player/initiativePanel.js'],
  'ui-rail': ['uiRailHtml', 'src/ui/components.js'], 'ui-sub': ['uiSubHtml', 'src/ui/components.js'], 'ui-note': ['uiNoteHtml', 'src/ui/components.js'],
};

// The words that say a state, never what a thing is.
const STATES = ['on', 'active', 'open', 'hot', 'sel', 'lit', 'play', 'shown', 'up', 'cur', 'drag', 'dragging', 'shut', 'editing', 'off', 'done', 'gone', 'hide', 'mf-fx', 'mf-edit', 'scenes', 'places', 'tv-off', 'tv-live',
  'paged', 'selecting', 'w-wide', 'w-medium', 'w-narrow', 'loose', 'placed', 'picked', 'dead', 'low', 'err', 'cf-on', 'drawing', 'rest', 'paused',
  'part', 'side-ally', 'side-enemy', 'help', 'hidden'];

const ticks = (cell) => [...String(cell || '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
// Each row of the rules file's table whose header's first cell is `first`, as its cells.
function table(md, first) {
  const lines = md.split('\n'), at = lines.findIndex((l) => l.startsWith('| ' + first + ' |')), rows = [];
  if (at < 0) throw new Error('design-system.md has no table headed "' + first + '"');
  for (let i = at + 2; lines[i] && lines[i].startsWith('|'); i++) rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim()));
  return rows;
}

const rulesText = () => fs.readFileSync(RULES, 'utf8').replace(/\r\n/g, '\n');

function readRegistry(md = rulesText()) {
  const atoms = table(md, 'Atom').flatMap((r) => ticks(r[1]).map((sel) => ({ name: r[0], sel })));
  const section = (md.split('\n## Molecules\n')[1] || '').split('\n## ')[0];
  const names = {};
  // The heading of the paragraph that first names a class is the molecule's name.
  for (const para of section.split(/\n(?=- \*\*)/)) {
    const title = (/^- \*\*([^*]+)\*\*/.exec(para) || [])[1];
    if (title) for (const c of (para.match(/`[^`]+`/g) || []).join(' ').match(/\.ui-[\w-]+/g) || []) names[c.slice(1)] = names[c.slice(1)] || title;
  }
  const byClass = Object.assign({}, names);
  for (const a of atoms) { const own = (a.sel.split(/[\s>]+/).pop().match(/\.ui-[\w-]+/) || [])[0]; if (own && !/[\s>]/.test(a.sel) && a.sel === own) byClass[own.slice(1)] = a.name; }
  for (const a of atoms) { const own = (a.sel.split(/[\s>]+/).pop().match(/\.ui-[\w-]+/) || [])[0]; if (own && !/[\s>]/.test(a.sel) && !byClass[own.slice(1)]) byClass[own.slice(1)] = a.name; }
  return {
    components: byClass, atoms,
    iconExempt: table(md, 'Icon exempt').flatMap((r) => ticks(r[1])).filter((t) => /^[.#]/.test(t)),
    content: CONTENT, frames: FRAMES, parts: PARTS, jobs: JOBS, makers: MAKERS, states: STATES,
  };
}

module.exports = { ROOT, rulesText, readRegistry, table, ticks, CONTENT, UNSEEN, FRAMES, PARTS, JOBS, MAKERS, STATES };
