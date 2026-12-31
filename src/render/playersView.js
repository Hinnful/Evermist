'use strict';
// playersView.js — the DM's own map as the TV shows it. Holding H swaps the
// DM's grey for the fog's clouds at full strength (kit/map/fogShade.js), hides the
// room outlines and labels that lie over the map, and frames the screen in blue with a label
// so it is never mistaken for the working view. Releasing H puts the working view back.
// The grid and its edge squares sit under the TV's fog, so here they are cut where the clouds cover (grid.js).

const _pvFrame = kit.mapFrame('pv-frame', { words: 'Players\' view - this is what the TV shows' });

function initPlayersView() { kit.keyHeld('KeyH', () => !worldMapOpen, _pvApply); }

function _pvApply(on) {
  playersViewOn = on;
  kit.map.bare(on);
  if (on) _pvFrame.on(); else _pvFrame.off();
  kit.fog.looked(on);
  viewportDirty = true;
  gridDirty = true;
  scheduleRender();
}
