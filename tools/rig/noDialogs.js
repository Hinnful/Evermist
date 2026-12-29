'use strict';

// noDialogs.js — loaded into the app's main process ahead of its own code (Electron's -r, run.js and headless.js): every
// native dialog is answered as cancelled and written down, so none is ever drawn. Off Linux, where no stand-in opener
// can be put on the PATH (host.js), a link or a folder handed to the system is written down here too.

const { dialog, shell } = require('electron');

const note = (what, arg) => { try { require('fs').appendFileSync(process.env.EVERMIST_RIG_ASKED, what + '\t' + String(arg || '').replace(/\s+/g, ' ') + '\n'); } catch (_) {} };
const options = (a) => a.find((x) => x && typeof x === 'object' && !x.webContents) || {};
const answers = {
  showOpenDialog: { canceled: true, filePaths: [] }, showSaveDialog: { canceled: true, filePath: '' },
  showMessageBox: { response: 0, checkboxChecked: false }, showCertificateTrustDialog: undefined,
};
for (const [name, answer] of Object.entries(answers)) {
  dialog[name] = async (...a) => { note(name, options(a).title || options(a).message); return answer; };
}
dialog.showOpenDialogSync = (...a) => { note('showOpenDialogSync', options(a).title); return undefined; };
dialog.showSaveDialogSync = (...a) => { note('showSaveDialogSync', options(a).title); return ''; };
dialog.showMessageBoxSync = (...a) => { note('showMessageBoxSync', options(a).message); return 0; };
dialog.showErrorBox = (title) => note('showErrorBox', title);
if (process.platform !== 'linux') {
  shell.openExternal = async (url) => note('openExternal', url);
  shell.openPath = async (file) => { note('openPath', file); return ''; };
  shell.showItemInFolder = (file) => note('showItemInFolder', file);
}
