'use strict';

const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { listMapFolder, readMapFiles } = require('../electron/mapScan.js');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-scan-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const put = (rel, bytes, mtime) => {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, bytes || 'x');
  if (mtime) fs.utimesSync(p, mtime, mtime);
  return p;
};

put('old-cave.png', 'a', new Date('2026-01-01'));
put('new-cave.webp', 'bb', new Date('2026-03-01'));
put('a/b/crypt.mp4', 'c', new Date('2026-02-01'));
put('a/b/c/too-deep.png');
put('notes.txt');
put('.hidden/secret.png');
put('pack.zip', 'z', new Date('2026-04-01'));

describe('readMapFiles', () => {
  it('reads one file with its type', async () => {
    const r = await readMapFiles(path.join(root, 'new-cave.webp'));
    assert.deepEqual(r.files.map(f => [f.name, f.type, f.bytes.length]), [['new-cave.webp', 'image/webp', 2]]);
  });
  it('reads the maps directly inside a folder and leaves a zip out', async () => {
    const r = await readMapFiles(root);
    assert.deepEqual(r.files.map(f => f.name), ['new-cave.webp', 'old-cave.png']);
    assert.deepEqual(r.skipped.map(s => s.name), ['pack.zip']);
  });
  it('leaves videos and files over the cap unread when asked', async () => {
    put('mixed/hall.png', 'ab');
    put('mixed/river.mp4', 'v');
    put('mixed/huge.png', Buffer.alloc(1024 * 1024 + 1));
    const r = await readMapFiles(path.join(root, 'mixed'), { only: 'image', maxMB: 1 });
    assert.deepEqual(r.files.map(f => f.name), ['hall.png']);
    assert.deepEqual(r.skipped.map(s => [s.name, s.reason]), [['huge.png', 'is over 1 MB.'], ['river.mp4', 'is not an image.']]);
    assert.deepEqual((await readMapFiles(path.join(root, 'mixed'))).files.map(f => f.name), ['hall.png', 'huge.png', 'river.mp4']);
  });
});

describe('listMapFolder', () => {
  it('lists a folder\'s maps with path and size and reads no bytes, so each crosses IPC on its own', async () => {
    const r = await listMapFolder(path.join(root, 'mixed'), { only: 'image', maxMB: 1 });
    assert.deepEqual(r.files, [{ name: 'hall.png', path: path.join(root, 'mixed', 'hall.png'), type: 'image/png', size: 2 }]);
    assert.deepEqual(r.skipped.map(s => s.name), ['huge.png', 'river.mp4']);
    const one = await readMapFiles(r.files[0].path);
    assert.deepEqual(one.files.map(f => [f.name, f.bytes.length]), [['hall.png', 2]]);
  });
});
