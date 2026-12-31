'use strict';
// fogClouds.js — the noise the fog drifts: a set of frames blended one into the next, and the canvas they are blended on.

const CLOUD_FRAME_COUNT = 16, CLOUD_PX = 512;
let cloudFrames = [];                  // canvases of domain-warped noise
let cloudCanvas = null;                // the first of them, which a revealed edge is worn with
let cloudBlendCanvas = null, cloudBlendCtx = null, cloudPattern = null;
// How far the noise is warped. ⚠ `cloudSetWarp` is what the frames were BUILT with, never the live numbers.
let _cloudWarp = { strength: 0.10, radius: 0.06 }, cloudSetWarp = null;
let _cloudStarted = false, _cloudGen = 0;   // each making of the set has a number: an older one still running stops

// The set a page beside this one copies; a bare `let` never crosses to it.
function cloudFrameSet() { return { frames: cloudFrames, warp: cloudSetWarp }; }

function _cloudFrame(draw) { const el = _mapCanvas(CLOUD_PX, CLOUD_PX); draw(el.getContext('2d')); return el; }
const _cloudOf = px => _cloudFrame(c => c.putImageData(new ImageData(px, CLOUD_PX, CLOUD_PX), 0, 0));
function _cloudUse(frames, warp) {
  cloudFrames = frames;
  cloudCanvas = frames[0];
  if (warp) cloudSetWarp = warp;
  if (!cloudBlendCanvas) { cloudBlendCanvas = _mapCanvas(CLOUD_PX, CLOUD_PX); cloudBlendCtx = cloudBlendCanvas.getContext('2d'); }
  cloudBlendCtx.drawImage(frames[0], 0, 0);
  cloudPattern = frames[0].getContext('2d').createPattern(cloudBlendCanvas, 'repeat');
}

// ⚠ ONE PAGE BUILDS THE SET AND THE REST COPY IT. Two maps open four pages for the players on one thread, and four sets of sixteen
// frames stall every window for seconds.
// ⚠ READ AND COPIED INSIDE THE GUARD: a page torn down in the middle would otherwise throw into the start of this one.
function _cloudCopy() {
  const pages = [];
  const add = w => { if (w && w !== window) pages.push(w); };
  for (const find of [() => window.parent, () => window.opener, () => window.parent !== window && window.parent.opener]) { try { add(find()); } catch (e) { /* gone */ } }
  for (const w of pages) {
    try {
      const set = typeof w.cloudFrameSet === 'function' ? w.cloudFrameSet() : null;
      if (!set || !set.warp || set.frames.length !== CLOUD_FRAME_COUNT || set.frames[0].width !== CLOUD_PX) continue;
      const frames = set.frames.map(f => _cloudFrame(c => c.drawImage(f, 0, 0)));
      // ⚠ THE WARP COMES WITH THE FRAMES, and after the copy: a new page starts on the defaults and hears its real numbers later, so
      // refusing a set for its warp builds one nobody sees and then the right one.
      _cloudWarp = { strength: set.warp.strength, radius: set.warp.radius };
      _cloudUse(frames, { ..._cloudWarp });
      return true;
    } catch (e) { /* that page went away: the next one, or this one builds */ }
  }
  return false;
}

// ⚠ NEVER THE WHOLE SET AT ONCE: a frame takes tens of ms, and a page pays for the set as it starts. The frames come from workers,
// else one to a timeout.
function _cloudMake() {
  const first = !_cloudStarted;
  _cloudStarted = true;
  if (first && _cloudCopy()) return;
  const noise = n => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return g; };
  const layers = [[7, 1.0], [13, 0.5], [23, 0.25], [37, 0.12], [53, 0.06]].map(([n, scale]) => ({ grid: noise(n), n, scale }));
  const warp = { ..._cloudWarp }, gen = ++_cloudGen, frames = [], live = () => gen === _cloudGen;
  const add = () => frames.push(_cloudOf(cloudFramePixels(layers, CLOUD_PX, frames.length / CLOUD_FRAME_COUNT, warp)));
  // The set on screen stays until the new one is whole. The first has nothing to keep, so its first frame goes out alone and holds still.
  if (first) { add(); _cloudUse([frames[0]]); }
  const next = () => {
    if (!live()) return;
    if (frames.length >= CLOUD_FRAME_COUNT) { _cloudUse(frames, warp); return; }
    add();
    setTimeout(next, 0);
  };
  const aside = _cloudFramesOffThread(layers, warp, frames.length, got => {
    if (!live()) return;
    for (let i = frames.length; i < CLOUD_FRAME_COUNT; i++) frames.push(_cloudOf(got[i]));
    next();
  }, () => { if (live()) setTimeout(next, 0); });
  if (aside) return;
  // ⚠ A HIDDEN PAGE FINISHES NOW: nobody looks, and its timers run about once a second, so it would still be at it when it is wanted.
  if (document.hidden) while (frames.length < CLOUD_FRAME_COUNT) add();
  if (document.hidden) next(); else setTimeout(next, 0);
}

// The frames from `from` on, by one worker a spare core, each taking every k-th; `done` gets every frame's px, `failed` runs if a
// worker cannot start or breaks. False where none can run.
// ⚠ A BLOB WORKER, never a file: a page on file:// may not start one from a file. Its code is the kernel's own source, so a frame is
// the same px either way.
let _cloudWorkerUrl = null;
function _cloudFramesOffThread(layers, warp, from, done, failed) {
  if (typeof Worker === 'undefined' || from >= CLOUD_FRAME_COUNT) return false;
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, CLOUD_FRAME_COUNT - from));
  let workers;
  try {
    if (!_cloudWorkerUrl) {
      _cloudWorkerUrl = URL.createObjectURL(new Blob([[sampleWrappedNoise, fogTurbulence, cloudFramePixels].join('\n') +
        '\nonmessage = (e) => { const d = e.data; for (const i of d.frames)' +
        ' { const px = cloudFramePixels(d.layers, d.size, i / d.count, d.warp); postMessage({ i, px }, [px.buffer]); } };'], { type: 'text/javascript' }));
    }
    workers = Array.from({ length: n }, () => new Worker(_cloudWorkerUrl));
  } catch (e) { return false; }
  const got = [];
  let left = CLOUD_FRAME_COUNT - from, over = false;
  const end = ok => { over = true; for (const w of workers) w.terminate(); if (ok) done(got); else failed(); };
  workers.forEach((w, k) => {
    const frames = [];
    for (let i = from + k; i < CLOUD_FRAME_COUNT; i += n) frames.push(i);
    w.onmessage = e => { if (over) return; got[e.data.i] = e.data.px; if (--left === 0) end(true); };
    w.onerror = () => { if (!over) end(false); };
    w.postMessage({ layers, size: CLOUD_PX, count: CLOUD_FRAME_COUNT, warp, frames });
  });
  return true;
}

Object.assign(kit.fog, {
  // The clouds made, or on their way, if they are not yet.
  clouds() { if (!cloudPattern) _cloudMake(); },
  // Whether there is anything to draw fog with, and whether the whole set is here.
  cloudy: () => !!cloudPattern,
  cloudsWhole: () => cloudFrames.length === CLOUD_FRAME_COUNT,
});
