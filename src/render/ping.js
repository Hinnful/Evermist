'use strict';
// ping.js — a short-lived mark at a map point, drawn the same in the DM window and on the TV. Stored nowhere.

function showPing(mx, my) {
  if (mapWidth) kit.ping(() => toScreen(mx, my), mapAreaSize);
}
