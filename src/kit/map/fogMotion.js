'use strict';
// fogMotion.js — the fog's own motion: its clouds drifting and changing, and the DM's mask going from what it was to what it is. The
// players' fog changes on the graphics card, not here.

// Each pass of the clouds, one over another. ⚠ Drift and pulse differ from pass to pass, or the whole reads as one sheet sliding.
const CLOUD_PASSES = [
  { scale: 1.0, angle: 0, alpha: 1.0, driftX: 14, driftY: 7, alphaFreq: 0.08, alphaPhase: 0 },
  { scale: 1.73, angle: 0.40, alpha: 0.4, driftX: -9, driftY: 11, alphaFreq: 0.12, alphaPhase: 1.8 },
  { scale: 0.61, angle: -0.29, alpha: 0.3, driftX: 7, driftY: -14, alphaFreq: 0.06, alphaPhase: 3.5 },
];
// On the players' screen the passes lie at different depths: the far one drifts slower, the near one faster, denser and darker.
const FOG_DEPTH = { drift: [1, 0.35, 2.4], alpha: [1, 1, 1.6], col: [1, 1.1, 0.7] };
const FOG_FADE_MS = 800;
const FOG_FILM_MS = 66;      // under a film the fog's heavy work is done ~15 times a second
// How often the clouds are blended again: the blend moves a few thousandths of a frame a tick, so every tick would paint the same
// picture. Lower it if the change reads as steps.
const FOG_BLEND_MS = 100;
// The longest step of the blend after a stall, in seconds. ⚠ It MUST stay above the longest ordinary gap between two blends, or it
// slows the clouds instead of only catching stalls: under a film the next tick let through is past FOG_BLEND_MS.
const FOG_BLEND_MOST = 0.25;

const _fogPace = { speed: 0.6, drift: 0.5, morph: 0.20, pulse: 0.15 };   // `morph`: frames of the clouds a second
let fogAnimOffsets = CLOUD_PASSES.map(() => ({ x: 0, y: 0 }));
let fogAnimAlphas = CLOUD_PASSES.map(p => p.alpha);
let fogAnimTime = 0, fogAnimLastTs = 0, fogAnimThrottleNext = 0, fogAnimRafId = null;
let cloudFramePos = 0, cloudBlendNext = 0, cloudBlendLastTs = 0;

function _fogDrift(ts) {
  const dt = Math.min((ts - fogAnimLastTs) / 1000, 0.1), tile = cloudBlendCanvas ? cloudBlendCanvas.width : CLOUD_PX;
  fogAnimLastTs = ts;
  fogAnimTime += dt * _fogPace.speed;
  const rise = _mapNow().rise;
  CLOUD_PASSES.forEach((p, i) => {
    const k = (_map.tv ? FOG_DEPTH.drift[i] : 1) * _fogPace.drift * dt * _fogPace.speed, at = fogAnimOffsets[i];
    // Rising clouds climb instead of drifting sideways.
    at.x = wrapOffset(at.x + (rise ? p.driftX * 0.25 : p.driftX) * k, tile);
    at.y = wrapOffset(at.y + (rise ? -(Math.abs(p.driftY) + 10) : p.driftY) * k, tile);
    fogAnimAlphas[i] = pulseAlpha(p.alpha, _fogPace.pulse, fogAnimTime, p.alphaFreq, p.alphaPhase);
  });
}

// The clouds blended on toward their next frame; whether they were. ⚠ How far comes from the time that passed, never from the tick's
// own: a film's throttle skips ticks, and the clouds would crawl whenever it does.
function _fogBlend(ts) {
  if (!shouldRebuildCloudBlend(ts, cloudBlendNext) || cloudFrames.length <= 1) return false;
  const sec = cloudBlendElapsedSec(ts, cloudBlendLastTs, FOG_BLEND_MOST), c = cloudBlendCtx;
  cloudBlendLastTs = ts;
  cloudBlendNext = ts + FOG_BLEND_MS;
  cloudFramePos += sec * _fogPace.speed * _fogPace.morph;
  const { idxA, idxB, blend } = cloudBlendIndices(cloudFramePos, cloudFrames.length);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, CLOUD_PX, CLOUD_PX);
  c.globalAlpha = 1 - blend;
  c.drawImage(cloudFrames[idxA], 0, 0);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = blend;
  c.drawImage(cloudFrames[idxB], 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  return true;
}

function _fogTick(ts) {
  try {
    _fogDrift(ts);
    const at = _mapNow();
    // The DM's clouds show only while the DM looks as the players do, so their blend and its upload wait for that.
    if (!(videoEnabled && ts < fogAnimThrottleNext) && (_map.tv || at.players)) {
      if (videoEnabled) fogAnimThrottleNext = ts + FOG_FILM_MS;
      const blended = _fogBlend(ts);
      if (_map.tv && blended) {
        cloudPattern = cloudFrames[0].getContext('2d').createPattern(cloudBlendCanvas, 'repeat');
        pixiUploadPlayerFogCloud();   // the players' pass holds a copy of them
      }
      if (!at.drawing) { if (_map.tv) _map.changed('fog'); else pixiUpdateFogAnim(blended); }
    }
  } catch (err) { console.error('[fog motion]', err); }
  fogAnimRafId = requestAnimationFrame(_fogTick);
}

// ── The DM's mask from what it was to what it is ──
let fogTransPrev = null, fogTransT = 0, fogTransStart = 0, fogTransRafId = null;

// (1 - t) × a + t × b in alpha: 'lighter' adds what drawing one over the other would only cover.
function _fogMix(a, b, t) {
  const el = _mapCanvas(b.width, b.height), c = el.getContext('2d');
  c.globalAlpha = 1 - t;
  c.drawImage(a, 0, 0);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = t;
  c.drawImage(b, 0, 0);
  return el;
}
function _fogFadeTick(ts) {
  const t = Math.min((ts - fogTransStart) / FOG_FADE_MS, 1);
  fogTransT = t * t * (3 - 2 * t);
  pixiSetFogTransition(null, fogTransT);
  if (t < 1) { fogTransRafId = requestAnimationFrame(_fogFadeTick); return; }
  fogTransRafId = null;
  fogTransPrev = null;
  fogTransT = 0;
  pixiEndFogTransition();
}

Object.assign(kit.fog, {
  // How it moves: { speed, drift, morph, pulse }, and `warp`, { strength, radius } of the noise itself. ⚠ Another warp makes the clouds anew.
  pace(o) {
    for (const k of Object.keys(_fogPace)) if (o[k] !== undefined) _fogPace[k] = o[k];
    if (!o.warp || (o.warp.strength === _cloudWarp.strength && o.warp.radius === _cloudWarp.radius)) return;
    _cloudWarp = { ...o.warp };
    _cloudMake();
    cloudFramePos = 0;
  },
  paceNow: () => ({ ..._fogPace }),
  run() { if (!fogAnimRafId) { fogAnimLastTs = performance.now(); fogAnimRafId = requestAnimationFrame(_fogTick); } },
  rest() {
    if (fogAnimRafId) { cancelAnimationFrame(fogAnimRafId); fogAnimRafId = null; }
    fogAnimAlphas = CLOUD_PASSES.map(p => p.alpha);
    if (_map.tv) _map.changed('fog'); else pixiUpdateFogAnim(false);
  },

  // The DM's mask is about to change: what it shows now is kept and gives way to the new one, px by px, so only what changed moves. A fade
  // under way begins again from what it shows, so nothing jumps. ⚠ Before `lay`: the mask still holds the state being replaced.
  fade() {
    if (!fogBlurCanvas) return;
    fogTransPrev = fogTransRafId !== null && fogTransPrev ? _fogMix(fogTransPrev, fogBlurCanvas, fogTransT) : _fogCopy(fogBlurCanvas);
    pixiSetFogTransition(fogTransPrev, 0);
    fogTransT = 0;
    fogTransStart = performance.now();
    if (!fogTransRafId) fogTransRafId = requestAnimationFrame(_fogFadeTick);
  },
  fading: () => fogTransRafId !== null,
  // ⚠ At a change of maps and as the window closes, or a fade of the old map goes on against pictures nobody holds.
  fadeStop() {
    if (fogTransRafId) { cancelAnimationFrame(fogTransRafId); fogTransRafId = null; }
    fogTransPrev = null;
    fogTransT = 0;
    if (!_map.tv) pixiEndFogTransition();
  },
});
