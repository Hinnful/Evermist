'use strict';
// background.js — the "office laptop" background for the probe's DM-PC mode: a browser holding a few saved pages and
// a PDF, run by the repo's Electron (Chromium) because the desktop's own Firefox is a snap that leaves the sandbox's
// cgroup. Offline: the pages are local and every request goes to a proxy to nowhere.

const { app, BrowserWindow } = require('electron');

app.whenReady().then(() => {
  const pages = process.argv.filter(a => /\.(html|pdf)$/i.test(a));
  pages.forEach((p, i) => {
    const w = new BrowserWindow({ width: 1280, height: 800, x: 30 * i, y: 30 * i, webPreferences: { plugins: true } });
    w.loadFile(p);
  });
});
app.on('window-all-closed', () => app.quit());
