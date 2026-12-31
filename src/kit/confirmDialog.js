'use strict';

// confirmDialog.js — the app's own yes/no. ⚠ A native confirm() leaves the page's focus desynced
// beyond any in-page repair, so it is banned outright. Full rule in CLAUDE.md ("Dialogs").

let _cdAsked = null;   // the one on screen: { title, message, buttons, yes, no }

// ⚠ ONE DIALOG AT A TIME, AND NONE IS DROPPED. Writing straight over the one on screen
// leaves the first caller waiting for an answer that can never arrive, so the extra one queues.
const _cdQueue = [];

// The question grows from the centre over a darkening veil, and leaves faster. A question its answer raises
// takes the same window, so the leaving one turns back and stays. Esc and the veil mean the button that changes nothing.
let _cdMade = null;
const _cdWin = () => _cdMade || (_cdMade = kit.window('cd-modal', { size: 's', level: 'question', question: true, role: 'alertdialog',
  show: () => ({ body: kit.stack([kit.title(_cdAsked.title, { two: true, name: 'cd-title' }), kit.note(_cdAsked.message, { kind: 'read', name: 'cd-msg' })]), foot: _cdAsked.buttons }),
  acts: { yes: () => _cdClose(true), no: () => _cdClose(false) },
  esc: () => _cdClose(false) }));

// Show now, or line up behind whatever is on screen.
function _cdRequest(asked) {
  if (_cdAsked) { _cdQueue.push(asked); return; }
  _cdAsked = asked;
  _cdWin().open();
  kit.keysTo(asked.buttons[0].name);
}

const _cdDoes = fn => (typeof fn === 'function' ? fn : null);

// ⚠ ANSWERS ASYNCHRONOUSLY. This returns immediately and the answer arrives in onConfirm/onCancel,
// so a caller must split into "what happens regardless" and "what happens on yes" — see
// applyModuleEntryToRoom.
function confirmDialog(o = {}) {
  _cdRequest({ title: o.title || 'Are you sure?', message: o.message || '',
    // CANCEL comes first and takes the focus. Enter is the reflex key for dismissing things, so
    // the reflex answer must be the one that changes nothing.
    // Danger is about the ACTION, not the dialog: a question is not destructive, the
    // button that answers it yes might be. A delete question's last button is the one destructive control red at rest.
    buttons: [{ label: o.cancelLabel || 'Cancel', name: 'cd-cancel', act: 'no' },
      { label: o.confirmLabel || 'OK', name: 'cd-ok', act: 'yes', ...(o.danger ? { kind: 'danger', solid: true, icon: 'trash' } : { kind: 'primary' }) }],
    yes: _cdDoes(o.onConfirm), no: _cdDoes(o.onCancel) });
}

// A statement, not a question: one button, no danger colouring. With nothing to decline, every way out is the same
// way out, Esc and the veil included, so every exit runs onClose.
function messageDialog(o = {}) {
  _cdRequest({ title: o.title || 'Something went wrong', message: o.message || '',
    buttons: [{ kind: 'primary', label: o.buttonLabel || 'OK', name: 'cd-ok', act: 'yes' }], yes: _cdDoes(o.onClose), no: _cdDoes(o.onClose) });
}

// Every failure is told here in one shape (design-method.md, "Texts"): `title` is what could not be done, `todo` why or
// what to do now, `err` what the system answered. `say` stands in for the dialog when Claude imports.
function uiFailed(title, err, todo, say = messageDialog) {
  say({ title: _kt(title), message: [todo && _kt(todo), err && (err.message || String(err))].filter(Boolean).join('\n\n') });
}

function _cdClose(confirmed) {
  if (!_cdAsked) return;
  const fn = confirmed ? _cdAsked.yes : _cdAsked.no;
  _cdAsked = null;
  _cdWin().shut();
  // Focus is deliberately NOT restored: putting it back would reopen the module-text
  // dropdown on top of the answer the DM just gave.
  if (fn) fn();
  // The answer runs FIRST and may raise its own dialog, which is already on screen by now — so only
  // hand over to the queue when nothing took the slot.
  if (!_cdAsked && _cdQueue.length) _cdRequest(_cdQueue.shift());
}

Object.assign(kit, { ask: confirmDialog, say: messageDialog, failed: uiFailed });
