'use strict';
// playersView.js — the DM's own map as the TV shows it. Holding H swaps the
// DM's grey for the fog's clouds at full strength (dmFogLayer.js), hides the
// room outlines and labels that ride the cursor canvas, and frames the screen in blue with a label
// so it is never mistaken for the working view. Releasing H puts the working view back.
// The grid and its edge squares sit under the TV's fog, so here they are cut where the clouds cover (grid.js).

let _pvHeld = false;
let _pvReveal = null;   // the DM's cleared ground as the TV reads it (lights.js), taken when H goes down

function initPlayersView() {
  document.addEventListener('keydown', e => {
    if (e.code !== 'KeyH' || e.ctrlKey || e.metaKey || e.altKey || worldMapOpen) return;
    const el = e.target;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
    _pvHeld = true;
    _pvApply();
  });
  document.addEventListener('keyup', e => { if (e.code === 'KeyH' && _pvHeld) { _pvHeld = false; _pvApply(); } });
  // A key released in another window never reaches this one.
  window.addEventListener('blur', () => { if (_pvHeld) { _pvHeld = false; _pvApply(); } });
}

function _pvApply() {
  const on = _pvHeld;
  if (on === playersViewOn) return;
  playersViewOn = on;
  document.body.classList.toggle('players-view', on);
  if (on) document.getElementById('pv-frame').style.right = dockMapInset() + 'px';
  _pvReveal = on ? _pvRevealOf() : null;
  dmFogView();
  viewportDirty = true;
  gridDirty = true;
  scheduleRender();
}

// The TV's edge squares show only on fully cleared ground: the same cut, from the DM's own fog.
function _pvRevealOf() {
  if (!fogDataCanvas || !fogDataCtx) return null;
  const w = fogDataCanvas.width, h = fogDataCanvas.height, img = fogDataCtx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] <= LIGHT_REVEALED_MAX_ALPHA ? 255 : 0;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').putImageData(img, 0, 0);
  return c;
}
function playersViewReveal() { return _pvReveal; }
