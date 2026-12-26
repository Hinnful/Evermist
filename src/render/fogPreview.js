'use strict';
// fogPreview.js — hovering Reveal all, Reveal outside rooms or Hide all shows its result on the DM's map, inside a
// green or purple frame, and changes nothing else: no fog state, no undo, no save, nothing to the Player.

let _fpFrame = null, _fpKind = null;

function fogPreviewInit(reveal, outside, hide) {
  [[reveal, 'reveal'], [outside, 'outside'], [hide, 'hide']].forEach(([btn, kind]) => {
    btn.addEventListener('mouseenter', () => { if (!uiIsDisabled(btn)) fogPreviewSet(kind); });
    ['mouseleave', 'mousedown', 'click'].forEach(ev => btn.addEventListener(ev, fogPreviewEnd));
  });
  // A key can open the world map under the pointer, and a blur can eat the mouseleave.
  window.addEventListener('blur', fogPreviewEnd);
  document.addEventListener('keydown', fogPreviewEnd);
}

function fogPreviewSet(kind) {
  if (isPlayer || panesActive || worldMapOpen || !pixiFogLayer) return;   // two maps: the fog is in the columns
  fogPreviewEnd();
  _fpKind = kind;
  dmFogView(kind);
  if (!_fpFrame) {
    _fpFrame = document.createElement('div');
    _fpFrame.id = 'fp-frame';
    document.body.appendChild(_fpFrame);
  }
  _fpFrame.style.right = dockMapInset() + 'px';
  _fpFrame.dataset.kind = kind === 'hide' ? 'hide' : 'reveal';
  _fpFrame.classList.add('on');
  scheduleRender();
}

// Also called by pixiDestroyFog: a rebuilt fog layer must not keep the hidden layer or the overlay.
function fogPreviewEnd() {
  if (!_fpKind) return;
  _fpKind = null;
  dmFogView(null);
  if (_fpFrame) _fpFrame.classList.remove('on');
  scheduleRender();
}
