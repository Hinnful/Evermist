'use strict';
// gpuNotice.js — the note that the map draws without the graphics card: a bare callout in the toast stack once the
// start-up is done, every start while WebGL runs on software drawing. Got it hides it; it never times out. DM window only.

let _gpuNote = null;

// The start-up is done (bootUnderSplash in playerWindow.js).
function gpuNoticeShow() {
  if (_gpuNote || isPlayer || isPane || appInBackground || !kit.map.software()) return;
  _gpuNote = kit.toast('gpu-notice', { once: true,
    show: () => ({ title: t('The map draws without the graphics card'), say: t('Everything will run slowly. Update the graphics driver.'), action: { name: 'gpu-notice-ok', label: t('Got it'), act: 'ok' } }),
    acts: { ok: () => _gpuNote.shut() } });
  hintStepAside();
  _gpuNote.open();
}
const gpuNoticeUp = () => kit.has('gpu-notice');
