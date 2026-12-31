'use strict';
// fogFrame.js — the players' fog on one frame: every number the full-screen pass (fogPass.js) reads, where its clouds are held through
// a change of maps, and the same clouds alone while there is no map yet. What the app sees of it is `kit.tv.fog`.

// ── Where the clouds lie ──
// They are anchored to the map, whose size and camera change in one frame at a change of maps, under a closed cover where that jump is
// all there is to see. ⚠ THE JUMP IS REMOVED, NEVER ANIMATED ACROSS: two maps fitted to one screen can sit several-fold apart in zoom,
// so easing it reads as the whole fog zooming. The clouds are held where they were last drawn, and the new map takes that place for its
// own (`adj`), so the hold is let go with nothing moving. Pan and zoom go on scaling them: the adjustment is a multiplier.
const FOG_PATTERN_UNIT = 1000;   // one unit of a look's pattern is this many map px, about a screen height at 1:1
const _tvPin = { last: null, held: null, adj: { k: 1, dx: 0, dy: 0, hw: null, hh: null, pk: 1, pdx: 0, pdy: 0 } };

function _tvPinLet() {
  const { held } = _tvPin;
  if (!held) return;
  _tvPin.held = null;
  const { x, y, zoom, w, h } = _mapNow(), s = zoom * FOG_SCALE;
  if (!(s > 0)) return;   // no camera yet: the place it had stays
  _tvPin.adj = { k: held.s / s, dx: held.cx - (w / 2 * zoom + x), dy: held.cy - (h / 2 * zoom + y), hw: held.hw, hh: held.hh,
    pk: held.pm * zoom * FOG_PATTERN_UNIT, pdx: held.px - x, pdy: held.py - y };
}

// ── Before there is a map ──
// The first map decodes for seconds with no fog to draw over yet, so this paints the same clouds against nothing: the base colour, the
// drifting passes, the tint. ⚠ NOT a second fog: it reads the clouds and the drift every fog here does (kit/map/fogMotion.js). The scale
// is fixed because there is no camera.
const LOADING_FOG_SCALE = 2;
function _tvWaitDraw(ctx, cw, ch, o) {
  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = o.base;
  ctx.fillRect(0, 0, cw, ch);
  if (cloudPattern) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const s = LOADING_FOG_SCALE;
    const half = Math.hypot(cw, ch) / 2;
    for (let i = 0; i < CLOUD_PASSES.length; i++) {
      const p = CLOUD_PASSES[i];
      const off = fogAnimOffsets[i];
      // ⚠ SIZED PER PASS, in its own scaled space, and it must clear the drift: one shared radius
      // left the smallest pass short of a corner, and its rotation drew that as a diagonal.
      const r = half / (s * p.scale) + Math.hypot(off.x, off.y) + 1;
      ctx.save();
      ctx.globalAlpha = fogAnimAlphas[i];
      ctx.translate(cw / 2, ch / 2);
      ctx.rotate(p.angle);
      ctx.scale(s * p.scale, s * p.scale);
      ctx.translate(off.x, off.y);
      ctx.fillStyle = cloudPattern;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = o.strength;
  ctx.fillStyle = o.tint;
  ctx.fillRect(0, 0, cw, ch);
  ctx.restore();
}

// ── A frame ──
const _pfogM = new Float32Array(12);
const _pfogO = new Float32Array(6);
const _pfogA = new Float32Array(3);
const _pfogC = new Float32Array(9);
const _pfogRes = new Float32Array(2);
const _pfogPatM = new Float32Array(2);
const _pfogPatO = new Float32Array(2);
const _pfogDur = new Float32Array(2);
const _pfogRim = new Float32Array(3);
const _pfogRGB = new Float32Array(3);
const _pfogRGB2 = new Float32Array(3);
const _pfogMaskM = new Float32Array(2);
const _pfogMaskO = new Float32Array(2);
const _pfogMaskLim = new Float32Array(2);

function hexToRGBFloat(hex, out) {
  const n = parseInt(hex.slice(1), 16);
  out[0] = ((n >> 16) & 255) / 255;
  out[1] = ((n >>  8) & 255) / 255;
  out[2] = ( n        & 255) / 255;
  return out;
}

function _tvFogDraw(o) {
  if (!pixiPlayerFogReady() || !fogDataCanvas || !fogBlurCanvas) return;
  const { x: panX, y: panY, zoom, w: mapWidth, h: mapHeight } = _mapNow();

  // Every term derives from the map, so a scene swap changes all of them at once. _tvPin.adj
  // re-anchors the incoming scene onto the transform the outgoing one was last drawn at, which is
  // why the swap has no scale change left to travel across.
  const { adj, held } = _tvPin;
  let s  = zoom * FOG_SCALE * adj.k;
  let cx = mapWidth  / 2 * zoom + panX + adj.dx;
  let cy = mapHeight / 2 * zoom + panY + adj.dy;
  let hw = adj.hw != null ? adj.hw : fogDataCanvas.width  / 2;
  let hh = adj.hh != null ? adj.hh : fogDataCanvas.height / 2;
  // Pinned for the length of a switch, so the map can change size and camera under the closed
  // cover with the clouds not moving at all.
  if (held) ({ s, cx, cy, hw, hh } = held);
  // The theme patterns: screen pixel -> pattern unit, pinned and re-anchored like the clouds.
  let pm = adj.pk / (zoom * FOG_PATTERN_UNIT);
  let px = panX + adj.pdx, py = panY + adj.pdy;
  if (held && held.pm) ({ pm, px, py } = held);
  _pfogPatM[0] = _pfogPatM[1] = pm;
  _pfogPatO[0] = px * pm; _pfogPatO[1] = py * pm;
  // The transform AS DRAWN, banked so a pin has something exact.
  _tvPin.last = { s: s, cx: cx, cy: cy, hw: hw, hh: hh, pm: pm, px: px, py: py };

  // Screen pixel → cloud UV, per pass: the context's translate/rotate/scale chain, inverted.
  const tile = cloudBlendCanvas ? cloudBlendCanvas.width : 512;
  const rec = fogThemeRecord(o.look), drawn = FOG_LOOKS[rec.id];
  for (let i = 0; i < CLOUD_PASSES.length; i++) {
    const p = CLOUD_PASSES[i];
    const off = fogAnimOffsets[i];
    const d  = s * p.scale * tile * PLAYER_FOG_CLOUD_SIZE;
    const ct = Math.cos(p.angle) / d, st = Math.sin(p.angle) / d;
    _pfogM[i * 4]     =  ct; _pfogM[i * 4 + 1] = st;
    _pfogM[i * 4 + 2] = -st; _pfogM[i * 4 + 3] = ct;
    _pfogO[i * 2]     =  ct * cx + st * cy + (-hw + off.x) / tile;
    _pfogO[i * 2 + 1] = -st * cx + ct * cy + (-hh + off.y) / tile;
    // Depth layers: the near pass is denser and darker than the far one.
    _pfogA[i] = Math.min(1, fogAnimAlphas[i] * FOG_DEPTH.alpha[i]);
    for (let c = 0; c < 3; c++) _pfogC[i * 3 + c] = drawn.passCol[i][c] * FOG_DEPTH.col[i];
  }

  // Screen pixel → reveal-mask UV. ⚠ Scaled by the BLUR CANVAS's own size, not the map's: its
  // dimensions are ceil(map / FOG_SCALE), so a map that does not divide evenly leaves a sliver
  // the map-sized version would sample off by a texel. uMaskLim is where the map itself ends.
  const bw = fogBlurCanvas.width, bh = fogBlurCanvas.height;
  _pfogMaskM[0] = 1 / (zoom * FOG_SCALE * bw);
  _pfogMaskM[1] = 1 / (zoom * FOG_SCALE * bh);
  _pfogMaskO[0] = panX * _pfogMaskM[0];
  _pfogMaskO[1] = panY * _pfogMaskM[1];
  _pfogMaskLim[0] = mapWidth  / (FOG_SCALE * bw);
  _pfogMaskLim[1] = mapHeight / (FOG_SCALE * bh);

  // ⚠ A FULLY CLOSED COVER REVEALS NOTHING, whatever the mask says. That is what makes the cover
  // immune to the map changing size underneath it, which it does mid-switch.
  pixiPlayerFogTransStep();
  const hasPrev = o.cover < 1 && pixiPlayerFogChanging() ? 1 : 0;
  _pfogDur[0] = drawn.trans.dur[0]; _pfogDur[1] = drawn.trans.dur[1];

  // The pass's own size, the quad it runs on (pixiSizePlayerFogQuad): Fit to TV's quarter turn swaps it from the window's.
  _pfogRes[0] = pixiApp.renderer.screen.width; _pfogRes[1] = pixiApp.renderer.screen.height;
  _pfogRim.set(drawn.rim);

  pixiUpdatePlayerFog({
    theme: rec.id,
    cloudM: _pfogM, cloudO: _pfogO, cloudA: _pfogA, cloudC: _pfogC,
    res: _pfogRes, patM: _pfogPatM, patO: _pfogPatO, dur: _pfogDur, rim: _pfogRim, doorCol: rec.doorLight,
    tile: s * tile * PLAYER_FOG_CLOUD_SIZE, time: performance.now() / 1000,
    maskM: _pfogMaskM, maskO: _pfogMaskO, maskLim: _pfogMaskLim,
    base: hexToRGBFloat(o.base, _pfogRGB),
    tint: hexToRGBFloat(o.tint, _pfogRGB2),
    tintA: o.strength,
    cover: Math.min(1, o.cover),
    coverDir: o.closing ? 1 : 0,
    hasPrev,
  });
}

// ── The players' fog, to the app ──
// `look`: the id of a fog theme.
kit.tv.fog = {
  // The fog as it lies (kit.fog.lay) put on the screen. o: { look, doors: the lit doors, [{ pts: [x, y] four times, w }] in map px }.
  lay: o => pixiSyncPlayerFog(o),
  // One frame of it. o: { look, base, tint, strength, cover: how far the cover is closed, 0 to 1, closing: that way it goes }.
  draw: o => _tvFogDraw(o),
  // Whether there is one on the screen, whether a frame of it was drawn, whether some of it is on the way from one state to the next, and
  // whether `look` has not taken the last one's place yet.
  ready: () => pixiPlayerFogReady(),
  drawn: () => pixiPFogDrawn,
  changing: () => pixiPlayerFogChanging(),
  swapping: look => pixiPlayerFogSwapping(look),
  // ⚠ BEFORE the fog is laid anew: what lies now is kept, and what differs once the new one lies goes over by itself, each change on a
  // clock of its own. still(): nothing carries over, as at a change of maps.
  changes: () => pixiPlayerFogChangeBegin(),
  still: () => pixiPlayerFogTransReset(),
  // The clouds held where they are, and let go once the new map has its camera. ⚠ Held BEFORE the map's size changes.
  hold() { if (_tvPin.last) _tvPin.held = _tvPin.last; },
  letGo: () => _tvPinLet(),
  // The programs of one look compiled ahead, and of the next one not yet: false once none is left.
  warm: look => pixiWarmFogTheme(look),
  warmNext: () => pixiWarmFogThemeNext(),
};
