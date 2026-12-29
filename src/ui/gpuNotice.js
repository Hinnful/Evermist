'use strict';
// gpuNotice.js — the note that the map draws without the graphics card: a bare callout in the toast stack once the
// start-up is done, every start while WebGL runs on software drawing. Got it hides it; it never times out. DM window only.

let _gpuNoticeShown = false;

// The start-up is done (bootUnderSplash in playerWindow.js).
function gpuNoticeShow() {
  if (_gpuNoticeShown || isPlayer || isPane || appInBackground || !pixiRendererIsSoftware()) return;
  _gpuNoticeShown = true;
  hintStepAside();
  const el = toastAdd(_uiNode(uiToastHtml({ id: 'gpu-notice', cls: 'sm-toast', title: t('The map draws without the graphics card'),
    label: t('Everything will run slowly. Update the graphics driver.'), action: { label: t('Got it'), attrs: { id: 'gpu-notice-ok' } } })));
  el.querySelector('#gpu-notice-ok').addEventListener('click', () => hideToast(el, () => el.remove()));
  showToast(el);
}
