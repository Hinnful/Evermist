'use strict';
// preload.js — the catalog page's one door to the disk: its list of edits, written by window.js.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('catalogHost', { saveEdits: (text) => ipcRenderer.invoke('catalog:save-edits', String(text)) });
