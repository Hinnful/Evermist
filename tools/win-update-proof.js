'use strict';

// win-update-proof.js — proves the Windows update on a Windows CI runner, against two built installers.
//
//   node tools/win-update-proof.js <dir of this version> <dir of an older version>
//
// Each dir holds Evermist-Setup-<version>.exe and latest.yml, built with their update feed pointed
// at FEED_PORT on this machine. The script installs this version, walks it back to the older one
// and forward again through the Restart button, and checks a quit installs nothing. Fails hard:
// exit 1 with what broke.
//
// ⚠ CI ONLY. It installs over whatever Evermist the machine has, so it refuses to run outside
// GitHub Actions: on the DM's machine it would replace their real install.

const { spawn, execFileSync } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cdp = require('./rig/cdp.js');

if (process.platform !== 'win32' || !process.env.GITHUB_ACTIONS) {
  console.error('win-update-proof runs on a Windows CI runner only.');
  process.exit(1);
}

const [NEW_DIR, OLD_DIR] = process.argv.slice(2).map(d => path.resolve(d || ''));
// ⚠ Fixed, because the feed URL is baked into each installer at build time (release.yml's platform jobs).
const FEED_PORT = 8765;
const PORT = 9333;
// The per-user one-click install location.
const APP = path.join(process.env.LOCALAPPDATA, 'Programs', 'evermist', 'Evermist.exe');
const READY = "(document.querySelector('#about-update .about-update-btn') || {}).textContent === 'Restart to update'";

const pointerVersion = dir =>
  /^version:\s*['"]?([^'"\s]+)/m.exec(fs.readFileSync(path.join(dir, 'latest.yml'), 'utf8'))[1];
const NEW = pointerVersion(NEW_DIR);
const OLD = pointerVersion(OLD_DIR);
const installer = (dir, v) => path.join(dir, 'Evermist-Setup-' + v + '.exe');

// ⚠ EVERY WAIT HAS A LIMIT. A hung PowerShell or an app that never quits otherwise runs to the job's 60
// minutes, which GitHub reports as cancelled rather than failed, and nothing says which step stuck.
const ps = cmd => execFileSync('powershell', ['-NoProfile', '-Command', cmd], { encoding: 'utf8', timeout: 60000 }).trim();
const installed = () => {
  if (!fs.existsSync(APP)) return 'nothing';
  try {
    const v = ps(`(Get-Item -LiteralPath '${APP}').VersionInfo.ProductVersion`);
    return (/^\d+\.\d+\.\d+/.exec(v) || [v])[0];
  } catch (_) { return 'unreadable'; }
};
// By path, never by name: the installer is an Evermist*.exe too, and killing it mid-swap would
// fail the proof on something the app never did.
const pids = () => {
  try {
    return ps(`Get-CimInstance Win32_Process -Filter "Name='Evermist.exe'" | ` +
      `Where-Object { $_.ExecutablePath -ieq '${APP}' } | ForEach-Object { $_.ProcessId }`)
      .split(/\s+/).filter(Boolean);
  } catch (_) { return []; }
};
const killAll = async () => {
  for (const p of pids()) { try { execFileSync('taskkill', ['/pid', p, '/T', '/F'], { stdio: 'ignore' }); } catch (_) {} }
  await waitFor(() => !pids().length, 60000, 'Evermist to die after taskkill');
};

// The feed the app reads from, switched between the two dirs as the proof walks.
let feedDir = OLD_DIR;
const server = http.createServer((req, res) => {
  const file = path.join(feedDir, path.basename(decodeURIComponent(req.url.split('?')[0])));
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Length': fs.statSync(file).size });
  fs.createReadStream(file).pipe(res);
});

const isDm = t => t.url.includes('index.html') && !t.url.includes('mode=player');
// The target is listed before the preload runs.
const PAGE_READY = "window.electronAPI && document.readyState === 'complete'";

// ⚠ THE DM PAGE CAN GO MID-STEP: a start with no WebGL restarts itself with SwiftShader (main.js), and on a runner the
// page's socket has also closed with the app still up. The proof is about the update walk, so while a copy runs the page
// is found again and the step retried, with a NOTE saying which; with no copy running it fails.
async function onDm(run, step, what) {
  for (let attempt = 0; ; attempt++) {
    try {
      if (!run.dm) {
        const target = await cdp.waitForTarget(PORT, isDm, 90000, 'the DM window');
        run.dm = await cdp.connect(target.webSocketDebuggerUrl, 'dm');
        await run.dm.waitFor(PAGE_READY, 90000, 'the DM page');
      }
      return await step(run.dm);
    } catch (e) {
      if (!/socket closed/.test(e.message) || attempt >= 3) throw e;
      run.dm = null;
      try { await waitFor(() => pids().length > 0, 10000, 'a running copy'); } catch (_) {
        throw new Error('the app quit by itself while waiting for ' + what);
      }
      console.log('NOTE the DM page went while waiting for ' + what +
        (run.proc.exitCode != null ? ': the started copy exited and another runs (a restart)' : ': the app is still running'));
    }
  }
}

async function launch() {
  const run = { proc: spawn(APP, ['--remote-debugging-port=' + PORT], { stdio: 'ignore' }), dm: null };
  await onDm(run, () => true, 'the DM page');
  return run;
}

const exited = (proc, what) => new Promise((resolve, reject) => {
  if (proc.exitCode != null) { resolve(); return; }
  const t = setTimeout(() => reject(new Error('timed out after 120s waiting for ' + what)), 120000);
  proc.once('exit', () => { clearTimeout(t); resolve(); });
});

async function waitFor(test, ms, what) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) { if (test()) return; await cdp.sleep(1000); }
  throw new Error('timed out after ' + ms / 1000 + 's waiting for ' + what);
}

function expect(got, want, what) {
  if (got !== want) throw new Error(what + ': got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
  console.log('PASS ' + what);
}

// One hop: the installed copy offers `want`, Restart swaps it in, and the swapped copy opens.
async function hop(want) {
  const run = await launch();
  await onDm(run, dm => dm.waitFor(READY, 600000, 'version ' + want + ' to be ready'), 'version ' + want + ' to be ready');
  // ⚠ The click is queued and the call returns first: Restart quits the app at once, and a click answered after the quit
  // read as the page going, so the retry waited 90 s for a window the swap had already closed.
  await onDm(run, dm => dm.evaluate("setTimeout(() => document.querySelector('#about-update .about-update-btn').click(), 200); true"), 'the Restart click');
  await exited(run.proc, 'the app to quit for Restart to ' + want);
  await waitFor(() => installed() === want, 180000, 'the swap to ' + want);
  expect(installed(), want, 'Restart swaps in ' + want);
  await waitFor(() => pids().length > 0, 90000, 'the swapped copy to open');
  await cdp.sleep(10000);
  expect(pids().length > 0, true, 'the swapped copy is still running 10s later');
  await killAll();
  const again = await launch();
  expect(await onDm(again, dm => dm.evaluate('window.electronAPI.getAppVersion()'), 'the version'), want, 'the app reports ' + want);
  await killAll();
}

async function main() {
  await new Promise(r => server.listen(FEED_PORT, '127.0.0.1', r));
  execFileSync(installer(NEW_DIR, NEW), ['/S'], { stdio: 'ignore' });
  await waitFor(() => installed() === NEW, 120000, 'the first install');
  expect(installed(), NEW, 'installed ' + NEW);
  await killAll();

  // A quit with an update ready installs nothing. Closing the window is the DM's own quit.
  feedDir = OLD_DIR;
  const first = await launch();
  await onDm(first, dm => dm.waitFor(READY, 600000, 'version ' + OLD + ' to be ready'), 'version ' + OLD + ' to be ready');
  try { await first.dm.evaluate('window.close(); 0'); } catch (_) {}
  await exited(first.proc, 'the app to quit after its window closed');
  await cdp.sleep(15000);
  expect(installed(), NEW, 'a quit leaves ' + NEW + ' in place');
  await killAll();

  // Older first: a pulled release walks installed copies back the same way.
  await hop(OLD);
  feedDir = NEW_DIR;
  await hop(NEW);
}

main().then(() => { server.close(); console.log('Windows update proof: all green'); process.exit(0); })
  .catch(async err => { console.error('FAIL ' + err.message); await killAll(); process.exit(1); });
