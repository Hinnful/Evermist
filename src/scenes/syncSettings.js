'use strict';
// syncSettings.js — what Settings' Google Drive line says and does: the status and how full the Drive is under the name, and one button,
// Connect or Disconnect; and the question before a computer's first sync. It tells trashPanel.js whether the Drive's
// Recently deleted joins the list. syncSettingsInit runs only where sync has a Google client, so without one there is
// no line. The engine is sync.js; this only shows it and calls it.

let _ssOn = false;         // sync has a Google client here
let _ssSigned = null;     // signed in here, as the main process last said
let _ssKept = null;       // false where the sign-in is not remembered across restarts (no secure store)
let _ssTrashAt = -1;      // the last sync Recently deleted was read after
let _ssSyncAt = -1;       // the last sync the Campaign map's kept pictures were read after
let _ssBusy = false;      // a button's call is running
let _ssDoneAt = -1;       // the last finished sync, which proves the sign-in again

const _ssPaneOpen = () => dockActivePane() === 'settings';

function _ssWhen(at) {
  const d = new Date(at), today = new Date().toDateString() === d.toDateString();
  const o = today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' };
  return new Intl.DateTimeFormat(I18N_LANG, o).format(d);
}

// The line as Settings shows it, or null where there is none.
function syncLine() {
  if (!_ssOn) return null;
  const st = syncEngine.status(), s = syStatusLine(st);
  const note = _ssKept === false && st.state !== 'syncing' ? ' ' + t('Sign-in is not remembered on this computer.') : '';
  const say = t(s.text, Object.assign({}, s.vars, s.when ? { time: _ssWhen(s.when) } : {})) + note;
  // How full the Drive is, from 70%; the full Drive's own message says it already.
  const space = ['full', 'off', 'signedOut'].includes(st.state) ? null : syDriveSpace(st.space);
  const more = space && { say: t('{n}% full', { n: space.pct }), kind: { y: 'warn', r: 'err' }[space.level] };
  return { say, more, title: st.state === 'error' ? st.message : more ? say + ', ' + more.say : say, live: st.state === 'idle' && !!st.last,
    signed: _ssSigned !== false, busy: _ssBusy && 'Waiting for Google…' };
}

function _ssStatus() {
  const st = syncEngine.status();
  if (st.state === 'signedOut') _ssSigned = false;
  else if (st.state === 'idle' && st.last && st.last !== _ssDoneAt) { _ssDoneAt = st.last; _ssSigned = true; }
  settingsDraw();
  const signed = _ssSigned !== false;
  trashPanelDrive(signed);
  if (signed && st.state !== 'syncing' && st.last !== _ssTrashAt) { _ssTrashAt = st.last; trashPanelRefresh(); }
}

// One button's call at a time; the list and the line catch up after it.
async function _ssRun(fn) {
  if (_ssBusy) return;
  _ssBusy = true;
  _ssStatus();
  try { await fn(); } catch (err) { console.error('[sync]', err); }
  _ssBusy = false;
  _ssTrashAt = -1;
  _ssStatus();
}

async function _ssConnect() {
  let r;
  try { r = await syncEngine.connect(); } catch (err) { r = { ok: false, code: err.code }; }
  if (r.ok) { _ssSigned = true; if (r.first) _ssAskFirst(r.first); return; }
  const say = { denied: 'The sign-in was cancelled in the browser.', timeout: 'The sign-in in the browser took too long. Try again.' };
  kit.failed('Google Drive could not be connected', null, say[r.code] || 'Check the network and try again.');
}

// Before this computer's first sync: what each side holds, and that the merge deletes nothing. Cancel signs out again.
function _ssAskFirst(c) {
  const parts = [c.here ? t.plural(c.here, 'This computer holds one map.', 'This computer holds {n} maps.') : t('This computer holds no maps yet.')];
  if (c.maps) parts.push(t.plural(c.maps, 'Your Google Drive holds one map.', 'Your Google Drive holds {n} maps.'), t.plural(c.computers, 'Sent from one other computer.', 'Sent from {n} other computers.'));
  else parts.push(t('Your Google Drive holds no Evermist maps yet.'));
  parts.push(t('They will be merged: every map ends up on every computer, and nothing is deleted.'));
  kit.ask({
    title: 'Start syncing this computer?',
    message: parts.join(' '),
    confirmLabel: 'Start syncing',
    onConfirm: () => _ssRun(() => syncEngine.confirmFirst()),
    onCancel: () => _ssRun(async () => { await syncEngine.cancelFirst(); _ssSigned = false; }),
  });
}

// After every sync, whatever is open: a sync may have replaced a map picture the Campaign map's menu offers back.
function _ssAfterSync() {
  const st = syncEngine.status();
  if (st.state === 'syncing' || st.last === _ssSyncAt) return;
  _ssSyncAt = st.last;
  worldMapKeptRefresh();
}

function syncConnect() { _ssRun(_ssConnect); }
function syncDisconnect() { _ssRun(async () => { await syncEngine.disconnect(); _ssSigned = false; }); }

// Settings opened: the Drive's part of the Trash is read again.
function syncSettingsShown() {
  if (!_ssOn) return;
  _ssTrashAt = -1;
  _ssStatus();
}

async function syncSettingsInit() {
  _ssOn = true;
  try { _ssSigned = await syncEngine.signedIn(); } catch (_) { _ssSigned = null; }
  try { _ssKept = await syncEngine.remembered(); } catch (_) { _ssKept = null; }
  setInterval(() => { _ssAfterSync(); if (_ssPaneOpen()) _ssStatus(); }, 1000);
  if (_ssPaneOpen()) _ssStatus();
}
