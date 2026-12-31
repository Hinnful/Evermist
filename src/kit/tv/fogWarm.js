'use strict';
// fogWarm.js — the programs of the players' fogs compiled in their own window ahead of its first map, and the warm-up that draws the
// ones it holds.

// A theme's two programs compiled in this window, the TV's: the open map's theme under the splash and the rest while
// the DM is idle. Compiled when the first map reached the TV, they froze both windows for seconds on the first launch
// after an update.
// ⚠ IN THE TV WINDOW'S OWN CONTEXT, never left to the GPU's program cache: compiled in the DM window, they were pushed
// out of it by the other programs before the TV asked.
const pixiPFogWarmed = new Set();
function pixiWarmFogTheme(id) {
  if (!pixiApp || pixiPFogWarmed.has(id)) return;
  pixiPFogWarmed.add(id);
  const i = _kitAsk.fogs.findIndex(r => r.id === id), rec = _kitAsk.fogs[i];
  if (!rec) return;
  for (const prog of [pixiPlayerFogProgram(d => playerFogFrag(FOG_LOOKS[id], i, d)), pixiPlayerFogProgram(d => playerFogBakeFrag(FOG_LOOKS[id], d))]) {
    pixiApp.renderer.shader.bind(new PIXI.Shader(prog), true);
  }
  pixiApp.renderer.shader.reset();
}
// The next theme not yet compiled; false when none is left.
function pixiWarmFogThemeNext() {
  const rec = _kitAsk.fogs.find(r => !pixiPFogWarmed.has(r.id));
  if (!rec) return false;
  pixiWarmFogTheme(rec.id);
  return true;
}

// One program per theme, compiled and drawn once into a throwaway target, so the driver has them
// ready before play: it compiles a program on its first draw, which stalls for seconds.
function pixiWarmPlayerFogThemes() {
  if (!pixiApp || !pixiPFogMesh) return;
  const rt = PIXI.RenderTexture.create({ width: 16, height: 16 });
  const active = pixiPFogMesh.shader;
  try {
    // The themes already compiled and the one on screen: the rest compile while the DM is idle, never in one stall.
    const ids = Object.keys(pixiPFogShaders).filter(id => id === pixiPFogThemeId || pixiPFogWarmed.has(id));
    for (const sh of ids.map(id => pixiPFogShaders[id]).concat(ids.map(id => pixiPFogBakeShaders[id]))) {
      pixiPFogMesh.shader = sh;
      pixiApp.renderer.render(pixiPFogMesh, { renderTexture: rt, clear: true });
    }
  } catch (e) { console.error('[fog theme warm-up]', e); }
  pixiPFogMesh.shader = active;
  rt.destroy(true);
}
