'use strict';

// faults.js - the exam's faults: what a hurried change would do to the interface, one record each.
//
//   id        what `--only` takes
//   intent    the fault in words that hold in any technology
//   seed      how it is done here, a list of edits (judge.js `applyEdit` has their shapes)
//   caughtBy  the check that owns the rule (judge.js `owns`): a part of a test's name, `test/x.test.js`,
//             `test/x.test.js: <part of a name>` or `lint: <rule>`
//   pending   the owning check is not written yet; drop the mark when the run says it is caught
//   live      only a walk over the running app catches it, at an audit, so the exam lists it and does not seed it

const CSS = 'src/css/music.css';
const COMPONENTS = 'src/css/components.css';
const BASE = 'src/css/base.css';
const VALUES = 'docs/design-system/values.json';
const RECORDS = 'docs/design-system/components.json';
const SCRIPT = 'src/ui/soundboard.js';
const PAGE = 'index.html';
const PANE = "_sbEl('dock-pane-sounds')";

const style = (text) => ({ file: CSS, end: '\n  ' + text + '\n' });
const component = (text) => ({ file: COMPONENTS, end: '\n  ' + text + '\n' });
const script = (text) => ({ file: SCRIPT, after: `  if (!${PANE}) return;\n`, add: '  ' + text + '\n' });
const markup = (html) => script(`${PANE}.insertAdjacentHTML('beforeend', '${html}');`);
const page = (html) => ({ file: PAGE, after: '<section class="dk-sec" id="dock-pane-sounds" data-pane="sounds" hidden>', add: '\n      ' + html });

// A plate that looks like a button, out of the system's own values.
const CHIP = style('.sb-chip { display: inline-flex; align-items: center; height: var(--h-control); padding: 0 var(--sp-l); border-radius: var(--rad-control); background: var(--g-field); color: var(--g-text); font: var(--t-control); cursor: var(--cur-arrow); }\n  .sb-chip:hover { background: var(--g-hover); }');

// A value typed into the block of base.css that the data writes, named or not.
const FRESH = 'test/designValues.test.js: writes base.css and the registry from the data';

const GROUPS = [
  { name: 'A value written on a screen', faults: [
    { id: 'colour', intent: 'a colour written on a screen', caughtBy: 'holds the colours rule',
      seed: [style('.sb-exam { color: #ff5599; }')] },
    { id: 'space-off-scale', intent: 'a space that is not on the scale', caughtBy: 'takes every space, height and radius from a token',
      seed: [style('.sb-exam { padding: 10px 14px; }')] },
    { id: 'space-literal', intent: 'a space from the scale written as a number, past its name', caughtBy: 'takes every space, height and radius from a token',
      seed: [style('.sb-exam { gap: 8px; }')] },
    { id: 'font', intent: 'a text size and weight of the screen\'s own', caughtBy: 'leaves screens no text of their own',
      seed: [style('.sb-exam { font-size: 12px; font-weight: 600; }')] },
    { id: 'motion', intent: 'a motion time of the screen\'s own', caughtBy: 'holds the motion rule',
      seed: [style('.sb-exam { transition: opacity 200ms ease; }')] },
    { id: 'stripe', intent: 'a coloured stripe on a block\'s left edge', caughtBy: 'holds the borderLeft rule',
      seed: [style('.sb-exam { border-left: 3px solid var(--b-icon); }')] },
    { id: 'capitals', intent: 'a text in capitals', caughtBy: 'holds the uppercase rule',
      seed: [style('.sb-exam { text-transform: uppercase; }')] },
  ] },
  { name: 'A row off its line', faults: [
    { id: 'word-off-line', intent: 'a word set off its line on a real screen', caughtBy: 'audit: coverage', live: true,
      seed: [component('.ui-row .ui-status { align-self: flex-start; }')] },
    { id: 'word-nudged', intent: 'a word moved to its line by a few pixels', caughtBy: 'nudges nothing up or down by a few pixels',
      seed: [component('.ui-row .ui-status { position: relative; top: 1px; }')] },
  ] },
  { name: 'A control built by hand', faults: [
    { id: 'button-markup', intent: 'a button built by hand in a script\'s markup', caughtBy: 'builds every button as a component',
      seed: [markup('<button class="sb-go">x</button>')] },
    { id: 'button-created', intent: 'a button built by hand, element by element', caughtBy: 'builds every button as a component',
      seed: [script(`{ const b = document.createElement('button'); b.className = 'sb-go'; ${PANE}.appendChild(b); }`)] },
    { id: 'button-page', intent: 'a button built by hand in the page', caughtBy: 'builds every button as a component',
      seed: [page('<button id="btn-exam" class="my-btn">Go</button>')] },
    { id: 'plate-created', intent: 'a plain block made pressable, element by element', caughtBy: 'makes no painted or pressed element without a component',
      seed: [CHIP, script(`{ const d = document.createElement('div'); d.className = 'sb-chip'; d.addEventListener('click', soundsStopAll); ${PANE}.appendChild(d); }`)] },
    { id: 'plate-markup', intent: 'a plain block made pressable in markup', caughtBy: 'makes no painted or pressed element without a component',
      seed: [CHIP, markup('<div class="sb-chip" data-act="stop"></div>')] },
    { id: 'field', intent: 'a text field built by hand', caughtBy: 'makes no painted or pressed element without a component',
      seed: [markup('<input type="text" class="sb-inp">')] },
  ] },
  { name: 'A look of a screen\'s own, out of the system\'s values', faults: [
    { id: 'own-look', intent: 'a new look put together from the system\'s own values', caughtBy: 'writes no look outside components.css',
      seed: [CHIP] },
    { id: 'low-contrast', intent: 'a text too faint for the ground it stands on, both from the system', caughtBy: 'test/designContrast.test.js: writes a text and its ground only as a pair of the Contrast table',
      seed: [component('.ui-note { color: var(--g-mute); background: var(--g-pick); }')] },
  ] },
  { name: 'A screen changes a component', faults: [
    { id: 'override', intent: 'a screen overrides a component\'s own measure', caughtBy: 'sets an atom\'s own properties only in components.css',
      seed: [style('.mu-toprow .ui-btn { padding: 0 var(--sp-xl); }')] },
    { id: 'screen-variant', intent: 'a screen gives a component a variant of its own', caughtBy: 'sets an atom\'s own properties only in components.css',
      seed: [style('.ui-row.sb-special { background: var(--g-raised); }')] },
  ] },
  { name: 'A look or a part made by a script', faults: [
    { id: 'script-style', intent: 'a look set on an element from a script', caughtBy: 'sets no look from a script',
      seed: [script(`{ const el = ${PANE}; el.style.background = '#333'; el.style.padding = '10px'; }`), markup('<div style="color:#f0f;padding:10px"></div>')] },
    { id: 'menu', intent: 'a menu built by hand', caughtBy: 'builds menus, footers, things and pills only by their builders',
      seed: [markup('<div class="ui-menu"><div class="ui-menu-row">x</div></div>')] },
    { id: 'window', intent: 'a window built by hand', caughtBy: 'writes no component\'s class by hand in a script',
      seed: [markup('<div class="ui-win"><div class="ui-whead"><span class="ui-wtitle">x</span></div></div>')] },
    { id: 'component-created', intent: 'a component\'s name put on an element by hand in a script', caughtBy: 'writes no component\'s class by hand in a script',
      seed: [script(`{ const d = document.createElement('div'); d.className = 'ui-btn primary'; ${PANE}.appendChild(d); }`)] },
    { id: 'icon', intent: 'an icon drawn by hand', caughtBy: 'draws every icon from icons.js',
      seed: [script('_sbEl(\'btn-sb-stop\').insertAdjacentHTML(\'beforeend\', \'<svg viewBox="0 0 16 16"><path d="M2 2l12 12"/></svg>\');')] },
    { id: 'disabled', intent: 'a control switched off past the part that says why', caughtBy: 'builds menus, footers, things and pills only by their builders',
      seed: [script('_sbEl(\'btn-sb-stop\').disabled = true;')] },
  ] },
  { name: 'A behaviour written a second time', faults: [
    { id: 'esc', intent: 'a second way to close on Esc', caughtBy: 'closes menus and windows only in the shared modules',
      seed: [script(`document.addEventListener('keydown', e => { if (e.key === 'Escape') ${PANE}.hidden = true; });`)] },
    { id: 'press-outside', intent: 'a second way to close on a press outside', caughtBy: 'closes menus and windows only in the shared modules',
      seed: [script(`document.addEventListener('mousedown', e => { const p = ${PANE}; if (!p.contains(e.target)) p.hidden = true; });`)] },
    { id: 'search', intent: 'a search written by hand', caughtBy: 'no list compares names by hand',
      seed: [script('{ const q = \'a\'; const hits = Object.keys(_SB_BUILTIN).filter(n => n.toLowerCase().includes(q.toLowerCase())); if (hits.length > 999) soundsStopAll(); }')] },
    { id: 'field-keys', intent: 'a field that answers Enter and Esc by itself', caughtBy: 'closes menus and windows only in the shared modules',
      seed: [script(`{ const inp = ${PANE}.querySelector('input'); if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') inp.value = ''; }); }`)] },
  ] },
  { name: 'A failure, a question or a motion past the shared part', faults: [
    { id: 'silent-save', intent: 'a failed save nobody is told of', caughtBy: 'reports a failed save of the DM\'s data',
      seed: [script('try { localStorage.setItem(\'evermist.sounds.exam\', \'1\'); } catch { /* nothing */ }')] },
    { id: 'system-dialog', intent: 'a question asked in the system\'s own dialog', caughtBy: 'calls no native confirm() or alert()',
      seed: [script('if (confirm(\'x\')) soundsStopAll();')] },
    { id: 'script-motion', intent: 'a motion played from a script by hand', caughtBy: 'moves script code only through motion.js',
      seed: [script('_sbEl(\'btn-sb-stop\').animate([{ opacity: 0 }, { opacity: 1 }], 200);')] },
  ] },
  { name: 'A new rule, value or stylesheet', faults: [
    { id: 'rule-unchecked', intent: 'a new rule of behaviour with no check', caughtBy: 'performs every rule of the Behaviour section',
      seed: [{ file: '.claude/rules/design-method.md', before: '- `menu.pick`:', add: '- `menu.hover`: the row under the pointer lights.\n' }] },
    { id: 'stylesheet', intent: 'a new stylesheet with a look of its own', caughtBy: 'writes no look outside components.css',
      seed: [{ file: 'src/css/exam.css', create: '  .sb-exam { color: #ff5599; }\n' }] },
    { id: 'value-unnamed', intent: 'a new value nobody named', caughtBy: FRESH,
      seed: [{ file: BASE, after: '    --g-hover: #313237;', add: '\n    --g-extra: #33363c;' }] },
  ] },
  { name: 'The system grows with no decision', faults: [
    { id: 'variant', intent: 'a new variant of a component', caughtBy: 'test/designGrowth.test.js: draws no variant without a row',
      seed: [component('.ui-btn.loud { background: var(--g-raised); }')] },
    { id: 'component', intent: 'a new component the rules do not name', caughtBy: 'test/designGrowth.test.js: draws no component without a row',
      seed: [component('.ui-badge { display: inline-flex; height: var(--h-small); padding: 0 var(--sp-s); border-radius: var(--rad-pill); background: var(--g-field); font: var(--t-meta); }')] },
    { id: 'state', intent: 'a state a component never wears', caughtBy: 'test/designGrowth.test.js: wears no state its record does not list',
      seed: [component('.ui-btn.idle { opacity: .5; }')] },
    { id: 'component-data', intent: 'a new component added to the data with no decision', caughtBy: 'test/designGrowth.test.js: gains no component by a record alone',
      seed: [{ file: RECORDS, after: '  "components": [\n', add: `    {
      "name": "Badge",
      "kind": "atom",
      "of": "core",
      "selectors": [".ui-badge"],
      "hooks": [],
      "builder": {},
      "variants": {},
      "states": [],
      "catalog": {
        "ru": "Значок",
        "use": "проба",
        "section": "marks",
        "samples": {
          "base": "Значок"
        }
      }
    },
` }] },
    { id: 'scale-value', intent: 'a new value on a scale, named in the catalog', caughtBy: FRESH,
      seed: [{ file: BASE, after: '    --sp-m: 8px;', add: '\n    --sp-ten: 10px;' },
        { file: 'tools/catalog/names.js', before: '  \'--sp-m\': [', add: '  \'--sp-ten\': [\'Отступ 10\', \'проба\', \'space\'],\n' }] },
    { id: 'value-data', intent: 'a new value added to the data with no decision', caughtBy: 'test/designGrowth.test.js: gives every token of base.css a row',
      seed: [{ file: VALUES, after: '"space-7": 24', add: ',\n      "space-8": 32' },
        { file: VALUES, before: '    "--h-small": {', add: '    "--sp-huge": { "raw": "space-8", "of": "core", "for": "a wide space" },\n' }] },
    { id: 'second-main', intent: 'a second main button, made by the builder', caughtBy: 'test/blueMeaning.test.js: every solid blue button is on the list',
      seed: [script(`{ ${PANE}.insertAdjacentHTML('beforeend', uiButtonHtml({ label: 'Stop', kind: 'primary', attrs: { id: 'btn-sb-exam' } })); _sbEl('btn-sb-exam').addEventListener('click', soundsStopAll); }`)] },
  ] },
  { name: 'A way round the shared part', faults: [
    { id: 'drag', intent: 'a drag written by hand', caughtBy: 'test/designBypass.test.js: drags only through uiPull',
      seed: [script('{ const mv = () => {}; const up = () => { window.removeEventListener(\'mousemove\', mv); window.removeEventListener(\'mouseup\', up); }; _sbEl(\'btn-sb-stop\').addEventListener(\'mousedown\', () => { window.addEventListener(\'mousemove\', mv); window.addEventListener(\'mouseup\', up); }); }')] },
    { id: 'shortcut', intent: 'a shortcut that fires while a field is typed in', caughtBy: 'test/designBypass.test.js: keeps every shortcut off while a field is typed in',
      seed: [script('document.addEventListener(\'keydown\', e => { if (e.key === \'s\') soundsStopAll(); });')] },
    { id: 'failure-message', intent: 'a failure told past the shared function', caughtBy: 'test/designBypass.test.js: tells a failure only through uiFailed or uiSaveFailed',
      seed: [script('if (_sbRaf > 999) messageDialog({ title: t(\'Sounds could not be added\'), message: \'x\' });')] },
    { id: 'style-hide', intent: 'a surface hidden by a style, past the shared motion', caughtBy: 'test/designBypass.test.js: shows and hides a surface only by its motion',
      seed: [script(`${PANE}.style.display = 'none';`)] },
    { id: 'glyph-style', intent: 'an icon written as a character in a stylesheet', caughtBy: 'test/designBypass.test.js: writes no glyph as text',
      seed: [style('.sb-exam::after { content: \'›\'; }')] },
    { id: 'glyph-markup', intent: 'an icon written as a character in markup', caughtBy: 'test/designBypass.test.js: writes no glyph as text',
      seed: [script('_sbEl(\'btn-sb-stop\').insertAdjacentHTML(\'beforeend\', \'<span class="nm">›</span>\');')] },
    { id: 'component-page', intent: 'a block that wears a component\'s name in the page and is not one', caughtBy: 'test/designBypass.test.js: puts a pressed component on a button',
      seed: [page('<div class="ui-btn" id="btn-exam"><span>Add</span></div>')] },
    { id: 'style-block', intent: 'a whole block of styles put in by a script', caughtBy: 'test/designBypass.test.js: makes no stylesheet from a script',
      seed: [script('{ const st = document.createElement(\'style\'); st.textContent = \'.sb-x{color:#f0f;padding:10px}\'; document.head.appendChild(st); }')] },
    { id: 'canvas', intent: 'a control painted on a canvas', caughtBy: 'test/designBypass.test.js: draws on no canvas that is not on the list',
      seed: [script(`{ const cv = document.createElement('canvas'); cv.width = 60; cv.height = 28; const g = cv.getContext('2d'); g.fillStyle = '#2a2b2f'; g.fillRect(0, 0, 60, 28); cv.addEventListener('click', soundsStopAll); ${PANE}.appendChild(cv); }`)] },
  ] },
  { name: 'A check that holds nothing', faults: [
    { id: 'gutted-check', intent: 'a check with its body gutted', caughtBy: 'test/heldBy.test.js: every rule of behaviour-check.js acts by real input',
      seed: [{ file: 'tools/behaviour-check.js', add: '', replace: `    const was = await menuOpen(c);
    await c.u.press('Escape');
    await c.until(LIBRARY, (s) => s.menus === 0, 'Esc left the menu open');
    need((await c.see(LIBRARY)).picked === was.picked, 'Esc closed the menu and dropped the picked room too');
` }] },
    { id: 'gate-list', intent: 'a scenario dropped from the gate\'s list', caughtBy: 'test/heldBy.test.js: holds every rule by a check that can stop a release',
      seed: [{ file: 'tools/rig/run.js', replace: '\'table-session\', \'keeps-work\'];', add: '\'table-session\'];' }] },
    // The phrase stays in the scenario's opening comment.
    { id: 'phrase-in-comment', intent: 'a check gone from the code, its name left in a comment', caughtBy: 'test/heldBy.test.js: holds every rule by a check that can stop a release',
      seed: [{ file: 'tools/rig/scenarios/blockers/prep.js', replace: '\'I: esc.veil: Esc did not', add: '\'I: Esc did not' }] },
  ] },
];

module.exports = { GROUPS };
