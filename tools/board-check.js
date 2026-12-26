#!/usr/bin/env node
'use strict';

// board-check.js — a mockup board measured against design-system.md's "Alignment", each callout's gaps against
// "Proximity" (lib.calloutSweep) and a list under a block (lib.listSweep), each list group heading's step over its rows (lib.headingSweep) and every component under
// the pointer, hover and pressed forced, against "States" and "Contrast" (stateSweep, tools/rig/states.js), before the DM
// sees it: the rig's own sweep (lib.alignSweep, lib.inkSweep) over the whole page, at the zoom the page sets. The board's own prose (a p, heading or list item that is no flex or grid row)
// is left out: a caption may write "31 × 22" in a sentence, and the rule is about rows. The sweep starts under it, so a text standing loose beside prose is not read.
//
//   node tools/board-check.js <board.html>[?query]
//
// A query is passed to the page: the catalog draws every view stacked with ?all.
//
// Exit 0 clean, 1 with one line per faulty row, 3 when the check could not run (the publish hook lets the board
// through on 3). Run from Node it starts Electron on this same file; inside Electron it does the work.
//
// ⚠ NO WINDOW MAY REACH THE DM'S SCREEN. The window is never shown, and on Linux Chromium runs on its headless
// ozone platform with no display in its environment, so no process of it connects to the desktop's Wayland or X
// server at all. It paints offscreen and without the GPU, which a headless Chromium cannot open.

const path = require('path');
const fs = require('fs');
const os = require('os');

const WIDTH = 1280;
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

if (!process.versions.electron) {
  const arg = process.argv[2] || '', file = arg.split('?')[0], query = arg.includes('?') ? arg.slice(arg.indexOf('?')) : '';
  if (!file || !fs.existsSync(file)) {
    console.error('board-check: no such file: ' + (file || '(none given)'));
    process.exit(3);
  }
  let electron;
  try { electron = require('electron'); } catch (e) {
    console.error('board-check: could not run: Electron is not installed (' + e.message.split('\n')[0] + ')');
    process.exit(3);
  }
  const env = Object.assign({}, process.env);
  // No display to reach: Chromium cannot open a connection to the desktop it was never told about.
  for (const k of ['ELECTRON_RUN_AS_NODE', 'WAYLAND_DISPLAY', 'DISPLAY']) delete env[k];
  const run = require('child_process').spawnSync(electron, ['--ozone-platform=headless', __filename, path.resolve(file) + query],
    { env, stdio: ['ignore', 'inherit', 'pipe'], encoding: 'utf8', timeout: 900000 });
  // 0 and 1 are verdicts, and 3 has said why already.
  if (run.status === 0 || run.status === 1 || run.status === 3) process.exit(run.status);
  const why = run.error ? run.error.message : run.signal ? 'killed by ' + run.signal : 'exit ' + run.status;
  console.error('board-check: could not run: ' + why + (run.stderr ? '\n' + run.stderr.trim().split('\n').slice(-5).join('\n') : ''));
  process.exit(3);
} else {
  const { app, BrowserWindow } = require('electron');
  const lib = require('./rig/lib');
  const { stateSweep, stateKey } = require('./rig/states');
  // Today's faults under the pointer, frozen per kind; on the catalog a count may only shrink.
  const ALLOWED = require('../test/designSystem.allow.json').states || {};
  const frozen = (faults, page) => {
    const n = {}, out = [];
    for (const f of faults) { const k = stateKey(f); if (ALLOWED[k]) n[k] = (n[k] || 0) + 1; else out.push(f); }
    if (page !== 'catalog.html') return out;
    for (const [k, cap] of Object.entries(ALLOWED)) {
      if ((n[k] || 0) > cap) out.push(k + ': ' + n[k] + ' (allowed ' + cap + ')');
      else if ((n[k] || 0) < cap) out.push(k + ': down to ' + (n[k] || 0) + ' - lower its states entry in test/designSystem.allow.json');
    }
    return out;
  };
  const last = process.argv[process.argv.length - 1], file = last.split('?')[0], query = Object.fromEntries(new URLSearchParams(last.includes('?') ? last.slice(last.indexOf('?')) : ''));
  app.disableHardwareAcceleration();
  app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-board-check-')));
  const quit = (code, text) => { process.stdout.write(text); fs.rmSync(app.getPath('userData'), { recursive: true, force: true }); app.exit(code); };
  app.whenReady().then(async () => {
    const win = new BrowserWindow({ show: false, width: WIDTH, height: 900, webPreferences: { offscreen: true, backgroundThrottling: false } });
    const dbg = win.webContents.debugger;
    dbg.attach('1.3');
    const session = {
      send: (method, params) => dbg.sendCommand(method, params || {}),
      evaluate: async (expression) => {
        const r = await dbg.sendCommand('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
        return r.result.value;
      },
    };
    const thrown = [];
    win.webContents.on('console-message', (e) => { if (e.level === 'error') thrown.push(String(e.message).split('\n')[0]); });
    await win.loadFile(file, { query });
    await session.evaluate('document.fonts.ready.then(() => 1)');
    // The whole page in one viewport: the sweep reads only what is on screen. Its height is read at the sweep's width: the
    // hidden window lays the page out 1px wide until the width is set, and reads it many times taller than it is.
    await session.send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: 900, deviceScaleFactor: 1, mobile: false });
    await session.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    const height = await session.evaluate('Math.ceil(document.documentElement.scrollHeight)');
    await session.send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: Math.min(height, MAX_HEIGHT), deviceScaleFactor: 1, mobile: false });
    await session.evaluate('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))))');
    await session.evaluate(ROOTS);
    // Slice by slice: the sweeps read only what is on screen. A row is judged in the slice its top falls in, below the
    // overlap the next slice repeats; the heading and pointer sweeps read the whole page and run once.
    const vh = Math.min(height, MAX_HEIGHT), step = vh - (height > vh ? OVERLAP : 0);
    let rows = 0, inkedRows = 0, calloutsN = 0, listsN = 0;
    const faults = [], notes = [];
    for (let y = 0; ; y += step) {
      const at = Math.min(y, height - vh), last = at + vh >= height - 1;
      await session.evaluate('document.documentElement.style.marginTop = "' + -at + 'px", new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
      const band = { lo: y === 0 ? 0 : y - at, hi: last ? Infinity : y - at + step };
      const swept = await lib.alignSweep(session, '[data-board-check-root]');
      const mine = swept.ink.filter((r) => { const top = Math.min(...r.items.map((i) => i.y0)), bottom = Math.max(...r.items.map((i) => i.y1));
        return top >= band.lo && top < band.hi && bottom <= vh; });
      const inked = await lib.inkSweep(session, mine);
      const callouts = await lib.calloutSweep(session, band);
      const lists = await lib.listSweep(session, band);
      rows += mine.length; inkedRows += inked.measured.length; calloutsN += callouts.measured; listsN += lists.measured;
      faults.push(...swept.faults, ...inked.faults, ...callouts.faults, ...lists.faults);
      notes.push(...inked.unmoved.map((u) => 'unchecked: no layout offset moved the page (' + u + '), so its rows were judged at one position'));
      if (last) break;
    }
    await session.evaluate('document.documentElement.style.marginTop = "", new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
    const heads = await lib.headingSweep(session, '[data-board-check-root]');
    const states = await stateSweep(session);
    faults.push(...heads.faults, ...frozen(states.faults, path.basename(file)));
    // A page whose script threw has drawn less than it holds, and what is missing would read as clean.
    for (const e of thrown) faults.push('the page logged an error: ' + e);
    if (states.unmeasured) notes.push('unchecked: ' + states.unmeasured + ' contrasts over a picture or a gradient');
    const uniq = (a) => [...new Set(a)];
    faults.splice(0, faults.length, ...uniq(faults));
    notes.splice(0, notes.length, ...uniq(notes));
    const head = path.basename(file) + ': ' + rows + ' rows, ' + inkedRows + ' inked, ' + calloutsN + ' callouts, ' + listsN + ' lists, ' + heads.measured + ' group headings, ' +
      states.components + ' components in 4 pointer states (' + states.measured + ' contrasts), ' + faults.length + ' faults\n';
    quit(faults.length ? 1 : 0, head + faults.map((f) => '  ' + f + '\n').join('') + notes.map((n) => '  ' + n + '\n').join(''));
  }).catch((e) => quit(3, 'board-check: could not run: ' + e.message + '\n'));
}
