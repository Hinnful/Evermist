'use strict';
// fogPreview.js — the pointer over Reveal all, Reveal outside rooms or Hide all shows its result on the DM's map, inside a
// green or purple frame, and changes nothing else: no fog state, no undo, no save, nothing to the Player.

const _fpFrame = kit.mapFrame('fp-frame', { tones: true });
let _fpKind = null;

function fogPreviewSet(kind) {
  if (isPlayer || panesActive || worldMapOpen || !kit.map.running()) return;   // two maps: the fog is in the columns
  fogPreviewEnd();
  _fpKind = kind;
  kit.fog.preview(kind, _fogParts());
  _fpFrame.on(kind === 'hide' ? 'hide' : 'reveal');
  scheduleRender();
}

// Also called by showFogLayer: a rebuilt fog must not keep the preview or its frame.
function fogPreviewEnd() {
  if (!_fpKind) return;
  _fpKind = null;
  kit.fog.preview(null);
  _fpFrame.off();
  scheduleRender();
}
// A key can open the Campaign under the pointer, and a window that loses the keys may never hear the pointer leave.
kit.keysStir(fogPreviewEnd);
