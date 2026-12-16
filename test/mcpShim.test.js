'use strict';

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SHIM = path.join(__dirname, '..', 'electron', 'mcpShim.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-mcp-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

// The shim as Claude runs it: one JSON-RPC message per line in, one answer per line out.
function talk(addressFile, messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SHIM], { env: { ...process.env, EVERMIST_MCP: addressFile } });
    const want = messages.filter(m => m.id !== undefined).length;
    const got = [];
    let buf = '';
    child.stdout.on('data', c => {
      buf += c;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { got.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); }
      if (got.length === want) { child.stdin.end(); resolve(got); }
    });
    child.on('error', reject);
    for (const m of messages) child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  });
}

const call = (id, name, args) => ({ id, method: 'tools/call', params: { name, arguments: args || {} } });

describe('mcpShim', () => {
  it('marks every tool read-only, an edit or a delete, and every delete destructive', async () => {
    const [, list] = await talk(path.join(dir, 'none.json'), [{ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, { id: 2, method: 'tools/list' }]);
    for (const t of list.result.tools) {
      assert.ok(t.annotations && typeof t.annotations.readOnlyHint === 'boolean', t.name + ' has no annotations');
      assert.equal(!!t.annotations.destructiveHint, t.name.startsWith('delete_'), t.name);
    }
  });

  it('relays a call with the key and hands back the app\'s answer', async () => {
    let seen = null;
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', c => { body += c; });
      req.on('end', () => {
        seen = { key: req.headers['x-evermist-token'], origin: req.headers.origin, body: JSON.parse(body) };
        res.end(JSON.stringify({ text: 'Added.' }));
      });
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const file = path.join(dir, 'mcp.json');
    fs.writeFileSync(file, JSON.stringify({ port: server.address().port, token: 'k1' }));
    const [r] = await talk(file, [call(7, 'add_notes', { level: 'campaign', text: 'Hi' })]);
    server.close();
    assert.equal(r.id, 7);
    assert.deepEqual(r.result, { content: [{ type: 'text', text: 'Added.' }], isError: false });
    assert.deepEqual(seen, { key: 'k1', origin: undefined, body: { tool: 'add_notes', args: { level: 'campaign', text: 'Hi' } } });
  });

  it('still answers a call when its input closes before the app replies', async () => {
    const server = http.createServer((req, res) => { req.resume(); req.on('end', () => setTimeout(() => res.end(JSON.stringify({ text: 'Late.' })), 200)); });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const file = path.join(dir, 'late.json');
    fs.writeFileSync(file, JSON.stringify({ port: server.address().port, token: 'k' }));
    const child = spawn(process.execPath, [SHIM], { env: { ...process.env, EVERMIST_MCP: file } });
    let out = '';
    child.stdout.on('data', c => { out += c; });
    child.stdin.end(JSON.stringify({ jsonrpc: '2.0', ...call(1, 'list_campaign') }) + '\n');
    await new Promise(r => child.on('exit', r));
    server.close();
    assert.match(out, /Late\./);
  });

  it('reaches the app through its socket file when mcp.json names one', { skip: process.platform === 'win32' }, async () => {
    const sock = path.join(dir, 'mcp.sock');
    const server = http.createServer((req, res) => { req.resume(); req.on('end', () => res.end(JSON.stringify({ text: 'By socket.' }))); });
    await new Promise(r => server.listen(sock, r));
    const file = path.join(dir, 'socket.json');
    fs.writeFileSync(file, JSON.stringify({ port: 1, token: 'k', socket: sock }));
    const [r] = await talk(file, [call(1, 'list_campaign')]);
    server.close();
    assert.match(r.result.content[0].text, /By socket\./);
  });

  it('starts the app when it is closed, then relays the call once it is up', async () => {
    const file = path.join(dir, 'started.json');
    // The "app": a script that opens a bridge and writes the address file, as mcpBridge.js does.
    const fake = path.join(dir, 'fake-app.js');
    fs.writeFileSync(fake, `
      const http = require('http'), fs = require('fs');
      if (!process.argv.includes('--background')) process.exit(1);
      const s = http.createServer((q, r) => { q.resume(); q.on('end', () => { r.end(JSON.stringify({ text: 'Up.' })); s.close(); }); });
      s.listen(0, '127.0.0.1', () => fs.writeFileSync(${JSON.stringify(file)}, JSON.stringify({ port: s.address().port, token: 'k' })));
      setTimeout(() => process.exit(0), 10000);`);
    const child = spawn(process.execPath, [SHIM], { env: { ...process.env, EVERMIST_MCP: file, EVERMIST_LAUNCH: JSON.stringify([process.execPath, fake]) } });
    let out = '';
    child.stdout.on('data', c => { out += c; });
    child.stdin.end(JSON.stringify({ jsonrpc: '2.0', ...call(1, 'list_campaign') }) + '\n');
    await new Promise(r => child.on('exit', r));
    assert.match(out, /Up\./);
  });

  it('waits while the app says it is still starting', async () => {
    let n = 0;
    const server = http.createServer((req, res) => {
      req.resume();
      req.on('end', () => res.end(JSON.stringify(++n < 3 ? { starting: true, text: 'Starting.', isError: true } : { text: 'Ready.' })));
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const file = path.join(dir, 'starting.json');
    fs.writeFileSync(file, JSON.stringify({ port: server.address().port, token: 'k' }));
    const [r] = await talk(file, [call(1, 'list_campaign')]);
    server.close();
    assert.equal(r.result.content[0].text, 'Ready.');
  });

  it('refuses a call over 1 MB itself, and starts no app for it', { timeout: 20000 }, async () => {
    let reached = 0;
    // The bridge as it was: past 1 MB it dropped the socket with no answer.
    const server = http.createServer((req, res) => { let n = 0; req.on('data', c => { n += c.length; if (n > 1024 * 1024) req.destroy(); }); req.on('end', () => { reached++; res.end(JSON.stringify({ text: 'Done.' })); }); });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const file = path.join(dir, 'big.json');
    fs.writeFileSync(file, JSON.stringify({ port: server.address().port, token: 'k' }));
    const marker = path.join(dir, 'started-big');
    const fake = path.join(dir, 'fake-big.js');
    fs.writeFileSync(fake, 'require("fs").writeFileSync(' + JSON.stringify(marker) + ', "x");');
    const child = spawn(process.execPath, [SHIM], { env: { ...process.env, EVERMIST_MCP: file, EVERMIST_LAUNCH: JSON.stringify([process.execPath, fake]) } });
    let out = '';
    child.stdout.on('data', c => { out += c; });
    child.stdin.end(JSON.stringify({ jsonrpc: '2.0', ...call(1, 'set_notes', { level: 'campaign', text: 'x'.repeat(1100000) }) }) + '\n');
    await new Promise(r => child.on('exit', r));
    server.close();
    const r = JSON.parse(out);
    assert.equal(r.result.isError, true);
    assert.match(r.result.content[0].text, /^The call is too large: it is 1\.05 MB, and Evermist takes at most 1 MB/);
    assert.equal(fs.existsSync(marker), false, 'a hidden Evermist was started');
    assert.equal(reached, 0);
  });

});

describe('the calls the bridge is still working on', () => {
  // Loaded as main loads it, or it serves this test's stdin and the run never ends.
  process.type = 'browser';
  const { runningCalls } = require('../electron/mcpShim.js');
  delete process.type;
  it('refuses a same slow call while one runs, with how far it has come, and lets it through once done', () => {
    const r = runningCalls();
    r.start(1, 'create_scene', { path: '/maps', place: 'Cave' }, true);
    r.progress(1, 3, 10);
    assert.match(r.busy('create_scene', { place: 'Cave', path: '/maps' }), /Still working on it - 3 of 10 done.*list_campaign/);
    assert.equal(r.busy('create_scene', { path: '/other' }), '');
    r.end(1);
    assert.equal(r.busy('create_scene', { path: '/maps', place: 'Cave' }), '');
  });
  it('answers an overdue call as work going on, and refuses a quick tool\'s repeat only once it is overdue', () => {
    const r = runningCalls();
    r.start(2, 'list_campaign', {}, false);
    assert.equal(r.busy('list_campaign', {}), '');
    assert.match(r.overdue(2), /goes on in Evermist and has not failed/);
    assert.match(r.busy('list_campaign', {}), /Still working on it/);
  });
  it('keeps the unseen app awake while a call runs, past the bridge\'s wait, and starts the idle clock when the last ends', () => {
    let t = 1000;
    const r = runningCalls(() => t);
    r.start(3, 'create_scene', { path: '/maps' }, true);
    r.overdue(3);
    t += 20 * 60 * 1000;
    assert.equal(r.activeAt(), t);
    r.end(3);
    const ended = t;
    t += 60000;
    assert.equal(r.activeAt(), ended);
  });
});

describe('a call with no DM window', () => {
  process.type = 'browser';
  const { callRoute } = require('../electron/mcpShim.js');
  delete process.type;
  it('opens one unseen when the app runs windowless (a Mac with its window closed), and waits on one still loading', () => {
    assert.equal(callRoute(false, false), 'open');
    assert.equal(callRoute(true, false), 'wait');
    assert.equal(callRoute(true, true), 'ask');
  });
});

// mcpShim.js ships alone inside the Claude extension, so its lists are kept by hand against the DM window's.
describe('the tool lists agree', () => {
  process.type = 'browser';
  const { TOOLS, SLOW } = require('../electron/mcpShim.js');
  delete process.type;
  const dir = path.join(__dirname, '..', 'src', 'mcp');
  const maps = new Map();
  for (const f of fs.readdirSync(dir)) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/^const (MCP_\w+_TOOLS) = \{([^}]*)\}/gm)) maps.set(m[1], [...m[2].matchAll(/(\w+)\s*:/g)].map(x => x[1]));
  }
  const shim = TOOLS.map(t => t.name);
  it('every map of handlers is merged into the dispatcher', () => {
    const merged = fs.readFileSync(path.join(dir, 'mcpTools.js'), 'utf8').match(/const MCP_TOOLS = Object\.assign\(\{\}, ([^)]*)\)/)[1].split(/,\s*/);
    assert.deepEqual([...maps.keys()].filter(k => !merged.includes(k)), []);
    assert.deepEqual(merged.filter(k => !maps.has(k)), []);
  });
  it('every tool Claude sees has a handler in the DM window, and every handler is a tool Claude sees', () => {
    const handlers = [...maps.values()].flat();
    assert.ok(shim.length > 50 && handlers.length > 50);
    assert.deepEqual(shim.filter(n => !handlers.includes(n)), []);
    assert.deepEqual(handlers.filter(n => !shim.includes(n)), []);
  });
  it('the slow set names only real tools', () => {
    assert.deepEqual([...SLOW].filter(n => !shim.includes(n)), []);
  });
  it('edit_light takes a light by index and the outline create_light takes; add_sounds takes a folder', () => {
    const tool = n => TOOLS.find(t => t.name === n);
    const edit = tool('edit_light').inputSchema, create = tool('create_light').inputSchema;
    assert.deepEqual(edit.required, ['name', 'light', 'outline']);
    assert.deepEqual(edit.properties.outline, create.properties.outline);
    assert.equal(edit.properties.light.type, 'integer');
    assert.match(tool('add_sounds').inputSchema.properties.path.description, /folder/);
  });
});

describe('mcpShim session env', () => {
  // Loaded as Evermist's main process loads it, or it serves this test's stdin and the run never ends.
  process.type = 'browser';
  const { sessionEnv, ownScope } = require('../electron/mcpShim.js');
  delete process.type;
  // A fake desktop session: the runtime folder with its sockets, and the X11 socket folder.
  const run = path.join(dir, 'run-user');
  const x11 = path.join(dir, 'x11');
  fs.mkdirSync(run, { recursive: true });
  fs.mkdirSync(x11, { recursive: true });
  for (const f of ['wayland-0', 'wayland-0.lock', 'bus', 'xauth_Ab12']) fs.writeFileSync(path.join(run, f), '');
  fs.writeFileSync(path.join(x11, 'X0'), '');
  const session = {
    XDG_RUNTIME_DIR: run, WAYLAND_DISPLAY: 'wayland-0', XDG_SESSION_TYPE: 'wayland', DISPLAY: ':0',
    XAUTHORITY: path.join(run, 'xauth_Ab12'), DBUS_SESSION_BUS_ADDRESS: 'unix:path=' + path.join(run, 'bus'),
  };

  it('fills a display, bus and runtime folder Claude\'s app left out', () => {
    const env = sessionEnv({ HOME: '/home/dm' }, run, x11);
    assert.deepEqual(env, { HOME: '/home/dm', ...session });
  });

  it('replaces values that point nowhere or do not parse', () => {
    const env = sessionEnv({ XDG_RUNTIME_DIR: path.join(dir, 'gone'), WAYLAND_DISPLAY: 'wayland-9', DISPLAY: ':7',
      XAUTHORITY: path.join(dir, 'gone-auth'), DBUS_SESSION_BUS_ADDRESS: 'disabled:' }, run, x11);
    assert.deepEqual(env, session);
  });

  it('finds GNOME\'s Xwayland key, and keeps a session type it was given', () => {
    const gnome = path.join(dir, 'run-gnome');
    fs.mkdirSync(gnome, { recursive: true });
    for (const f of ['wayland-0', '.mutter-Xwaylandauth.ZOPS03']) fs.writeFileSync(path.join(gnome, f), '');
    const env = sessionEnv({ XDG_SESSION_TYPE: 'x11' }, gnome, x11);
    assert.equal(env.XAUTHORITY, path.join(gnome, '.mutter-Xwaylandauth.ZOPS03'));
    assert.equal(env.XDG_SESSION_TYPE, 'x11');
  });

  it('starts the app in a scope of its own while the user\'s systemd runs', () => {
    const bin = path.join(dir, 'bin');
    fs.mkdirSync(bin, { recursive: true });
    fs.writeFileSync(path.join(bin, 'systemd-run'), '');
    fs.mkdirSync(path.join(run, 'systemd'), { recursive: true });
    fs.writeFileSync(path.join(run, 'systemd', 'private'), '');
    const argv = ['/apps/Evermist.AppImage', '--background'];
    assert.deepEqual(ownScope(argv, { PATH: bin }, run), [path.join(bin, 'systemd-run'), '--user', '--scope', '--quiet', '--', ...argv]);
    assert.deepEqual(ownScope(argv, { PATH: bin }, path.join(dir, 'gone')), argv);
  });
});

describe('mcpShim under a launcher', () => {
  it('answers at once with the reason when the app it starts quits with an error', async () => {
    const fail = path.join(dir, 'fail.js');
    fs.writeFileSync(fail, 'console.error("Missing X server or $DISPLAY"); process.exit(1);');
    const child = spawn(process.execPath, [SHIM], { env: { ...process.env, EVERMIST_MCP: path.join(dir, 'none.json'),
      EVERMIST_LAUNCH: JSON.stringify([process.execPath, fail]) } });
    let out = '';
    child.stdout.on('data', c => { out += c; });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_campaign', arguments: {} } }) + '\n');
    const started = Date.now();
    while (!out.includes('"id":1') && Date.now() - started < 20000) await new Promise(r => setTimeout(r, 100));
    child.kill();
    assert.match(out, /could not start \(Missing X server/);
  });

  it('answers when another script loads it, as Claude\'s built-in Node does', async () => {
    const launcher = path.join(dir, 'launcher.js');
    fs.writeFileSync(launcher, 'require(' + JSON.stringify(SHIM) + ');');
    const child = spawn(process.execPath, [launcher], { env: { ...process.env, EVERMIST_MCP: path.join(dir, 'none.json') } });
    let out = '';
    child.stdout.on('data', c => { out += c; });
    child.stdin.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }) + '\n');
    await new Promise(r => child.on('exit', r));
    assert.match(out, /"protocolVersion":"2025-06-18"/);
  });
});
