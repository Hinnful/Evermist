'use strict';
// mcpConnect.js — what Settings' Claude line shows and does: Connect hands the Claude desktop app Evermist's extension, which Claude then
// asks the DM to install, and ends any refusal; Disconnect makes Evermist refuse every Claude call on this computer
// (electron/mcpBridge.js builds the extension and keeps the state).

// `on`: Claude is connected; `busy`: why the button waits.
const _mc = { on: false, busy: null };

function claudeLine() { return { ..._mc }; }

function _mcTake(st) { _mc.on = !st.off && !!st.seen; }
function _mcBusy(why) { _mc.busy = why; settingsDraw(); }

async function claudeRead() {
  if (!window.electronAPI || !window.electronAPI.claudeState) return;
  try { _mcTake(await window.electronAPI.claudeState()); } catch (err) { console.error('[mcp]', err); }
  settingsDraw();
}

async function claudeConnect() {
  if (!window.electronAPI || !window.electronAPI.claudeState) return;
  _mcBusy('Opening Claude…');
  const err = await window.electronAPI.connectClaude();
  _mcBusy(null);
  await claudeRead();
  if (!err) { kit.notice(t('Claude asks to install Evermist. Press Install there.')); return; }
  kit.failed('Claude could not be opened', err, 'Install the Claude desktop app, then press Connect to Claude again.');
}

async function claudeDisconnect() {
  _mcBusy('Disconnecting…');
  try { _mcTake(await window.electronAPI.disconnectClaude()); } catch (err) { console.error('[mcp]', err); }
  _mcBusy(null);
}
