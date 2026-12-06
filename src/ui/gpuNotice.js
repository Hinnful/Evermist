'use strict';
// gpuNotice.js — the note that the map draws without the graphics card: a bare callout in the toast stack once the
// start-up is done, every start while WebGL runs on software drawing. Got it hides it; it never times out. DM window only.

let _gpuNoticeShown = false;

// The start-up is done (bootUnderSplash in playerWindow.js).
function gpuNoticeShow() {
  if (_gpuNoticeShown || isPlayer || isPane || appInBackground || !pixiRendererIsSoftware()) return;
  _gpuNoticeShown = true;
  hintStepAside();
  const el = document.createElement('div');
  el.id = 'gpu-notice';
  el.className = 'ui-toast sm-toast callout bare';
  el.style.display = 'none';
  el.innerHTML = '<b></b><span></span>' + uiButtonHtml({ kind: 'accent', label: t('Got it'), attrs: { id: 'gpu-notice-ok' } });
  el.children[0].textContent = t('The map draws without the graphics card');
  el.children[1].textContent = t('Everything will run slowly. Update the graphics driver.');
  el.addEventListener('mousedown', e => e.stopPropagation());
  el.querySelector('#gpu-notice-ok').addEventListener('click', () => hideToast(el, () => el.remove()));
  document.getElementById('sm-toasts').appendChild(el);
  showToast(el);
}
