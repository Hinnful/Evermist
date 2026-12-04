'use strict';
// playerFogTrans.js - a fog change on the TV. The shader moves each pixel by a clock of its own, read from an order
// texture (g and b = start in ms on a 16-bit clock, a = direction; the rank in uRank). Changes that overlap in time run
// as two layers, each on its own clocks, and the TV shows P + t1 (O - P) + (S - O) + t2 (C - S): P the mask before the
// older layer, O where it ends, S where the newer one starts (uMaskPrev r, g, b), C the mask now. No pixel changes
// clock when a change lands, so no line can form where neighbours run on different ones. The order maths is
// fog/fogTransitionPlan.js, tested. The CPU works on a grid capped like the near copies; the masks stay full size.

// A quarter of the near copies' 960x540: the rank is smooth noise read LINEAR, so it needs no more, and
// the work on it (read-back, noise, nearest-pixel sweep, rank) lands inside one frame.
const FOG_TRANS_AREA = 480 * 270;
// The edge effects read near copies blurred this wide (px at the near copies' scale), so order reaches
// this far past the changed pixels: the wall darkening and edge terms around a room then move with the
// fog beside them.
const FOG_TRANS_REACH = Math.max(...PLAYER_FOG_NEAR_BLUR);

// { gw, gh, rankData (r the older layer, g the newer), rankBT, lv: [older, newer], mid (the newer layer is in use),
//   near, ext, take, take*, curA, region, vals, fine, dist }. A layer: { data, bt, tex, owner, core, changes: [{ id, t0, ms }] };
// ms is how long the theme that started the change runs it. curA is the alpha of the mask last landed, null once a
// mask landed that no change was told of.
let ptState   = null;
let ptPending = null;   // { oldA, gw, gh, w, h }: the outgoing mask, from a change's start to its landing
let ptSmall   = [null, null];

function pixiPlayerFogChanging() { return !!(ptState && (ptState.lv[0].changes.length || ptState.lv[1].changes.length)); }

function ptGrid(cvs) {
  const k = Math.min(1, Math.sqrt(FOG_TRANS_AREA / (cvs.width * cvs.height)));
  return { gw: Math.max(8, Math.round(cvs.width * k)), gh: Math.max(8, Math.round(cvs.height * k)), k };
}

function ptTexture(data, gw, gh, scaleMode) {
  return new PIXI.BaseTexture(new PIXI.BufferResource(data, { width: gw, height: gh }), {
    scaleMode,
    alphaMode: PIXI.ALPHA_MODES.NPM,       // alpha here is data, never premultiplied
    mipmap: PIXI.MIPMAP_MODES.OFF,
  });
}

// Start and direction are numbers, never blended (NEAREST).
function ptLayer(n, gw, gh) {
  const data = new Uint8Array(n * 4), bt = ptTexture(data, gw, gh, PIXI.SCALE_MODES.NEAREST);
  return { data, bt, tex: new PIXI.Texture(bt), owner: new Uint8Array(n), core: new Uint8Array(n), changes: [] };
}

function ptBindLayers(st) {
  pixiPFogUniforms.uniforms.uOrder = st.lv[0].tex;
  pixiPFogUniforms.uniforms.uOrder2 = st.lv[1].tex;
  pixiPFogUniforms.uniforms.uHasMid = st.mid ? 1 : 0;
}

function ptEnsure(gw, gh) {
  if (ptState && ptState.gw === gw && ptState.gh === gh) return ptState;
  pixiPlayerFogTransReset();
  pixiPlayerFogTransDestroy();
  const n = gw * gh;
  const rankData = new Uint8Array(n * 4), takeData = new Uint8Array(n * 4);
  const rankBT = ptTexture(rankData, gw, gh, PIXI.SCALE_MODES.LINEAR);
  const takeBT = ptTexture(takeData, gw, gh, PIXI.SCALE_MODES.NEAREST);
  pixiPFogUniforms.uniforms.uRank = new PIXI.Texture(rankBT);
  ptState = {
    gw, gh, rankData, rankBT, lv: [ptLayer(n, gw, gh), ptLayer(n, gw, gh)], mid: false,
    near: new Int32Array(n), ext: new Uint8Array(n), take: new Uint8Array(n), takeData, takeBT, takeTex: new PIXI.Texture(takeBT),
    curA: null, region: new Uint8Array(n), vals: new Float32Array(n), fine: new Float32Array(n), dist: new Float32Array(n),
  };
  ptBindLayers(ptState);
  return ptState;
}

// The alpha of a mask on the grid: drawn down on the GPU, then only the grid is read back.
function ptReadAlpha(cvs, slot, gw, gh) {
  let c = ptSmall[slot];
  if (!c) c = ptSmall[slot] = document.createElement('canvas');
  if (c.width !== gw || c.height !== gh) { c.width = gw; c.height = gh; }
  const g = c.getContext('2d');
  g.clearRect(0, 0, gw, gh);
  g.imageSmoothingQuality = 'high';
  g.drawImage(cvs, 0, 0, gw, gh);
  const px = g.getImageData(0, 0, gw, gh).data, out = new Uint8Array(gw * gh);
  for (let i = 0; i < out.length; i++) out[i] = px[i * 4 + 3];
  return out;
}

// The outgoing masks at the mask's own size, on the GPU: prev is what the shader reads, old the mask as a change
// began, spare the target of the next pack.
let ptFull = null;   // { w, h, prev, old, spare }
function ptFullEnsure() {
  const w = pixiPFogMaskBT.realWidth, h = pixiPFogMaskBT.realHeight;
  if (ptFull && ptFull.w === w && ptFull.h === h) return ptFull;
  ptFullDestroy();
  const mk = () => PIXI.RenderTexture.create({ width: w, height: h });
  return (ptFull = { w, h, prev: mk(), old: mk(), spare: mk() });
}
function ptFullDestroy() {
  if (!ptFull) return;
  ptFull.prev.destroy(true); ptFull.old.destroy(true); ptFull.spare.destroy(true);
  ptFull = null;
}

// The pack shader (playerFogShader.js) in the theme in use rebuilds the outgoing masks: mode 0 the older layer
// starts, 1 the newer, 2 the newer again after its last change ended, 3 a change over both, 4 the older ends.
let ptPackMesh = null;   // { geom, mesh, w, h }
function ptPack(mode, now) {
  const sh = pixiPFogBakeShaders[pixiPFogThemeId], full = ptFull, w = full.w, h = full.h;
  if (!ptPackMesh) {
    const geom = new PIXI.Geometry()
      .addAttribute('aPos', new PIXI.Buffer(new Float32Array(8), false, false), 2)
      .addIndex([0, 1, 2, 0, 2, 3]);
    ptPackMesh = { geom, mesh: new PIXI.Mesh(geom, sh), w: 0, h: 0 };
  }
  if (ptPackMesh.w !== w || ptPackMesh.h !== h) {
    ptPackMesh.w = w; ptPackMesh.h = h;
    ptPackMesh.geom.getBuffer('aPos').update(new Float32Array([0, 0, w, 0, w, h, 0, h]));
  }
  ptPackMesh.mesh.shader = sh;
  sh.uniforms.uOldCur = full.old;
  sh.uniforms.uTake = ptState.takeTex;
  sh.uniforms.uMode = mode;
  sh.uniforms.uGrid[0] = w; sh.uniforms.uGrid[1] = h;
  sh.uniforms.uBakeNow = now % 65536;
  pixiPFogUniforms.uniforms.uMaskPrev = full.prev;
  pixiApp.renderer.render(ptPackMesh.mesh, { renderTexture: full.spare, clear: true });
  [full.prev, full.spare] = [full.spare, full.prev];
  pixiPFogUniforms.uniforms.uMaskPrev = full.prev;
}

// A fog update that starts a change is about to rebuild the mask: keep the alpha it replaces, and the near copies,
// which still hold it.
function pixiPlayerFogChangeBegin(cvs) {
  ptPending = null;
  if (!cvs || !pixiPFogUniforms) return;
  const g = ptGrid(cvs);
  const st = ptEnsure(g.gw, g.gh);
  const oldA = st.curA || ptReadAlpha(cvs, 0, g.gw, g.gh);
  pixiSavePlayerFogNear();
  // The mask texture still holds the mask this change replaces.
  const full = ptFullEnsure(), spr = new PIXI.Sprite(new PIXI.Texture(pixiPFogMaskBT));
  spr.width = full.w; spr.height = full.h;
  pixiApp.renderer.render(spr, { renderTexture: full.old, clear: true });
  spr.destroy({ texture: true });   // the wrapper subscribes to the mask's updates
  ptPending = { oldA, gw: g.gw, gh: g.gh, w: cvs.width, h: cvs.height };
}

function ptClearLayer(st, k) {
  const L = st.lv[k];
  L.changes = [];
  L.data.fill(0); L.owner.fill(0); L.core.fill(0);
  for (let i = k; i < st.rankData.length; i += 4) st.rankData[i] = 0;
  L.bt.update();
}

// Every change has run: show the new mask everywhere and release the outgoing one.
function ptClear(st) {
  ptClearLayer(st, 0); ptClearLayer(st, 1);
  st.rankBT.update();
  st.mid = false;
  ptBindLayers(st);
  pixiClearPlayerFogPrev();
}

// The older layer has run its course: the newer one becomes it, starting where it started.
function ptShift(st, now) {
  ptPack(4, now);
  pixiShiftPlayerFogNearOut();
  st.lv.reverse();
  const r = st.rankData;
  for (let i = 0; i < r.length; i += 4) { r[i] = r[i + 1]; r[i + 1] = 0; }
  st.rankBT.update();
  ptClearLayer(st, 1);
  st.mid = false;
  ptBindLayers(st);
}

// The new mask has landed (pixiSyncPlayerFog). Finds what changed against the outgoing one and
// starts it travelling.
function pixiPlayerFogChangeLand(cvs) {
  const pend = ptPending;
  ptPending = null;
  const st = ptState;
  if (!pend || !st || !pixiPFogUniforms || st.gw !== pend.gw || pend.w !== cvs.width || pend.h !== cvs.height) {
    if (st) st.curA = null;
    return;
  }
  pixiPlayerFogTransStep();   // changes that ended since the last frame hand their pixels over first
  const gw = st.gw, gh = st.gh, region = st.region;
  const newA = ptReadAlpha(cvs, 1, gw, gh);
  st.curA = newA;
  const count = fogChangedRegion(pend.oldA, newA, region);
  if (!count) return;

  // Blobs about a fifth of the screen's height, in grid pixels, shaped by the theme's own rank, then
  // ranked over the region so its first pixels start at once however small it is.
  const tr = fogThemeRecord(fogTheme).trans;
  const k = gw / cvs.width;
  const cell = Math.max(3, window.innerHeight / ((zoom > 0 ? zoom : 1) * FOG_SCALE) * k / 5);
  const vals = st.vals;
  fogOrderField(region, gw, gh, cell, vals);
  fogShapeRank(region, gw, gh, cell, tr.rank, vals, st.fine, st.dist);
  fogRankNormalise(vals, region, count);
  // The ring around the region follows the nearest changed pixel: its rank, start and direction.
  const near = st.near, ext = st.ext;
  const nearK = Math.min(1, Math.sqrt(PLAYER_FOG_NEAR_AREA / (cvs.width * cvs.height)));
  fogNearestRegion(region, gw, gh, Math.ceil(FOG_TRANS_REACH * k / nearK), near);
  for (let i = 0; i < ext.length; i++) {
    const s = near[i];
    if (s < 0) { ext[i] = 0; continue; }
    ext[i] = region[s];
    vals[i] = vals[s];
  }

  // The first change is the older layer, the next the newer; a third takes over the newer layer's pixels it
  // changes, each from what the TV shows there now.
  const now = performance.now(), take = st.take;
  const li = !st.lv[0].changes.length ? 0 : 1, L = st.lv[li];
  if (li === 1 && L.changes.length) {
    fogTakePixels(region, ext, L.owner, L.core, take);
    for (let i = 0; i < take.length; i++) st.takeData[i * 4 + 3] = take[i] ? 255 : 0;
    st.takeBT.update();
    ptPack(3, now);
  } else {
    take.set(ext);
    ptPack(li === 0 ? 0 : st.mid ? 2 : 1, now);
    pixiSetPlayerFogNearOut(li === 0 ? 'uNearPrev' : 'uNearMid');
  }
  if (li === 1) st.mid = true;

  let id = 1;
  while (st.lv.some(l => l.changes.some(c => c.id === id))) id++;
  const start = Math.floor(now) % 65536;
  for (let i = 0; i < ext.length; i++) {
    if (!take[i]) continue;
    st.rankData[i * 4 + li] = Math.round(vals[i] * 255);
    L.data[i * 4 + 1] = start >> 8;
    L.data[i * 4 + 2] = start & 255;
    L.data[i * 4 + 3] = ext[i];
    L.owner[i] = id;
    L.core[i] = region[i] ? 1 : 0;
  }
  L.changes.push({ id, t0: now, ms: Math.max(tr.dur[0], tr.dur[1]) });
  L.bt.update();
  st.rankBT.update();
  ptBindLayers(st);
}

// Once a frame. A change that has run its course gives its pixels to the mask its layer ends at (its clock wraps
// after 65 s); the older layer, once empty, hands over to the newer, and the last one out clears the outgoing masks.
function pixiPlayerFogTransStep() {
  const st = ptState;
  if (!pixiPlayerFogChanging()) return;
  const now = performance.now();
  for (const L of st.lv) {
    const done = L.changes.filter(c => now - c.t0 >= c.ms);
    if (!done.length) continue;
    const ids = new Uint8Array(256);
    for (const c of done) ids[c.id] = 1;
    for (let i = 0; i < L.owner.length; i++) {
      if (!ids[L.owner[i]]) continue;
      L.owner[i] = 0; L.data[i * 4 + 3] = 0;
    }
    L.changes = L.changes.filter(c => !done.includes(c));
    L.bt.update();
  }
  if (st.lv[0].changes.length) return;
  if (st.lv[1].changes.length) ptShift(st, now);
  else ptClear(st);
}

// A scene switch or a closed window: nothing carries over.
function pixiPlayerFogTransReset() {
  ptPending = null;
  if (ptState) {
    ptState.curA = null;
    if (pixiPlayerFogChanging() || ptState.mid) ptClear(ptState);
  }
}

function pixiPlayerFogTransDestroy() {
  ptPending = null;
  if (ptState) {
    for (const L of ptState.lv) L.bt.destroy();
    ptState.rankBT.destroy(); ptState.takeBT.destroy(); ptState = null;
  }
  if (ptPackMesh) { ptPackMesh.mesh.destroy(); ptPackMesh = null; }
  ptFullDestroy();
}
