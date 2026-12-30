'use strict';

// headless.js — the launcher board-check.js and behaviour-check.js share: the script runs again inside Electron, on a page
// nobody sees, and its exit code is the verdict: 0 clean, 1 with one line per fault, 3 when the check could not run.
//
// ⚠ NO WINDOW MAY REACH THE DM'S SCREEN. The window is never shown, and on Linux Chromium runs on its headless
// ozone platform with no display in its environment, so no process of it connects to the desktop's Wayland or X
// server at all. It paints offscreen and without the GPU, which a headless Chromium cannot open.

const path = require('path');
const fs = require('fs');
const os = require('os');
const { noDesktop, walled, fontEnv } = require('./rig/host');

// From Node: starts Electron on `script` with `arg` and ends this process with its verdict.
function relaunch(script, arg) {
  const name = path.basename(script, '.js');
  let electron;
  try { electron = require('electron'); } catch (e) {
    console.error(name + ': could not run: Electron is not installed (' + e.message.split('\n')[0] + ')');
    process.exit(3);
  }
  const desktop = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-desktop-'));
  const env = Object.assign({}, process.env, noDesktop(desktop), fontEnv(desktop));
  // No display to reach: Chromium cannot open a connection to the desktop it was never told about.
  for (const k of ['ELECTRON_RUN_AS_NODE', 'WAYLAND_DISPLAY', 'DISPLAY']) delete env[k];
  // ⚠ ROOM FOR EVERY LINE OF stderr: Chromium logs each try at the dead session bus, and past the default 1 MB, some four
  // minutes in, spawnSync ended a check that had found nothing wrong.
  const run = require('child_process').spawnSync(electron, ['-r', path.join(__dirname, 'rig', 'noDialogs.js'), '--ozone-platform=headless', script, arg],
    { env: walled(env), stdio: ['ignore', 'inherit', 'pipe'], encoding: 'utf8', timeout: 1500000, maxBuffer: 256 * 1024 * 1024 });
  fs.rmSync(desktop, { recursive: true, force: true });
  // 0 and 1 are verdicts, and 3 has said why already.
  if (run.status === 0 || run.status === 1 || run.status === 3) process.exit(run.status);
  const why = run.error ? run.error.message : run.signal ? 'killed by ' + run.signal : 'exit ' + run.status;
  console.error(name + ': could not run: ' + why + (run.stderr ? '\n' + run.stderr.trim().split('\n').slice(-5).join('\n') : ''));
  process.exit(3);
}

// Inside Electron: `check({ win, session, thrown })` answers the text to print and whether it is clean. `session` is a CDP
// session on the page, `thrown` fills with the errors its scripts log, and `width` is the hidden window's.
function inElectron(script, width, check) {
  const { app, BrowserWindow } = require('electron');
  const name = path.basename(script, '.js');
  app.disableHardwareAcceleration();
  app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-' + name + '-')));
  const quit = (code, text) => { process.stdout.write(text); fs.rmSync(app.getPath('userData'), { recursive: true, force: true }); app.exit(code); };
  app.whenReady().then(async () => {
    const win = new BrowserWindow({ show: false, width, height: 900, webPreferences: { offscreen: true, backgroundThrottling: false } });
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
    const { clean, text } = await check({ win, session, thrown });
    quit(clean ? 0 : 1, text);
  }).catch((e) => quit(3, name + ': could not run: ' + e.message + '\n'));
}

module.exports = { relaunch, inElectron };
