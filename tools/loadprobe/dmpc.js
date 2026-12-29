'use strict';
// dmpc.js — the probe on the DM's PC: inside the rig's lock and hidden KWin screen, never the real desktop, and by
// default in an "office laptop" sandbox (4 cores with their SMT siblings at half speed, 5 GB) beside a background
// browser with saved pages and a PDF. Linux only. The probe itself runs as the friend's does, under the app binary.
//
//   node tools/loadprobe/dmpc.js [--software] [--no-sandbox] [--peer] [--hold=N] [--app <binary>]
//
// --software draws without the graphics card; --peer first opens another Evermist on its own profile, as a friend's
// own open copy, and checks afterwards that the probe left it alone.

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const host = require('../rig/host');
const cdp = require('../rig/cdp');
const { writePng } = require('./images');
const net = require('net');

const ROOT = path.join(__dirname, '..', '..');
const SCOPED = 'EVERMIST_LOADPROBE_SCOPE';
const OUT = path.join(os.tmpdir(), 'evermist-loadprobe-reports');
const SOFTWARE = ['--disable-gpu', '--enable-unsafe-swiftshader'];
// ⚠ NO SESSION BUS for anything started here: Chromium otherwise moves itself into a systemd scope of its own
// (app-<name>-<pid>.scope) and leaves the sandbox's limits behind.

const argv = process.argv.slice(2);
const has = f => argv.includes(f);
const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : dflt; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

// Four physical cores and their SMT siblings, read from the kernel's topology.
function laptopCpus() {
  const sib = n => fs.readFileSync('/sys/devices/system/cpu/cpu' + n + '/topology/thread_siblings_list', 'utf8').trim();
  const cores = new Map();
  for (let n = 0; n < os.cpus().length && cores.size < 4; n++) {
    const s = sib(n);
    if (![...cores.values()].includes(s)) cores.set(n, s);
  }
  return [...cores.values()].join(',');
}

function sandboxed() {
  if (has('--no-sandbox') || process.env[SCOPED]) return false;
  const cpus = laptopCpus();
  const props = ['AllowedCPUs=' + cpus, 'CPUQuota=200%', 'CPUQuotaPeriodSec=10ms', 'MemoryMax=5G'];
  console.log('office laptop sandbox: ' + props.join(' '));
  const child = spawn('systemd-run', ['--user', '--scope', '-q', '--collect'].concat(...props.map(p => ['-p', p]),
    [process.execPath, __filename], argv), { stdio: 'inherit', env: Object.assign({}, process.env, { [SCOPED]: cpus }) });
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill('SIGINT'));
  child.on('exit', code => process.exit(code == null ? 1 : code));
  return true;
}

// ─── The background set ──────────────────────────────────────────────────────

function pdf(file, pages) {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids = [];
  for (let p = 0; p < pages; p++) {
    let text = 'BT /F1 11 Tf 50 790 Td 14 TL';
    for (let l = 0; l < 52; l++) text += ' (Page ' + (p + 1) + ', line ' + (l + 1) + ': quarterly figures, notes and a table of numbers 1234 5678.) \'';
    text += ' ET';
    objs.push('<< /Length ' + text.length + ' >>\nstream\n' + text + '\nendstream');
    objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + objs.length + ' 0 R >>');
    kids.push(objs.length + ' 0 R');
  }
  objs[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pages + ' >>';
  let out = '%PDF-1.4\n';
  const at = [];
  objs.forEach((o, i) => { at.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const xref = out.length;
  out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  fs.writeFileSync(file, out, 'latin1');
}

function backgroundPages(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const para = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ';
  const article = '<!doctype html><meta charset="utf-8"><title>Article</title><body style="font:16px serif;max-width:760px;margin:auto">' +
    Array.from({ length: 300 }, (_, i) => '<h3>Section ' + i + '</h3><p>' + para.repeat(6) + '</p>').join('') + '</body>';
  for (let i = 0; i < 12; i++) writePng(path.join(dir, 'photo-' + i + '.png'), 1600, 1000, 500 + i);
  const gallery = '<!doctype html><meta charset="utf-8"><title>Gallery</title><body style="margin:0">' +
    Array.from({ length: 12 }, (_, i) => '<img src="photo-' + i + '.png" style="width:48%;margin:1%">').join('') + '</body>';
  const webapp = '<!doctype html><meta charset="utf-8"><title>Web app</title><style>.c{width:40px;height:40px;margin:4px;display:inline-block;' +
    'background:#48c;animation:s 1.2s linear infinite}@keyframes s{to{transform:rotate(360deg)}}</style><body><div id="f"></div>' +
    Array.from({ length: 60 }, () => '<i class="c"></i>').join('') +
    '<script>setInterval(()=>{const f=document.getElementById("f");const p=document.createElement("p");p.textContent=new Date()+" new message";' +
    'f.prepend(p);if(f.children.length>200)f.lastChild.remove();},500)</script></body>';
  const files = { 'article.html': article, 'gallery.html': gallery, 'webapp.html': webapp };
  for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), t);
  pdf(path.join(dir, 'report.pdf'), 40);
  return Object.keys(files).map(n => path.join(dir, n)).concat(path.join(dir, 'report.pdf'));
}

function startBackground(display, work) {
  const pages = backgroundPages(path.join(work, 'pages'));
  const electron = require(path.join(ROOT, 'node_modules', 'electron'));
  const env = Object.assign({}, process.env, { WAYLAND_DISPLAY: display, ...host.noDesktop(path.join(work, 'desktop')) });
  delete env.DISPLAY;
  delete env.ELECTRON_RUN_AS_NODE;
  return spawn(electron, [path.join(__dirname, 'background.js'), '--ozone-platform=wayland', '--mute-audio',
    '--proxy-server=127.0.0.1:9', '--user-data-dir=' + path.join(work, 'browser')].concat(pages),
  { env: host.walled(env), stdio: 'ignore', detached: true });
}

function stop(proc) {
  if (!proc || proc.exitCode !== null) return;
  try { process.kill(-proc.pid, 'SIGTERM'); } catch (_) {}
  const until = Date.now() + 5000;
  while (Date.now() < until && alive(proc.pid)) spawnSync('sleep', ['0.2']);
  try { process.kill(-proc.pid, 'SIGKILL'); } catch (_) {}
}

// ─── The friend's own open Evermist (--peer) ─────────────────────────────────

async function startPeer(app, appDir, display, work) {
  const port = 9300 + Math.floor(Math.random() * 500);
  const env = Object.assign({}, process.env, { WAYLAND_DISPLAY: display, ...host.noDesktop(path.join(work, 'desktop')) });
  delete env.DISPLAY;
  delete env.ELECTRON_RUN_AS_NODE;
  const proc = spawn(app, (appDir ? ['.'] : []).concat(['--ozone-platform=wayland', '--offscreen', '--mute-audio', '--proxy-server=127.0.0.1:9',
    '--disable-renderer-backgrounding', '--remote-debugging-port=' + port, '--user-data-dir=' + path.join(work, 'peer')]),
  { cwd: appDir || path.dirname(app), env: host.walled(env), stdio: 'ignore', detached: true });
  const t = await cdp.waitForTarget(port, x => x.url.includes('index.html') && !x.url.includes('mode=player'), 120000, 'the peer Evermist');
  const dm = await cdp.connect(t.webSocketDebuggerUrl, 'peer');
  await dm.waitFor('typeof _cpGridPicker !== "undefined" && !!_cpGridPicker', 120000, 'the peer to start');
  const marker = 'peer-' + Date.now();
  await dm.evaluate('localStorage.setItem("loadprobe-peer", ' + JSON.stringify(marker) + '); 0');
  dm.close();
  return { proc, port, marker };
}

async function checkPeer(peer) {
  const out = { alive: alive(peer.proc.pid) && peer.proc.exitCode === null };
  try {
    const t = (await cdp.listTargets(peer.port)).find(x => x.url.includes('index.html') && !x.url.includes('mode=player'));
    const dm = await cdp.connect(t.webSocketDebuggerUrl, 'peer');
    out.marker = await dm.evaluate('localStorage.getItem("loadprobe-peer")') === peer.marker;
    out.scenes = await dm.evaluate('sceneStore.listScenes().then(l => l.length)');
    out.responds = true;
    dm.close();
  } catch (e) { out.responds = false; out.why = e.message; }
  return out;
}

// Whether the hidden KWin still takes clients: its socket file outlives it, so only a connection tells.
function displayAlive(socket) {
  return new Promise(resolve => {
    const c = net.connect(socket, () => { c.destroy(); resolve(true); });
    c.on('error', () => resolve(false));
  });
}

async function main() {
  if (process.platform !== 'linux') throw new Error('the DM-PC mode is for the DM\'s Linux PC');
  if (sandboxed()) return 'outer';
  await host.takeTurn();
  // ⚠ 1024x768, THE RIG'S SIZE: on this desktop a virtual KWin of 1280x800 or larger was killed the moment a Chromium
  // window mapped on it, taking every app of the run with it.
  const display = host.onLinuxDesktop() ? await host.hiddenDisplay({ width: 1024, height: 768, outputs: 1, seconds: 3600 }) : null;
  if (host.onLinuxDesktop() && !display) throw new Error('no hidden screen');
  const built = path.join(ROOT, 'dist', 'linux-unpacked', 'evermist');
  const app = opt('--app', fs.existsSync(built) ? built : require(path.join(ROOT, 'node_modules', 'electron')));
  const appDir = app === built || has('--app') ? null : ROOT;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-dmpc-'));
  let bg = null, peer = null;
  const done = () => { stop(bg); if (peer) stop(peer.proc); fs.rmSync(work, { recursive: true, force: true }); };
  process.on('exit', done);
  try {
    if (!has('--no-sandbox')) { bg = startBackground(display, work); await sleep(10000); }
    if (display && !await displayAlive(display)) {
      throw new Error('the hidden KWin screen died while the background browser opened (KWin on this desktop has been ' +
        'seen to die when a Chromium window maps); nothing was measured, run it again');
    }
    if (has('--peer')) peer = await startPeer(app, appDir, display, work);
    const sandbox = has('--no-sandbox') ? '' : 'office laptop: CPUs ' + process.env[SCOPED] + ' (4 cores with SMT) at 200% quota, ' +
      'MemoryMax 5G for Evermist and a background browser (3 saved pages, a 40-page PDF)';
    const probeArgs = [path.join(__dirname, 'probe.js'), '--app', app, '--app-flag=--ozone-platform=wayland', '--app-flag=--offscreen', '--out', OUT, '--no-open']
      .concat(appDir ? ['--app-dir', appDir] : [], has('--software') ? SOFTWARE.map(f => '--app-flag=' + f) : [],
        argv.filter(a => a.startsWith('--hold=')), sandbox ? ['--sandbox', sandbox + (has('--software') ? '; software drawing' : '; GPU')] : []);
    const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1', WAYLAND_DISPLAY: display, ...host.noDesktop(path.join(work, 'desktop')) });
    delete env.DISPLAY;
    const code = await new Promise(r => spawn(app, probeArgs, { env: host.walled(env), stdio: 'inherit' }).on('exit', r));
    if (peer) {
      const p = await checkPeer(peer);
      console.log('peer Evermist after the probe: ' + JSON.stringify(p));
      if (!(p.alive && p.responds && p.marker && p.scenes === 0)) process.exitCode = 1;
    }
    console.log('reports in ' + OUT);
    if (code) process.exitCode = code;
  } finally { done(); }
}

// The run's exit is explicit, since the hidden KWin is a child that would keep it alive; the outer process waits for
// the sandboxed one instead.
main().then(r => { if (r !== 'outer') process.exit(); }, e => { console.error('dmpc: ' + e.message); process.exit(1); });
