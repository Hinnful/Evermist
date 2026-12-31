'use strict';
// twoMaps.js — the Two maps toggle in the dock: into two columns from the open map, and back to one.

// ⚠ THE SECOND COLUMN OPENS EMPTY and waits to be picked - see docs/ARCHITECTURE.md.
async function toggleTwoMaps() {
  if (panesBusy) return;   // a double-click lands while the first one is still saving
  if (panesActive) { await exitPanes(paneSceneToKeep(panesSelected)); mapSettingsDraw(); return; }
  const openId = currentScene ? currentScene.id : null;
  if (!openId) {
    kit.say({
      title: 'Open a map first',
      message: 'Two maps starts from the one you are on. Open one from the Campaign (M), then press Two maps again.',
    });
    return;
  }
  await enterPanes(openId, null);
  mapSettingsDraw();
  worldMapShow();   // the next thing to do is pick the second map, so the world map is already up
}
