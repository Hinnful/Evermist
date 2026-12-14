'use strict';
// probe.js — the load probe. Run by the installed Evermist itself as Node (ELECTRON_RUN_AS_NODE=1, from Замер.cmd or
// zamer.sh), it starts a second Evermist on a throwaway profile, builds a test library, adds one layer per step with
// a label on the DM window, reads memory, CPU and fps, closes its Evermist, deletes the profile and writes one report.
//
// ⚠ IT NEVER TOUCHES THE FRIEND'S OWN EVERMIST: its own profile (--user-data-dir), its own lock, and it closes only
// the process it started. ⚠ NO UPDATE DOWNLOAD: the probe's copy reaches the network only through a proxy to nowhere.

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
let cdp;
try { cdp = require('./cdp'); } catch (_) { cdp = require('../rig/cdp'); }
const { STEPS, prepTasks, makeImages, recordVideo, VIDEO } = require('./steps');
const sample = require('./sample');
const report = require('./report');

const DM_READY = 'typeof _cpGridPicker !== "undefined" && !!_cpGridPicker';
// The rig's switches (tools/rig/run.js): a window behind another keeps painting, and the run makes no sound.
const KEEP_PAINTING = ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'];
const NO_UPDATE = ['--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>'];
const TV_SIZE = { w: 1920, h: 1080 };
const LOCK = path.join(os.tmpdir(), 'evermist-loadprobe.lock');
// ⚠ EVERY WAIT IS CAPPED, so a weak machine gives a shorter report instead of a run nobody waits out: a prep task at
// 3 minutes and the whole prep at 8, a step's setup at 2, and no step starts once the run has passed 25.
const PREP_TASK_MS = 3 * 60000, PREP_MS = 8 * 60000, STEP_SETUP_MS = 2 * 60000, RUN_MS = 25 * 60000;

// Resolves with the promise's value, or `late` once `ms` has passed; the work itself is not stopped.
function within(promise, ms, late) {
  let timer;
  return Promise.race([promise, new Promise(r => { timer = setTimeout(() => r(late), ms); })]).finally(() => clearTimeout(timer));
}
const LATE = { late: true };

function parseArgs(argv) {
  const a = { app: process.execPath, appDir: null, appFlags: [], hold: 20, out: null, open: true, sandbox: '' };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    const val = () => argv[++i];
    if (t === '--app') a.app = val();
    else if (t === '--app-dir') a.appDir = val();
    else if (t.startsWith('--app-flag=')) a.appFlags.push(t.slice(11));
    else if (t.startsWith('--hold=')) a.hold = Math.max(3, Number(t.slice(7)) || 20);
    else if (t === '--out') a.out = val();
    else if (t === '--no-open') a.open = false;
    else if (t === '--sandbox') a.sandbox = val();
    else throw new Error('unknown option ' + t);
  }
  return a;
}

const say = s => console.log(s);
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function takeLock() {
  for (let i = 0; i < 2; i++) {
    try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const holder = Number(fs.readFileSync(LOCK, 'utf8'));
      if (holder > 0 && alive(holder)) throw new Error('another probe run is going (pid ' + holder + '); one at a time');
      fs.unlinkSync(LOCK);
    }
  }
  process.once('exit', () => { try { if (fs.readFileSync(LOCK, 'utf8') === String(process.pid)) fs.unlinkSync(LOCK); } catch (_) {} });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
  });
}

// The report goes beside the script, unless that is a temp folder (a zip opened without unpacking) or read-only.
function reportDir(wanted) {
  const tries = [wanted, path.resolve(__dirname).startsWith(path.resolve(os.tmpdir())) ? null : __dirname,
    path.join(os.homedir(), 'Documents'), os.homedir()].filter(Boolean);
  for (const d of tries) {
    try { fs.mkdirSync(d, { recursive: true }); fs.accessSync(d, fs.constants.W_OK); return d; } catch (_) {}
  }
  return os.tmpdir();
}

function launch(args, profile, port) {
  const argv = (args.appDir ? ['.'] : []).concat(KEEP_PAINTING, ['--mute-audio'], NO_UPDATE, args.appFlags,
    ['--remote-debugging-port=' + port, '--user-data-dir=' + profile]);
  const env = Object.assign({}, process.env);
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.GOOGLE_CLIENT_ID;
  delete env.GOOGLE_CLIENT_SECRET;
  return spawn(args.app, argv, { cwd: args.appDir || path.dirname(args.app), env, stdio: ['ignore', 'ignore', 'pipe'], detached: process.platform !== 'win32', windowsHide: false });
}

const DM_TARGET = t => t.url.includes('index.html') && !t.url.includes('mode=player') && !t.url.includes('pane=');

// The DM window's session, attached again if its socket drops; the report names each time it did.
function resilient(port, first, notes) {
  let s = first;
  const again = async why => {
    const t = await cdp.waitForTarget(port, DM_TARGET, 30000, 'the DM window');
    notes.push('the connection to the DM window dropped (' + why + ') and was attached again');
    s = await cdp.connect(t.webSocketDebuggerUrl, 'dm');
  };
  const call = name => async (...a) => {
    try { return await s[name](...a); } catch (e) {
      if (!/socket (is )?closed/.test(e.message)) throw e;
      await again(e.message);
      return s[name](...a);
    }
  };
  const r = { evaluate: call('evaluate'), readBig: call('readBig'), send: call('send'), close: () => s.close() };
  r.waitFor = async (expr, ms, what) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      if (await r.evaluate('!!(' + expr + ')').catch(() => false)) return true;
      await sleep(150);
    }
    throw new Error('timed out after ' + ms / 1000 + ' s waiting for ' + what);
  };
  return r;
}

// The DM window, attached. A start with no WebGL makes the app start itself again on the same switches (main.js), so a
// first process that quits early is waited past: the debugging port comes back with the new one.
async function attachDm(state, port) {
  const target = await cdp.waitForTarget(port, DM_TARGET, 180000, 'the DM window');
  const dm = resilient(port, await cdp.connect(target.webSocketDebuggerUrl, 'dm'), state.notes);
  await dm.waitFor(DM_READY, 180000, 'the DM window to finish starting');
  if (state.proc.exitCode !== null) state.notes.push('Evermist started itself again (no WebGL on the first start)');
  return dm;
}

async function emulateTv(session, withApp) {
  await session.send('Emulation.setDeviceMetricsOverride', { width: TV_SIZE.w, height: TV_SIZE.h, deviceScaleFactor: 1, mobile: false,
    screenWidth: TV_SIZE.w, screenHeight: TV_SIZE.h, positionX: 0, positionY: 0 });
  if (withApp) await session.evaluate('syncSize(); viewportDirty = true; scheduleRender(); 0');
}

async function appFacts(state, dm, port) {
  const f = {};
  f.version = await dm.evaluate('window.electronAPI.getAppVersion()').catch(() => null);
  f.packaged = !state.args.appDir;
  f.softwareDrawing = await dm.evaluate('pixiRendererIsSoftware()').catch(() => null);
  const gl = await dm.evaluate(`(() => { const g = document.createElement('canvas').getContext('webgl');
    const x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()`).catch(() => '');
  let devices = '';
  try {
    const b = await cdp.connectBrowser(port);
    const info = await b.send('SystemInfo.getInfo', {}, 15000);
    devices = (info.gpu.devices || []).map(d => d.deviceString).filter(Boolean).join(' + ');
    b.close();
  } catch (_) {}
  f.gpu = [devices, gl && gl !== devices ? 'WebGL: ' + gl : ''].filter(Boolean).join('; ') || null;
  const d = await dm.evaluate('window.electronAPI.listDisplays()').catch(() => null);
  f.screens = d && d.displays ? d.displays.map(x => x.size.width * x.scaleFactor + 'x' + x.size.height * x.scaleFactor +
    ' at ' + Math.round(x.scaleFactor * 100) + '%' + (x.internal ? ' (built-in)' : '')).join(', ') : null;
  return f;
}

// Not awaited: on a saturated machine the page takes seconds to answer, and the label is no reason to wait.
async function label(dm, text) {
  dm.evaluate(`(() => { let el = document.getElementById('loadprobe-label');
    if (!el) { el = document.createElement('div'); el.id = 'loadprobe-label';
      el.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483647;pointer-events:none;padding:4px 8px;' +
        'background:rgba(0,0,0,.75);color:#fff;font:12px/16px sans-serif;border-radius:4px';
      document.body.appendChild(el); }
    el.textContent = ${JSON.stringify(text)}; return 0; })()`, 60000).catch(() => {});
}

// Closes only what this probe started: the app's own close (SIGTERM / taskkill without /F), then the hard kill.
async function closeApp(state) {
  const pids = [...new Set([state.browserPid, state.proc && state.proc.pid].filter(Boolean))];
  for (const pid of pids) {
    if (!alive(pid)) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid)], { stdio: 'ignore', timeout: 15000 });
    else { try { process.kill(pid, 'SIGTERM'); } catch (_) {} }
  }
  const until = Date.now() + 30000;
  while (Date.now() < until && pids.some(alive)) await sleep(250);
  for (const pid of pids.filter(alive)) {
    state.notes.push('Evermist did not close in 30 s and was stopped');
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', timeout: 15000 });
    else { try { process.kill(-pid, 'SIGKILL'); } catch (_) {} try { process.kill(pid, 'SIGKILL'); } catch (_) {} }
  }
  await sleep(1000);
}

async function removeWork(dir) {
  for (let i = 0; i < 40; i++) {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    if (!fs.existsSync(dir)) return true;
    await sleep(500);
  }
  return false;
}

function openFolder(file) {
  const opts = { detached: true, stdio: 'ignore' };
  try {
    if (process.platform === 'win32') spawn('explorer.exe', ['/select,', file], opts).unref();
    else if (process.platform === 'darwin') spawn('open', ['-R', file], opts).unref();
    else spawn('xdg-open', [path.dirname(file)], opts).unref();
  } catch (_) {}
}

async function main() {
  const runStart = Date.now();
  const args = parseArgs(process.argv.slice(2));
  takeLock();
  const state = { args, proc: null, browserPid: null, notes: [], work: null };
  const data = { started: new Date().toISOString().slice(0, 16).replace('T', ' '), holdS: args.hold, sandbox: args.sandbox || undefined, steps: [], notes: state.notes };
  const cleanup = async () => { state.closing = true; await closeApp(state); if (state.work) data.profileRemoved = await removeWork(state.work); };
  process.on('SIGINT', () => { cleanup().finally(() => process.exit(130)); });

  say('Замер Evermist: не трогай мышь и клавиатуру, пока он идёт (около 10 минут).');
  data.before = await report.machineLoad(3000);
  data.hardware = report.hardware();
  state.work = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-probe-'));
  say('Готовлю тестовые карты...');
  const files = makeImages(path.join(state.work, 'files'));
  const port = await freePort();
  state.proc = launch(args, path.join(state.work, 'profile'), port);
  state.proc.on('error', e => state.notes.push('Evermist could not start: ' + e.message));
  let appLog = '';
  state.proc.stderr.on('data', d => { appLog = (appLog + d).slice(-4000); });
  state.proc.on('exit', (code, sig) => state.closing || state.notes.push('the probe\'s Evermist process ended (' + (sig || code) + ')'));
  const windows = new Map();
  try {
    say('Запускаю Evermist...');
    const dm = await attachDm(state, port);
    const held = await dm.evaluate('(async () => { for (let i = 0; i < 250; i++) { try { return (await sceneStore.listScenes()).length; } catch (_) { await new Promise(r => setTimeout(r, 200)); } } return -1; })()', 90000);
    if (held !== 0) throw new Error('the probe\'s Evermist did not open an empty library (' + held + '); stopped before touching anything');
    await dm.evaluate('(() => { const b = document.getElementById("gpu-notice-ok"); if (b) b.click(); return 0; })()');
    windows.set('DM', dm);
    data.app = await appFacts(state, dm, port);
    await label(dm, 'Замер: подготовка, не трогай мышь');
    try {
      const v = await within(recordVideo(dm, path.join(state.work, 'files')), 90000, LATE);
      if (v === LATE) throw new Error('the recording did not finish within 90 s');
      files.video = v.file;
      data.video = { mime: v.mime, w: VIDEO.w, h: VIDEO.h, fps: VIDEO.fps, seconds: VIDEO.seconds, bytes: fs.statSync(v.file).size };
    } catch (e) {
      files.videoWhy = 'the test video could not be recorded here (' + String(e.message || e).slice(0, 160) + ')';
      state.notes.push(files.videoWhy + '; the animated map step is skipped');
    }
    const ctx = {
      dm, files, windows, ids: {},
      settle: (expr, ms) => dm.waitFor(expr, ms, expr).catch(() => false),
      poll: async (s, expr, ms) => !!s && await s.waitFor(expr, ms, expr).then(() => true, () => false),
      // Several calls in one round trip; resolves with the refusals, each named by its tool.
      tools: calls => dm.evaluate('(async () => { const out = []; for (const c of ' + JSON.stringify(calls) + ') {' +
        ' const r = await _mcpAnswer(c); if (!r || r.isError) out.push(c.tool + ": " + (r ? r.text : "no answer")); } return out; })()', 600000),
      // A layer added while the TV shows the map: Claude's tools refuse that map, so the refusal is lifted for these calls.
      tvTools: calls => dm.evaluate('(async () => { const keep = sceneOnTv; sceneOnTv = () => false; const out = []; try {' +
        ' for (const c of ' + JSON.stringify(calls) + ') { const r = await _mcpAnswer(c); if (!r || r.isError) out.push(c.tool + ": " + (r ? r.text : "no answer")); }' +
        ' } finally { sceneOnTv = keep; } return out; })()', 600000),
      attach: async (match, name) => {
        const t = await cdp.waitForTarget(port, match, 100000, name);
        // ⚠ ONE SESSION PER WINDOW: Two maps can turn the TV window itself into the two-map shell, and two readers on
        // one window would each reset the other's frame count.
        for (const [other, o] of windows) if (o.targetId === t.id) { try { o.close(); } catch (_) {} windows.delete(other); }
        const s = await cdp.connect(t.webSocketDebuggerUrl, name);
        s.targetId = t.id;
        await s.waitFor('!document.hidden', 30000, name + ' to show').catch(() => {});
        await emulateTv(s, name === 'TV').catch(() => {});
        windows.set(name, s);
        return s;
      },
      dropGone: async () => {
        const ids = new Set((await cdp.listTargets(port)).map(t => t.id));
        for (const [name, s] of windows) if (s.targetId && !ids.has(s.targetId)) { try { s.close(); } catch (_) {} windows.delete(name); }
      },
    };
    data.prep = [];
    const prepUntil = Date.now() + PREP_MS;
    for (const [what, calls] of prepTasks(ctx)) {
      if (Date.now() > prepUntil) { data.prep.push({ what, s: 0, failed: 'not made: the preparation ran past 8 minutes' }); continue; }
      await label(dm, 'Замер: подготовка (' + what + '), не трогай мышь');
      say('Подготовка: ' + what);
      const t0 = Date.now();
      const r = await within(ctx.tools(calls).catch(e => [String(e.message || e)]), PREP_TASK_MS, LATE);
      const rec = { what, s: Math.round((Date.now() - t0) / 100) / 10 };
      if (r === LATE) rec.failed = 'not finished within 3 minutes';
      else if (r.length) rec.failed = r.join(' ').slice(0, 300);
      if (rec.failed && what === 'the animated map') files.videoWhy = 'the app did not take the test video: ' + rec.failed;
      data.prep.push(rec);
    }
    await sleep(5000);
    for (let i = 0; i < STEPS.length; i++) {
      if (Date.now() - runStart > RUN_MS) {
        state.notes.push('the run passed 25 minutes, so steps ' + (i + 1) + ' to ' + STEPS.length + ' were not measured');
        break;
      }
      const step = STEPS[i], rec = { n: i + 1, name: step.name };
      if (!await cdp.listTargets(port).then(l => l.some(DM_TARGET), () => false)) throw new Error('Evermist closed by itself before step ' + (i + 1));
      await label(dm, 'Замер: шаг ' + (i + 1) + ' из ' + STEPS.length + ', не трогай мышь');
      say('Шаг ' + (i + 1) + ' из ' + STEPS.length + ': ' + step.name);
      const t0 = Date.now();
      try {
        const r = await within(step.run(ctx), STEP_SETUP_MS, LATE);
        if (r === LATE) rec.error = 'the layer did not arrive within 2 minutes; measured as it was';
        else rec.check = r || undefined;
      } catch (e) { rec.error = String(e.message || e).slice(0, 300); }
      rec.setupS = Math.round((Date.now() - t0) / 100) / 10;
      await ctx.dropGone().catch(() => {});
      await sleep(3000);
      Object.assign(rec, await sample.hold(dm, windows, args.hold));
      if (rec.browserPid && !state.browserPid && process.platform === 'linux') {
        try { data.app.cgroup = fs.readFileSync('/proc/' + rec.browserPid + '/cgroup', 'utf8').trim().split('/').slice(-2).join('/'); } catch (_) {}
      }
      if (rec.browserPid) state.browserPid = rec.browserPid;
      data.steps.push(rec);
    }
    const up = await dm.evaluate('window.electronAPI.getUpdateState()').catch(() => null);
    data.app.update = up ? up.state + (up.message ? ' (' + String(up.message).slice(0, 120) + ')' : '') + (/^(none|error)$/.test(up.state) ? ', nothing downloaded' : '') : 'unknown';
    await label(dm, 'Замер: готово, закрываю');
  } catch (e) {
    state.notes.push('the run stopped: ' + String(e.message || e).slice(0, 400));
  }
  data.app = data.app || {};
  data.totalMin = Math.round((Date.now() - runStart) / 6000) / 10;
  data.appLog = appLog.split('\n').filter(l => /error|fatal|crash|gpu/i.test(l)).slice(-15);
  say('Закрываю Evermist замера...');
  await cleanup();
  if (!data.profileRemoved) state.notes.push('the probe\'s temporary folder could not be deleted');
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '-');
  const file = path.join(reportDir(args.out), 'Замер Evermist ' + stamp + '.txt');
  report.write(file, data);
  say('Готово. Отчёт: ' + path.basename(file));
  if (args.open) openFolder(file);
}

main().catch(e => { console.error('Замер не удался: ' + (e && e.message)); process.exitCode = 1; });
