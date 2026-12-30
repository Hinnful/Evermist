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
  // Danger is about the ACTION, not the dialog: a question is not destructive, the
  // button that answers it yes might be. A delete question's last button is the one destructive control red at rest.
  _cdButtons([{ label: o.cancelLabel || 'Cancel', attrs: { id: 'cd-cancel' }, onClick: () => _cdClose(false) },
    Object.assign({ label: o.confirmLabel || 'OK', attrs: { id: 'cd-ok' }, onClick: () => _cdClose(true) },
      o.danger ? { kind: 'danger', solid: true, icon: 'trash' } : { kind: 'primary' })]);
  _cdOnConfirm = typeof o.onConfirm === 'function' ? o.onConfirm : null;
  _cdOnCancel  = typeof o.onCancel  === 'function' ? o.onCancel  : null;

  _cdReveal();
  // CANCEL takes focus, not confirm. Enter is the reflex key for dismissing things, so
  // the reflex answer must be the one that changes nothing.
  _cdEl('cd-cancel').focus();
}

// A statement, not a question: one button, no danger colouring. Escape and the veil dismiss it,
// so every exit runs onClose.
function messageDialog(opts) { _cdRequest('message', opts || {}); }

// Every failure is told here in one shape (design-method.md, "Texts"): `title` is what could not be done, `todo` why or
// what to do now, `err` what the system answered. `say` stands in for the dialog when Claude imports.
function uiFailed(title, err, todo, say = messageDialog) {
  say({ title: t(title), message: [todo && t(todo), err && (err.message || String(err))].filter(Boolean).join('\n\n') });
}

const _CD_SAVES = {
  campaignNotes: 'The campaign notes could not be saved', placeNotes: 'The place notes could not be saved',
  roadNotes: 'The road notes could not be saved', places: 'The places could not be saved', roads: 'The roads could not be saved',
  party: 'The party marker could not be saved', entries: 'The factions and lore could not be saved',
  groupUids: 'The links to groups could not be saved', maps: 'Your maps could not be saved', notesOrder: 'The order in Notes could not be saved',
  groups: 'The order of the groups could not be saved', music: 'Music could not be saved', sounds: 'Sounds could not be saved',
  fights: 'The order of the fights could not be saved', pictures: 'Pictures could not be saved', backdrop: 'The background picture could not be saved',
  fight: 'The fight and the Bestiary could not be saved', partySize: 'The party\'s size and level could not be saved',
  gameSystem: 'The game system could not be saved', spells: 'The spells could not be saved', articles: 'The articles could not be saved',
  trash: 'The Trash could not be saved', spellsGone: 'The deleted spells could not be saved', spent: 'The spent spell slots could not be saved',
};
const _cdSavesTold = new Set();

// Every write of the DM's data that fails ends here, told once per launch per kind: a full disk fails on every
// keystroke. What was typed stays on screen, and the next save writes it. A viewing setting (a window's place) fails
// quietly. Always false, for `return`.
function uiSaveFailed(kind, err) {
  console.warn('Saving ' + kind + ' failed:', err);
  if (!_cdSavesTold.has(kind)) {
    uiFailed(_CD_SAVES[kind], err, 'Evermist could not write to disk, so your last changes will be gone after a restart. Freeing disk space usually clears it.');
  }
  _cdSavesTold.add(kind);
  return false;
}

function _cdShowMessage(o) {
  _cdBuild();
  _cdEl('cd-title').textContent = o.title   || 'Something went wrong';
  _cdEl('cd-msg').textContent   = o.message || '';
  _cdButtons([{ kind: 'primary', label: o.buttonLabel || 'OK', attrs: { id: 'cd-ok' }, onClick: () => _cdClose(true) }]);
  // Both slots hold the same handler: with nothing to decline, every way out is the same way out.
  const fn = typeof o.onClose === 'function' ? o.onClose : null;
  _cdOnConfirm = _cdOnCancel = fn;

  _cdReveal();
  // The only button takes focus. Cancel's reasoning — reflex Enter must change nothing —
  // has nothing to guard against here.
  _cdEl('cd-ok').focus();
}

// The question grows from the centre over a darkening veil, and leaves faster. A question its answer raises
// takes the same window, so the leaving one turns back and stays.
function _cdReveal() { uiVeilOpen(_cdEl('cd-modal'), () => _cdClose(false), { kind: 'dialog' }); }

function _cdClose(confirmed) {
  if (!_cdRoot || !_cdOpen) return;
  uiVeilShut(_cdEl('cd-modal'));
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
  _cdRoot = _uiNode(uiOverHtml({ id: 'cd-anchor', win: { id: 'cd-modal', kind: 'w-s', attrs: { role: 'alertdialog', 'aria-modal': 'true' },
    body: '<div class="cd-body">' + uiTitleHtml({ kind: 'two', id: 'cd-title' }) + uiNoteHtml({ kind: 'read', id: 'cd-msg' }) + '</div>' } }));
  document.body.appendChild(_cdRoot);
}

// The foot of what is asked now, the main button last.
function _cdButtons(buttons) {
  const win = _cdEl('cd-modal'), old = win.querySelector(':scope > .ui-wfoot'), foot = uiFoot(buttons, { cls: 'dialog' });
  if (old) old.replaceWith(foot); else win.append(foot);
}

// ─── The toast stack ──────────────────────────────────────────────────────────
// Every toast lives in #sm-toasts, one style and one place. A toast is an icon, its message, and
// at most an action and a close.
function toastEl(id, icon, solo) {
  return toastAdd(_uiNode(uiToastHtml({ id, icon, kind: solo ? 'solo' : '', cls: 'sm-toast' })));
}
// Hidden until showToast; a press on it is never the map's.
function toastAdd(el) {
  el.style.display = 'none';
  el.addEventListener('mousedown', e => e.stopPropagation());
  document.getElementById('sm-toasts').appendChild(el);
  return el;
}

// The stack sits just above whatever is on screen at the foot of the map, centred on the toolbar:
// the row over it when that shows, the toolbar alone, or the window's foot in a column.
// `show` and `hide` make it visible and hidden, an inline display unless the toast is shown by a class.
function showToast(el, show = () => { el.style.display = ''; }) {
  motionShow(el, 'toast', { reveal: () => { show(); toastPlace(); } });
}

// The toolbar and the row over it while that shows, as boxes in client px, the row first. ⚠ The row's top is its place's: it
// slides in and out, and a box measured on the way stands off it.
function toolBars() {
  return ['context-row', 'toolbar-bottom'].map(id => document.getElementById(id))
    .filter(b => b && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
    .map(b => { const r = b.getBoundingClientRect(), top = b.id === 'context-row' ? b.parentElement.getBoundingClientRect().top : r.top;
      return { left: r.left, right: r.right, top, bottom: r.bottom, width: r.width }; });
}

function toastPlace() {
  const st = document.getElementById('sm-toasts');
  if (!st) return;
  const boxes = toolBars(), bar = boxes[boxes.length - 1], win = uiVeilWin();
  let foot = bar ? Math.min(...boxes.map(r => r.top)) - 12 : innerHeight - 24;
  // Centred on the toolbar, and moved just enough to stand clear of the dock and the pane open in it, and of the minimap.
  const free = innerWidth - dockMapInset() - 8, half = Math.min(st.getBoundingClientRect().width, free - 8) / 2;
  st.style.maxWidth = free - 8 + 'px';
  let at = Math.min(bar ? (bar.left + bar.right) / 2 : innerWidth / 2, free - half);
  const own = st.getBoundingClientRect().height, card = document.getElementById('minimap-panel');
  const hits = (r) => r && r.width && own && r.left < at + half + 12 && r.right > at - half - 12 && r.top < foot + 12 && r.bottom > foot - own - 12;
  // The minimap's card and a hint pointing at its button cannot give way: the stack stands beside the card, or over what it would
  // still cover.
  const map = !win && card && card.getBoundingClientRect();
  if (hits(map) && map.right + 12 + half * 2 <= free) at = map.right + 12 + half;
  for (const r of [map, hintBox()]) if (hits(r)) foot = r.top - 12;
  // A window over the veil keeps its foot's buttons: the stack stands in the middle of the strip under it, where the tools are
  // veiled, and over the window's foot when it holds more than the strip does.
  if (win) {
    const z = win.currentCSSZoom, end = (win.offsetTop + win.offsetHeight) * z, wfoot = win.querySelector('.ui-wfoot');   // at rest, whatever its opening motion shows
    if (hits({ left: 0, right: innerWidth, width: 1, top: win.offsetTop * z, bottom: end })) foot = own <= innerHeight - end ? (innerHeight + end + own) / 2 : end - (wfoot ? wfoot.offsetHeight * z : 0) - 12;
  }
  st.style.left = at + 'px';
  st.style.bottom = innerHeight - foot + 'px';
}

// ⚠ CALLED WHENEVER A ROW, THE DOCK OR A WINDOW OVER A VEIL OPENS, SHUTS OR GROWS (updateContextPanels, toastWatch) and on every resize: a toast or a
// hint stays up through any of them, and one left standing over a row takes the presses meant for its controls.
function toolsMoved() { _hintReplace(); toastPlace(); }
let _toastBars = null;
function toastWatch(el) { if (el && _toastBars) _toastBars.observe(el); }
if (typeof window !== 'undefined') {
  window.addEventListener('resize', toolsMoved);
  _toastBars = new ResizeObserver(toolsMoved);
  for (const id of ['context-row', 'toolbar-bottom', 'dock', 'minimap-panel']) toastWatch(document.getElementById(id));
}

function hideToast(el, hide = () => { el.style.display = 'none'; }) {
  if (!el) return;
  // It stays on screen until its exit ends, and a key pressed meanwhile is no longer its own.
  if (el.contains(document.activeElement)) document.activeElement.blur();
  motionHide(el, 'toast', { done: hide });
}

// ─── Notice ───────────────────────────────────────────────────────────────────
// A statement that needs no answer at all, for something the app did that the DM would otherwise
// not see. It clears itself, because a repair comes in runs and a button on each one is friction.
// ⚠ NOT FOR AN ERROR — every error goes through uiFailed, which waits to be read.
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
  module.exports = { confirmDialog, messageDialog, uiSaveFailed, noticeToast, toastEl, showToast, hideToast };
}
