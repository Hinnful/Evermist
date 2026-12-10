'use strict';
// playerMessages.js — one handler per message the DM sends; a map payload goes to playerMap.js.

// The Player's inbox, one record per message type. An overlay over the whole TV (tvSent.js) has a twin in
// stage.js's STAGE_INBOX.
const PLAYER_INBOX = {
  'fog-theme':        m => receivePlayerFogTheme(m.theme, false),
  'scene-clear':      () => applyPlayerSceneClear(),
  'scene-transition': m => applyPlayerSceneTransition(m),
  // ⚠ A pre-warmed window's PLAYER_READY was dropped — the DM was not holding it yet.
  'player-hello':     () => { if (playerReplyTarget()) playerReplyTarget().postMessage(playerReadyMessage(), '*'); },
  'ping':             m => showPing(m.x, m.y),
  'tv-fit':           m => setPlayerTurn(m.turn),
  'weather':          m => applyWeatherMessage(m),
  'tv-picture':       m => applyTvPicture(m.blob),
  'companion':        m => companionSetOn(m.on),
  'initiative':       m => initiativePanelShow(m.slots, m.seat),
  'view-snap': m => {
    playerFollowDM = true;
    lastDMView = m;   // what a resize re-fits: resolveView keeps a plain zoom, so 1 inch stays 1 inch
    notifyDMOfMode();
    if (mapOffscreen) startViewLerp(resolveView(m));
  },
  'fullscreen': () => {
    if (window.electronAPI) window.electronAPI.toggleFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  },
  'fog-update':       m => applyFogUpdate(m),
};

function initPlayerMessages() {
  window.addEventListener('message', e => {
    const msg = e.data;
    if (!msg) return;
    startPlayerMapRetryOnce();   // anything from the DM means it is holding this window
    if (Object.hasOwn(PLAYER_INBOX, msg.type)) PLAYER_INBOX[msg.type](msg);
  });
}

function applyPlayerSceneTransition(msg) {
  if (msg.phase === 'out') {
    const fade = document.getElementById('scene-fade');
    // Marks the switch as landed: .dark tells an ordinary fog update from a switch in
    // progress, and the stamp starts the hold at full fog. Both belong to the moment the
    // cover completes, never to the start of the close.
    const covered = () => {
      fade.classList.add('dark');
      _sceneFadeStart = Date.now();
    };
    // Close the fog over the outgoing map. Only when there is no fog to close (nothing
    // loaded yet) does the flat blind stand in, and then there is nothing to wait for.
    if (closeFogOverMap(covered)) {
      fade.classList.remove('blind');
    } else {
      fade.classList.add('blind');
      snapFogCover(1);
      covered();
    }
  }
}

if (typeof module !== 'undefined') module.exports = { PLAYER_INBOX };
