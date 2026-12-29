'use strict';

// An app a tool starts has no way out to the DM's desktop (host.noDesktop): the openers it finds only write down what was
// asked, and there is no session bus to reach a portal by. A break here shows only on the DM's own screen.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { noDesktop, walled, asked } = require('../tools/rig/host.js');

describe('an app under test and the desktop', { skip: process.platform !== 'linux' }, () => {
  it('writes an opened link down in place of opening it, on a dead session bus', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-wall-'));
    const env = Object.assign({}, process.env, noDesktop(dir));
    for (const name of ['xdg-open', 'gio']) {
      assert.equal(spawnSync('sh', ['-c', 'command -v ' + name], { env, encoding: 'utf8' }).stdout.trim(), path.join(dir, name));
    }
    spawnSync('xdg-open', ['/a folder'], { env });
    assert.deepEqual(asked(dir), [{ what: 'xdg-open', arg: '/a folder' }]);
    assert.equal(fs.existsSync(env.DBUS_SESSION_BUS_ADDRESS.replace('unix:path=', '')), false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('refuses to start an app with the real opener, a live bus or no record', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-wall-'));
    const env = Object.assign({}, process.env, noDesktop(dir)), real = path.join(dir, 'real');
    fs.mkdirSync(real);
    fs.writeFileSync(path.join(real, 'xdg-open'), '');
    assert.equal(walled(env), env);
    assert.throws(() => walled(process.env), /not started/);
    assert.throws(() => walled(Object.assign({}, env, { PATH: real + ':' + env.PATH })), /xdg-open is the real one/);
    assert.throws(() => walled(Object.assign({}, env, { DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/1000/bus' })), /session bus is live/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('stands at every place a tool starts Electron on the DM\'s machine', () => {
    for (const rel of ['tools/rig/run.js', 'tools/headless.js', 'tools/loadprobe/dmpc.js']) {
      const text = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
      const starts = [...text.matchAll(/spawn(?:Sync)?\((?:bin|electron|app),[\s\S]*?\}\)/g)].map((m) => m[0]);
      assert.ok(starts.length, rel + ' starts no app any more: fix this list');
      for (const s of starts) assert.match(s, /walled\(/, rel + ' starts an app past host.walled');
    }
  });
});
