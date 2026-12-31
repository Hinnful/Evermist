'use strict';
// mapLoader.js — image-map loading (loadMapFromFile) and what the map area shows with no map. The progress window is mapProgress.js.
// Video loading lives in video.js; render helpers (scheduleRender, fitToScreen) stay in the inline script.

// ⚠ EVERY EXIT ANSWERS. onMapLoaded fires on success; onFail fires on ALL FOUR ways this can
// end badly, including the two that used to return silently. An import loop awaits one of the two
// callbacks, so a silent return leaves it waiting forever with the progress overlay up.
//
// Passing onFail also hands the REPORTING to the caller — it knows whether this file is one of
// ten, and two dialogs for one bad map is worse than one. Without it, this reports for itself.
function loadMapFromFile(file, onMapLoaded, onFail) {
  const fail = reason => {
    hideMapProgress();
    if (onFail) onFail(reason);
    else kit.failed('The map could not be opened', null, 'Evermist could not read this image. It may be damaged, or saved in a format the app does not handle.');
  };
  if (!file) { fail(t('is not a file Evermist can read.')); return; }
  if (!file.type.startsWith('image/') && !/\.(jpe?g|png|gif|bmp|webp|svg)$/i.test(file.name)) {
    fail(t('is not an image or an animated map.'));
    return;
  }
  cleanupVideo();
  kit.map.read(file).then(picture => {
    mapWidth  = picture.width;
    mapHeight = picture.height;
    mapOffscreen = picture;
    kit.map.picture(mapOffscreen, mapWidth, mapHeight);
    minimapSeedView();
    viewportDirty = true;
    scheduleRender();
    if (onMapLoaded) onMapLoaded(mapOffscreen, file);

    kit.fog.make(mapWidth, mapHeight);
    polygons = []; activePolygon = null; clearShapeSelection();
    nextPolygonId = 1;
    clearEffects(); nextEffectId = 1;
    playerMapSent = false;
    startFogOnMap();

    fitToScreen();
    if (!isPlayer) kit.map.pointer('crosshair');
    kit.map.empty(false);
    viewportDirty = true;
    scheduleRender();
  }, () => fail(t('could not be read. It may be damaged, or saved in a format the app does not handle.')));
}

// The map area with no map open: the empty state, and the pointer of a place where nothing is drawn.
function mapShowsNone() {
  kit.map.empty(true);
  if (!isPlayer) kit.map.pointer('arrow');
}

if (window.electronAPI && window.electronAPI.onVideoSaveProgress) {
  window.electronAPI.onVideoSaveProgress(({ written, total }) => {
    updateMapProgress(Math.round((written / total) * 100));
  });
}
