'use strict';
// site-check.js - the home page on a machine like a weak Windows laptop: Chrome or Edge on a CI machine with no
// graphics chip, so the fog's programs go through Windows' own shader compiler and draw in software, on a 10 Mbit
// line, with motion on as on a visitor's laptop. It reports when the page shows, when the fog appears, when the splash has melted away, freezes on the first
// click and the brush, and frame rates, and writes a filmstrip of the load. Frame rates say little about real
// hardware; times to show and freezes do. Run by `.github/workflows/site-check.yml`.
// Usage: node tools/site-check.js <url or site folder> <chrome|edge> <out folder>

const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const [target, which, outDir] = process.argv.slice(2);
const EXE = {
  chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
}[which] || which;
const W = 1366, H = 768, PORT = 9300 + Math.floor(Math.random() * 500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(outDir, { recursive: true });
const T0 = Date.now();
const log = (...a) => console.log('[' + ((Date.now() - T0) / 1000).toFixed(1) + ' s]', ...a);
// Software drawing can take seconds a frame, so every step has a ceiling and the run reports what it reached.
const r = { url: target, browser: which, reached: 'start' };
let browser = null;
function finish() {
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(r, null, 2));
  const fr = (f) => !f ? 'not reached' : f.timeout ? 'no frame within the limit' : f.fps + ' fps, middle frame ' + f.middle + ' ms, ' + f.over50 + ' over 50 ms' + (f.freezes ? '; freezes ' + f.freezes.count + ', longest ' + f.freezes.longest + ' ms' : '');
  const fz = r.loadFreezes ? r.loadFreezes.count + ', longest ' + r.loadFreezes.longest + ' ms, total ' + r.loadFreezes.total + ' ms' : 'not reached';
  const md = ['### ' + which + ' - ' + r.url, '', '| | |', '|---|---|', '| Reached | ' + r.reached + ' |', '| Renderer | ' + (r.renderer || '?') + ' |', '| Motion | ' + (r.motion || '?') + ' |',
    '| First text | ' + r.firstText + ' ms |', '| Fog shown | ' + r.fogShown + ' ms |', '| Splash gone | ' + r.splashGone + ' ms |', '| Page loaded | ' + r.loaded + ' ms |', '| Freezes while loading | ' + fz + ' |',
    '| Fog start steps | ' + (r.fogSteps || 'none marked') + ' |',
    '| Fog sharpness after load | ' + (r.fogCanvas || '?') + ' |', '| Idle | ' + fr(r.idle) + ' |', '| First click on the fog | ' + fr(r.firstClick) + ' |', '| Brush | ' + fr(r.brush) + ' |', '| Scroll | ' + fr(r.scroll) + ' |', ''].join('\n');
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  if (browser) browser.kill();
  process.exit(0);
}
setTimeout(() => { log('time is up at', r.reached); finish(); }, (+process.env.LIMIT_MIN || 9) * 60000);

// A site folder is served from here, so a branch is checked before it lands.
function serve(dir) {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png',
    '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const file = path.join(dir, rel.endsWith('/') ? rel + 'index.html' : rel);
      if (!file.startsWith(path.resolve(dir)) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + srv.address().port + '/'));
  });
}

async function main() {
  const url = /^https?:/.test(target) ? target : await serve(path.resolve(target));
  r.url = url; log('opening', url, 'in', EXE);
  browser = spawn(EXE, ['--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=' + (process.env.ANGLE || 'd3d11-warp'),
    '--window-size=' + W + ',' + H, '--remote-debugging-port=' + PORT, '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'sc-')),
    '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let list = null;
  for (let i = 0; i < 100 && !list; i++) { await sleep(200); try { list = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); } catch { /* not up yet */ } }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  const send = (method, params = {}, ms = 90000) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); log(method, 'gave no answer in', ms / 1000, 's'); res({ timeout: true }); } }, ms); });
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', ...extra });

  await send('Page.enable');
  // Windows Server ships with animations off and the browser reports that as reduced motion, which stills the fog.
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 10 * 125000, uploadThroughput: 2 * 125000 });
  // From the first byte: every freeze over 50 ms, and the moment the fog lets the page show.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lt = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
    const __iv = setInterval(() => { const h = document.documentElement; if (!h) return;
      if (h.classList.contains('fog-boot')) window.__on = 1; else if (window.__on) { window.__shown = performance.now(); clearInterval(__iv); } }, 16);` });

  r.reached = 'loading'; log('loading');
  const t0 = Date.now(); send('Page.navigate', { url });
  for (const ms of [500, 1000, 2000, 3000, 5000, 8000]) {
    while (Date.now() - t0 < ms) await sleep(20);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 }, 20000);
    if (shot.result) fs.writeFileSync(path.join(outDir, 'load-' + ms + 'ms.jpg'), Buffer.from(shot.result.data, 'base64'));
  }
  for (let i = 0; i < 60 && !(await ev('window.__shown')); i++) await sleep(250);
  log('page shown');
  await sleep(3000);
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  r.renderer = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? (x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'webgl') : 'no webgl'; })()`);
  r.motion = await ev(`matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'normal'`);
  Object.assign(r, await ev(`({ firstText: Math.round((performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || -1),
    fogShown: Math.round(window.__shown || -1), loaded: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd) })`));
  const freezes = async (from) => ev(`(() => { const l = window.__lt.filter((e) => e[0] >= ${from}); return { count: l.length, longest: Math.max(0, ...l.map((e) => e[1])), total: l.reduce((a, e) => a + e[1], 0) }; })()`);
  r.loadFreezes = await freezes(0);
  // The fog marks each step of its start (sf-app.js): when its script ran, got its drawing surface, sent its
  // programs to compile, had its clouds, had its programs back, and drew its first frame.
  r.fogSteps = await ev(`performance.getEntriesByType('mark').filter((m) => m.name.startsWith('fog:')).map((m) => m.name.slice(4) + ' ' + Math.round(m.startTime) + ' ms').join(', ')`);
  // The splash (sf-splash.js) leaves once its melt ends: the moment the visitor has the whole page.
  for (let i = 0; i < 40 && !(await ev(`performance.getEntriesByName('splash:gone').length`)); i++) await sleep(250);
  r.splashGone = await ev(`Math.round((performance.getEntriesByName('splash:gone')[0] || {}).startTime || -1)`);
  r.fogCanvas = await ev(`(() => { const c = document.querySelector('canvas.pagefog'); return c ? c.width + ' x ' + c.height + ' for a ' + innerWidth + ' px wide window' : 'no fog'; })()`);
  log('loaded', JSON.stringify(r));
  // Frames over a window: how many a second, the middle frame, and the ones over 50 ms.
  const frames = (ms) => ev(`new Promise((res) => { const ts = [], s = performance.now(); (function f(t) { ts.push(t); if (t - s < ${ms}) requestAnimationFrame(f);
    else { const d = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); res({ fps: +(d.length / ((ts.at(-1) - ts[0]) / 1000)).toFixed(1), middle: Math.round(d[d.length >> 1]), over50: d.filter((x) => x > 50).length }); } })(s); })`);
  r.reached = 'idle'; r.idle = (await frames(5000)) || { timeout: true }; log('idle', JSON.stringify(r.idle));

  // A spot of fog on screen, picked by asking the fog itself; then a real click there and a real drag.
  await ev('scrollTo(0, innerHeight * 1.4)'); await sleep(2500);
  const spot = await ev(`(() => { for (let y = 60; y < innerHeight - 120; y += 30) for (let x = 20; x < innerWidth - 360; x += 30)
    if (window._fog && window._fog.fogAt(x + scrollX, y + scrollY) > .8 && !document.elementFromPoint(x, y).closest('a,button,.dock')) return [x, y]; return null; })()`);
  r.spot = spot; r.reached = 'first click'; log('fog spot', JSON.stringify(spot));
  if (spot) {
    let now = await ev('performance.now()');
    const after = frames(4000);
    await mouse('mouseMoved', spot[0], spot[1]); await mouse('mousePressed', spot[0], spot[1], { clickCount: 1 }); await mouse('mouseReleased', spot[0], spot[1], { clickCount: 1 });
    r.firstClick = { ...((await after) || { timeout: true }), freezes: await freezes(now) }; log('first click', JSON.stringify(r.firstClick)); r.reached = 'brush';
    now = await ev('performance.now()');
    const during = frames(3000);
    await mouse('mousePressed', spot[0], spot[1], { clickCount: 1 });
    for (let k = 1; k <= 20; k++) { await mouse('mouseMoved', spot[0] + k * 15, spot[1] + Math.round(Math.sin(k / 3) * 20), { buttons: 1 }); await sleep(60); }
    await mouse('mouseReleased', spot[0] + 300, spot[1], { clickCount: 1 });
    r.brush = { ...((await during) || { timeout: true }), freezes: await freezes(now) }; log('brush', JSON.stringify(r.brush));
  }
  r.reached = 'scroll';
  const now = await ev('performance.now()');
  const scrolling = frames(5000);
  for (let k = 0; k < 50; k++) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: W / 2, y: H / 2, deltaX: 0, deltaY: 120 }); await sleep(90); }
  r.scroll = { ...((await scrolling) || { timeout: true }), freezes: await freezes(now) }; log('scroll', JSON.stringify(r.scroll)); r.reached = 'end';
  const end = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
  if (end.result) fs.writeFileSync(path.join(outDir, 'after-scroll.jpg'), Buffer.from(end.result.data, 'base64'));

  finish();
}
main().catch((e) => { console.error(e); r.error = String(e); finish(); });
