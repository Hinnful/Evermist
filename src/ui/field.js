'use strict';
// field.js — how every field that is typed into answers a key and keeps what was typed (design-method.md, "Behaviour").
// Enter, Esc and a press elsewhere all do one thing: the text stays, it is saved, the field lets the keys go. A screen
// says what saving means (`uiFieldWire`) and handles no key of its own; the markup is controls.js's, or the same in
// index.html. Loaded right after menu.js, whose menus and windows over a veil take Esc first.

// ─── Is the DM typing ────────────────────────────────────────────────────────

// The one answer for every shortcut. A slider or a tick box holds the focus after a press and has no use for letters.
const _UI_NOT_TYPED = /^(?:range|checkbox|radio|button|submit|reset|color|file|image)$/;
function uiTyping(el) {
  if (!el || el.nodeType !== 1) return false;
  if (el.tagName === 'INPUT') return !_UI_NOT_TYPED.test(el.type);
  return el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
}

// ─── What a screen says about its fields ─────────────────────────────────────

const _uiWired = new WeakMap();

// `box` is a field, or what holds several: then `on` names which. commit(el) saves, once each time the field is left;
// enter(el) is what Enter does in place of leaving; keys(e, el) has the first look at every other key and answers true
// for one it took; `lines`: Shift+Enter starts a new line.
function uiFieldWire(box, o) {
  _uiWired.set(box, (_uiWired.get(box) || []).concat(o));
  return box;
}
function _uiRules(el) {
  const out = [];
  for (let n = el; n; n = n.parentElement) for (const o of _uiWired.get(n) || []) if (n === el || !o.on || el.matches(o.on)) out.push(o);
  return out;
}

// A search: draw(query) hears each change. Leaving it keeps the query, and Enter alone does nothing.
function uiSearchWire(input, draw, o = {}) {
  input.addEventListener('input', () => draw(input.value));
  return uiFieldWire(input, Object.assign({ enter: () => {} }, o));
}

// A number: set(n) hears a typed one, whole and held between `min` and `max`; `get()` is what an empty field goes back to.
function uiNumberWire(input, o) {
  input.addEventListener('change', () => {
    const n = Math.round(parseFloat(input.value.replace(',', '.')));
    if (Number.isFinite(n)) o.set(Math.max(o.min, Math.min(o.max, n)));
    input.value = o.get();
  });
  return input;
}

// Runs `fn` after the event, or once the press under way has landed: a field left by a press redraws what stands round it, and a
// control redrawn between the button's down and its up never gets the click. ⚠ Not told by :active: a press on a map in a
// column marks its frame, and its release goes to the column's own page.
let _uiPressed = false, _uiWaiting = [];
function uiAfterPress(fn) { if (_uiPressed) _uiWaiting.push(fn); else setTimeout(fn); }
function _uiPressEnds() {
  _uiPressed = false;
  _uiWaiting.forEach(fn => setTimeout(fn));
  _uiWaiting = [];
}

// The arrow beside a number: a drag to the right is one step(1) each 14 px, to the left step(-1).
const UI_SCRUB_PX = 14;
function uiScrubWire(handle, step) {
  handle.addEventListener('mousedown', e => {
    e.preventDefault();
    let from = 0;
    uiPull(e, dx => {
      while (Math.abs(dx - from) >= UI_SCRUB_PX) {
        const way = dx > from ? 1 : -1;
        step(way);
        from += way * UI_SCRUB_PX;
      }
    });
  });
}

// ─── Lists driven by typing ──────────────────────────────────────────────────

let _uiList = null;   // { el, shut, key }

// While a list hangs on `el` (@, /, names to pick), its keys go to key(e) first, and Esc puts away the list alone.
function uiTypeListOpen(el, shut, key) { _uiList = { el, shut, key }; }
function uiTypeListShut(el) { if (_uiList && _uiList.el === el) _uiList = null; }

// ─── Leaving ─────────────────────────────────────────────────────────────────

let _uiKept = null;    // the field already saved since it was last typed in
let _uiFrom = null;    // { el, value }: what a field held when the caret came in

function _uiCommit(el) {
  if (_uiKept === el) return;
  _uiKept = el;
  for (const o of _uiRules(el)) if (o.commit) o.commit(el);
}

// Saves a field a script wrote into while the caret is elsewhere.
function uiFieldSave(el) { _uiKept = null; _uiCommit(el); }

// Saves what is being typed and leaves the caret where it is: closing the app, switching a map or hiding a window sends
// a field no blur.
function uiFieldSettle(box) {
  const el = document.activeElement;
  if (!uiTyping(el) || (box && !box.contains(el))) return;
  _uiCommit(el);
  _uiKept = null;
  if (el.isConnected && el.value !== undefined && _uiFrom && _uiFrom.el === el && _uiFrom.value !== el.value) {
    _uiFrom.value = el.value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

// The keys given to a window itself. ⚠ Notes has no tabindex of its own, so a press on its blank parts leaves the keys with
// the map: it takes one here and drops it as it lets them go.
function uiWinFocus(w) {
  if (!w.hasAttribute('tabindex')) {
    w.tabIndex = -1;
    w.addEventListener('blur', () => w.removeAttribute('tabindex'), { once: true });
    w.addEventListener('mousedown', () => w.blur(), { once: true });
  }
  w.focus({ preventScroll: true });
}

// By a key: saved here, since a blur in a window the system does not hold focused is never sent. The keys stay with the
// window the field is in, so the next Esc is that window's.
function _uiLeave(el) {
  const home = el.closest('.ui-win');
  _uiCommit(el);
  el.blur();
  if (home && home.isConnected && home.tabIndex === -1 && [null, document.body].includes(document.activeElement)) uiWinFocus(home);
}

const _uiRunsOn = el => el.tagName === 'TEXTAREA' || el.matches('.ui-text, .ui-edit.long:not([data-one])');

function _uiFieldKey(e) {
  const el = e.target;
  if (e.isComposing || !uiTyping(el) || el.tagName === 'SELECT') return;
  const list = _uiList && _uiList.el === el ? _uiList : null, rules = _uiRules(el);
  if (e.key === 'Escape') { if (list) list.shut(); else _uiLeave(el); }
  else if ((list && list.key(e)) || rules.some(o => o.keys && o.keys(e, el))) { /* taken */ }
  else if (e.key === 'Enter' && !_uiRunsOn(el) && !(e.shiftKey && rules.some(o => o.lines))) {
    const own = rules.find(o => o.enter);
    if (own) own.enter(el); else _uiLeave(el);
  } else return;
  e.preventDefault();
  e.stopImmediatePropagation();
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', _uiFieldKey, true);
  window.addEventListener('pointerdown', () => { _uiPressed = true; }, true);
  for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, _uiPressEnds, true);
  window.addEventListener('focusin', e => { if (uiTyping(e.target)) { _uiKept = null; _uiFrom = { el: e.target, value: e.target.value }; } }, true);
  window.addEventListener('input', e => { if (_uiKept === e.target) _uiKept = null; }, true);
  window.addEventListener('focusout', e => { if (uiTyping(e.target)) _uiCommit(e.target); }, true);
  // ⚠ REGISTERED BEFORE every listener that saves on the way out, so the text is in what they write.
  window.addEventListener('beforeunload', () => uiFieldSettle());
  document.addEventListener('visibilitychange', () => { if (document.hidden) uiFieldSettle(); });
}

// ─── A name typed where it stands ────────────────────────────────────────────

// `el` turns into a field. done(text) hears the new name, or null when it stays: emptied, it keeps the old one. `o.max`
// is the longest name, `o.cls` the screen's own class. Answers the field.
function uiNameEdit(el, value, done, o = {}) {
  const input = uiField({ kind: 'name', value, max: o.max, cls: o.cls });
  // A press or a key in it is not the row's, nor the list's.
  for (const k of ['mousedown', 'click', 'dblclick', 'keydown']) input.addEventListener(k, e => e.stopPropagation());
  el.replaceWith(input);
  input.focus();
  input.select();
  input.scrollLeft = input.scrollWidth;   // a name too long for its place shows its end, where the DM types on
  return uiFieldWire(input, { commit: () => {
    const text = input.value.replace(/\s+/g, ' ').trim();
    if (input.isConnected) input.replaceWith(el);
    done(text && text !== value ? text : null);
  } });
}

// The element itself takes the caret, for words drawn in a look of their own (a name on the Campaign, a fight's attacks).
// done(text) hears what is left, '' included; `o.end` puts the caret after the words, else they are selected.
function uiEditHere(el, value, done, o = {}) {
  el.textContent = value;
  el.contentEditable = 'plaintext-only';
  el.classList.add('editing');
  if (o.ph) el.dataset.ph = o.ph;
  el.focus();
  getSelection().selectAllChildren(el);
  if (o.end) getSelection().collapseToEnd();
  _uiWired.set(el, [{ lines: o.lines, commit: () => {
    _uiWired.delete(el);
    const text = el.textContent;
    el.contentEditable = 'false';
    el.classList.remove('editing');
    done(text);
  } }]);
}

if (typeof module !== 'undefined' && module.exports) module.exports = { uiTyping };
