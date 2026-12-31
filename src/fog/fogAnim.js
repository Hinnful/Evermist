'use strict';

// fogAnim.js — what the Player's fog does on a clock of the app's own: the scene cover and the colour ease across it. The drift and the
// DM's crossfade are the library's (kit/map/fogMotion.js). A handle here is what kit.nextFrame answered, called to take the frame back.

// ─── Scene-switch cover ───────────────────────────────────────────────────────
// A scene switch is covered by THE FOG ITSELF, never by a DOM layer: the fog closes over the old
// map, the new one is swapped in behind it, and the ordinary reveal clears it. Two calls, because
// the fog must sit at full shroud for however long the map takes to decode.
// ⚠ COVER EARLY, at the transition's 'out' phase, not when the new fog finishes loading. Waiting
// puts a flat navy blindfold on screen for the whole decode.
// Player only; the DM's fog is a crossfade and is not covered.
// Both feed the ordinary transition a "previous" mask that is opaque everywhere.

// Close + name hold + clear is the whole switch. Slow on purpose: this is the one beat the
// players watch instead of a map.
const FOG_SCENE_COVER_MS   = 3000; // fog closes over the outgoing map
const FOG_SCENE_UNCOVER_MS = 4000; // fog clears off the incoming one

function animateFogCover(to, durationMs, onDone) {
  fogCoverFrom  = fogCoverT;
  fogCoverTo    = to;
  fogCoverDur   = durationMs;
  fogCoverStart = performance.now();
  fogCoverDone  = onDone || null;
  if (!fogCoverRafId) fogCoverRafId = kit.nextFrame(fogCoverTick);
}

function fogCoverTick(ts) {
  const raw = fogCoverDur > 0 ? Math.min((ts - fogCoverStart) / fogCoverDur, 1) : 1;
  const e   = raw * raw * (3 - 2 * raw);   // smoothstep, same easing as every fog change
  fogCoverT = fogCoverFrom + (fogCoverTo - fogCoverFrom) * e;
  fogDirty  = true;
  scheduleRender();
  if (raw < 1) { fogCoverRafId = kit.nextFrame(fogCoverTick); return; }
  fogCoverRafId = null;
  fogCoverT     = fogCoverTo;
  const cb = fogCoverDone; fogCoverDone = null;
  if (cb) cb();
}

// Close the fog over the outgoing map. Returns false when there is nothing to draw fog WITH (the
// session's first map), and only then may the caller fall back to the flat blind. onCovered fires
// when the map is hidden, which is when the scene name may appear.
function closeFogOverMap(onCovered) {
  if (!isPlayer || !kit.fog.has() || !kit.fog.cloudy()) return false;
  // The cover has to keep drifting to read as fog rather than a navy fill.
  kit.fog.run();
  animateFogCover(1, FOG_SCENE_COVER_MS, onCovered);
  return true;
}

// Skip straight to fully covered — the safety net for a payload arriving while the fog is still
// closing. Finishing early is a small ugliness; a swap seen through a half-closed cover is not.
function snapFogCover(v) {
  if (fogCoverRafId) { fogCoverRafId(); fogCoverRafId = null; }
  fogCoverDone = null;
  fogCoverT = v;
  fogDirty = true;
  scheduleRender();
}

// Clear the fog off the new map. Mirrors the close, so the switch is one movement.
function openFogFromCover() {
  if (!isPlayer || fogCoverT <= 0) return;
  // Every path that ends a switch reaches here, so the clouds are never left held (applyFogUpdate).
  kit.tv.fog.letGo();
  fogDirty = true;
  scheduleRender();
  animateFogCover(0, FOG_SCENE_UNCOVER_MS, null);
}

// ─── Fog colour across a switch ───────────────────────────────────────────────
// Fog colour is per scene, and the incoming scene lands while the cover is fully closed, which is
// exactly when the colour IS the entire picture.
// ⚠ EASED OVER THE CLOSE, NOT THE REVEAL. The fog reaches the new colour while thickening, so the
// hold and the reveal are already in it. A late destination eases over whatever is left, floored
// so it is never a snap.
let fogColorFromHex = null, fogColorToHex = null;
let fogColorStart = 0, fogColorDur = 0, fogColorRafId = null;
// The theme whose effects switch on when the ease lands (applyPlayerFogTheme).
let fogThemePending = null;
const FOG_COLOR_EASE_MIN_MS = 700;

// How much of the close is still to run. 0 once the cover has landed.
function fogCloseRemainingMs() {
  if (fogCoverRafId === null || fogCoverTo < 1) return 0;
  return Math.max(0, fogCoverStart + fogCoverDur - performance.now());
}

function startFogColorEase(toHex) {
  if (!isPlayer || !toHex || toHex === fogPickedHex) return;
  fogColorFromHex = fogPickedHex;
  fogColorToHex   = toHex;
  fogColorStart   = performance.now();
  fogColorDur     = Math.max(FOG_COLOR_EASE_MIN_MS, fogCloseRemainingMs());
  if (!fogColorRafId) fogColorRafId = kit.nextFrame(fogColorTick);
}

function fogColorTick(ts) {
  const raw = Math.min((ts - fogColorStart) / fogColorDur, 1);
  const e   = raw * raw * (3 - 2 * raw);   // smoothstep, same easing as the cover
  applyFogColor(lerpHex(fogColorFromHex, fogColorToHex, e));
  if (raw < 1) { fogColorRafId = kit.nextFrame(fogColorTick); return; }
  fogColorRafId = null;
  endFogColorEase();
}

// Land on the destination exactly, and give up ownership of the colour.
function endFogColorEase() {
  if (fogColorRafId) { fogColorRafId(); fogColorRafId = null; }
  if (fogColorToHex) applyFogColor(fogColorToHex);
  fogColorFromHex = fogColorToHex = null;
  if (fogThemePending) { fogTheme = fogThemePending; fogThemePending = null; fogDirty = true; scheduleRender(); }
}
