// fogClouds.js — the noise texture the fog drifts.

// The set a sibling document copies instead of building its own; a bare `let` never crosses.
function cloudFrameSet() {
  return { frames: cloudFrames, warp: cloudSetWarp };
}

// ⚠ ONE DOCUMENT BUILDS THE SET AND THE REST COPY IT. Two-map mode opens four Player documents on
// one thread, and four builds of sixteen noise frames stall every window for seconds.
function adoptCloudFrames(size, numFrames) {
  const sources = [];
  const add = (w) => { try { if (w && w !== window) sources.push(w); } catch (e) {} };
  add(window.parent);
  add(window.opener);
  try { add(window.parent !== window && window.parent.opener); } catch (e) {}
  // ⚠ READ AND COPY INSIDE THE GUARD. A source torn down mid-copy would otherwise throw out of
  // generateCloudFrames, which runs inside initPlayer and would take the rest of init with it.
  for (const w of sources) {
    try {
      const set = typeof w.cloudFrameSet === 'function' ? w.cloudFrameSet() : null;
      if (!set || !set.warp || set.frames.length !== numFrames) continue;
      if (set.frames[0].width !== size) continue;
      // ⚠ THE WARP COMES WITH THE FRAMES. Every new document starts on the defaults and its real
      // numbers arrive later, so refusing the copy on a mismatch builds a set nobody sees and then
      // the right one. `set.warp` is what the frames were BUILT with, so the pair stays consistent.
      const copies = set.frames.map((f) => {
        const c = document.createElement('canvas');
        c.width = size; c.height = size;
        c.getContext('2d').drawImage(f, 0, 0);
        return c;
      });
      cloudFrames = copies;
      cloudCanvas = copies[0];
      cloudSetWarp = { strength: set.warp.strength, radius: set.warp.radius };
      // ⚠ AFTER THE COPY, which throws when the source goes away mid-read. Set above, a failed
      // attempt leaves this document building its own frames at a warp it never chose.
      cloudWarpStrength = set.warp.strength;
      cloudWarpRadius   = set.warp.radius;
      cloudBlendCanvas = document.createElement('canvas');
      cloudBlendCanvas.width = size; cloudBlendCanvas.height = size;
      cloudBlendCtx = cloudBlendCanvas.getContext('2d');
      cloudBlendCtx.drawImage(copies[0], 0, 0);
      cloudPattern = copies[0].getContext('2d').createPattern(cloudBlendCanvas, 'repeat');
      return true;
    } catch (e) { /* that window went away; try the next source, else build */ }
  }
  return false;
}

function generateCloudFrames(size, numFrames) {
  if (!generateCloudFrames._initialized && adoptCloudFrames(size, numFrames)) {
    generateCloudFrames._initialized = true;
    return;
  }

  function makeGrid(n) {
    const g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = Math.random();
    return g;
  }

  const layers = [
    { grid: makeGrid(7),  n: 7,  scale: 1.0  },
    { grid: makeGrid(13), n: 13, scale: 0.5  },
    { grid: makeGrid(23), n: 23, scale: 0.25 },
    { grid: makeGrid(37), n: 37, scale: 0.12 },
    { grid: makeGrid(53), n: 53, scale: 0.06 },
  ];

  const genWarp = { strength: cloudWarpStrength, radius: cloudWarpRadius };
  function frameCanvas(px) {
    const cvs = document.createElement('canvas');
    cvs.width = size; cvs.height = size;
    cvs.getContext('2d').putImageData(new ImageData(px, size, size), 0, 0);
    return cvs;
  }

  function newFrame(i) { return frameCanvas(cloudFramePixels(layers, size, i / numFrames, genWarp)); }

  // ⚠ NEVER GENERATE THE WHOLE SET SYNCHRONOUSLY. One frame costs tens of milliseconds, and the
  // Player window pays the set at startup - twice over in two-map mode, where both halves share
  // one thread. The frames come from workers, else one per timeout.
  const genId = ++generateCloudFrames._genId;
  const rest  = [];
  let idx = 0;
  function genNext() {
    if (genId !== generateCloudFrames._genId) return;   // superseded
    if (idx >= numFrames) {
      cloudFrames = rest;
      cloudSetWarp = genWarp;
      cloudCanvas = rest[0];
      cloudBlendCtx.drawImage(rest[0], 0, 0);
      cloudPattern = rest[0].getContext('2d').createPattern(cloudBlendCanvas, 'repeat');
      return;
    }
    rest.push(newFrame(idx++));
    setTimeout(genNext, 0);
  }

  // A regeneration keeps the live set on screen until the replacement is whole. A first pass has
  // nothing to keep, so frame 0 goes out alone; the morph skips a one-frame set and holds still.
  if (!generateCloudFrames._initialized) {
    generateCloudFrames._initialized = true;
    const first = newFrame(idx++);
    rest.push(first);
    cloudFrames = [first];
    cloudCanvas = first;
    cloudBlendCanvas = document.createElement('canvas');
    cloudBlendCanvas.width = size; cloudBlendCanvas.height = size;
    cloudBlendCtx = cloudBlendCanvas.getContext('2d');
    cloudBlendCtx.drawImage(first, 0, 0);
    cloudPattern = first.getContext('2d').createPattern(cloudBlendCanvas, 'repeat');
  }
  if (_cloudFramesOffThread(layers, size, numFrames, genWarp, idx, (got) => {
    if (genId !== generateCloudFrames._genId) return;
    for (let i = idx; i < numFrames; i++) rest.push(frameCanvas(got[i]));
    idx = numFrames;
    genNext();
  }, () => { if (genId === generateCloudFrames._genId) setTimeout(genNext, 0); })) return;
  // ⚠ A HIDDEN WINDOW FINISHES THE SET NOW. Nobody is looking, and its timers run at about 1Hz,
  // so a pre-warmed Player would otherwise still be filling its set when the button is pressed.
  if (typeof document !== 'undefined' && document.hidden) {
    while (idx < numFrames) rest.push(newFrame(idx++));
    genNext();
    return;
  }
  setTimeout(genNext, 0);
}

// The frames from `from` on, built by one worker per spare core, each taking every k-th frame; `done` gets every
// frame's pixels, `failed` runs if a worker cannot start or breaks. False when no worker can run here.
// Building them on this thread held the splash about three seconds on every launch.
// ⚠ A BLOB WORKER, never a file: a page on file:// may not start a worker from a file. Its code is the kernel's own
// source, so a frame is the same pixels either way.
let _cloudWorkerUrl = null;
function _cloudFramesOffThread(layers, size, numFrames, warp, from, done, failed) {
  if (typeof Worker === 'undefined' || from >= numFrames) return false;
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, numFrames - from));
  let workers;
  try {
    if (!_cloudWorkerUrl) {
      _cloudWorkerUrl = URL.createObjectURL(new Blob([[sampleWrappedNoise, fogTurbulence, cloudFramePixels].join('\n') +
        '\nonmessage = (e) => { const d = e.data; for (const i of d.frames)' +
        ' { const px = cloudFramePixels(d.layers, d.size, i / d.numFrames, d.warp); postMessage({ i, px }, [px.buffer]); } };'],
        { type: 'text/javascript' }));
    }
    workers = Array.from({ length: n }, () => new Worker(_cloudWorkerUrl));
  } catch (e) { return false; }
  const got = [];
  let left = numFrames - from, over = false;
  const end = (ok) => { over = true; for (const w of workers) w.terminate(); if (ok) done(got); else failed(); };
  workers.forEach((w, k) => {
    const frames = [];
    for (let i = from + k; i < numFrames; i += n) frames.push(i);
    w.onmessage = (e) => { if (over) return; got[e.data.i] = e.data.px; if (--left === 0) end(true); };
    w.onerror = () => { if (!over) end(false); };
    w.postMessage({ layers, size, numFrames, warp, frames });
  });
  return true;
}

generateCloudFrames._initialized = false;
generateCloudFrames._genId = 0;

