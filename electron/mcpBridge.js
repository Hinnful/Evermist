'use strict';
// mcpBridge.js — the Claude connection's door into the running app. A server on 127.0.0.1 takes each
// tool call from electron/mcpShim.js, asks the DM window (src/mcp/mcpTools.js) and hands back its answer.
// Its port and a per-launch key sit in userData/mcp.json, which only this user can read. It also builds
// the Claude desktop extension Settings' Connect opens, and keeps Settings' Disconnect in userData/claude.json:
// { off, seen }, read by no earlier release, so a rollback leaves Claude answering.

const { app, ipcMain, shell } = require('electron');
const crypto = require('crypto');
const http = require('http');
const path = require('path');
const fs = require('fs');
const archiver = require('archiver');
const { mcpManifest } = require('./mcpConfig.js');
const { TOOLS, SLOW, MAX_CALL_BYTES, tooLarge, callRoute, runningCalls } = require('./mcpShim.js');

const REPLY_MS = 20000;
const SLOW_MS = 300000;   // a PDF book is read, a folder of maps imported
const pending = new Map();
const running = runningCalls();
let getDmWin = () => null;
let sendTo = () => {};
let openUnseen = () => {};
let ready = false;
let lastCall = Date.now();
let nextId = 1;
let stateFile = '';
let state = { off: false, seen: false };

const OFF_TEXT = 'The Claude connection is turned off in Evermist\'s Settings. Press Connect there to turn it back on.';

function readState(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { off: j.off === true, seen: j.seen === true };
  } catch (_) { return { off: false, seen: false }; }
}

function setState(patch) {
  const next = { ...state, ...patch };
  if (next.off === state.off && next.seen === state.seen) return;
  state = next;
  try { fs.writeFileSync(stateFile, JSON.stringify(state)); } catch (err) { console.error('[mcp] the Claude connection state could not be written down:', err); }
}

// The DM window says so once its handler is listening; a call before that is told to wait.
ipcMain.on('mcp-ready', (event) => {
  const win = getDmWin();
  if (win && event.sender === win.webContents) ready = true;
});

// A reply carrying `progress: [done, total]` is how far a long call has come, and the call goes on.
ipcMain.on('mcp-reply', (event, id, result) => {
  const win = getDmWin();
  if (!win || event.sender !== win.webContents) return;
  if (result && Array.isArray(result.progress)) { running.progress(id, result.progress[0], result.progress[1]); return; }
  const p = pending.get(id);
  if (p) { pending.delete(id); p(result); }
});

function askDmWindow(tool, args) {
  const win = getDmWin();
  const route = callRoute(!!win && !win.isDestroyed(), ready);
  if (route === 'open') openUnseen();
  if (route !== 'ask') return Promise.resolve({ starting: true, text: 'Evermist is still starting. Try again in a moment.', isError: true });
  const busy = running.busy(tool, args);
  if (busy) return Promise.resolve({ text: busy, isError: true });
  const id = nextId++;
  running.start(id, tool, args, SLOW.has(tool));
  return new Promise(resolve => {
    // ⚠ THE WINDOW'S LATE ANSWER STILL ENDS THE CALL: `pending` keeps it past the timer, so a same call is refused
    // until the work is really done.
    const timer = setTimeout(() => resolve({ text: running.overdue(id), isError: false }), SLOW.has(tool) ? SLOW_MS : REPLY_MS);
    pending.set(id, (r) => { clearTimeout(timer); running.end(id); resolve(r || { text: 'Evermist gave no answer.', isError: true }); });
    sendTo(win, 'mcp-request', { id, tool, args: { ...args, _call: id } });
  });
}

function sameKey(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ⚠ A WEB PAGE CAN POST TO 127.0.0.1 TOO. The key refuses it, and so does any Origin header: the shim sends none.
function serve(token) {
  return http.createServer((req, res) => {
    const reply = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.method !== 'POST' || req.url !== '/call' || req.headers.origin || !sameKey(req.headers['x-evermist-token'], token)) {
      reply(403, { text: 'Refused.', isError: true });
      req.resume();
      return;
    }
    // ⚠ A CALL TOO LARGE IS READ TO ITS END AND ANSWERED 413. A dropped socket reads to the shim as a closed app.
    const chunks = [];
    let bytes = 0;
    req.on('data', c => { bytes += c.length; if (bytes <= MAX_CALL_BYTES) chunks.push(c); });
    req.on('end', async () => {
      if (bytes > MAX_CALL_BYTES) { reply(413, { text: tooLarge(bytes), isError: true }); return; }
      let call;
      try { call = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { reply(400, { text: 'Unreadable request.', isError: true }); return; }
      lastCall = Date.now();
      if (state.off) { reply(200, { text: OFF_TEXT, isError: true }); return; }
      setState({ seen: true });
      reply(200, await askDmWindow(String(call.tool || ''), call.args && typeof call.args === 'object' ? call.args : {}));
    });
  });
}

// How Claude starts this same app unseen: the installed executable, or Electron on this folder under `npm start`.
// ⚠ AN APPIMAGE RUNS FROM A MOUNT THAT IS GONE ONCE IT QUITS, so the .AppImage file itself is what starts it.
// ⚠ A MAC COPY OUTSIDE Applications runs from the .dmg or a random read-only path that is gone once it quits,
// so it names the copy in Applications, where the update's move puts it.
function launchCommand() {
  if (process.env.APPIMAGE) return [process.env.APPIMAGE];
  if (!app.isPackaged) return [process.execPath, app.getAppPath()];
  if (process.platform === 'darwin' && !app.isInApplicationsFolder()) {
    const bundle = path.resolve(process.execPath, '..', '..', '..');
    return [path.join('/Applications', path.basename(bundle), 'Contents', 'MacOS', path.basename(process.execPath))];
  }
  return [process.execPath];
}

// The extension is a zip Claude installs: the manifest, and the shim as its server.
function buildExtension(addressFile) {
  const out = path.join(app.getPath('userData'), 'mcp', 'Evermist.mcpb');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const manifest = mcpManifest({ version: app.getVersion(), tools: TOOLS, addressFile, launch: launchCommand() });
  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(out);
    const zip = archiver('zip', { zlib: { level: 6 } });
    stream.on('close', () => resolve(out));
    // Windows refuses the write while Claude still holds the last extension open.
    stream.on('error', reject);
    zip.on('error', reject);
    zip.pipe(stream);
    zip.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });
    zip.append(fs.readFileSync(path.join(__dirname, 'mcpShim.js')), { name: 'server/index.js' });
    zip.finalize();
  });
}

function register(ctx) {
  getDmWin = ctx.getDmWin;
  sendTo = ctx.sendTo;
  openUnseen = ctx.openUnseen;
  const addressFile = path.join(app.getPath('userData'), 'mcp.json');
  stateFile = path.join(app.getPath('userData'), 'claude.json');
  state = readState(stateFile);
  const token = crypto.randomBytes(24).toString('hex');
  // ⚠ ON LINUX CLAUDE'S APP RUNS IN A NETWORK NAMESPACE OF ITS OWN, where 127.0.0.1 is not this app's: a DM's copy
  // opened from the menu is out of its reach. A socket file reaches across, so Linux also listens on one and
  // mcp.json names it beside the port, which an earlier extension still uses.
  const socketFile = process.platform === 'linux' ? path.join(app.getPath('userData'), 'mcp.sock') : '';
  const servers = [serve(token), socketFile ? serve(token) : null].filter(Boolean);
  const listen = (server, at) => new Promise(resolve => {
    server.on('error', err => { console.error('[mcp] the Claude connection could not open:', err); resolve(false); });
    server.listen(at, () => resolve(true));
  });
  // One app per library (main.js), so a socket file already there is a crashed copy's.
  if (socketFile) { try { fs.unlinkSync(socketFile); } catch (_) {} }
  Promise.all([listen(servers[0], { port: 0, host: '127.0.0.1' }), socketFile ? listen(servers[1], socketFile) : false]).then(([tcp, sock]) => {
    if (sock) { try { fs.chmodSync(socketFile, 0o600); } catch (_) {} }
    const at = { ...(tcp ? { port: servers[0].address().port } : {}), token, ...(sock ? { socket: socketFile } : {}) };
    try { fs.writeFileSync(addressFile, JSON.stringify(at), { mode: 0o600 }); }
    catch (err) { console.error('[mcp] the Claude connection could not be written down:', err); }
  });
  app.on('will-quit', () => {
    for (const server of servers) server.close();
    try { fs.unlinkSync(addressFile); } catch (_) {}
    if (socketFile) { try { fs.unlinkSync(socketFile); } catch (_) {} }
  });
  // Answers '' once the OS has handed the file to Claude, else the reason it could not. Either way the refusal ends.
  ipcMain.handle('mcp-connect-claude', async () => {
    setState({ off: false, seen: true });
    try { return await shell.openPath(await buildExtension(addressFile)); }
    catch (err) { return (err && err.message) || String(err); }
  });
  ipcMain.handle('mcp-claude-state', () => ({ ...state }));
  ipcMain.handle('mcp-disconnect-claude', () => { setState({ off: true }); return { ...state }; });
}

// The page Claude was talking to is going, so a call still waiting on it is answered now, not after its timer.
function notReady() {
  ready = false;
  running.clear();
  for (const [id, answer] of pending) {
    pending.delete(id);
    answer({ text: 'Evermist reloaded or closed its window in the middle of this call, so the change may have only partly happened. Check what is there before trying again.', isError: true });
  }
}

// A call the window is still working on keeps the unseen app awake, past the bridge's own wait too.
module.exports = { register, notReady, lastCallAt: () => Math.max(lastCall, running.activeAt()) };
