'use strict';
// playerMessages.js — one handler per message the DM sends; a map payload goes to playerMap.js.

// The Player's inbox, one record per message type. An overlay over the whole TV (tvSent.js) has a twin in
// stage.js's STAGE_INBOX.
const PLAYER_INBOX = {
  'fog-theme':        m => receivePlayerFogTheme(m.theme, false),
  'scene-clear':      () => applyPlayerSceneClear(),
  'scene-transition': m => applyPlayerSceneTransition(m),
  // ⚠ A pre-warmed window's PLAYER_READY was dropped — the DM was not holding it yet.
  'player-hello':     () => { if (playerReplyTarget()) playerReplyTarget().tell(playerReadyMessage()); },
  'ping':             m => showPing(m.x, m.y),
  'tv-fit':           m => setPlayerTurn(m.turn),
  'weather':          m => applyWeatherMessage(m),
  'tv-picture':       m => kit.tv.picture('tv-picture', m.blob),
  'companion':        m => companionSetOn(m.on),
  'initiative':       m => turnsShow(m.slots, m.seat),
  'view-snap': m => {
    playerFollowDM = true;
    lastDMView = m;   // what a resize re-fits: resolveView keeps a plain zoom, so 1 inch stays 1 inch
    notifyDMOfMode();
    if (mapOffscreen) startViewLerp(resolveView(m));
  },
  'fullscreen': () => {
    if (window.electronAPI) window.electronAPI.toggleFullscreen(); else kit.fullscreen();
  },
  'fog-update':       m => applyFogUpdate(m),
};

function initPlayerMessages() {
  kit.pages.hear(msg => {
    startPlayerMapRetryOnce();   // anything from the DM means it is holding this window
    if (Object.hasOwn(PLAYER_INBOX, msg.type)) PLAYER_INBOX[msg.type](msg);
  });
}

function applyPlayerSceneTransition(msg) {
  if (msg.phase === 'out') {
    // Marks the switch as landed: .dark tells an ordinary fog update from a switch in
    // progress, and the stamp starts the hold at full fog. Both belong to the moment the
    // cover completes, never to the start of the close.
    const covered = () => {
      kit.map.cover({ dark: true });
      _sceneFadeStart = Date.now();
    };
    // Close the fog over the outgoing map. Only when there is no fog to close (nothing
    // loaded yet) does the flat blind stand in, and then there is nothing to wait for.
    if (closeFogOverMap(covered)) {
      kit.map.cover({ blind: false });
    } else {
      kit.map.cover({ blind: true });
      snapFogCover(1);
      covered();
    }
  }
}

if (typeof module !== 'undefined') module.exports = { PLAYER_INBOX };
