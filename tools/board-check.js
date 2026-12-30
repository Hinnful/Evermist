#!/usr/bin/env node
'use strict';

// board-check.js — a mockup board measured against design-method.md, "Alignment", each callout's gaps against
// "Proximity" (lib.calloutSweep) and a list under a block (lib.listSweep), each list group heading's step over its rows (lib.headingSweep) and every component under
// the pointer, hover and pressed forced, against "States" and "Contrast" (stateSweep, tools/rig/states.js), before the DM
// sees it: the rig's own sweeps over the whole page, lib.lineSweep off the layout (texts on one baseline, inside a pill too) and
// lib.alignSweep with lib.inkSweep off the pixels, at the zoom the page sets. The board's own prose (a p, heading or list item that is no flex or grid row)
// is left out: a caption may write "31 × 22" in a sentence, and the rule is about rows. The sweep starts under it, so a text standing loose beside prose is not read.
//
//   node tools/board-check.js <board.html>[?query][#hash]
//   node tools/board-check.js --changed       the catalog, the components this change can have moved (catalog-scope.js) alone
//
// Both are passed to the page: the catalog draws every view stacked with ?all, and one component's page with #i-Player. The
// catalog is measured at the app's own zoom (--ui-zoom), since a font's ascent is rounded to a whole pixel at the size it is drawn: at 1 a row reads other offsets.
//
// `--changed` reads the change against its merge-base with main. It asks the drawn catalog which pages hold a component that moved,
// inside their samples too, names them, and reads those pages by the same sweeps: a component's own whole, one that only holds
// it by its samples, with its table of combinations when that holds it. A change it cannot follow, or one of the check
// itself, reads the whole catalog (tools/catalog.html?all, which an audit asks for by name); one that moved nothing reads nothing.
// The catalog's own lists of tiles and values repeat its pages' drawings and are read with the whole alone.
//
// Exit 0 clean, 1 with one line per faulty row, 3 when the check could not run (the publish hook lets the board
// through on 3). Run from Node it starts Electron on this same file; inside Electron it does the work.
// The window never shows: tools/headless.js.

const path = require('path');
const fs = require('fs');
const os = require('os');
const { relaunch, inElectron } = require('./headless');
const { changeScope, isEmpty, scopeLines, heldPages } = require('./catalog-scope');

const WIDTH = 1280;
// The catalog's own marks round what it draws, and the boxes it stands its samples in, side by side.
const LINES = { captions: '.cx-icrow, .cx-dotk, .cx-play, td.nmc', samples: '.cx-cell' };
// Chromium's largest texture side; a taller board is measured in slices of this window, the page moved up by a negative
// margin to bring each into it (a screenshot's clip is in page coordinates, so the page is never scrolled), the slices
// overlapping so every row lies whole in one and is judged there once.
const MAX_HEIGHT = 16000;
const OVERLAP = 2000;
const ROOTS = `(() => {
  const PROSE = 'p, h1, h2, h3, h4, h5, h6, li, dt, dd, blockquote, figcaption, pre';
  const prose = (e) => e.matches(PROSE) && !/flex|grid/.test(getComputedStyle(e).display);
  // An option marked data-as-is shows today's look on purpose, its faults included.
  const skip = (e) => prose(e) || e.matches('[data-as-is]');
  const mark = (e) => {
    if (skip(e)) return;
    if (![...e.querySelectorAll(PROSE + ', [data-as-is]')].some(skip)) e.setAttribute('data-board-check-root', '');
    else for (const c of e.children) mark(c);
  };
  mark(document.body);
  return 1;
})()`;

const CATALOG = path.join(__dirname, 'catalog.html');
// What moved, handed to Electron as a file: a long list of selectors is no argument.
const SCOPE = 'EVERMIST_CATALOG_SCOPE';
function readChange() {
  const scope = changeScope(path.join(__dirname, '..'));
  if (isEmpty(scope)) { console.log('catalog: nothing of the interface moved, nothing read'); return; }
  console.log('catalog: ' + scopeLines(scope).join('\n'));
  if (!scope.whole.length) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-scope-'));
    process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
    process.env[SCOPE] = path.join(dir, 'scope.json');
    fs.writeFileSync(process.env[SCOPE], JSON.stringify(scope));
  }
  relaunch(__filename, CATALOG + '?all');
}
// The pages to read, asked of the whole catalog as drawn: { only, text }, `text` naming those that only hold a part that moved.
async function pagesOf({ components, marks }, session) {
  const pages = await session.evaluate(heldPages(marks)), own = (p) => Object.hasOwn(components, p.name), read = pages.filter((p) => own(p) || p.holds.length), held = read.filter((p) => !own(p));
  return { only: read.map((p) => p.slug).join(','), samples: held.map((p) => p.slug).join(','), tables: held.filter((p) => p.table).map((p) => p.slug).join(','), text: read.length + ' of ' + pages.length + ' pages read' + (held.length ? ', ' + held.length + ' of them for what they hold:' : '') + '\n' +
    held.map((p) => '  ' + p.name + ': ' + p.holds.slice(0, 3).join(', ') + (p.holds.length > 3 ? ' and ' + (p.holds.length - 3) + ' more' : '') + '\n').join('') };
}

if (!process.versions.electron && process.argv[2] === '--changed') readChange();
else if (!process.versions.electron) {
  const arg = process.argv[2] || '', file = arg.split(/[?#]/)[0], query = arg.slice(file.length);
  if (!file || !fs.existsSync(file)) {
    console.error('board-check: no such file: ' + (file || '(none given)'));
    process.exit(3);
  }
  relaunch(__filename, path.resolve(file) + query);
} else {
  const lib = require('./rig/lib');
  const { told, fontDrawn } = require('./rig/lines');
  const { stateSweep } = require('./rig/states');
  const [last, hash] = process.argv[process.argv.length - 1].split('#'), file = last.split('?')[0], query = Object.fromEntries(new URLSearchParams(last.slice(file.length)));
  inElectron(__filename, WIDTH, async ({ win, session, thrown }) => {
    await win.loadFile(file, { query, hash });
    let scoped = '';
    if (process.env[SCOPE]) {
      const { only, samples, tables, text } = await pagesOf(JSON.parse(fs.readFileSync(process.env[SCOPE], 'utf8')), session);
      if (!only) return { clean: !thrown.length, text: text + thrown.map((e) => '  the page logged an error: ' + e + '\n').join('') };
      scoped = text;
      await win.loadFile(file, { query: { ...query, only, samples, tables }, hash });
    }
    await session.evaluate('document.fonts.ready.then(() => 1)');
    // Its root carries the zoom, so every part knows of it (--ui-zoom, a dot is sized by it) and none takes it a second time.
    const zoom = path.basename(file) === 'catalog.html' ? await session.evaluate(`(() => { const root = document.documentElement, of = (e, p) => getComputedStyle(e).getPropertyValue(p).trim(), z = of(root, '--ui-zoom') || '1';
      const all = [...document.body.querySelectorAll('*')];
      for (const e of all) if (of(e, '--ui-zoom') !== z) e.style.setProperty('--ui-zoom', z);
      for (const e of all) if (of(e, 'zoom') === z) e.style.zoom = 1;
      root.style.zoom = z; return +z; })()`) : 1, width = Math.round(WIDTH * zoom);
    // The whole page in one viewport: the sweep reads only what is on screen. Its height is read at the sweep's width: the
    // hidden window lays the page out 1px wide until the width is set, and reads it many times taller than it is.
    await session.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await session.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    const height = await session.evaluate('Math.ceil(document.documentElement.scrollHeight)');
    await session.send('Emulation.setDeviceMetricsOverride', { width, height: Math.min(height, MAX_HEIGHT), deviceScaleFactor: 1, mobile: false });
    await session.evaluate('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))))');
    // ⚠ A check drawn in another font than the app reads other offsets (host.desktopFont).
    const font = await fontDrawn(session), want = process.env.EVERMIST_CHECK_FONT;
    if (font && want && !font.startsWith(want) && await session.evaluate('getComputedStyle(document.documentElement).getPropertyValue("--t-face").includes("system-ui")')) throw new Error('the page is drawn in ' + font + ', and the app in ' + want);
    await session.evaluate(ROOTS);
    // Slice by slice: the sweeps read only what is on screen. A row is judged in the slice its top falls in, below the
    // overlap the next slice repeats; the heading and pointer sweeps read the whole page and run once.
    const vh = Math.min(height, MAX_HEIGHT), step = vh - (height > vh ? OVERLAP : 0);
    let rows = 0, inkedRows = 0, linesN = 0, wholeN = 0, calloutsN = 0, listsN = 0;
    const faults = [], notes = [];
    for (let y = 0; ; y += step) {
      const at = Math.min(y, height - vh), last = at + vh >= height - 1;
      await session.evaluate('document.documentElement.style.marginTop = "' + -at / zoom + 'px", new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
      const band = { lo: y === 0 ? 0 : y - at, hi: last ? Infinity : y - at + step };
      const swept = await lib.alignSweep(session, '[data-board-check-root]');
      const mine = swept.ink.filter((r) => { const top = Math.min(...r.items.map((i) => i.y0)), bottom = Math.max(...r.items.map((i) => i.y1));
        return top >= band.lo && top < band.hi && bottom <= vh; });
      const lines = (await lib.lineSweep(session, '[data-board-check-root]', LINES)).rows.filter((r) => r.y >= band.lo && r.y < band.hi);
      linesN += lines.length;
      faults.push(...lines.filter((r) => r.faults.length).map(told));
      const inked = await lib.inkSweep(session, mine);
      const callouts = await lib.calloutSweep(session, band);
      const lists = await lib.listSweep(session, band);
      rows += mine.length; inkedRows += inked.measured.length; calloutsN += callouts.measured; listsN += lists.measured;
      faults.push(...swept.faults, ...inked.faults, ...callouts.faults, ...lists.faults);
      wholeN += inked.whole;
      notes.push(...inked.unmoved.map((u) => 'unchecked: no layout offset moved the page (' + u + '), so its rows were judged at one position'));
      if (last) break;
    }
    await session.evaluate('document.documentElement.style.marginTop = "", new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    const heads = await lib.headingSweep(session, '[data-board-check-root]');
    const states = await stateSweep(session);
    faults.push(...heads.faults, ...states.faults);
    // A page whose script threw has drawn less than it holds, and what is missing would read as clean.
    for (const e of thrown) faults.push('the page logged an error: ' + e);
    if (states.unmeasured) notes.push('unchecked: ' + states.unmeasured + ' contrasts over a picture or a gradient');
    const uniq = (a) => [...new Set(a)];
    faults.splice(0, faults.length, ...uniq(faults));
    notes.splice(0, notes.length, ...uniq(notes));
    const head = path.basename(file) + ': ' + rows + ' rows in ' + font + ', ' + inkedRows + ' inked (' + wholeN + ' on a layer of their own, read off the layout alone), ' + linesN + ' lines, ' + calloutsN + ' callouts, ' + listsN + ' lists, ' + heads.measured + ' group headings, ' +
      states.components + ' components in 4 pointer states (' + states.measured + ' contrasts), ' + faults.length + ' faults\n';
    return { clean: !faults.length, text: scoped + head + faults.map((f) => '  ' + f + '\n').join('') + notes.map((n) => '  ' + n + '\n').join('') };
  });
}
