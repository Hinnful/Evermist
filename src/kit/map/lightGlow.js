'use strict';
// lightGlow.js — the lights on the map: the whole of the lit ground as one shape, drawn as light pooled along the inside of its edge,
// under the effects and the fog. On the players' screen it stops where the fog does.

const LIGHT_TEX_MAX = 2048;
const LIGHT_STRENGTH = 0.6;   // whole while the DM has a light in hand

let _lights = [], _lightsHeld = false, _lightsOld = true;
let _lightSprite = null, _lightKey = 0, _lightStrengthNow = LIGHT_STRENGTH;

// Work canvases kept between drawings: a drag draws again on every move, and fresh ones are garbage.
const _lightScratch = [];
function _lightWork(i, W, H) {
  let k = _lightScratch[i];
  if (!k || k.width !== W || k.height !== H) k = _lightScratch[i] = _mapCanvas(W, H);
  const c = k.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.filter = 'none';
  c.clearRect(0, 0, W, H);
  return k;
}

// The lit ground less its own blurred copy, so it is bright at the border and fades inward: a wide dim glow under a tight bright one
// for a smooth falloff. No fill and no line.
function _lightTexture() {
  const { w, h, cell: cellPx } = _mapNow();
  const scale = Math.min(1, LIGHT_TEX_MAX / Math.max(w, h));
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale));
  const cell = (cellPx > 0 ? cellPx : w / 30) * scale;

  const mask = _lightWork(0, W, H), m = mask.getContext('2d');
  m.fillStyle = _mapInk('edit');
  for (const rings of _lights) {
    m.beginPath();
    for (const flat of rings) {
      for (let i = 0; i < flat.length; i += 2) {
        if (i) m.lineTo(flat[i] * scale, flat[i + 1] * scale); else m.moveTo(flat[0] * scale, flat[1] * scale);
      }
      m.closePath();
    }
    m.fill('evenodd');
  }

  const out = _mapCanvas(W, H), o = out.getContext('2d');
  const glow = (blurPx, alpha) => {
    const blurred = _lightWork(1, W, H), b = blurred.getContext('2d');
    b.filter = `blur(${blurPx}px)`; b.drawImage(mask, 0, 0);
    const g = _lightWork(2, W, H), c = g.getContext('2d');
    c.drawImage(mask, 0, 0);
    c.globalCompositeOperation = 'destination-out'; c.drawImage(blurred, 0, 0);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = _mapInk('light'); c.fillRect(0, 0, W, H);
    o.globalAlpha = alpha; o.drawImage(g, 0, 0);
  };
  const k = _lightStrengthNow;
  glow(cell * 0.85, 0.45 * k);
  glow(cell * 0.2, 0.9 * k);
  const reveal = _map.tv && fogCleared();
  // At the last glow's own strength, which the players' lights were tuned with.
  if (reveal) { o.globalCompositeOperation = 'destination-in'; o.drawImage(reveal, 0, 0, W, H); }
  return out;
}

// Once a frame, on the map's one clock; drawn again only when the shapes, the map, its cell or their strength changed.
function pumpLights() {
  const at = _mapNow();
  if (!pixiEffectsLayer || !at.w) return;
  // A whole fog read back: left alone on a map with no lights, where it would hitch every reveal for nothing.
  if (_lights.length) fogCleared();
  const key = at.w * 1e6 + at.h * 1e3 + at.cell, strength = _lightsHeld && !_map.tv ? 1 : LIGHT_STRENGTH;
  if (key !== _lightKey || strength !== _lightStrengthNow) { _lightKey = key; _lightStrengthNow = strength; _lightsOld = true; }
  if (!_lightsOld) return;
  _lightsOld = false;
  if (!_lights.length) { if (_lightSprite) _lightSprite.visible = false; return; }
  const tex = PIXI.Texture.from(_lightTexture());
  if (!_lightSprite) _lightSprite = pixiEffectsLayer.addChildAt(new PIXI.Sprite(tex), 0);
  else { const old = _lightSprite.texture; _lightSprite.texture = tex; old.destroy(true); }
  _lightSprite.width = at.w;
  _lightSprite.height = at.h;
  _lightSprite.visible = true;
}

kit.lights = {
  // Those on the map: each a list of rings, a ring [x, y, x, y, …] in map px, its holes after its outline.
  show(list) { _lights = list; _lightsOld = true; },
  // The DM has one in hand, picked or about to be drawn, and they shine whole.
  held(on) { _lightsHeld = on; },
};
