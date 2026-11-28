'use strict';

// confirmDialog.js — the app's own yes/no. ⚠ A native confirm() leaves the page's focus desynced
// beyond any in-page repair, so it is banned outright. Full rule in CLAUDE.md ("Dialogs").

let _cdRoot = null, _cdOnConfirm = null, _cdOnCancel = null;

// ⚠ ONE DIALOG AT A TIME, AND NONE IS DROPPED. Writing straight over _cdOnConfirm/_cdOnCancel
// leaves the first caller waiting for an answer that can never arrive, so the extra one queues.
let _cdOpen = false;
const _cdQueue = [];

// Show now, or line up behind whatever is on screen.
function _cdRequest(kind, o) {
  if (_cdOpen) { _cdQueue.push({ kind: kind, o: o }); return; }
  _cdShow(kind, o);
}

function _cdDrain() {
  const next = _cdQueue.shift();
  if (next) _cdShow(next.kind, next.o);
}

function _cdShow(kind, o) {
  _cdOpen = true;
  if (kind === 'message') _cdShowMessage(o); else _cdShowConfirm(o);
}

function _cdEl(id) { return document.getElementById(id); }

// ⚠ ANSWERS ASYNCHRONOUSLY. This returns immediately and the answer arrives in onConfirm/onCancel,
// so a caller must split into "what happens regardless" and "what happens on yes" — see
// applyModuleEntryToRoom.
function confirmDialog(opts) { _cdRequest('confirm', opts || {}); }

function _cdShowConfirm(o) {
  _cdBuild();
  _cdEl('cd-title').textContent   = o.title   || 'Are you sure?';
  _cdEl('cd-msg').textContent     = o.message || '';
  _cdEl('cd-ok').innerHTML = (o.danger ? uiIcon('trash') : '') + '<span></span>';
  _cdEl('cd-ok').lastChild.textContent = o.confirmLabel || 'OK';
  _cdEl('cd-cancel').innerHTML = '<span></span>';
  _cdEl('cd-cancel').lastChild.textContent = o.cancelLabel || 'Cancel';
  // Danger is about the ACTION, not the dialog: a question is not destructive, the
  // button that answers it yes might be. A delete question's last button is the one destructive control red at rest.
  _cdEl('cd-ok').className = o.danger ? 'ui-btn danger solid' : 'ui-btn primary';
  _cdOnConfirm = typeof o.onConfirm === 'function' ? o.onConfirm : null;
  _cdOnCancel  = typeof o.onCancel  === 'function' ? o.onCancel  : null;

  _cdRoot.classList.remove('cd-solo');
  _cdReveal();
  // CANCEL takes focus, not confirm. Enter is the reflex key for dismissing things, so
  // the reflex answer must be the one that changes nothing.
  _cdEl('cd-cancel').focus();
}

// A statement, not a question: one button, no danger colouring. Every error comes through here,
// because a native alert() breaks focus the way confirm() does. Escape and the backdrop dismiss it,
// so every exit runs onClose.
function messageDialog(opts) { _cdRequest('message', opts || {}); }

function _cdShowMessage(o) {
  _cdBuild();
  _cdEl('cd-title').textContent = o.title   || 'Something went wrong';
  _cdEl('cd-msg').textContent   = o.message || '';
  _cdEl('cd-ok').innerHTML = '<span></span>';
  _cdEl('cd-ok').lastChild.textContent = o.buttonLabel || 'OK';
  _cdEl('cd-ok').className      = 'ui-btn primary';
  // Both slots hold the same handler: with nothing to decline, every way out is the same way out.
  const fn = typeof o.onClose === 'function' ? o.onClose : null;
  _cdOnConfirm = _cdOnCancel = fn;

  _cdRoot.classList.add('cd-solo');
  _cdReveal();
  // The only button takes focus. Cancel's reasoning — reflex Enter must change nothing —
  // has nothing to guard against here.
  _cdEl('cd-ok').focus();
}

// The question grows from the centre over a darkening backdrop, and leaves faster. A question its answer raises
// takes the same window, so the leaving one turns back and stays.
function _cdReveal() {
  const root = _cdRoot;
  motionShow(_cdEl('cd-modal'), 'dialog', { veil: _cdEl('cd-backdrop'), reveal: () => { root.style.display = 'flex'; } });
}

function _cdClose(confirmed) {
  if (!_cdRoot || !_cdOpen) return;
  const root = _cdRoot;
  motionHide(_cdEl('cd-modal'), 'dialog', { veil: _cdEl('cd-backdrop'), done: () => { root.style.display = 'none'; } });
  _cdOpen = false;
  const fn = confirmed ? _cdOnConfirm : _cdOnCancel;
  _cdOnConfirm = _cdOnCancel = null;
  // Focus is deliberately NOT restored: putting it back would reopen the module-text
  // dropdown on top of the answer the DM just gave.
  if (fn) fn();
  // The answer runs FIRST and may raise its own dialog, which is already on screen by now — so only
  // hand over to the queue when nothing took the slot.
  if (!_cdOpen) _cdDrain();
}

function _cdBuild() {
  if (_cdRoot) return;
  const root = document.createElement('div');
  root.id = 'cd-anchor';
  root.style.display = 'none';
  root.innerHTML =
    '<div id="cd-backdrop"></div>' +
    '<div id="cd-modal" class="sm-win w-s" tabindex="-1" role="alertdialog" aria-modal="true">' +
      '<div class="sm-wbody cd-body"><div class="ui-wtitle two sm-wtitle" id="cd-title"></div><div class="cd-msg" id="cd-msg"></div></div>' +
      '<div class="ui-wfoot dialog sm-wfoot cd-foot">' +
        '<button type="button" class="ui-btn" id="cd-cancel"></button>' +
        '<button type="button" class="ui-btn primary" id="cd-ok"></button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(root);
  _cdRoot = root;

  _cdEl('cd-backdrop').addEventListener('click', () => _cdClose(false));
  _cdEl('cd-cancel').addEventListener('click', () => _cdClose(false));
  _cdEl('cd-ok').addEventListener('click', () => _cdClose(true));

  // The two guards every floating panel here carries: a click must not reach the canvas
  // handlers, a keystroke must not reach the global map shortcuts.
  const modal = _cdEl('cd-modal');
  modal.addEventListener('mousedown', e => e.stopPropagation());
  root.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); _cdClose(false); }
  });
}

// ─── The toast stack ──────────────────────────────────────────────────────────
// Every toast lives in #sm-toasts, one style and one place. A toast is an icon, its message, and
// at most an action and a close.
function toastEl(id, icon, solo) {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'ui-toast sm-toast' + (solo ? ' solo' : '');
  el.style.display = 'none';
  el.innerHTML = uiIcon(icon, 16) + '<span class="m"></span>';
  el.addEventListener('mousedown', e => e.stopPropagation());
  document.getElementById('sm-toasts').appendChild(el);
  return el;
}

// The stack sits just above whatever is on screen at the foot of the map, centred on the toolbar:
// the row over it when that shows, the toolbar alone, or the window's foot in a column.
// `show` and `hide` make it visible and hidden, an inline display unless the toast is shown by a class.
function showToast(el, show = () => { el.style.display = ''; }) {
  motionShow(el, 'toast', { reveal: () => { show(); _toastPlace(); } });
}

// The toolbar is centred on the window, so a resize moves it and the stack is placed again.
function _toastPlace() {
  const st = document.getElementById('sm-toasts');
  if (!st) return;
  const boxes = ['context-row', 'toolbar-bottom'].map(id => document.getElementById(id))
    .filter(b => b && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
    .map(b => b.getBoundingClientRect());
  st.style.bottom = (boxes.length ? innerHeight - Math.min(...boxes.map(r => r.top)) + 12 : 24) + 'px';
  st.style.left = boxes.length ? (boxes[boxes.length - 1].left + boxes[boxes.length - 1].right) / 2 + 'px' : '';
}
if (typeof window !== 'undefined') window.addEventListener('resize', _toastPlace);

function hideToast(el, hide = () => { el.style.display = 'none'; }) {
  if (el) motionHide(el, 'toast', { done: hide });
}

// ─── Notice ───────────────────────────────────────────────────────────────────
// A statement that needs no answer at all, for something the app did that the DM would otherwise
// not see. It clears itself, because a repair comes in runs and a button on each one is friction.
// ⚠ NOT FOR AN ERROR — every error goes through messageDialog, which waits to be read.
let _noticeEl = null, _noticeTimer = 0;
const NOTICE_MS = 4000;

function noticeToast(text) {
  if (!text) return;
  if (!_noticeEl) _noticeEl = toastEl('notice-toast', 'info', true);
  _noticeEl.querySelector('.m').textContent = text;
  showToast(_noticeEl);
  if (_noticeTimer) clearTimeout(_noticeTimer);
  _noticeTimer = setTimeout(() => { hideToast(_noticeEl); _noticeTimer = 0; }, NOTICE_MS);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { confirmDialog, messageDialog, noticeToast, toastEl, showToast, hideToast };
}
