'use strict';
// bake-site-fog-still.js - the home page splash's still frame (site/img/bg/fog-still.jpg): the page's own live fog
// with every section fogged and nothing else on screen, rendered once in headless Chromium so the splash is a plain
// picture with no program to build. Run again only when the fog's look changes, inside the capped sandbox:
//   systemd-run --user --scope -p CPUQuota=200% -p MemoryMax=3G -p CPUWeight=idle -- \
//     node tools/bake-site-fog-still.js <chromium binary> site/img/bg/fog-still.jpg
const { spawn } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');

const [exe, out] = process.argv.slice(2);
const W = 1920, H = 1080, PORT = 9600 + Math.floor(Math.random() * 300);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SITE = path.join(__dirname, '..', 'site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

async function main() {
  const srv = await new Promise((resolve) => { const s = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = path.join(SITE, rel.endsWith('/') ? rel + 'index.html' : rel);
    if (!f.startsWith(SITE) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  }).listen(0, '127.0.0.1', () => resolve(s)); });
  const browser = spawn(exe, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars',
    '--window-size=' + W + ',' + H, '--remote-debugging-port=' + PORT, '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'fs-')), '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let list = null;
  for (let i = 0; i < 100 && !list; i++) { await sleep(200); try { list = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json(); } catch { /* not up */ } }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  console.log('browser up'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  // Every section starts fogged: the clear first screen (data-seed) is unmarked before the fog reads it.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return;
    if (n.hasAttribute('data-seed')) n.removeAttribute('data-seed'); if (n.querySelectorAll) n.querySelectorAll('[data-seed]').forEach((e) => e.removeAttribute('data-seed')); }))).observe(document, { childList: true, subtree: true });` });
  await send('Page.navigate', { url: 'http://127.0.0.1:' + srv.address().port + '/' });
  console.log('loading'); await sleep(25000);
  await send('Runtime.evaluate', { expression: `(() => { const s = document.createElement('style'); s.textContent = 'body *:not(canvas){visibility:hidden!important} #splash{display:none!important} canvas.pagefog{visibility:visible!important}'; document.head.appendChild(s); })()` });
  console.log('hiding the page'); await sleep(4000);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log('wrote', out, fs.statSync(out).size, 'bytes');
  ws.close(); browser.kill(); srv.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
