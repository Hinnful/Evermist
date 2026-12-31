'use strict';
// mode.js — which page this is, told to the library as soon as it is there: a sheet goes by it, and a DM's thing seen for a moment on the
// players' screen would be seen by the players.

if (isPane) kit.mode('pane-mode', true);
if (isPlayer) {
  kit.mode('player-mode', true);
  kit.pageName('Evermist - Player View');
  kit.tv.bare();
}
