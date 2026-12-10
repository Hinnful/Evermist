'use strict';
// videoFiles.js — an animated map's own file on disk: written on import, read back for the
// Player, listed for the memory probe, moved to `userData/trash` and back with its scene, removed for good.

const { ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { hashFile } = require('./fileHash.js');

let mapsDir, trashDir, sendTo, isSafeId;

function register(ctx) {
  ({ mapsDir, sendTo, isSafeId } = ctx);
  trashDir = path.join(ctx.userData, 'trash');
  // A copy the last run quit in the middle of: no scene names it.
  fs.promises.readdir(mapsDir).then(names => Promise.all(names.filter(n => /\.(mp4|webm)\.part$/.test(n))
    .map(n => fs.promises.unlink(path.join(mapsDir, n)).catch(() => {})))).catch(() => {});
}

// --- Video file storage IPC ---

ipcMain.handle('save-video-file', async (event, sourcePath, sceneId, mimeType) => {
  if (!isSafeId(sceneId)) throw new Error(`Invalid sceneId: ${sceneId}`);
  const ext = mimeType === 'video/mp4' ? '.mp4' : '.webm';
  const destPath = path.join(mapsDir, sceneId + ext);
  // ⚠ COPIED UNDER .part AND RENAMED AT THE END: a quit mid-copy left a half file under the map's own name.
  const partPath = destPath + '.part';
  const stat = await fs.promises.stat(sourcePath);
  const total = stat.size;
  return new Promise((resolve, reject) => {
    let written = 0;
    const rs = fs.createReadStream(sourcePath);
    const ws = fs.createWriteStream(partPath);
    // A half-copied map plays as a broken clip rather than reporting, so a failure unlinks it.
    const fail = (err) => {
      rs.destroy(); ws.destroy();
      fs.promises.unlink(partPath).catch(() => {}).then(() => reject(err));
    };
    rs.on('data', (chunk) => {
      written += chunk.length;
      sendTo(event.sender, 'video-save-progress', { sceneId, written, total });
    });
    rs.on('error', fail);
    ws.on('error', fail);
    ws.on('finish', () => fs.promises.rename(partPath, destPath).then(() => resolve(destPath), fail));
    rs.pipe(ws);
  });
});

ipcMain.handle('save-video-blob', async (event, sceneId, arrayBuffer, mimeType) => {
  if (!isSafeId(sceneId)) throw new Error(`Invalid sceneId: ${sceneId}`);
  const ext = mimeType === 'video/mp4' ? '.mp4' : '.webm';
  const destPath = path.join(mapsDir, sceneId + ext);
  const partPath = destPath + '.part';   // as save-video-file: a quit mid-write leaves only a .part, swept at start
  const buffer = Buffer.from(arrayBuffer);
  const total = buffer.length;
  const CHUNK = 4 * 1024 * 1024;
  const fd = await fs.promises.open(partPath, 'w');
  try {
    let written = 0;
    while (written < total) {
      const end = Math.min(written + CHUNK, total);
      await fd.write(buffer, written, end - written);
      written = end;
      sendTo(event.sender, 'video-save-progress', { sceneId, written, total });
    }
  } catch (err) {
    await fd.close().catch(() => {});
    await fs.promises.unlink(partPath).catch(() => {});
    throw err;
  }
  await fd.close();
  await fs.promises.rename(partPath, destPath);
  return destPath;
});

// A replacement file beside the map's own, as {id}{ext}.import: settle-import-video puts it in place once the
// scene's new record is saved, so the old file stays until then.
ipcMain.handle('save-video-pending', async (_event, sceneId, arrayBuffer, mimeType) => {
  if (!isSafeId(sceneId)) throw new Error(`Invalid sceneId: ${sceneId}`);
  const ext = mimeType === 'video/mp4' ? '.mp4' : '.webm';
  await fs.promises.writeFile(path.join(mapsDir, sceneId + ext + '.import'), Buffer.from(arrayBuffer));
  return ext;
});

ipcMain.handle('get-video-file-path', async (_event, sceneId) => {
  if (!isSafeId(sceneId)) return null;
  for (const ext of ['.webm', '.mp4']) {
    const filePath = path.join(mapsDir, sceneId + ext);
    try {
      await fs.promises.access(filePath);
      return filePath;
    } catch {}
  }
  return null;
});

// Read a scene's video into an ArrayBuffer so the Player plays an in-memory blob rather than the
// file:// path the DM is already streaming. ⚠ Two <video> elements on one file starve Chromium's
// media pipeline and both windows stall.
ipcMain.handle('read-video-file', async (_event, sceneId) => {
  if (!isSafeId(sceneId)) return null;
  for (const ext of ['.webm', '.mp4']) {
    const filePath = path.join(mapsDir, sceneId + ext);
    try {
      const buf = await fs.promises.readFile(filePath);
      // Hand back an exact-length ArrayBuffer for structured-clone transfer.
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    } catch {}
  }
  return null;
});

// Lists the video maps present on disk with their sizes, so the memory probe can pick the
// largest one to measure. Read-only, and it never leaves mapsDir.
ipcMain.handle('list-map-files', async () => {
  try {
    const names = await fs.promises.readdir(mapsDir);
    const out = [];
    for (const n of names) {
      const m = n.match(/^([0-9a-zA-Z_-]+)\.(webm|mp4)$/);
      if (!m) continue;
      try {
        const st = await fs.promises.stat(path.join(mapsDir, n));
        if (st.isFile()) out.push({ id: m[1], ext: m[2], size: st.size });
      } catch {}
    }
    return out;
  } catch { return []; }
});

// The content hash of a scene's video file, streamed, for sync to tell a replaced file from an untouched one.
ipcMain.handle('hash-video-file', async (_event, sceneId) => {
  if (!isSafeId(sceneId)) return null;
  for (const ext of ['.webm', '.mp4']) {
    const filePath = path.join(mapsDir, sceneId + ext);
    try {
      const size = (await fs.promises.stat(filePath)).size;
      return { hash: await hashFile(filePath), size };
    } catch {}
  }
  return null;
});

ipcMain.handle('delete-video-file', async (_event, sceneId) => {
  if (!isSafeId(sceneId)) return;
  for (const ext of ['.webm', '.mp4']) {
    try { await fs.promises.unlink(path.join(mapsDir, sceneId + ext)); } catch {}
  }
});

// Recently deleted: the file is MOVED, never unlinked, so a crash between the scene and its file leaves both copies.
// An image map has no file, which is not an error. Restore never writes over a file already in mapsDir.
ipcMain.handle('trash-map-file', async (_event, sceneId) => {
  if (!isSafeId(sceneId)) return;
  await fs.promises.mkdir(trashDir, { recursive: true });
  for (const ext of ['.webm', '.mp4']) {
    try { await fs.promises.rename(path.join(mapsDir, sceneId + ext), path.join(trashDir, sceneId + ext)); } catch {}
  }
});

ipcMain.handle('untrash-map-file', async (_event, sceneId) => {
  if (!isSafeId(sceneId)) return;
  for (const ext of ['.webm', '.mp4']) {
    const dest = path.join(mapsDir, sceneId + ext);
    try { await fs.promises.access(dest); continue; } catch {}
    try { await fs.promises.rename(path.join(trashDir, sceneId + ext), dest); } catch {}
  }
});

// The only unlink of a trashed map, and only inside userData/trash.
ipcMain.handle('purge-trash-file', async (_event, sceneId) => {
  if (!isSafeId(sceneId)) return;
  for (const ext of ['.webm', '.mp4']) {
    try { await fs.promises.unlink(path.join(trashDir, sceneId + ext)); } catch {}
  }
});

module.exports = { register };
