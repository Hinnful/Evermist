'use strict';

// updater.js — what the DM sees about updates: a toast on screen, and the line in the About footer.
//
// DM only: main sends the status to the DM window alone, and the Player carries no UI.
// Nothing here downloads. Main does that, so quitting mid-download costs nothing and the
// next start resumes it.

const UP_SEEN_KEY = 'evermistSeenVersion';
const UP_MOVE_KEY = 'evermistMoveOffered';
const UP_INSTALLED_MS = 12000;

let _upStatus = null;                 // the last main said
let _upSaid = null, _upOff = 0;       // the toast up: { say, label, run }

// ⚠ THE LAST SAVE FIRST: the Windows installer kills the app about a second after the quit, well inside the
// close's own wait for it (main.js holdCloseForSave).
function installUpdateAfterSave() {
  flushBeforeClose().catch(console.error).finally(() => window.electronAPI.installUpdate());
}

// ⚠ THE DM WINDOW ALONE. A two-column pane is an <iframe> of this same page with isPlayer false,
// so without the isPane guard each pane raises its own toast over its map — and they share one
// localStorage, so whichever ran first would eat the announcement for all of them.
function initUpdater() {
  if (typeof isPlayer !== 'undefined' && isPlayer) return;
  if (typeof isPane !== 'undefined' && isPane) return;

  const api = window.electronAPI;
  if (!api || !api.onUpdateStatus) return;
  api.onUpdateStatus(_upHeard);
  api.getUpdateState().then(_upHeard).catch(() => {});
  announceInstalledVersion();
}

function _upHeard(status) {
  _upStatus = status;
  aboutDraw();
  if (!status) return;
  if (status.state === 'ready') upToast(t('Version {v} is ready to install', { v: status.version }), 'Restart now', installUpdateAfterSave, 0);
  if (status.state !== 'move') return;
  // A Mac copy outside Applications cannot replace itself. The toast offers the move once; Help's line keeps offering it.
  let offered = true;
  try { offered = !!localStorage.getItem(UP_MOVE_KEY); localStorage.setItem(UP_MOVE_KEY, '1'); } catch (_) {}
  if (!offered) upToast('Move Evermist to Applications so it can update itself', 'Move and restart', () => window.electronAPI.moveToApplications(), 0);
}

// How the update stands, in Help's footer (about.js): words and what can be done. 'none' and 'error' say nothing: being
// offline is the usual error and there is nothing the DM can do about it from the table.
const _UP_LINES = {
  downloading: s => [typeof s.percent === 'number' ? t('Downloading update {pct}%', { pct: s.percent }) : 'Downloading update'],
  ready: s => [t('Version {v} is ready', { v: s.version }), 'Restart to update', installUpdateAfterSave],
  manual: () => ['Updates are manual on this platform', 'Open releases page', () => window.electronAPI.openReleasesPage()],
  move: () => ['Move to Applications to get updates', 'Move and restart', () => window.electronAPI.moveToApplications()],
};
const _upLine = () => (_upStatus && Object.hasOwn(_UP_LINES, _upStatus.state) ? _UP_LINES[_upStatus.state](_upStatus) : null);
function updateLine() {
  const line = _upLine();
  return kit.inline(line && [kit.note(line[0], { kind: 'line' }), line[1] && kit.press({ kind: 'primary', dense: true, label: line[1], act: 'update' })], { name: 'about-update', shown: !!line });
}
function updateLineRun() { const line = _upLine(); if (line && line[2]) line[2](); }

// The app never learns that it restarted INTO a new version — electron-updater installs on quit
// and the fresh process starts clean. So the version is remembered here and compared on the next
// start. A first-ever run records the version silently; there is nothing new to show yet.
function announceInstalledVersion() {
  const api = window.electronAPI;
  if (!api || !api.getAppVersion) return;

  api.getAppVersion().then(version => {
    if (!version) return;
    let seen = null;
    try { seen = localStorage.getItem(UP_SEEN_KEY); } catch (_) { return; }
    try { localStorage.setItem(UP_SEEN_KEY, version); } catch (_) {}
    if (!seen || seen === version) return;
    upToast(t('Updated to {v}', { v: version }), 'What\'s new', openChangelog, UP_INSTALLED_MS);
  }).catch(() => {});
}

const _upToast = kit.toast('up-toast', {
  show: () => ({ icon: 'download', say: _upSaid.say, action: { label: _upSaid.label, act: 'run' }, close: 'dismiss' }),
  acts: { run: () => { const { run } = _upSaid; hideUpdateToast(); run(); }, dismiss: () => hideUpdateToast() },
});

// One at a time. hideMs 0 keeps it up until the DM dismisses it, for an action still pending.
function upToast(say, label, run, hideMs) {
  clearTimeout(_upOff);
  _upSaid = { say, label, run };
  _upToast.open();
  if (hideMs) _upOff = setTimeout(() => hideUpdateToast(), hideMs);
}

function hideUpdateToast() {
  clearTimeout(_upOff);
  _upToast.shut();
}
