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

// ─── A screen of its own on a Linux desktop ──────────────────────────────────
// A virtual KWin that every app of the run opens on (run.js, and tools/loadprobe on the DM's PC). The socket's
// folder is short on purpose: a Wayland socket path is capped at 108 bytes. KWin exits on its own after `seconds`,
// so a killed run cannot leave it behind. Resolves to the socket, for WAYLAND_DISPLAY.
async function hiddenDisplay({ width, height, outputs, seconds }) {
  if (spawnSync('which', ['kwin_wayland']).status !== 0) {
    throw new Error('this Linux desktop has no kwin_wayland, so there is no hidden screen to ' +
      'open the app on, and the run stops rather than put every window on yours.');
  }
  const runtimeDir = fs.mkdtempSync('/tmp/evm-');
  const env = Object.assign({}, process.env, { XDG_RUNTIME_DIR: runtimeDir });
  delete env.WAYLAND_DISPLAY;
  delete env.DISPLAY;
  const kwin = spawn('kwin_wayland', ['--virtual', '--no-lockscreen', '--no-global-shortcuts',
    '--socket', 'w', '--width', String(width), '--height', String(height), '--output-count', String(outputs || 1),
    '--exit-with-session', 'sleep ' + seconds], { env, stdio: 'ignore' });
  kwin.on('error', () => {});
  process.once('exit', () => {
    try { kwin.kill('SIGKILL'); } catch (_) {}
    try { fs.rmSync(runtimeDir, { recursive: true, force: true }); } catch (_) {}
  });
  const socket = path.join(runtimeDir, 'w');
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (fs.existsSync(socket)) return socket;
    if (kwin.exitCode !== null) break;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('the hidden KWin screen never came up, so the run stopped before any window opened');
}

// ─── No way out to the DM's desktop ──────────────────────────────────────────
// ⚠ A HIDDEN SCREEN IS NOT ENOUGH. A native file dialog is drawn by the desktop's own portal and a link by xdg-open, both
// reached past the display, so a press on Sounds' Add once opened the DM's file manager. Every app a tool starts gets
// this environment: a dead session bus, and stand-ins found ahead of the real openers that only write down what was
// asked. `dir` holds them and the record; `asked()` reads it, one { what, arg } a request.
const OPENERS = ['xdg-open', 'xdg-email', 'gio', 'gdbus', 'dbus-send', 'gnome-open', 'kde-open', 'nautilus', 'dolphin'];
const asked = (dir) => { try { return fs.readFileSync(path.join(dir, 'asked.txt'), 'utf8').split('\n').filter(Boolean)
  .map(l => { const [what, ...arg] = l.split('\t'); return { what, arg: arg.join('\t') }; }); } catch (_) { return []; } };
function noDesktop(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const log = path.join(dir, 'asked.txt'), env = { EVERMIST_RIG_ASKED: log };
  if (process.platform !== 'linux') return env;
  for (const name of OPENERS) {
    fs.writeFileSync(path.join(dir, name), '#!/bin/sh\nprintf \'' + name + '\\t%s\\n\' "$*" >> "$EVERMIST_RIG_ASKED"\n');
    fs.chmodSync(path.join(dir, name), 0o755);
  }
  return Object.assign(env, { PATH: dir + path.delimiter + process.env.PATH, BROWSER: path.join(dir, 'xdg-open'),
    DBUS_SESSION_BUS_ADDRESS: 'unix:path=' + path.join(dir, 'no-bus') });
}

// ⚠ THE LAST WORD BEFORE EVERY START: the environment as the app gets it, or an error and no app. It stands at the spawn,
// after a scenario's own variables, since one PATH or one bus address laid over noDesktop's opens the way out again.
function walled(env) {
  const log = env.EVERMIST_RIG_ASKED, no = (why) => { throw new Error('the app was not started: it could reach the DM\'s desktop (' + why + '). Give it host.noDesktop\'s environment'); };
  if (!log) no('nothing writes down what it asks for');
  if (process.platform !== 'linux') return env;
  const dir = path.dirname(log);
  for (const name of OPENERS) {
    const first = String(env.PATH || '').split(path.delimiter).find((d) => fs.existsSync(path.join(d, name)));
    if (first !== dir) no(name + ' is the real one, from ' + first);
  }
  const bus = /^unix:path=([^,;]+)$/.exec(env.DBUS_SESSION_BUS_ADDRESS || '');
  if (!bus || path.dirname(bus[1]) !== dir || fs.existsSync(bus[1])) no('its session bus is live');
  return env;
}

// ─── The font the DM's desktop gives the app ─────────────────────────────────
// ⚠ `system-ui` IS NOT ONE FONT. The app takes it from the desktop's own setting, through GTK; a headless Chromium has no
// desktop to ask and takes fontconfig's default, so on one machine a word stood 0.77px low in the app and 0.31px high in
// the check. The family the desktop names, read where GTK reads it: null off a Linux desktop, where both take one font.
const familyOf = (value) => String(value || '').trim().replace(/^'|'$/g, '').replace(/,?\s*[\d.]+$/, '')
  .replace(/(?:,?\s+(?:Thin|Light|Regular|Medium|Semi-?Bold|Bold|Italic|Oblique))+$/i, '').trim() || null;
function desktopFont() {
  if (!onLinuxDesktop()) return null;
  const asked = spawnSync('gsettings', ['get', 'org.gnome.desktop.interface', 'font-name'], { encoding: 'utf8' });
  if (asked.status === 0 && familyOf(asked.stdout)) return familyOf(asked.stdout);
  const home = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  for (const gtk of ['gtk-4.0', 'gtk-3.0']) {
    let ini = '';
    try { ini = fs.readFileSync(path.join(home, gtk, 'settings.ini'), 'utf8'); } catch (_) { continue; }
    const m = /^gtk-font-name\s*=\s*(.+)$/m.exec(ini);
    if (m && familyOf(m[1])) return familyOf(m[1]);
  }
  return null;
}
// The environment that gives a headless page that font. ⚠ Chromium with no desktop asks fontconfig for a font of NO family and
// calls the answer its system font, so the rule answers that question: `qual="all"` holds for a pattern that names none.
function fontEnv(dir, family = desktopFont()) {
  if (!family) return {};
  const file = path.join(dir, 'fonts.conf'), xml = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  fs.writeFileSync(file, '<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n' +
    '<match target="pattern"><test qual="all" name="family" compare="eq"><string>no family</string></test>' +
    '<edit name="family" mode="prepend" binding="strong"><string>' + xml(family) + '</string></edit></match>\n' +
    '<include>' + xml(process.env.FONTCONFIG_FILE || '/etc/fonts/fonts.conf') + '</include>\n</fontconfig>\n');
  return { FONTCONFIG_FILE: file, EVERMIST_CHECK_FONT: family };
}

module.exports = { familyOf, desktopFont, fontEnv, noDesktop, walled, asked, onLinuxDesktop, takeTurn, confine, hiddenDisplay };
