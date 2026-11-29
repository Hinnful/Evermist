'use strict';
// exampleMap.js — the Example Map that ships inside the app (`sample/`): its animated map, its floor plan, its text and
// the pictures and music loops that text names, read for the empty Campaign's "Open the example"
// (src/scenes/exampleMap.js). Reads only files inside `sample/`; the loops reach the music folder through music.js's copy.

const { ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

const DIR = path.join(__dirname, '..', 'sample');

function register() {
  ipcMain.handle('example-map-read', async () => {
    try {
      const [video, plan, data] = await Promise.all([
        fs.promises.readFile(path.join(DIR, 'Example Map.mp4')),
        fs.promises.readFile(path.join(DIR, 'Example Map.dd2vtt'), 'utf8'),
        fs.promises.readFile(path.join(DIR, 'Example Map.json'), 'utf8'),
      ]);
      // A picture or a loop is named by its bare file name in the text, so nothing outside the folder can be read.
      const named = list => ((list || {}).items || []).filter(p => p && path.basename(String(p.file)) === p.file);
      const parsed = JSON.parse(data);
      const pictures = await Promise.all(named(parsed.pictures).map(async p => ({ file: p.file, bytes: await fs.promises.readFile(path.join(DIR, p.file)) })));
      const music = named(parsed.music).map(m => ({ file: m.file, path: path.join(DIR, m.file) }));
      return { video, plan, data, pictures, music };
    } catch (err) { return { error: err && err.message }; }
  });
}

module.exports = { register };
