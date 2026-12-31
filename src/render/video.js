'use strict';
// video.js — an animated map opened from a file, and what the screen it is shown on changes. How it plays and is drawn is the
// library's (kit/map/film.js).

// The open film closed, and the file it came from let go of.
function cleanupVideo() {
  kit.film.close();
  mapVideoBlob = null;
}

// Called by display.js whenever displayInfo is updated: the map's picture is sized again off the whole one, touching no fog or
// scene state. Covers the workflow the app is used by: load a map, connect the TV, open the Player, slide it across. The map was
// loaded before the TV was known. ⚠ An animated map takes its size from the window instead: on the Player its piece is cut again,
// and the DM's screen holds no picture of it.
function onDisplayInfoUpdated() {
  if (!mapOffscreen || !mapWidth || !mapHeight) return;
  if (!kit.film.isOpen()) kit.map.picture(mapOffscreen, mapWidth, mapHeight);
  else if (isPlayer) { kit.film.piece(); return; }
  viewportDirty = true;
  scheduleRender();
}

// ⚠ EVERY EXIT ANSWERS — the same rule as loadMapFromFile. onFail covers the silent falsy-file
// return as well as a decode failure, and taking it means the CALLER reports the failure.
function loadVideoFromFile(file, onVideoLoaded, onFail) {
  const bail = reason => {
    if (onFail) onFail(reason);
    else kit.failed('The map could not be opened', null, 'Evermist could not read this video. WebM and MP4 are the safe choices.');
  };
  if (!file) { bail(t('is not a file Evermist can read.')); return; }
  cleanupVideo();
  kit.film.load(file).then(film => {
    mapWidth  = film.w;
    mapHeight = film.h;
    mapOffscreen = kit.film.take(film, film.w, film.h);   // its first frame: the still fallback and the thumbnail's source
    mapVideoBlob = file;

    kit.fog.make(mapWidth, mapHeight);
    polygons = []; activePolygon = null; clearShapeSelection();
    nextPolygonId = 1;
    playerMapSent = false;

    startFogOnMap();

    fitToScreen();
    if (!isPlayer) kit.map.pointer('crosshair');
    kit.map.empty(false);
    viewportDirty = true;
    scheduleRender();

    kit.film.play();
    if (onVideoLoaded) onVideoLoaded(mapOffscreen, file);
  }, () => {
    mapVideoBlob = null;
    bail(t('could not be played. WebM and MP4 are the safe choices.'));
  });
}

function isVideoFile(file) {
  if (file.type && (file.type.startsWith('video/') || file.type === 'video/mp4' || file.type === 'video/webm')) return true;
  return /\.(mp4|webm)$/i.test(file.name);
}
