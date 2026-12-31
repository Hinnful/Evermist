'use strict';
// stage.js — the Player window in two-map mode: two whole Players side by side, and everything that covers both. What it is:
// docs/ARCHITECTURE.md. It is a page of its own (stage.html), since the app's boot would build a renderer and a fog this one has no use for.
//
// ⚠ ONE WINDOW, NOT TWO. Windows gives one fullscreen window per display, so two on one TV
// could never both be fullscreen and the players would see two title bars.

let _stagePair = null;
let _stageSplit = 0.5;            // the first map's share, until the DM's divider says otherwise
let _stageFullScreen = false;     // main's push; native window fullscreen has no state of the page to read

// Each half's own fog, for what lies across both of them.
const _stageLooks = () => {
  const of = id => _stagePair.page(id).asks('turnsLook') || 'default';
  return { A: of('A'), B: of('B'), share: _stageSplit };
};

// The shell's inbox, one record per message type: the split, fullscreen and every overlay over the whole TV
// (tvSent.js), each of which has a twin in playerMessages.js's PLAYER_INBOX.
const STAGE_INBOX = {
  'stage-split': m => {
    if (typeof m.frac !== 'number') return;
    _stageSplit = Math.max(0.15, Math.min(0.85, m.frac));
    _stagePair.share(_stageSplit);
  },
  'tv-picture': m => kit.tv.picture('tv-picture', m.blob),
  'initiative': m => turnsShow(m.slots, m.seat, _stageLooks),
  // Native window fullscreen has no event of the page's, so the shell relays main's push the way a single Player window does.
  'fullscreen': () => { if (window.electronAPI) window.electronAPI.toggleFullscreen(); },
};

function initStage() {
  const say = msg => { const dm = kit.pages.opener(); if (dm) dm.tell(msg); };
  kit.mode('stage-mode', true);
  kit.tv.bare();
  // ⚠ The halves are index.html, not this page: each one is a whole Player.
  const base = location.href.split('?')[0].replace(/stage\.html$/, 'index.html');
  // ⚠ ANNOUNCED ONLY ONCE BOTH HALVES HAVE LOADED: the DM window binds each half to its column by what the half gives (player.js), and
  // it gives nothing until its own scripts have run.
  _stagePair = kit.pair('stage-row', { chasm: true, pages: ['A', 'B'].map(id => [id, base + '?mode=player&pane=' + id]), loaded: () => say({ type: 'stage-ready' }) });
  kit.pages.gives({
    half: id => _stagePair.page(id),
    // Read by the DM window when it adopts a warm shell, whose own report went out before anyone held it.
    fullScreen: () => _stageFullScreen,
  });
  kit.pages.hear(msg => { if (Object.hasOwn(STAGE_INBOX, msg.type)) STAGE_INBOX[msg.type](msg); });
  // The halves hear these themselves while the pointer is in one; this covers the chasm between.
  kit.tv.fullKeys(STAGE_INBOX.fullscreen, () => _stageFullScreen);
  if (window.electronAPI && window.electronAPI.onFullscreenState) {
    window.electronAPI.onFullscreenState(data => {
      _stageFullScreen = !!(data && data.fullScreen);
      say({ type: 'PLAYER_FULLSCREEN', fullScreen: _stageFullScreen });
    });
  }
}

if (typeof module !== 'undefined') module.exports = { STAGE_INBOX }; else initStage();
