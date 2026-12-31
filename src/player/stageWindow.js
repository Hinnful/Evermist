'use strict';
// stageWindow.js — the DM's half of the Player screen in two-map mode: opening it, warming it,
// binding each column to its half, and closing it. stage.js is what runs inside that window.

// ⚠ ONE WINDOW FOR BOTH COLUMNS - see stage.js for why two cannot work.

let _stageWindow = null;

// ⚠ WARMED HIDDEN, AND THE HALVES STAY UNBOUND until the button is pressed. A column bound to a
// window nobody opened pushes every map into it, and the Player control reads as open. Warming
// buys the boot alone - two app instances, their PixiJS contexts and their cloud frames.
let _stagePrewarm = null;

function stageIsOpen() { return !!(_stageWindow && !_stageWindow.closed); }

function stageWindowUrl() {
  return location.href.split('?')[0].replace(/index\.html$/, 'stage.html');
}

function openStageWindow() { return kit.pages.open(stageWindowUrl(), playerWindowName()); }

// The name-reuse rules are prewarmPlayer's in viewport.js; this is the shell's copy of them.
function prewarmStage() {
  if (!panesActive || stageIsOpen()) return;
  if (_stagePrewarm && !_stagePrewarm.closed) return;
  _stagePrewarm = openStageWindow();
}

function prewarmStageAfter(dying) {
  if (!dying || dying.closed) { prewarmStage(); return; }
  let tries = 0;
  const poll = () => {
    if (dying.closed || ++tries > 40) prewarmStage();
    else setTimeout(poll, 50);
  };
  setTimeout(poll, 50);
}

function closePrewarmedStage() {
  const dying = _stagePrewarm;
  if (_stagePrewarm && !_stagePrewarm.closed) _stagePrewarm.shut();
  _stagePrewarm = null;
  return dying;
}

// ⚠ THE SHELL OPENS INTO THE PLAYER'S OWN WINDOW, under the same name, which leaves the OS window - and its
// fullscreen - alone (kit.pages.open).
function toggleStageWindow() {
  if (stageIsOpen()) { closeStageWindow(); return; }
  _stageWindow = (_stagePrewarm && !_stagePrewarm.closed) ? _stagePrewarm : openStageWindow();
  _stagePrewarm = null;
  if (!_stageWindow) return;
  if (window.electronAPI && window.electronAPI.playerReveal) {
    window.electronAPI.playerReveal(playerWindowName());
  }
  // ⚠ A warm shell's fullscreen report was dropped too; a stale value inverts the controls.
  playerIsFullscreen = !!_stageWindow.asks('fullScreen');
  // ⚠ A warm shell announced itself while _stageWindow was still null, so its `stage-ready` was
  // dropped by the handler's source check and nothing sends a second one. A shell opened cold
  // finds no halves here and is bound by that message instead.
  bindStageHalves();
}

function closeStageWindow() {
  _stageWaitsForSend = false;   // a shell the DM opens again is a fresh TV
  unbindStageHalves();
  const dying = _stageWindow;
  if (stageIsOpen()) _stageWindow.shut();
  _stageWindow = null;
  playerIsFullscreen = false;
  tvRefresh();
  prewarmStageAfter(dying);   // the next press should be as fast as this one was
}

function unbindStageHalves() {
  for (const id of PANE_IDS) {
    _stageBound[id] = null;
    if (panes[id].frame) panes[id].frame.asks('bindPlayer', null);
  }
}

// ⚠ CALLED FROM THREE PLACES - the shell reporting ready, and each column saying hello - so it
// must be idempotent: a `player-hello` costs a PLAYER_READY and a whole re-sent map. A half is
// recorded as joined only once BOTH directions took.
const _stageBound = { A: null, B: null };
let _stagePictureShell = null;
// Two maps turned on in Manual over a live TV: every half bound to this shell waits for its column's Send.
let _stageWaitsForSend = false;

function bindStageHalves() {
  if (!stageIsOpen() || !_stageWindow.gives('half')) return;
  for (const id of PANE_IDS) {
    const half = _stageWindow.asks('half', id), col = panes[id].frame;
    if (!half || !col || !col.gives('bindPlayer')) continue;
    if (!half.gives('answerTo')) continue;   // that half is not up yet
    if (_stageBound[id] && _stageBound[id].is(half)) continue;
    _stageBound[id] = half;
    col.asks('bindPlayer', half, _stageWaitsForSend);
    half.asks('answerTo', col);
    half.tell({ type: 'player-hello' });
  }
  if (_stageBound.A || _stageBound.B) tvPlayerLoaded();
  sendStageSplit();
  // Once per shell document: every resend replays the dissolve.
  const shell = _stageWindow.document();
  if (_stagePictureShell !== shell) {
    _stagePictureShell = shell;
    tvOverlaysResend();
  }
  tvRefresh();
}

function sendStageSplit() {
  if (!stageIsOpen()) return;
  const frac = paneShare();
  if (frac > 0) _stageWindow.tell({ type: 'stage-split', frac });
}

function stageFullscreen() {
  if (stageIsOpen()) _stageWindow.tell({ type: 'fullscreen' });
}
