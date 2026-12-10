'use strict';

const { app, BrowserWindow, Menu, ipcMain, dialog, screen, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs');

// Diagnostic modes, each behind its own npm script's flag. All inert under plain `npm start` and
// in the shipped .exe, which never passes one.
const stressMode = process.argv.includes('--stress');
const stressNoReveals = process.argv.includes('--stress-no-reveals');
const memProbeMode    = process.argv.includes('--memprobe');
// Stub levers that attribute the minimize memory movement — each disables one suspect.
const memProbeNoFlush = process.argv.includes('--memprobe-no-flush');
const memProbeNoSave  = process.argv.includes('--memprobe-no-save');
const memProbeSmall   = process.argv.includes('--memprobe-small');
const stressIntervalArg = process.argv.find(a => a.startsWith('--stress-interval='));
const stressMs = stressIntervalArg
  ? (v => (isNaN(v) || v <= 0 ? 900000 : v))(parseInt(stressIntervalArg.split('=')[1], 10))
  : 900000;
// The rig's flag: every window opens off-screen and never takes focus.
const offscreen = process.argv.includes('--offscreen');
const OFFSCREEN_AT = offscreen ? { x: -9000, y: -9000 } : {};
const reveal = (win) => (offscreen ? win.showInactive() : win.show());
// A Claude call started the app (mcpShim.js): no window and no splash until the DM opens Evermist.
let inBackground = process.argv.includes('--background');
// ⚠ SWIFTSHADER ONLY ON A SECOND START. Chromium draws WebGL in its own software (SwiftShader) only with this switch, and
// given it from the start it also takes over machines whose GPU path draws (Windows' own software adapter), several
// times slower. So a start with no WebGL starts again with it (splashOnBootFailed).
const SOFTWARE_GL = '--enable-unsafe-swiftshader';
const softwareGlStart = process.argv.includes(SOFTWARE_GL);
// ⚠ AN APPIMAGE UPDATE OR THE SOFTWARE-DRAWING RESTART STARTS THIS COPY BEFORE THE OLD ONE HAS QUIT. Quitting on the
// first refusal left the DM with no Evermist, so this copy asks again for 10 s.
let gotLock = app.requestSingleInstanceLock();
const lockReady = gotLock || (process.env.APPIMAGE_SILENT_INSTALL !== 'true' && !softwareGlStart) ? Promise.resolve(gotLock) : new Promise(resolve => {
  const until = Date.now() + 10000;
  const tryAgain = () => {
    gotLock = app.requestSingleInstanceLock();
    if (gotLock || Date.now() > until) {
      console.error('[update] the relaunched copy ' + (gotLock ? 'took the lock' : 'gave up: the old copy still holds the lock after 10 s'));
      resolve(gotLock);
    } else setTimeout(tryAgain, 250);
  };
  setTimeout(tryAgain, 250);
});
lockReady.then(ok => { if (!ok) app.quit(); });
if (stressMode) {
  const id = powerSaveBlocker.start('prevent-display-sleep');
  console.log('[stress] powerSaveBlocker started id=' + id + ' interval=' + stressMs + 'ms');
}

// ⚠ Never redirect userData beside the .exe again: it orphans a library on upgrade.

// ⚠ Keeps Chromium from removing the video track on a muted looping video its compositor deems
// occluded. Without it readyState drops after ~30 s and the video freezes cyclically.
app.commandLine.appendSwitch('disable-features', 'BackgroundVideoTrackOptimization');

// Every push to a renderer goes through this. A window can close mid-save, and `send` on a gone
// webContents throws - inside a stream handler that throw takes the main process with it.
function sendTo(target, channel, payload) {
  const wc = target && target.webContents ? target.webContents : target;
  if (!wc || wc.isDestroyed()) return;
  try { wc.send(channel, payload); } catch (_) {}
}

// Window/taskbar icon for `npm start`. A packaged build uses the icon embedded in the .exe, so a
// missing file here is harmless — fall back to undefined.
// A file or link dropped on a window navigates it, and on the TV that shows the raw, unfogged map.
// Only the app's own pages may load in a DM or Player window.
const APP_PAGES = new Set(['index.html', 'stage.html'].map(f => path.join(__dirname, f).toLowerCase()));
function isAppPage(url) {
  let file = null;
  try { file = url.startsWith('file:') ? require('url').fileURLToPath(url).toLowerCase() : null; } catch (_) { /* not a path */ }
  return !!file && APP_PAGES.has(file);
}
function keepOnAppPages(wc) {
  wc.on('will-navigate', (ev, url) => { if (!isAppPage(url)) ev.preventDefault(); });
}

const devIcon = path.join(__dirname, 'build', 'icon.png');
const windowIcon = fs.existsSync(devIcon) ? devIcon : undefined;

function createSplashWindow() {
  const splash = new BrowserWindow({
    width: 440,
    height: 320,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    center: !offscreen,
    skipTaskbar: true,
    alwaysOnTop: !offscreen,
    show: false,
    icon: windowIcon,
    ...OFFSCREEN_AT,
  });
  splash.setMenu(null);
  splash.loadFile('splash.html');
  splash.once('ready-to-show', () => reveal(splash));
  return splash;
}

// ⚠ THE DM WINDOW'S CLOSE WAITS FOR ITS LAST SAVE. beforeunload only starts the write, and the page is gone
// before it lands. The cap closes it anyway, so a store that never answers cannot hold a close or a quit.
// A renderer's own window.close() never reaches 'close'; its beforeunload is the fallback.
const CLOSE_SAVE_CAP_MS = 5000;
let quitAsked = false;
app.on('before-quit', () => { quitAsked = true; });
function holdCloseForSave(win) {
  let asked = false, flushed = false;
  win.on('close', e => {
    if (flushed || win.webContents.isLoading() || win.webContents.isCrashed()) return;
    e.preventDefault();
    if (asked) return;
    asked = true;
    const done = (event) => {
      if (flushed || (event && event.sender !== win.webContents)) return;
      flushed = true;
      ipcMain.removeListener('close-flushed', done);
      clearTimeout(cap);
      if (win.isDestroyed()) return;
      // A held quit (Cmd+Q, the unseen app's idle quit, an update) was cancelled by preventDefault, so it is asked again.
      if (quitAsked) app.quit(); else win.close();
    };
    ipcMain.on('close-flushed', done);
    const cap = setTimeout(done, CLOSE_SAVE_CAP_MS);
    sendTo(win, 'close-flush');
  });
}

// The DM window's start-up steps passed on to the splash's bar (splash.html). Returns the sender, for the hand-off's
// 'done'. The splash has no preload, so the step arrives as a call into its page.
function relaySplashProgress(win, splash) {
  const toSplash = (msg) => {
    if (splash && !splash.isDestroyed()) splash.webContents.executeJavaScript('splashProgress(' + JSON.stringify(msg) + ')').catch(() => {});
  };
  const wc = win.webContents;
  const onProgress = (event, msg) => {
    if (event.sender !== wc || !msg || typeof msg.step !== 'string') return;
    toSplash({ step: msg.step, ...(typeof msg.line === 'string' ? { line: msg.line.slice(0, 200) } : {}) });
  };
  ipcMain.on('boot-progress', onProgress);
  win.once('closed', () => ipcMain.removeListener('boot-progress', onProgress));
  return toSplash;
}

// No WebGL (renderer.js): the first time, the app starts again with SwiftShader allowed. With it and still none, the
// hand-off stops for good, the splash grows and says why, and closing it quits. The window stays hidden, and is
// destroyed rather than closed: its dead page never answers the close's save wait.
function splashOnBootFailed(win, splash, stopHandOff) {
  const wc = win.webContents;
  const onBootFailed = (event, msg) => {
    if (event.sender !== wc || !msg) return;
    if (!softwareGlStart) {
      const args = process.argv.slice(1).concat(SOFTWARE_GL);
      // ⚠ AN APPIMAGE RUNS FROM A MOUNT THAT GOES WITH THIS PROCESS, and Electron's relauncher runs from it too and dies
      // with it. So the AppImage file is started here, and the new copy waits for the lock (softwareGlStart).
      if (process.env.APPIMAGE) require('child_process').spawn(process.env.APPIMAGE, args, { detached: true, stdio: 'ignore' }).unref();
      else app.relaunch({ args });
      app.exit(0);
      return;
    }
    if (!splash || splash.isDestroyed()) return;
    ipcMain.removeListener('boot-failed', onBootFailed);
    stopHandOff();
    const text = (v) => String(v || '').slice(0, 300);
    splash.setSize(440, 420);
    if (!offscreen) splash.center();
    const m = { title: text(msg.title), text: text(msg.text), button: text(msg.button) };
    splash.webContents.executeJavaScript('splashError(' + JSON.stringify(m) + ')').catch(() => {});
    // With nothing able to draw, 'ready-to-show' never fires, so the splash is shown here.
    if (!splash.isVisible()) reveal(splash);
    splash.on('page-title-updated', (e, title) => { if (title === 'close') splash.close(); });
    splash.once('closed', () => { if (!win.isDestroyed()) win.destroy(); app.quit(); });
  };
  ipcMain.on('boot-failed', onBootFailed);
  win.once('closed', () => ipcMain.removeListener('boot-failed', onBootFailed));
}

function createDMWindow() {
  const splash = inBackground ? null : createSplashWindow();
  const splashShownAt = Date.now();

  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Evermist',
    icon: windowIcon,
    show: false,
    ...OFFSCREEN_AT,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  win.setMenu(null);
  keepOnAppPages(win.webContents);
  const q = {};
  if (stressMode) {
    q.stress = '1';
    if (stressMs !== 900000) q.stressMs = String(stressMs);
    if (stressNoReveals) q.noReveals = '1';
  }
  if (memProbeMode) {
    q.memprobe = '1';
    if (memProbeNoFlush) q.memprobeNoFlush = '1';
    if (memProbeNoSave)  q.memprobeNoSave  = '1';
    if (memProbeSmall)   q.memprobeSmall   = '1';
  }
  if (inBackground) q.background = '1';
  if (Object.keys(q).length) win.loadFile('index.html', { query: q });
  else win.loadFile('index.html');
  dmWin = win;
  // A Mac keeps running with no window, and a Claude call sent to this one would wait out its timer.
  win.once('closed', () => { if (dmWin === win) { dmWin = null; ipcMcp.notReady(); } });
  holdCloseForSave(win);
  // visibilitychange does not fire on Windows OS-minimize, so signal the renderer
  // here instead — lets it pause the PixiJS ticker / flush the texture pool while hidden.
  win.on('minimize', () => sendTo(win, 'window-visibility', { visible: false }));
  win.on('restore',  () => sendTo(win, 'window-visibility', { visible: true  }));
  // Moving this window to another screen fires no screen event, and Show on TV picks the TV as
  // every screen but the one holding this window, so it is told once the window settles.
  let movedTimer = null;
  const tellMoved = () => { clearTimeout(movedTimer); movedTimer = setTimeout(() => sendTo(win, 'displays-changed', { kind: 'moved' }), 300); };
  win.on('move', tellMoved);
  win.on('resize', tellMoved);
  // Hand off from splash to app once the renderer has painted AND finished its start-up work, so
  // the window answers the moment it shows. A minimum keeps it from flashing, and a cap keeps a slow
  // init from leaving the splash up.
  const MIN_SPLASH_MS = 1000;
  const FILL_MS = 200;   // the splash's bar reaching its end once told the start is done
  const toSplash = relaySplashProgress(win, splash);
  let handedOff = false;
  const handOff = () => {
    if (handedOff || !splash) return;
    handedOff = true;
    toSplash({ step: 'done' });
    const wait = Math.max(FILL_MS, MIN_SPLASH_MS - (Date.now() - splashShownAt));
    setTimeout(() => {
      if (!splash.isDestroyed()) splash.destroy();
      if (win.isDestroyed()) return;   // closed during the wait, or during the 6s cap below
      reveal(win);
      // The splash is alwaysOnTop and owns the OS focus until it is destroyed, so show() alone
      // leaves the app visible but not focused. Claim focus once nothing competes for it.
      if (!offscreen) win.focus();

    }, wait);
  };
  let painted = false, idle = false;
  const wc = win.webContents;   // read after the window is destroyed, win.webContents throws
  const onBootIdle = (event) => {
    if (event.sender !== wc) return;
    ipcMain.removeListener('boot-idle', onBootIdle);
    idle = true;
    if (painted) handOff();
  };
  ipcMain.on('boot-idle', onBootIdle);
  win.once('closed', () => ipcMain.removeListener('boot-idle', onBootIdle));
  win.once('ready-to-show', () => { painted = true; if (idle) handOff(); });
  const handOffCap = setTimeout(handOff, 6000); // safety cap
  splashOnBootFailed(win, splash, () => { handedOff = true; clearTimeout(handOffCap); });

  // Allow window.open() in the renderer to create the player BrowserWindow, and nothing else: a new window gets the preload.
  // ⚠ EVERY Player window is created HIDDEN until the DM presses the button: one is pre-warmed at
  // startup, and showing that would put an empty window on the TV all session.
  win.webContents.setWindowOpenHandler(({ url }) => (!isAppPage(url) ? { action: 'deny' } : {
    action: 'allow',
    overrideBrowserWindowOptions: {
      width: 1200,
      height: 800,
      show: false,
      ...OFFSCREEN_AT,
      title: 'Evermist — Player View',
      // --fog-base in base.css: Chromium paints it between two documents, and this window navigates.
      backgroundColor: '#1a1a2e',
      icon: windowIcon,
      menuBarVisible: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
        preload: path.join(__dirname, 'preload.js'),
      },
    },
  }));

  // Remove the native menu bar from the player window; menuBarVisible: false
  // alone doesn't fully strip it on all platforms. Also track it for display pushes.
  win.webContents.on('did-create-window', (childWin, details) => {
    childWin.setMenu(null);
    keepOnAppPages(childWin.webContents);
    childWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    // ⚠ ONE HANDLE PER WINDOW NAME. The DM can have a Player window and a warm one at once, and
    // a single handle overwritten on each creation left the first never shown and never told the
    // TV's resolution. The name is the renderer's own (playerWindowName in viewport.js).
    const key = (details && details.frameName) || 'evermist-player';
    playerWins.set(key, childWin);
    // ⚠ `show: false` alone does not hold a window.open() child back — Electron shows it anyway.
    childWin.hide();
    childWin.once('closed', () => {
      if (playerWins.get(key) === childWin) playerWins.delete(key);
      clearTimeout(_playerMovedTimer);
    });
    childWin.on('minimize', () => sendTo(childWin, 'window-visibility', { visible: false }));
    childWin.on('restore',  () => sendTo(childWin, 'window-visibility', { visible: true  }));
    // NATIVE window fullscreen, so the renderer sees no fullscreenchange and the state lives only
    // here. Report it, or the DM's fullscreen button cannot show whether it is on.
    // ⚠ TAKE THE STATE FROM THE EVENT, NEVER FROM isFullScreen() INSIDE THE HANDLER: on Windows
    // the flag still holds the OLD value while the event runs, so every change reports backwards.
    const sendFullScreenState = (fullScreen) => sendTo(childWin, 'fullscreen-state', { fullScreen });
    childWin.on('enter-full-screen', () => sendFullScreenState(true));
    childWin.on('leave-full-screen', () => sendFullScreenState(false));
    // Push once the renderer is ready to receive IPC messages. Reading the flag IS correct
    // here: no transition is in flight, so it holds the settled value.
    // ⚠ EVERY LOAD, NOT THE FIRST. Two-map mode navigates this same window between the single
    // Player and the shell, and each new document needs the TV's size and the fullscreen state.
    childWin.webContents.on('did-finish-load', () => {
      pushPlayerDisplay(key);
      sendFullScreenState(childWin.isFullScreen());
    });
    // Re-push when the Player window is moved (debounced — fires after drag settles).
    childWin.on('move', () => {
      clearTimeout(_playerMovedTimer);
      _playerMovedTimer = setTimeout(() => pushPlayerDisplay(key), 300);
    });
  });
}

// ─── Display detection ────────────────────────────────────────────────────────
let dmWin     = null;
const playerWins = new Map();   // window name -> BrowserWindow; one per column in two-column mode
let _playerMovedTimer = null;

function showPlayerWindow(key) {
  const win = playerWins.get(key || 'evermist-player');
  if (win && !win.isDestroyed() && !win.isVisible()) reveal(win);
}

function getDisplayForWindow(win) {
  if (!win || win.isDestroyed()) return null;
  const bounds = win.getBounds();
  const center = { x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) };
  return screen.getDisplayNearestPoint(center);
}

// Both renderers need the TV's resolution: the DM sizes maps against it.
// ⚠ The push carries the window's NAME: with two columns the DM process receives both.
function pushPlayerDisplay(key) {
  const name = key || 'evermist-player';
  const playerWin = playerWins.get(name);
  if (!playerWin || playerWin.isDestroyed()) return;
  if (playerWin.isMinimized()) return;
  const display = getDisplayForWindow(playerWin);
  if (!display) return;
  const payload = { ...display, playerName: name };
  sendTo(playerWin, 'display-info', payload);
  sendTo(dmWin, 'display-info', payload);
}

// Native fullscreen, so it has no user-gesture requirement and sidesteps Chromium's activation
// check, which blocks a renderer's own requestFullscreen() on a window that is not focused.
ipcMain.on('toggle-fullscreen', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.setFullScreen(!win.isFullScreen());
});

ipcMain.on('player-reveal', (_event, key) => showPlayerWindow(key));

// The DM opened Evermist. One a Claude call left running unseen reloads as a normal start, so its
// last map opens and the Player warms, and the page Claude was talking to is the one shown.
function bringToFront() {
  unseenForCall = false;
  if (!dmWin || dmWin.isDestroyed()) { inBackground = false; createDMWindow(); return; }
  if (inBackground) {
    inBackground = false;
    ipcMcp.notReady();
    dmWin.webContents.once('did-finish-load', () => { reveal(dmWin); if (!offscreen) dmWin.focus(); });
    dmWin.loadFile('index.html');
    return;
  }
  if (dmWin.isMinimized()) dmWin.restore();
  reveal(dmWin);
  if (!offscreen) dmWin.focus();
}

// A Mac runs on with its window closed, and the shim starts only a closed app: a Claude call there opens the window
// unseen, and Claude's quiet closes it again, leaving the app as the DM left it.
let unseenForCall = false;
function openUnseenForCall() {
  if (quitAsked || (dmWin && !dmWin.isDestroyed())) return;
  inBackground = true;
  unseenForCall = true;
  createDMWindow();
}

// ⚠ ONE APP PER LIBRARY. Two would both write the same scenes, and a second launch is either the DM
// opening the app Claude started or Claude's own call, which needs no window.
// A copy the updater relaunched asks for the lock while this one quits: it must not open a window here.
app.on('second-instance', (_event, argv) => { if (!quitAsked && !argv.includes('--background')) bringToFront(); });

let mapsDir;

function isSafeId(id) { return typeof id === 'string' && /^[0-9a-zA-Z_-]+$/.test(id); }

// Each subject's IPC lives in electron/. Requiring one registers its handlers; register() hands
// it the paths and helpers it needs, once the app is ready and they exist.
const ipcMcp = require('./electron/mcpBridge.js');
const IPC = [
  require('./electron/videoFiles.js'),
  require('./electron/music.js'),
  require('./electron/floorPlan.js'),
  require('./electron/mapFiles.js'),
  require('./electron/diagLog.js'),
  require('./electron/updates.js'),
  require('./electron/pdfText.js'),
  require('./electron/backupZip.js'),
  require('./electron/statBlockFetch.js'),
  require('./electron/sounds.js'),
  require('./electron/displays.js'),
  require('./electron/screenLog.js'),
  require('./electron/syncConfig.js'),
  require('./electron/syncRemote.js'),
  require('./electron/tvSize.js'),
  require('./electron/exampleMap.js'),
  ipcMcp,
];
const [, ipcMusic, , , ipcDiagLog, ipcUpdates] = IPC;   // the three with a call of their own

// The About box's version line. Reads package.json via Electron, so a version bump can
// never leave a stale number hardcoded in the renderer.
ipcMain.handle('app-version', () => app.getVersion());

// --- Memory probe: per-process working set (src/dev/memProbe.js, ?memprobe=1) ---
//
// getAppMetrics() is the only reading that covers what costs memory here: performance.memory
// reports the JS heap alone, and canvas backing stores, GPU textures and the video decoder are all
// native memory outside it. workingSetSize is also what Task Manager shows.
ipcMain.handle('mem-metrics', () => {
  try {
    return app.getAppMetrics().map(m => ({
      pid:  m.pid,
      type: m.type,
      name: m.name || '',
      // Kilobytes, as Electron reports them. The renderer converts.
      workingSetKB: m.memory ? m.memory.workingSetSize : 0,
      peakWorkingSetKB: m.memory ? (m.memory.peakWorkingSetSize || 0) : 0,
      cpuPercent: m.cpu ? m.cpu.percentCPUUsage : 0,
    }));
  } catch (_) { return []; }
});

const IDLE_QUIT_MS = 15 * 60 * 1000;

app.whenReady().then(async () => {
  if (!(await lockReady)) return;
  const userData = app.getPath('userData');
  mapsDir = path.join(userData, 'maps');
  const musicDir = path.join(userData, 'music');
  const logsDir  = path.join(userData, 'logs');
  for (const dir of [mapsDir, musicDir, logsDir]) fs.mkdirSync(dir, { recursive: true });

  // ⚠ AFTER THE FOLDERS EXIST AND BEFORE ANY WINDOW OPENS. A handler registered on require
  // reads its path from here, so one that fires before this line has nowhere to write.
  const ctx = {
    mapsDir, musicDir, logsDir, userData, sendTo, isSafeId, offscreen,
    getDmWin: () => dmWin,
    getPlayerWin: (key) => playerWins.get(key || 'evermist-player'),
    openUnseen: openUnseenForCall,
  };
  for (const mod of IPC) mod.register(ctx);

  ipcDiagLog._rotateDiagLogs();
  ipcMusic.ensureYtdlp();

  // Re-push display info when the user moves/resizes the Player window or the
  // OS display configuration changes (resolution, scale factor, plugged-in TV).
  const onDisplayChange = () => pushPlayerDisplay();
  // The DM window also hears the list change: Show on TV waits on a screen appearing and
  // notes one going, and 1 inch reads a live TV's size and scale from the list.
  const tellDm = (kind) => () => { onDisplayChange(); sendTo(dmWin, 'displays-changed', { kind }); };
  screen.on('display-added',   tellDm('added'));
  screen.on('display-removed', tellDm('removed'));
  screen.on('display-metrics-changed', tellDm('changed'));

  // ⚠ A MAC GETS ELECTRON'S DEFAULT MENU when none is set, and setMenu(null) does not remove it there:
  // Cmd+R would reload the DM window and Cmd+W close the TV mid-game. Edit stays for copy and paste.
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' },
      { role: 'window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }] }]));
  }

  createDMWindow();
  ipcUpdates.initAutoUpdate();
  // Unseen, the app leaves once Claude has been quiet a while. Shown, it is the DM's to close.
  const lastActive = () => Math.max(ipcMcp.lastCallAt(), ipcMusic.musicActiveAt());
  setInterval(() => {
    if (!inBackground || Date.now() - lastActive() <= IDLE_QUIT_MS) return;
    if (!unseenForCall) app.quit();
    else if (dmWin && !dmWin.isDestroyed()) dmWin.close();
  }, 60000);

  app.on('activate', bringToFront);
}).catch(err => {
  // Nothing has a window yet, so a failure here is otherwise a process that exits in silence.
  dialog.showErrorBox('Evermist could not start',
    'The app could not prepare its data folder: ' + ((err && err.message) || err));
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
