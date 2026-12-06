'use strict';
// host.js — how a run shares the DM's machine: one run at a time, and on a Linux desktop a run that only takes
// what the DM's own programs leave.

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function onLinuxDesktop() {
  return process.platform === 'linux' &&
    (!!process.env.WAYLAND_DISPLAY || /^(?:wayland|x11)$/.test(process.env.XDG_SESSION_TYPE || ''));
}

// ─── One run at a time ───────────────────────────────────────────────────────
// ⚠ THE LOCK IS TAKEN HERE, NOT ONLY IN guard-rig.js. The hook reads the process list when a command starts, and
// npm's prerig runs for seconds before run.js appears in it, so two sessions starting together both passed; the
// local gate starts its run from a script the hook never sees. A second run waits for the first.
const LOCK = path.join(os.tmpdir(), 'evermist-rig.lock');
const LOCK_WAIT_MS = 30 * 60 * 1000;

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; }
}

async function takeTurn() {
  const deadline = Date.now() + LOCK_WAIT_MS;
  let told = false;
  for (;;) {
    try {
      fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' });
      process.once('exit', () => {
        try { if (fs.readFileSync(LOCK, 'utf8') === String(process.pid)) fs.unlinkSync(LOCK); } catch (_) {}
      });
      return;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
    let holder = NaN;
    try { holder = Number(fs.readFileSync(LOCK, 'utf8')); } catch (_) {}
    // An empty file is a run between creating and writing it; only a dead holder's lock is taken over.
    if (holder > 0 && !alive(holder)) { try { fs.unlinkSync(LOCK); } catch (_) {} continue; }
    if (Date.now() > deadline) {
      throw new Error('another rig run (pid ' + holder + ') has held ' + LOCK + ' for 30 minutes; ' +
        'if no rig is running, delete that file');
    }
    if (!told) { console.log('waiting for another rig run (pid ' + holder + ') to end'); told = true; }
    await new Promise(r => setTimeout(r, 1000));
  }
}

// ─── Confined on a Linux desktop ─────────────────────────────────────────────
// ⚠ A NICE VALUE DOES NOT HOLD HERE. Chromium sets its own threads' priority (its display threads to -8) wherever
// RLIMIT_NICE allows it, and a desktop with gamemode allows it, so the app outranked the DM's programs whatever the
// rig set. A systemd scope's limits sit on the cgroup, which no process inside can change: the run gets CPU only
// when nothing else wants it, four cores at most, and its memory is reclaimed past 8 GB.
const SCOPED = 'EVERMIST_RIG_SCOPE';
const LIMITS = ['CPUWeight=idle', 'CPUQuota=400%', 'MemoryHigh=8G', 'IOWeight=10'];

// Returns false when this process should carry on as the run; otherwise it re-runs itself inside the scope
// and exits with that run's code.
function confine() {
  if (!onLinuxDesktop() || process.env[SCOPED]) return false;
  const probe = spawnSync('systemd-run', ['--user', '--scope', '-q', 'true'], { stdio: 'ignore' });
  if (probe.status !== 0) {
    console.log('could not confine the run (systemd-run --user is not available); it runs at full weight');
    return false;
  }
  // --memory=<size> caps the whole run's memory, swap included, to see the app on a machine that has little.
  const mem = (process.argv.find(t => t.startsWith('--memory=')) || '').slice(9);
  const limits = mem ? LIMITS.concat(['MemoryMax=' + mem, 'MemorySwapMax=0']) : LIMITS;
  const argv = ['--user', '--scope', '-q', '--collect']
    .concat(...limits.map(p => ['-p', p]))
    .concat([process.execPath], process.execArgv, process.argv.slice(1));
  const child = spawn('systemd-run', argv, { stdio: 'inherit', env: Object.assign({}, process.env, { [SCOPED]: '1' }) });
  // As SIGINT: the run's own handler for it kills the app and the hidden screen; a SIGTERM would leave both behind.
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill('SIGINT'));
  child.on('exit', (code, signal) => process.exit(code == null ? (signal === 'SIGINT' ? 130 : 1) : code));
  return true;
}

module.exports = { onLinuxDesktop, takeTurn, confine };
