'use strict';

// run.js — the rig: launch the REAL app, attach to both its windows over the DevTools protocol,
// run scenarios against them, print one verdict.
//
//   npm run rig                        the blockers set (what CI gates a release on)
//   npm run rig -- blockers            launch, prep, example-map, table-session, keeps-work, in that order
//   npm run rig -- launch              one scenario by name
//   npm run rig -- --exe "dist/Evermist.exe"          drive a built installer instead
//   npm run rig -- --shot "#world-map" --shot-setup "worldMapShow()"
//   npm run rig -- --dm-size 1280x800 --player-size 1920x1080   run at a size other than the default
//   npm run rig -- blockers --low-priority           below-normal priority (Windows; a Linux desktop is always confined, host.js)
//
// EVERY RUN USES THE SAME GEOMETRY, here and in CI — see RUNNER_DM below. The two size flags
// override it; nothing else varies between machines.
//
// When to run it, when not to, how to write a scenario, and the traps: the `rig` skill.
// What it is and how the pieces fit: docs/ARCHITECTURE.md.
//
// ONE APP INSTANCE PER SCENARIO, on its own throwaway profile. Scenarios import maps, switch
// scenes (which autosaves the outgoing one) and restore backups, so sharing an instance would
// make each file's result depend on which ones ran before it.
//
// ⚠ NEVER LEAVE THE APP RUNNING. An orphaned Electron with a window on screen and no output was
// a real failure mode of the seed, so the watchdog, the exit hooks and the catch-all below all
// route through one kill.

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const cdp = require('./cdp');
const { fakeVerdict } = require('./fakeInput');
const look = require('./look');
const { user } = require('./user');
const host = require('./host');
const { scenarioVerdict } = require('./rerun');

const ROOT = path.join(__dirname, '..', '..');

// ⚠ NO RIG OUTPUT INSIDE THE WORKING TREE. Screenshots, generated maps and the isolated profile
// are all regenerable and one of them is a video file, which .gitignore already refuses. Output
// lives under the OS temp dir; the .gitignore entry below is the backstop for a --out that is
// pointed into the repo anyway.
const OUT_DIRNAME = '.rig';
const TEMP_ROOT = path.join(os.tmpdir(), 'evermist-rig');

// ⚠ A WATCHDOG AGAINST A HANG, NOT A BUDGET, so it scales with how much was asked for. A flat
// 900s was ample for the smoke set and four minutes clear of a 19-scenario regression pass — and
// a blocking release gate that refuses a good release on a slow runner day is worse than no gate.
// Per-scenario, one hung boot still trips it in a few minutes rather than half an hour. A Linux
// runner averages about 105s a scenario, so 90s cut a healthy 13-scenario shard off in its last file.
const TIMEOUT_BASE_MS = 180000;
const TIMEOUT_PER_SCENARIO_MS = 150000;

// ⚠ THE LIMIT THAT ACTUALLY FIRES, and the reason the one above is now only a backstop. The
// run-wide watchdog kills the process, so a single scenario that hung at file 3 of 29 spent the
// whole budget and the other 26 went unread — the same fault the per-scenario try/catch already
// fixed for a scenario that THROWS. One that hangs never throws, so it slipped past.
//
// Generous on purpose: too tight a limit manufactures exactly the random gate failure it exists to
// prevent. table-session is one long walk through a whole evening, so the limit is far above what it
// takes and still trips a hung scenario in minutes.
const SCENARIO_TIMEOUT_MS = 900000;

// ⚠ A FAILED SCENARIO RUNS AGAIN, ONCE, in a fresh app on a fresh profile, so the verdict can say flaky or failed
// twice. Only a first attempt whose app never started may pass on the rerun; any other pass on the rerun is a FLAKE
// and fails the run (`rerun.js`), since an intermittent race in the app looks exactly like one.
// Capped per run, so an app that is simply broken doubles nothing past the third scenario.
const MAX_RERUNS = 3;

// Consecutive boots that fail before the run gives up. One is a scenario's own problem; three in
// a row is the machine, and the remaining boot timeouts would only spend the budget saying so.
const MAX_BOOT_FAILURES = 3;

// initControlPanel is the LAST thing the init chain runs (called from toolbar.js), and
// _cpGridPicker is the last thing it assigns — so this is the app saying it is fully up. Polled,
// never slept through: boot takes about ten seconds here and a fixed wait is either a lie or a
// waste.
const DM_READY = 'typeof _cpGridPicker !== "undefined" && !!_cpGridPicker';
const PLAYER_READY = 'typeof isPlayer !== "undefined" && isPlayer && !!pixiApp';

// ─── The one geometry every run uses ─────────────────────────────────────────
//
// ⚠ EVERY RUN IS THE RUNNER'S LAYOUT, HERE AND IN CI, DIGIT FOR DIGIT. A GitHub Actions runner
// has a 1024x768 virtual display, which puts the DM window at 1008x681. The default used to be
// "whatever the machine gives", on the theory that scenarios would hold at any size. They did
// not: three separate geometry checks passed here and took a release gate down there, each
// costing a twenty-minute run to find.
//
// Pinning makes a size-dependent check invisible instead of noisy, so ONE scenario pays for the
// property the floating default was supposed to buy: a size-dependent behaviour is a unit test
// or a `--dm-size` probe, not a blocker.
//
// The device scale factor is pinned with them. It used to apply only when a size flag was
// passed, so a DM's Windows display scaling was live in every local run and absent in CI.
//
// ⚠ display.js READS ELECTRON'S OWN screen MODULE, IN THE MAIN PROCESS. Nothing in the DevTools
// protocol reaches that, so the second-display path stays `rig.byEye`.
const RUNNER_DM = { w: 1008, h: 681 };
const RUNNER_SCREEN = { w: 1024, h: 768 };

// ⚠ THE THROWAWAY PROFILE SITS UNDER A CYRILLIC FOLDER NAME, in every run. The DM's library is
// Russian, so the database, the music folder and the saved video files must all work through a
// path with no Latin letters in it.
const PROFILE_DIR = 'профиль';

// ─── Arguments ───────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const a = { scenarios: [], exe: null, out: null, shot: null, shotSetup: '', visible: false,
              lowPriority: false, screens: 1, appFlags: [],
              dmSize: RUNNER_DM, playerSize: RUNNER_SCREEN, screenSize: RUNNER_SCREEN };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--exe') a.exe = argv[++i];
    else if (t === '--out') a.out = argv[++i];
    else if (t === '--shot') a.shot = argv[++i];
    else if (t === '--shot-setup') a.shotSetup = argv[++i] || '';
    else if (t === '--dm-size' || t === '--player-size') {
      const m = /^(\d+)x(\d+)$/.exec(argv[++i] || '');
      if (!m) throw new Error(t + ' wants WIDTHxHEIGHT, e.g. 1024x768');
      const size = { w: +m[1], h: +m[2] };
      if (t === '--dm-size') a.dmSize = size;
      // The Player fills the screen, so its size IS the screen the app reads. Setting the two
      // apart would give the app a display smaller than the window standing on it.
      else { a.playerSize = size; a.screenSize = size; }
    }
    else if (t.startsWith('--screens=')) {
      a.screens = parseInt(t.slice(10), 10);
      if (!(a.screens >= 1 && a.screens <= 4)) throw new Error('--screens wants a count from 1 to 4');
    }
    else if (t === '--budget') {
      a.budgetMin = Number(argv[++i]);
      if (!(a.budgetMin > 0)) throw new Error('--budget wants the first pass\'s minutes, e.g. 8');
    }
    // --memory=<size> is read by host.js's confine; --app-flag=<switch> hands the app a Chromium switch, as a weak
    // machine's would be (--app-flag=--disable-webgl2).
    else if (t.startsWith('--memory=')) a.memory = t.slice(9);
    else if (t.startsWith('--app-flag=')) a.appFlags.push(t.slice(11));
    else if (t === '--visible') a.visible = true;
    else if (t === '--low-priority') a.lowPriority = true;
    else if (t.startsWith('--')) throw new Error('unknown flag ' + t);
    else a.scenarios.push(t);
  }
  return a;
}

// ─── Which scenarios ─────────────────────────────────────────────────────────

const SCEN_DIR = path.join(__dirname, 'scenarios');
const BLOCKERS_DIR = path.join(SCEN_DIR, 'blockers');

// The release blockers, in the order they run: the app starts, every effect builds in time, a map can be prepared, a
// table session works, and the DM's work survives a restart and a backup.
const BLOCKERS = ['launch', 'prep', 'example-map', 'table-session', 'keeps-work'];
const blockerFiles = () => BLOCKERS.map(b => path.join(BLOCKERS_DIR, b + '.js'));

function resolveScenarios(names) {
  if (!names.length) return blockerFiles();
  const out = [];
  for (const n of names) {
    if (n === 'blockers') {
      out.push(...blockerFiles());
      continue;
    }
    const bare = n.replace(/\.js$/, '');
    const hit = [path.join(BLOCKERS_DIR, bare + '.js'), path.join(SCEN_DIR, bare + '.js')]
      .find(p => fs.existsSync(p));
    if (!hit) throw new Error('no scenario named "' + n + '" — looked in scenarios/blockers/ and scenarios/');
    out.push(hit);
  }
  return out;
}

// ─── The output directory, and the guard that keeps it out of git ────────────

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

// The rig's own startup assertion, so the ignore rule cannot silently rot: if someone deletes the
// pattern, or points --out into the repo under a name git would happily track, the run stops here
// rather than committing a screenshot three sessions later.
function assertOutputCannotBeCommitted(outDir) {
  const text = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  if (!/^\.rig\/$/m.test(text)) {
    throw new Error('.gitignore no longer carries the "' + OUT_DIRNAME + '/" line. Rig output is ' +
                    'regenerable and one artefact is a video file — put the line back before running.');
  }
  if (isInside(ROOT, outDir) && path.basename(outDir) !== OUT_DIRNAME) {
    throw new Error('--out points inside the repo at ' + outDir + ', which git would track. ' +
                    'Use a path outside the working tree, or name the directory "' + OUT_DIRNAME + '".');
  }
}

// Every run leaves its own folder under TEMP_ROOT and nothing else deletes them, so the temp dir
// grew by gigabytes a day. Only stamp-named folders go, and only past the age no run can still be
// alive at (the watchdog ends the longest set well inside it), so a parallel run keeps its output.
// A passed attempt's profiles go as soon as it ends, its peers' included: each holds its own copy of
// the app's downloader and every map it imported, so a busy day of runs filled gigabytes of /tmp,
// which is RAM on Linux. A failed attempt keeps them for its logs.
function dropProfiles(scenarioDir, base) {
  const dirs = [scenarioDir];
  try {
    for (const e of fs.readdirSync(scenarioDir, { withFileTypes: true })) {
      if (e.isDirectory() && e.name.startsWith('peer-')) dirs.push(path.join(scenarioDir, e.name));
    }
  } catch (_) { return; }
  for (const d of dirs) {
    try { fs.rmSync(path.join(d, base), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (_) {}
  }
}

const RUN_DIR_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/;
const KEEP_NEWEST_RUNS = 10;
const PRUNE_AFTER_MS = 6 * 60 * 60 * 1000;

function pruneOldRuns(now) {
  let names;
  try { names = fs.readdirSync(TEMP_ROOT); } catch (_) { return; }
  const runs = [];
  for (const name of names) {
    const m = RUN_DIR_RE.exec(name);
    if (m) runs.push({ name, at: Date.parse(m[1] + 'T' + m[2] + ':' + m[3] + ':' + m[4] + '.' + m[5] + 'Z') });
  }
  runs.sort((a, b) => b.at - a.at);
  for (const run of runs.slice(KEEP_NEWEST_RUNS)) {
    if (now - run.at < PRUNE_AFTER_MS) continue;
    try { fs.rmSync(path.join(TEMP_ROOT, run.name), { recursive: true, force: true }); } catch (_) {}
  }
}

// ─── Launching the app ───────────────────────────────────────────────────────

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

// Every live child, so one kill can reach all of them however the run ends.
const live = new Set();

function killApp(proc) {
  if (!proc || !live.has(proc)) return;
  live.delete(proc);
  if (process.platform === 'win32') {
    // ⚠ BOUNDED. A taskkill that hangs blocks the event loop, and every rig timer with it.
    spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore', timeout: 15000 });
  } else {
    try { process.kill(-proc.pid, 'SIGKILL'); } catch (_) {}
    try { proc.kill('SIGKILL'); } catch (_) {}
  }
}

// A boot that failed says what was running, so a CI-only failure is read off the log, not guessed.
function bootDiagnosis(proc, port, spawnedAt, tail) {
  const lines = ['', '  boot diagnosis: pid ' + proc.pid + (proc.exitCode == null ? ' still running' : ' exited ' + proc.exitCode) +
    ' after ' + Math.round((Date.now() - spawnedAt) / 1000) + 's, port ' + port + ', ' + live.size + ' live app(s) in this rig'];
  if (process.platform === 'win32') {
    try {
      const out = spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'utf8', timeout: 15000 }).stdout || '';
      const apps = out.split(/\r?\n/).filter(l => /^"(?:Evermist|electron)\.exe"/i.test(l));
      lines.push('  app processes on the machine: ' + apps.length);
      const net = spawnSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8', timeout: 15000 }).stdout || '';
      const onPort = net.split(/\r?\n/).filter(l => l.includes(':' + port + ' ')).map(l => l.trim().replace(/\s+/g, ' '));
      lines.push('  port ' + port + ': ' + (onPort.join(' | ') || 'nothing listening'));
    } catch (_) {}
  }
  lines.push('  app output tail: ' + (tail.trim().replace(/\s*\n\s*/g, ' / ') || '(none)'));
  return lines.join('\n');
}

function killAll() { for (const p of Array.from(live)) killApp(p); }

// ⚠ A RESTART HAS TO QUIT THE APP THE WAY THE DM DOES, not kill it. `taskkill /F` takes the
// process down before Chromium flushes localStorage, so the app comes back having forgotten
// which scene was open - which reads as the app losing it, when the rig threw it away.
// Closing the DM window is the real path: main.js quits on `window-all-closed`.
// Bounded, with the hard kill as the fallback, because a run must never leave an app running.
// `os` asks from outside instead, as the DM's close button or Cmd+Q does: SIGTERM is Electron's app.quit(), and a
// taskkill without /F is the close button. ⚠ A page's own window.close() never reaches main's 'close' handler, so
// only `os` drives the path that holds the close for the last save. Resolves to the milliseconds the exit took.
async function quitApp(inst, ms = 15000, how = 'page') {
  if (!inst || !inst.proc) return null;
  const askedAt = Date.now();
  if (how === 'os' && process.platform === 'win32') spawnSync('taskkill', ['/pid', String(inst.proc.pid)], { stdio: 'ignore', timeout: 15000 });
  else if (how === 'os') { try { process.kill(inst.proc.pid, 'SIGTERM'); } catch (_) {} }
  else { try { await inst.dm.evaluate('window.close(); 0'); } catch (_) {} }
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (inst.proc.exitCode !== null || inst.proc.signalCode !== null) {
      live.delete(inst.proc);
      return Date.now() - askedAt;
    }
    await cdp.sleep(120);
  }
  killApp(inst.proc);
  return null;
}

// ─── Getting the run off the screen ──────────────────────────────────────────
// `--offscreen` makes the app open every window at -9000,-9000 and never take focus (main.js).
// offscreen.ps1 is the backstop for anything the app does not place itself, such as a native
// dialog: it parks every window this run opens, without activating any of them.
//
// ⚠ ONE PARKER FOR THE WHOLE RUN, STARTED BEFORE THE FIRST APP, AND AWAITED. PowerShell needs
// ~1s to start and compile the parker's C#. A parker started per app spends that second watching
// a window that is already on screen holding focus, so a regression showed one window and stole
// focus once PER SCENARIO. The parker signals through a ready file and startParker waits for it.
//
// ⚠ IT MATCHES ON THIS RUN'S OUTPUT DIRECTORY, which is on every app's --user-data-dir, so it
// can only ever move this run's windows. Matching on the process name would park the DM's real
// Evermist off their own screen mid-session.
//
// ⚠ THIS DEPENDS ON KEEP_PAINTING BELOW. A parked window is the strongest case of "nobody can
// see this", and without those switches Chromium would stop painting it and every measurement
// would read zero. Do not remove one without the other.
//
// Windows only, and best-effort by design: if PowerShell is missing or refuses, the run still
// works, it is just visible. `--visible` turns it off for when someone wants to watch.
const OFFSCREEN_PS1 = path.join(__dirname, 'offscreen.ps1');
const PARKER_READY_MS = 5000;

// Every window of this run that showed on a screen or took focus, one line each, written by the parker.
const offenceLog = outDir => path.join(outDir, '.window-offences.log');
let offencesRead = 0;
function newOffences(outDir) {
  let text = '';
  try { text = fs.readFileSync(offenceLog(outDir), 'utf8'); } catch (_) { return []; }
  const fresh = text.slice(offencesRead);
  offencesRead = text.length;
  return fresh.split('\n').map(l => l.trim()).filter(Boolean);
}

async function startParker(args, outDir, budgetMs) {
  if (args.visible || process.platform !== 'win32') return null;
  const readyFile = path.join(outDir, '.parker-ready');
  let ps;
  try {
    ps = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass',
      '-File', OFFSCREEN_PS1, outDir, String(Math.ceil(budgetMs / 1000)), readyFile, offenceLog(outDir)],
      { stdio: 'ignore', windowsHide: true });
    ps.on('error', () => {});
  } catch (_) { return null; }

  // Bounded: a parker that never reports ready leaves the run visible, which is worth far less
  // than a run that refuses to start.
  const deadline = Date.now() + PARKER_READY_MS;
  while (Date.now() < deadline) {
    if (fs.existsSync(readyFile)) return ps;
    if (ps.exitCode !== null) return null;
    await new Promise(r => setTimeout(r, 50));
  }
  return ps;
}

// ─── Getting the run off a Linux desktop ─────────────────────────────────────
// Wayland lets no app place its own window, so `--offscreen` does nothing on a Linux desktop and
// there is no parker. The run gets a screen of its own instead: a virtual KWin that draws to no
// monitor, and every app of the run opens on it.
//
// ⚠ ONLY WHEN A DESKTOP IS THERE. CI and cloud sessions already run under xvfb-run, which sets
// DISPLAY and no session type, and nobody watches that screen.
//
// ⚠ NO KWIN, NO RUN. Falling back to the real screen is the one thing this must never do.
//
// The socket's folder is short on purpose: a Wayland socket path is capped at 108 bytes. KWin
// exits on its own once the run's budget has passed, so a killed rig cannot leave it behind.
const HIDDEN_DISPLAY_READY_MS = 15000;
let hiddenDisplay = null;

async function startHiddenDisplay(args, budgetMs) {
  if (args.visible || !host.onLinuxDesktop()) return null;
  if (spawnSync('which', ['kwin_wayland']).status !== 0) {
    throw new Error('this Linux desktop has no kwin_wayland, so the rig has no hidden screen to ' +
      'open the app on, and it stops rather than put every window on yours.');
  }
  const runtimeDir = fs.mkdtempSync('/tmp/evm-');
  const env = Object.assign({}, process.env, { XDG_RUNTIME_DIR: runtimeDir });
  delete env.WAYLAND_DISPLAY;
  delete env.DISPLAY;
  const kwin = spawn('kwin_wayland', ['--virtual', '--no-lockscreen', '--no-global-shortcuts',
    '--socket', 'w', '--width', '1024', '--height', '768', '--output-count', String(args.screens),
    '--exit-with-session', 'sleep ' + Math.ceil(budgetMs / 1000)], { env, stdio: 'ignore' });
  kwin.on('error', () => {});
  process.once('exit', () => {
    try { kwin.kill('SIGKILL'); } catch (_) {}
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch (_) {}
  });

  const socket = path.join(runtimeDir, 'w');
  const deadline = Date.now() + HIDDEN_DISPLAY_READY_MS;
  while (Date.now() < deadline) {
    if (fs.existsSync(socket)) return socket;
    if (kwin.exitCode !== null) break;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('the hidden KWin screen never came up, so the run stopped before any window opened');
}

// ⚠ NO GOOGLE CLIENT FROM THE SHELL. A dev run reads GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, so an app the
// rig starts gets a client only from the build or from `extra`, the scenario's own; a null there removes a variable.
function appEnv(extra) {
  const env = Object.assign({}, process.env);
  delete env.GOOGLE_CLIENT_ID;
  delete env.GOOGLE_CLIENT_SECRET;
  if (hiddenDisplay) { env.WAYLAND_DISPLAY = hiddenDisplay; delete env.DISPLAY; }
  for (const [k, v] of Object.entries(extra || {})) { if (v === null) delete env[k]; else env[k] = v; }
  return env;
}

// ─── Keeping both windows painting while they are not in front ───────────────
// Windows tells Chromium when a window is covered, and Chromium then stops painting it. That is
// correct for a real app and wrong for a test: the rig reads pixels, so a covered window makes
// every measurement read zero and the run fails with nothing wrong. It is also what makes a run
// unusable while anyone works on the machine, because any other window in front stops the app.
//
// These are CHROMIUM switches passed at launch, not app changes: nothing in src/ knows about
// them and the shipped .exe never sees them. What they cost is that the rig no longer exercises
// the app's own occluded and backgrounded behaviour — which no scenario asserts, and which the
// DM's real setup (two windows, one per screen, both visible) does not enter either.
// PROVEN, not assumed. With these three removed and the windows held at the back of the z-order,
// the Player fails with exactly the long-standing "never became visible" error and its exact
// diagnostic — outer 1200x800, inner 2560x1440, focus true. With them, the same run passes.
// That was the cause all along: something else in front of the window, most often a person
// working on the machine while a run is going.
const KEEP_PAINTING = [
  '--disable-features=CalculateNativeWinOcclusion',  // stop Windows reporting the window covered
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
];

// ⚠ A RUN NEVER MAKES A SOUND, and that is not negotiable - the same rule as never putting a
// window on the DM's screen. A run happens while they are working, and an hour-long ambient
// track at full volume out of nowhere is worse than a window appearing.
// `--mute-audio` silences the whole renderer's output at the Chromium level, so it covers every
// scenario including ones nobody has written yet. It does NOT touch `HTMLMediaElement.volume`,
// so a fade or a crossfade is still fully measurable.
const STAY_SILENT = ['--mute-audio'];

// Every run starts in English whatever the runner's own language, because the app follows the
// computer's language when nothing is stored and the scenarios read English text.
// A scenario that wants Russian stores it itself (`lib.inRussian`). Chromium ignores --lang on macOS.
const PIN_LANGUAGE = ['--lang=en-US'];

// A Linux runner has no GPU, and the app's no-WebGL restart with SwiftShader (main.js) is a new process the rig cannot
// follow, so a Linux run starts with the switch. On a desktop the GPU still wins: the switch only allows the fallback.
const SOFTWARE_GL = process.platform === 'linux' ? ['--enable-unsafe-swiftshader'] : [];

// ⚠ A sync scenario's safeStorage would ask the desktop's KWallet, whose access prompt opens on the DM's own screen.
// The basic store keeps every run away from it; sync then keeps the sign-in in memory and reads the rig's plain
// token file (syncAuth.js).
const NO_KEYRING = process.platform === 'linux' ? ['--password-store=basic'] : [];

// ⚠ THIS IS WHAT MAKES THE SANDBOXED-RENDERER FILTER SAFE (cdp.js NOISE). That filter swallows
// two messages that Electron logs when a renderer's bootstrap is cut short, because the splash
// window produces them on roughly one boot in thirty and they cost a full re-run. A REAL preload
// failure logs the same words, and the app degrades quietly when it happens: every electronAPI
// call is behind a truthiness guard, so the DM still boots, still reaches DM_READY, and still
// answers every check that needs no disk. The run would go green with no IPC at all.
//
// So the preload is checked directly on every boot, not inferred from the absence of a message.
// `electronAPI` is on `window` for real — contextBridge puts it there — which is the one case
// where `window.x` is right in this codebase.
function assertPreloadRan(dm) {
  return dm.evaluate('window.electronAPI ? Object.keys(window.electronAPI).length : -1')
    .then(n => {
      if (n < 1) {
        throw new Error('the preload did not run: window.electronAPI is ' +
          (n === -1 ? 'missing' : 'empty') + '. Every disk and IPC path is dead, and the app hides ' +
          'that behind truthiness guards rather than failing — so the run would otherwise pass. ' +
          'Do NOT filter this away in cdp.js.');
      }
    });
}

// ─── Giving the Player the screen it has at the table ────────────────────────
// The Player used to be forced fullscreen, so every scenario measured it at the real display
// size. It is windowed now (see showPlayer), which would leave every Player check reading a
// 1200x800 canvas the table never sees — and Player rendering is size-dependent: its fog is a
// Canvas-2D layer composited over the PixiJS map with an edge margin, and that seam took a long
// time to settle (docs/DECISIONS.md).
//
// Emulation.setDeviceMetricsOverride resizes the RENDERER only. The OS window stays parked
// off-screen, so this costs nothing back. Best-effort: a Player at the wrong size is worth less
// coverage, not a failed run, so a refusal here is reported and stepped over.
//
// ⚠ screenWidth/screenHeight ARE PART OF THE OVERRIDE, not decoration. `screen.width` is what
// two-map mode sizes its shell from, and it used to read the real monitor — yours at 2560 wide,
// a runner's at 1024. Pinning the viewport and leaving the screen real gives the app a display
// it does not have.
//
// ⚠ GROWING THE WINDOW WAS THE WRONG FIX AND IS NOT COMING BACK. A 1200x800 floor did clear the
// three failing checks, and 40% more pixels on a software rasteriser slowed the app enough that
// one import blew its own budget and the whole set hit the run's 900s cap. The checks were the
// thing to fix.
async function applyMetrics(session, size, screen) {
  const s = screen || size;
  await session.send('Emulation.setDeviceMetricsOverride', {
    width: size.w, height: size.h, deviceScaleFactor: 1, mobile: false,
    screenWidth: s.w, screenHeight: s.h, positionX: 0, positionY: 0,
  });
}

async function sizeRendererTo(session, exact, screen) {
  if (!exact) return null;
  try {
    await applyMetrics(session, exact, screen);
    await session.evaluate('syncSize(); viewportDirty = true; scheduleRender(); 0');
    return exact;
  } catch (_) { return null; }
}

// The shell carries no app, so only its viewport is overridden here; the halves size themselves
// off their own boxes once it lands.
async function sizeStageToScreen(session, exact, screen) {
  try {
    const s = exact || screen;
    if (!s || !(s.w > 0) || !(s.h > 0)) return null;
    await applyMetrics(session, s, screen);
    return s;
  } catch (_) { return null; }
}

async function sizePlayerToScreen(session, exact, screen) {
  try {
    const s = exact || screen;
    if (!s || !(s.w > 0) || !(s.h > 0)) return null;
    await applyMetrics(session, s, screen);
    await session.evaluate('syncSize(); viewportDirty = true; scheduleRender(); 0');
    return s;
  } catch (_) { return null; }
}

// Boots the app, attaches to the DM, and hands back everything a scenario needs.
//
// `expectEmptyLibrary` is true for the boot that starts a scenario and false for a restart the
// scenario asked for — see rig.restart. The empty-library guard is how isolation is PROVEN, so
// it runs on every first boot and is never weakened; a second boot on the same profile is
// meant to find the maps the first one put there.
//
// `swap` is `{ exe }` for a restart that changes the binary on the same profile: a path runs that
// build, null the run's own. Without it the run's own binary is used. `env` adds to the app's environment.
async function startInstance(args, profileDir, expectEmptyLibrary = true, swap = null, env = null) {
  fs.mkdirSync(profileDir, { recursive: true });
  const port = await freePort();

  // --exe drives a built installer, for the packaging bug class `npm start` cannot see. It is
  // NOT the default: a build per run is minutes, and a rig that slow stops being used.
  const exe = swap ? swap.exe : args.exe;
  const bin = exe ? path.resolve(exe) : require(path.join(ROOT, 'node_modules', 'electron'));
  const argv = (exe ? [] : ['.'])
    .concat(KEEP_PAINTING)
    .concat(STAY_SILENT)
    .concat(PIN_LANGUAGE)
    .concat(SOFTWARE_GL)
    .concat(NO_KEYRING)
    // ⚠ --screens drops --offscreen, which would skip placing the Player; only the hidden KWin may take that.
    .concat(args.visible || (hiddenDisplay && args.screens > 1) ? [] : ['--offscreen'])
    .concat(hiddenDisplay ? ['--ozone-platform=wayland'] : [])
    .concat(args.appFlags)
    .concat(['--remote-debugging-port=' + port, '--user-data-dir=' + profileDir]);
  const proc = spawn(bin, argv, {
    cwd: ROOT,
    env: appEnv(env),
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',   // so the whole group can be killed at once
  });
  live.add(proc);
  let tail = '';
  const keep = d => { tail = (tail + d).slice(-1500); };
  proc.stdout.on('data', keep);
  proc.stderr.on('data', keep);
  const spawnedAt = Date.now();
  let diedEarly = null;
  proc.once('exit', code => { live.delete(proc); diedEarly = code; });

  // ⚠ A boot that fails after the spawn kills what it spawned. A hung app left alive kept a slow
  // runner slower, so one slow boot became three in a row and the shard aborted.
  try {
    // The splash window is a page target too, so match on the DM's own document and exclude the
    // Player's query string. This wait is also the app's boot: the debug endpoint does not answer
    // at all until Chromium is up, so it polls rather than sleeping a guess.
    let dmTarget;
    try {
      dmTarget = await cdp.waitForTarget(port,
        t => t.url.includes('index.html') && !t.url.includes('mode=player'), 90000, 'the DM window');
    } catch (err) {
      const why = diedEarly != null ? 'the app exited on its own (code ' + diedEarly + ')' : err.message;
      throw new Error(why + bootDiagnosis(proc, port, spawnedAt, tail));
    }
    const browser = await cdp.connectBrowser(port);
    const dm = await cdp.connect(dmTarget.webSocketDebuggerUrl, 'dm');
    await dm.watch();
    await dm.waitFor(DM_READY, 90000, 'the DM init chain');
    await assertPreloadRan(dm);
    // Before any scenario reads a rect. A no-op unless --dm-size was passed.
    await sizeRendererTo(dm, args.dmSize, args.screenSize);
    // The passive observer: what it sees is reported as LOOK lines and never fails a scenario (look.js).
    await look.install(dm);
    // A runner with no graphics card gets the software-drawing note (gpuNotice.js), put away with a real click so it
    // covers nothing a scenario clicks. EVERMIST_RIG_KEEP_GPU_NOTE leaves it up, for a probe of the note itself.
    if (!process.env.EVERMIST_RIG_KEEP_GPU_NOTE && await dm.evaluate('pixiRendererIsSoftware()')) {
      await dm.waitFor('(() => { const b = document.getElementById("gpu-notice-ok"); return !!b && b.getBoundingClientRect().width > 0; })()',
        30000, 'the software-drawing note');
      await user(dm).click('#gpu-notice-ok');
      await dm.waitFor('!document.getElementById("gpu-notice")', 10000, 'the software-drawing note to go');
    }

    // ⚠ REFUSE TO RUN AGAINST A LIBRARY THAT ALREADY HAS SCENES IN IT. Scenarios import maps,
    // switch scenes (which autosaves the outgoing one) and restore backups, so a rig run on real
    // data damages it. The isolated --user-data-dir normally guarantees an empty library, but the
    // portable build calls app.setPath('userData', …) from PORTABLE_EXECUTABLE_DIR and overrides
    // the flag entirely — so with `--exe dist/Evermist.exe` the rig lands in the library beside
    // that .exe. An empty library is the observable proof that isolation held; check it, do not
    // assume it.
    // Retried, because the scene database comes up inside initScenes and can still be null when
    // the control panel (the DM_READY signal) has already been built. Waited for on a restart
    // too, so a scenario reading the library back never races the store coming up.
    const existing = await dm.evaluate(`(async () => {
      for (let i = 0; i < 250; i++) {
        try { return (await sceneStore.listScenes()).length; }
        catch (_) { await new Promise(r => setTimeout(r, 200)); }
      }
      throw new Error('the scene database never came up');
    })()`, 60000);
    if (expectEmptyLibrary && existing > 0) {
      throw new Error('the app opened a library that already holds ' + existing + ' scenes, so the ' +
        'isolated profile did not take and a run would damage real maps. A portable build ignores ' +
        '--user-data-dir and keeps its data beside the .exe; point --exe at dist/win-unpacked/' +
        'Evermist.exe instead, which honours it.');
    }

    // One Player per column in two-column mode, so the sessions are keyed rather than held one
    // at a time. '' is the single-map window.
    return { proc, port, browser, dm, dmTargetId: dmTarget.id, players: new Map(), stage: null, peers: [], drives: [],
             playerSize: args.playerSize, screenSize: args.screenSize };
  } catch (err) {
    killApp(proc);
    throw err;
  }
}

// ─── The rig handed to a scenario ────────────────────────────────────────────

// THE PLAYER USED TO BE FORCED FULLSCREEN, and it no longer is. It opens inside the DM's
// rectangle, so Chromium marked it occluded and stopped giving it frames — `document.hidden`
// true, no requestAnimationFrame, and everything the app defers to a frame silently never
// happening. Fullscreen was the only thing that cleared it, and a fullscreen Player then covered
// the DM, so any scenario needing both windows had to drive them in turns.
//
// KEEP_PAINTING removes the cause, so none of that applies now: a Player that is covered, behind,
// or parked off-screen keeps painting. Not asking for fullscreen is what lets the whole run sit
// off-screen (offscreen.ps1) instead of taking the machine away from whoever is using it.
//
// The retry loop stays. It is now only about a Player that has not finished coming up, so it
// simply waits and re-checks rather than throwing fullscreen transitions at the window.
// `Page.bringToFront` is gone with the rest: it cannot raise a separate OS window anyway,
// because Electron does not expose the CDP Browser domain (cdp.js).
async function showPlayer(session, budgetMs) {
  const deadline = Date.now() + budgetMs;
  let asked = 0;
  for (;;) {
    if (asked > 0) await cdp.sleep(500);
    asked++;
    try {
      // Short per-attempt wait, so a dropped request is retried rather than sat out.
      await session.waitFor('!document.hidden', 5000, 'the Player window to become visible');
      return asked;
    } catch (_) {
      // Named plainly, so a display that is asleep does not read as a fog bug.
      if (Date.now() > deadline) {
        // What the window itself says, so the failure names a cause instead of a symptom.
        let diag = '';
        try {
          diag = JSON.stringify(await session.evaluate(`({
            visibility: document.visibilityState, hidden: document.hidden,
            outer: window.outerWidth + 'x' + window.outerHeight,
            inner: window.innerWidth + 'x' + window.innerHeight,
            screen: screen.width + 'x' + screen.height,
            avail: screen.availWidth + 'x' + screen.availHeight,
            devicePixelRatio, focus: document.hasFocus(),
          })`));
        } catch (e) { diag = 'could not be read: ' + e.message; }
        throw new Error('the Player window never became visible after ' + asked + ' checks over ' +
          Math.round(budgetMs / 1000) + 's — while it is hidden it renders nothing and every ' +
          'measurement reads zero. The known cause of this was Windows reporting the window ' +
          'occluded, which KEEP_PAINTING now switches off; if it is back, check those switches ' +
          'still reach the app. The window reports ' + diag);
      }
    }
  }
}

function makeRig(inst, dirs, tally, args) {
  let muted = false;
  const rig = {
    dm: inst.dm,
    outDir: dirs.scenario,
    fixtureDir: dirs.fixtures,
    profileDir: dirs.profile,
    root: ROOT,

    // ⚠ THE APP, SHUT DOWN AND STARTED AGAIN ON THE SAME PROFILE. Every other boot in the rig is
    // a first-ever boot on an empty library, so nothing used to exercise the app coming up with
    // maps already in it: which scene opens, how the library paints first, an older record read
    // back wrong. Those faults reach the table and no scenario could see them.
    //
    // ⚠ THE CALLER MUST TAKE THE SESSION THIS RETURNS. The old `rig.dm` is closed, so a scenario
    // holding `const dm = rig.dm` from the top of the file is talking to a dead socket, and every
    // evaluate on it throws rather than reporting anything.
    //
    // `restart({ exe })` swaps the binary on the same profile: a path starts that build (the
    // previous release's, for the rollback trip), `exe: null` the run's own. The profile is never
    // touched, which is the point. `env` adds to the new app's environment, as appEnv says. `quit: 'os'` closes it
    // from outside, as the DM does (quitApp), and `rig.quitMs` then holds how long the exit took, null past 15s.
    async restart(swap) {
      const old = [inst.dm].concat(inst.stage ? [inst.stage] : [])
        .concat(Array.from(inst.players.values()).filter(s => s !== inst.stage));
      // The console errors of the outgoing windows belong to this scenario, not to nothing; so does what it looked like.
      for (const s of old) tally.consoleErrors.push(...(s.errors || []));
      if (!muted) tally.look.push(...await look.collect(inst.dm));
      rig.quitMs = await quitApp(inst, 15000, swap && swap.quit === 'os' ? 'os' : 'page');
      for (const s of old) s.close();

      const next = await startInstance(args, dirs.profile, false, swap && 'exe' in swap ? swap : null, swap && swap.env);
      inst.proc = next.proc;
      inst.port = next.port;
      inst.browser = next.browser;
      inst.dm = next.dm;
      inst.dmTargetId = next.dmTargetId;
      inst.players = next.players;
      inst.stage = next.stage;
      rig.dm = next.dm;
      return next.dm;
    },

    // ⚠ A SECOND APP RUNNING AT THE SAME TIME, on a profile of its own, for what one app cannot
    // show: a change on one computer arriving on another. It is the same rig a scenario gets
    // (dm, player, restart), already booted on an empty library, and the run tears it down. Both
    // apps open off-screen on the run's hidden display like any other.
    async second(name) {
      // The attempt's own folder name, so a rerun's second app starts on an empty profile too.
      const profile = path.join(dirs.scenario, 'peer-' + name, path.basename(dirs.profile));
      return rig.secondOn(profile, name);
    },
    // The same, but the profile is the caller's: it may already hold a library, as after a
    // restart. The empty-library guard still runs unless the folder is known to be used.
    async secondOn(profile, name) {
      const peer = await startInstance(args, profile, !fs.existsSync(path.join(profile, 'Local Storage')));
      inst.peers.push(peer);
      return makeRig(peer, { fixtures: dirs.fixtures, scenario: path.join(dirs.scenario, 'peer-' + name), profile }, tally, args);
    },

    // A local fake Drive (fakeDrive.js), stopped with the scenario. Nothing in the app's own code
    // is switched for it: the profile's sync config names its address, as for Google.
    async fakeDrive() {
      const drive = require('./fakeDrive').createFakeDrive();
      await drive.start();
      inst.drives.push(drive);
      return drive;
    },
    // Writes the sync config file the app reads, pointing a profile at a fake Drive, and signs the
    // profile in with a plain token file, which the app seals where it has a secure store. Call it
    // before the app first reads it, or restart afterwards.
    writeSyncConfig(profile, drive, extra) {
      const dir = path.join(profile, 'sync');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(Object.assign({
        clientId: 'rig-client', clientSecret: 'rig-secret',
        apiBase: drive.url, tokenUrl: drive.url + '/token',
      }, extra || {}), null, 2));
      fs.writeFileSync(path.join(dir, 'token.json'), JSON.stringify({ refreshToken: 'rt-rig' }));
    },

    // ⚠ THE SYSTEM BROWSER, CAUGHT. Connect hands Google's consent page to `shell.openExternal`, which on Linux
    // runs `xdg-open` by PATH: an app restarted with `env` finds a stand-in first that writes the address to a file,
    // and `opened()` reads them back. The dead session bus keeps a real browser from being reached any other way.
    // Null elsewhere: Windows and the Mac open the browser in the OS, beyond any reach of the rig.
    catchBrowser() {
      if (process.platform !== 'linux') return null;
      const dir = path.join(dirs.scenario, 'browser');
      const log = path.join(dir, 'opened.txt');
      const bin = path.join(dir, 'xdg-open');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(bin, '#!/bin/sh\nprintf \'%s\\n\' "$1" >> ' + JSON.stringify(log) + '\n');
      fs.chmodSync(bin, 0o755);
      return {
        env: { PATH: dir + path.delimiter + process.env.PATH, BROWSER: bin, DBUS_SESSION_BUS_ADDRESS: 'unix:path=' + path.join(dir, 'no-bus') },
        opened: () => { try { return fs.readFileSync(log, 'utf8').split('\n').filter(Boolean); } catch (_) { return []; } },
      };
    },

    fixtures: require('./fixtures'),
    // ⚠ NO sleep HERE, AND IT IS NOT TO COME BACK. A fixed wait is either a lie or a waste,
    // and on a slow runner it is the lie - 104 of them across eighteen files were the largest
    // source of a gate that went red on the runner and green here. What replaced them:
    // lib.settle for a state, lib.poll for a value, and lib.hold for the one case neither
    // serves - a check that something does NOT happen, where the wait IS the claim and has to
    // carry its reason in an argument.

    // The collector every scenario asserts through. A message reads as the failure, not the
    // expectation, because it is what lands in the FAIL line.
    check(condition, message) {
      if (muted) return !!condition;
      tally.checked++;
      if (!condition) tally.fails.push(message);
      return !!condition;
    },
    // A criterion nobody can automate. It stays in the scenario file and the report lists it as
    // unchecked, rather than being dropped silently.
    byEye(message) { if (!muted) tally.byEye.push(message); },
    note(message) { if (!muted) tally.notes.push('  ' + message); },

    // ⚠ CALLED BY THE RUNNER ALONE, never by a scenario. A scenario the runner gave up waiting
    // for keeps running, and whatever it reports after that point lands in the tally slice the
    // runner is already printing under the NEXT scenario's name. Muting closes the tally to it.
    mute() { muted = true; },

    // Every page target the app currently has, as { id, url }. A scenario needs this to count
    // windows - "one Player screen and not two" cannot be read from inside either of them - and
    // to tell a REUSED window from a replaced one, which is what the id answers.
    async targets() {
      return (await cdp.listTargets(inst.port)).map(t => ({ id: t.id, url: t.url }));
    },

    // One half of the Player screen in two-map mode. The shell is the window; the halves are
    // frames inside it, and the DM's own Player button is what opens the shell.
    async stageHalf(id) {
      if (!inst.stage) {
        const already = await inst.dm.evaluate('stageIsOpen()');
        if (!already) await inst.dm.evaluate('document.getElementById("btn-player").click(); 0');
        // ⚠ The shell REUSES the Player's own window, so its target url may still read as the
        // single-map Player for a moment after the navigation is asked for.
        const target = await cdp.waitForTarget(inst.port, t => t.url.includes('stage.html'), 30000,
                                               'the Player window to become the two-floor shell');
        // ⚠ ENTERING TWO-MAP MODE NAVIGATES AN OPEN PLAYER WINDOW INTO THE SHELL, so a session
        // this scenario already attached may now be pointed at the shell. Adopt it only when its
        // target IS the shell; adopting on the strength of having one attaches to the wrong page.
        let session = null;
        for (const [key, sess] of Array.from(inst.players.entries())) {
          if (sess.targetId === target.id) { session = sess; inst.players.delete(key); break; }
        }
        if (!session) {
          session = await cdp.connect(target.webSocketDebuggerUrl, 'stage');
          await session.watch();
        }
        session.targetId = target.id;
        await assertPreloadRan(session);
        await showPlayer(session, 20000);
        // The shell is the page, so the TV-sized viewport is set once here and each half then
        // re-reads its own box.
        await sizeStageToScreen(session, inst.playerSize, inst.screenSize);
        inst.stage = session;
      }
      const half = await inst.stage.frame('mode=player&pane=' + id, 30000);
      await half.waitFor(PLAYER_READY, 30000, 'the Player runtime in column ' + id);
      // ⚠ Checked on the HALF, not on the shell: a subframe gets no preload of its own and
      // borrows the window's, so this is what proves that borrow happened.
      await assertPreloadRan(half);
      await half.evaluate('syncSize(); viewportDirty = true; scheduleRender(); 0');
      return half;
    },

    // One column of two-column mode, as something a check can evaluate against. The app runs
    // inside an <iframe> there, and rig.dm reaches the parent frame only — where a column's
    // `polygons`, `zoom` and `currentScene` do not exist.
    pane(id) {
      return inst.dm.frame('mode=pane&pane=' + id, 20000);
    },

    // The Player window, attached the first time a scenario asks for it. Opening it is the DM's
    // own button, so this is the app's real path and not a second window the rig conjured.
    //
    // ⚠ IN TWO-MAP MODE THERE IS ONE PLAYER WINDOW AND TWO PLAYERS INSIDE IT. `paneId` picks a
    // half, which is a FRAME of the shell (stage.html), not a window of its own - a scenario
    // asking for a `mode=player` target there would wait forever.
    //
    // ⚠ THE "PLAYER COMES UP INVISIBLE" FAULT IS SOLVED, and the recovery below is now a
    // backstop rather than a workaround. The cause was Windows reporting the window occluded, so
    // Chromium stopped painting it and the page reported itself hidden; KEEP_PAINTING switches
    // that off and a run survives being parked off-screen for its whole length. If the recovery
    // fires, something has gone wrong with those switches — do not treat it as normal.
    //
    // What the recovery does, when it does fire: press the DM's Player button to CLOSE the window
    // (the button toggles), wait for the target to go, and open a fresh one.
    async player(paneId) {
      const key = paneId || '';
      if (inst.players.has(key)) return inst.players.get(key);
      if (key) {
        const half = await rig.stageHalf(key);
        inst.players.set(key, half);
        return half;
      }
      // ⚠ Matched on the pane tag as well as the mode, or the first Player found answers for
      // both columns and every check then reads one window twice.
      const matches = t => t.url.includes('mode=player') &&
        (key ? t.url.includes('pane=' + key) : !/[?&]pane=/.test(t.url));

      const openOne = async () => {
        // ⚠ ASK THE DM, never the target list. A Player window is PRE-WARMED at startup and waits
        // hidden, so a `mode=player` target exists before the button has ever been pressed —
        // reading the list would skip the press and then wait forever for a window nobody revealed.
        // A column presses its OWN button: the parent's chrome would open the parent's window.
        const opener = key ? await rig.pane(key) : inst.dm;
        const already = await opener.evaluate('!!(playerWindow && !playerWindow.closed)');
        if (!already) await opener.evaluate('document.getElementById("btn-player").click(); 0');
        const target = await cdp.waitForTarget(inst.port, matches, 30000,
                                               'the Player window' + (key ? ' for column ' + key : ''));
        const session = await cdp.connect(target.webSocketDebuggerUrl, 'player');
        session.targetId = target.id;
        await session.watch();
        await session.waitFor(PLAYER_READY, 30000, 'the Player runtime');
        // ⚠ THE PLAYER'S PRELOAD IS CHECKED TOO, and for the same reason as the DM's: cdp.js
        // filters the two messages a failed preload logs. Nothing else here touches the Player's
        // electronAPI any more, so without this a Player with no IPC would run green and quietly
        // lose readVideoFile on every animated map.
        await assertPreloadRan(session);
        // The TV is a big screen and the window is parked off-screen at its default size, so the
        // renderer's viewport is overridden to the real display instead. Player rendering is
        // size-dependent — its fog is a Canvas-2D layer composited over the map with an edge
        // margin — so measuring it at 1200x800 would test a size the table never uses. This
        // changes the renderer only; the OS window stays parked.
        await sizePlayerToScreen(session, inst.playerSize, inst.screenSize);
        return session;
      };

      const closeOne = async session => {
        session.close();
        const opener = key ? await rig.pane(key) : inst.dm;
        await opener.evaluate('(() => { const b = document.getElementById("btn-player");' +
          ' if (playerWindow && !playerWindow.closed) b.click(); return 0; })()');
        // ⚠ Waits for THIS column's window to go, never for every Player to go: with two open
        // the other one is legitimately still there and the wait would run out.
        const gone = Date.now() + 10000;
        while (Date.now() < gone) {
          const still = (await cdp.listTargets(inst.port)).some(matches);
          if (!still) break;
          await cdp.sleep(200);
        }
      };

      // First attempt gets the short budget, so a stuck window is abandoned quickly rather than
      // burning the whole timeout on transitions that cannot work.
      let session = await openOne();
      try {
        const asked = await showPlayer(session, 12000);
        if (asked > 1) tally.notes.push('  the Player took ' + asked + ' checks to report visible');
      } catch (first) {
        tally.notes.push('  the Player came up invisible and was reopened — ' + first.message);
        await closeOne(session);
        session = await openOne();
        const asked = await showPlayer(session, 30000);
        tally.notes.push('  the reopened Player took ' + asked + ' check(s) to report visible');
      }
      inst.players.set(key, session);
      return session;
    },
  };
  return rig;
}

// ─── --shot: crop a screenshot to a CSS selector ─────────────────────────────
// So a change can be LOOKED AT rather than reasoned about. The panels here move with content, so
// a fixed crop misses them.

async function takeShot(rig, dm, selector, setup) {
  if (setup) { await dm.evaluate(setup + '; 0'); await cdp.sleep(400); }
  const r = await dm.evaluate('(() => { const el = document.querySelector(' + JSON.stringify(selector) + ');' +
    ' if (!el) return null; const b = el.getBoundingClientRect();' +
    ' return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; })()');
  if (!r) return rig.check(false, 'no element matches ' + selector);
  if (!r.w || !r.h) return rig.check(false, selector + ' has no size — it is probably inside a ' +
    'display:none parent. Pass --shot-setup to reveal it first.');
  const PAD = 26;
  const dest = path.join(rig.outDir, 'shot.png');
  await dm.screenshot(dest, {
    x: Math.max(0, r.x - PAD), y: Math.max(0, r.y - PAD),
    width: r.w + PAD * 2, height: r.h + PAD * 2,
  });
  rig.note('wrote ' + dest + '  (' + selector + ' at ' + r.x + ',' + r.y + ' ' + r.w + 'x' + r.h + ')');
  return true;
}

// ─── What CI is told ─────────────────────────────────────────────────────────
// Annotations and the job summary only exist under GitHub Actions.

const ON_ACTIONS = !!process.env.GITHUB_ACTIONS;

function platformName() {
  return process.env.RUNNER_OS || ({ win32: 'Windows', darwin: 'macOS', linux: 'Linux' }[process.platform] || process.platform);
}

// A workflow command's message may not hold a raw newline or percent sign.
function annotate(level, title, message) {
  if (!ON_ACTIONS) return;
  const esc = v => String(v).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  console.log('::' + level + ' title=' + esc(title).replace(/:/g, '%3A').replace(/,/g, '%2C') + '::' + esc(message));
}

function summarize(markdown) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown + '\n'); } catch (_) {}
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const args = parseArgs(process.argv.slice(2));
  // ⚠ BELOW NORMAL, so a local run never takes the CPU from what the DM is doing. The app and the
  // parker are children and inherit it.
  if (args.lowPriority) {
    try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); }
    catch (err) { console.log('could not lower the priority: ' + err.message); }
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = args.out ? path.resolve(args.out) : path.join(TEMP_ROOT, stamp);
  assertOutputCannotBeCommitted(outDir);
  if (!args.out) pruneOldRuns(Date.now());

  const fixtureDir = path.join(outDir, 'fixtures');
  fs.mkdirSync(fixtureDir, { recursive: true });

  const files = (args.shot && !args.scenarios.length) ? [] : resolveScenarios(args.scenarios);
  // A scenario that fakes the DM's actions proves nothing about them, so it does not run (fakeInput.js).
  const allow = JSON.parse(fs.readFileSync(path.join(__dirname, 'fakeInput.allow.json'), 'utf8'));
  const faked = files.map(f => fakeVerdict(path.relative(__dirname, f).replace(/\\/g, '/'), fs.readFileSync(f, 'utf8'), allow)).filter(Boolean);
  if (faked.length) throw new Error(faked.join('\n'));
  const tally = { checked: 0, fails: [], byEye: [], notes: [], consoleErrors: [], look: [] };

  // --shot with no scenario named still needs an app to photograph.
  const plan = files.length ? files : [null];

  // Before the first app, so no window is ever on screen long enough to take focus.
  // Armed here, not at module scope: the budget depends on how many scenarios were asked for,
  // and the parker outlives the run by the same amount so no window can surface at the end.
  // A rerun is a whole second scenario, so the budget carries room for the capped number of them.
  await host.takeTurn();
  const budgetMs = armWatchdog(plan.length + MAX_RERUNS);
  const parker = await startParker(args, outDir, budgetMs);
  hiddenDisplay = await startHiddenDisplay(args, budgetMs);
  const stopParker = () => { if (parker) try { parker.kill(); } catch (_) {} };
  process.once('exit', stopParker);

  const pass = armFirstPass(args.budgetMin);
  let bootFailures = 0;
  let rerunsLeft = MAX_RERUNS;
  const flakes = [];
  let lookShown = 0;

  // One attempt at one scenario: boot, run, tear down. Everything it reports goes into `tally`; the
  // caller reads what this attempt added by the lengths taken before it. `booted` is false when the
  // app never came up, which is the machine's fault more often than the scenario's.
  async function attemptScenario(file, name, profile) {
    const dirs = { fixtures: fixtureDir, scenario: path.join(outDir, name), profile };
    fs.mkdirSync(dirs.scenario, { recursive: true });
    const warnings = [];
    let inst = null;
    try {
      inst = await startInstance(args, dirs.profile);
      bootFailures = 0;
    } catch (err) {
      bootFailures++;
      tally.fails.push(name + ' never booted: ' + (err && err.message ? err.message : err));
      if (bootFailures >= MAX_BOOT_FAILURES) {
        throw new Error(MAX_BOOT_FAILURES + ' scenarios in a row could not start the app, so the ' +
          'fault is the machine and not the scenarios. Last: ' + (err && err.message ? err.message : err));
      }
      return { warnings, booted: false };
    }

    const rig = makeRig(inst, dirs, tally, args);
    try {
      await withTimeout((async () => {
        if (file) await require(file)(rig);
        if (args.shot && file === plan[plan.length - 1]) await takeShot(rig, inst.dm, args.shot, args.shotSetup);
      })(), SCENARIO_TIMEOUT_MS, name);
    } catch (err) {
      // ⚠ RECORDED AND STEPPED OVER, never rethrown. `waitFor` throws, and about 190 of them are
      // unguarded, so one timeout used to end the run and every scenario after it went unread.
      // A 45-minute gate has to report every problem it found, not the first.
      tally.fails.push(name + ' stopped early: ' + (err && err.message ? err.message : err));
    } finally {
      // ⚠ AN ABANDONED SCENARIO IS STILL RUNNING. Nothing can stop an async function mid-await,
      // so it keeps going until the app is killed below and its next evaluate rejects. Muting
      // the rig first stops the checks it reaches in the meantime being printed under the NEXT
      // scenario's heading, which would read as that scenario failing.
      rig.mute();
      // ⚠ The shell, not the halves: a half is a VIEW onto the shell's socket, so closing one
      // closes nothing and its console errors are the shell's.
      const sessions = [inst.dm].concat(inst.stage ? [inst.stage] : [])
        .concat(Array.from(inst.players.values()).filter(s => s !== inst.stage));
      for (const peer of inst.peers) {
        sessions.push(peer.dm, ...(peer.stage ? [peer.stage] : []),
          ...Array.from(peer.players.values()).filter(s => s !== peer.stage));
      }
      for (const s of sessions) tally.consoleErrors.push(...(s.errors || []));
      for (const s of sessions) warnings.push(...(s.warnings || []));
      for (const d of [inst.dm, ...inst.peers.map(p => p.dm)]) tally.look.push(...await look.collect(d));
      for (const s of sessions) s.close();
      killApp(inst.proc);
      for (const peer of inst.peers) killApp(peer.proc);
      for (const d of inst.drives) { try { await d.stop(); } catch (_) {} }
      // The DM works on this machine while the rig runs, so a window reaching the screen fails the
      // scenario. The parker writes within its 40ms pump; the wait lets the last events land.
      if (parker) {
        await new Promise(r => setTimeout(r, 300));
        for (const o of new Set(newOffences(outDir))) tally.fails.push(name + ': a window ' + o);
      }
    }
    return { warnings, booted: true };
  }

  for (const file of plan) {
    const name = file ? path.basename(file, '.js') : 'shot';

    // ⚠ PRINTED AS THE RUN GOES, not gathered for the end. A regression set runs for minutes,
    // and a report that exists only afterwards says nothing about a run that hangs, nor about
    // WHICH scenario a random failure landed in. The end-of-run report keeps the verdict alone.
    console.log('── ' + name);
    pass.scenario = name;

    let firstFailure = null;     // what the first attempt said, once a rerun is under way
    const attempts = [];
    for (let attempt = 1; ; attempt++) {
      if (attempt > 1) pass.rerunFrom = Date.now();
      const firstNote = tally.notes.length;
      const firstFail = tally.fails.length;
      const firstErr = tally.consoleErrors.length;
      const firstEye = tally.byEye.length;
      const firstLook = tally.look.length;

      // ⚠ A BOOT THAT FAILS IS THIS SCENARIO'S FAILURE, not the run's — with one exception, which
      // attemptScenario throws: the same fault three times running is the machine.
      const profileName = attempt === 1 ? PROFILE_DIR : PROFILE_DIR + '-2';
      const done = await attemptScenario(file, name, path.join(outDir, name, profileName));
      if (pass.rerunFrom) { pass.rerunMs += Date.now() - pass.rerunFrom; pass.rerunFrom = 0; }
      const failed = tally.fails.length > firstFail;
      const lines = tally.fails.slice(firstFail);
      attempts.push({ failed, booted: done.booted });
      if (!failed && tally.consoleErrors.length === firstErr) dropProfiles(path.join(outDir, name), profileName);

      if (failed && attempt === 1 && file && rerunsLeft > 0) {
        rerunsLeft--;
        firstFailure = lines.join('; ');
        for (const f of lines) console.log('  FAILED (rerunning once in a fresh app): ' + f);
        tally.fails.length = firstFail;
        tally.notes.length = firstNote;
        tally.consoleErrors.length = firstErr;
        tally.byEye.length = firstEye;
        tally.look.length = firstLook;
        continue;
      }

      for (const n of tally.notes.slice(firstNote)) console.log(n);
      for (const l of new Set(tally.look.slice(firstLook))) { console.log('  LOOK: ' + l); lookShown++; }
      for (const f of lines) console.log('  FAILED: ' + f);
      for (const e of tally.consoleErrors.slice(firstErr)) console.log('  CONSOLE ERROR: ' + e);
      if (failed) for (const w of done.warnings) console.log('  CONSOLE WARN: ' + w);

      if (failed) {
        const said = lines.join('; ');
        annotate('error', 'Rig scenario ' + name, said);
        summarize('### Failed: `' + name + '` on ' + platformName() +
                  (firstFailure !== null ? ' (failed twice)' : '') + '\n\n```\n' + said + '\n```\n');
      } else if (scenarioVerdict(attempts) === 'flaky') {
        flakes.push(name);
        tally.fails.push(name + ' is flaky: failed once and passed on the rerun. First failure: ' + firstFailure);
        console.log('  FLAKE: ' + name + ' failed once and passed on the rerun. First failure: ' + firstFailure);
        annotate('error', 'Rig flake ' + name, 'Failed once and passed on the rerun on ' + platformName() + ', so the run fails. First failure: ' + firstFailure);
        summarize('### Flaky: `' + name + '` on ' + platformName() + '\n\nFailed once, passed on the rerun, and fails the run. First failure:\n\n```\n' + firstFailure + '\n```\n');
      } else if (firstFailure !== null) {
        console.log('  the app never started on the first attempt and the rerun passed: ' + firstFailure);
      }
      break;
    }
  }

  if (tally.consoleErrors.length) console.log('CONSOLE ERRORS:\n  ' + tally.consoleErrors.join('\n  '));
  if (lookShown) console.log('LOOK: ' + lookShown + ' line(s) above, from the observer; none of them fails the run');

  const fails = tally.fails.concat(tally.consoleErrors.length ? ['console errors during the run'] : []);
  if (fails.length) console.log('FAIL ' + fails.join('; '));
  else console.log('PASS — ' + tally.checked + ' checks');
  for (const item of tally.byEye) console.log('UNCHECKED (yours to judge): ' + item);
  if (flakes.length) console.log('FLAKY (failed, then passed on rerun; each fails the run): ' + flakes.join(', '));
  console.log('output: ' + outDir);

  killAll();
  process.exit(fails.length ? 1 : 0);
}

// A scenario that outstays the limit, turned into a rejection the caller records like any other.
//
// ⚠ IT ABANDONS, IT DOES NOT CANCEL. JavaScript cannot stop an async function mid-await, so the
// scenario runs on until the app is killed and its next evaluate rejects into nothing. That late
// rejection is already handled — Promise.race's own handler stays attached after the race has
// settled — so it never reaches the unhandledRejection hook that would end the run.
function withTimeout(promise, ms, name) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(name + ' ran past its ' + Math.round(ms / 1000) +
      's limit and was abandoned, so the run moved on')), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

let watchdog = null;
function armWatchdog(scenarioCount) {
  const ms = TIMEOUT_BASE_MS + TIMEOUT_PER_SCENARIO_MS * Math.max(1, scenarioCount);
  watchdog = setTimeout(() => {
    console.log('FAIL the rig timed out after ' + Math.round(ms / 1000) + 's over ' +
                scenarioCount + ' scenario(s)');
    killAll();
    process.exit(1);
  }, ms);
  watchdog.unref();
  return ms;
}

// ⚠ A BUDGET, unlike the watchdog: `--budget N` (rig.yml, per platform) fails the run once its first pass has
// taken N minutes. A scenario's rerun is not counted; it has its own allowance in the job's limit, outside the
// release run's 15 minutes (test/ciTimeLimits.test.js). The message never says "could not start the app", so
// rig.yml does not rerun the set for it.
function armFirstPass(minutes) {
  const pass = { scenario: '', rerunMs: 0, rerunFrom: 0 };
  if (!minutes) return pass;
  const start = Date.now();
  // ⚠ A WARNING, NEVER A FAIL. A slow runner went past it with every check passing (Windows 1.65x slower, Mac
  // unchanged), and a check that cannot say what broke does not stop a release. The job's timeout and each
  // scenario's own limit still end a run that hangs.
  const timer = setInterval(() => {
    const spent = Date.now() - start - pass.rerunMs - (pass.rerunFrom ? Date.now() - pass.rerunFrom : 0);
    if (spent <= minutes * 60000) return;
    const said = 'the first pass ran past its ' + minutes + '-minute budget, in ' + pass.scenario;
    console.log('SLOW ' + said);
    annotate('warning', 'Rig budget', said + ' on ' + platformName());
    clearInterval(timer);
  }, 1000);
  timer.unref();
  return pass;
}

function die(err) {
  console.log('FAIL the rig threw: ' + (err && err.stack ? err.stack : err));
  killAll();
  process.exit(1);
}
process.on('unhandledRejection', die);
process.on('uncaughtException', die);
process.on('SIGINT', () => { killAll(); process.exit(130); });
process.on('exit', killAll);

if (!host.confine()) main().catch(die);
