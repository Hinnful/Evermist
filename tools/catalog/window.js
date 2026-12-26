'use strict';
// window.js — `npm start catalog`: the catalog in its own Electron window, on this checkout's working files, beside a
// running Evermist (its own throwaway data folder holds the single-instance lock elsewhere). The page's one way out is
// saveEdits (preload.js), which writes .claude/private/catalog-edits.md here. EVERMIST_CATALOG_HIDDEN=1 keeps the window
// hidden and offscreen, for a check that must never reach the screen.

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, ipcMain } = require('electron');

const ROOT = path.join(__dirname, '..', '..');
const EDITS = path.join(ROOT, '.claude', 'private', 'catalog-edits.md');
const hidden = process.env.EVERMIST_CATALOG_HIDDEN === '1';

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-catalog-'));
app.setPath('userData', data);
app.on('quit', () => fs.rmSync(data, { recursive: true, force: true }));
if (hidden) app.disableHardwareAcceleration();

ipcMain.handle('catalog:save-edits', (e, text) => {
  fs.mkdirSync(path.dirname(EDITS), { recursive: true });
  fs.writeFileSync(EDITS, String(text));
  return EDITS;
});

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 1400, height: 900, show: !hidden, title: 'Каталог дизайн-системы', backgroundColor: '#1e1e21',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), offscreen: hidden, contextIsolation: true, sandbox: false } });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(ROOT, 'tools', 'catalog.html'));
});
app.on('window-all-closed', () => app.quit());
