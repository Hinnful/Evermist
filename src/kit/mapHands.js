'use strict';
// mapHands.js — the DM's hands over the map, told to the app as facts: a press, a move, the wheel, a key. The app says what each means and
// in which order; here is only where it is heard, and whether the browser may still do with it what it would. A fact is named as the
// browser names it: { clientX, clientY, button, shiftKey, altKey, ctrlKey, metaKey }.

const _handsFact = e => ({ clientX: e.clientX, clientY: e.clientY, button: e.button, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey });
const _handsKey = e => ({ code: e.code, key: e.key, repeat: e.repeat, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey });
const _HANDS_CONTROL = 'button, input, select, textarea, a[href], [tabindex], [role="button"]', _HANDS_BUTTON = 'button, select, a[href], [role="button"]';

Object.assign(kit, {
  // over the map: press, move, lift, left (the pointer went off it), right, double, wheel, whose fact holds { deltaX, deltaY, deltaMode, timeStamp }
  // too. A press or a turn of the wheel its act answers true for is taken: the browser neither scrolls nor zooms.
  // ⚠ `end`: a button let go anywhere in the window, a drag's end included: a drag follows the button, and the bars float over the map, so
  // a stroke along its foot crosses them. drag: { on(), cancel() }: whether a drag has moved something, which Esc then takes back.
  mapHands(o) {
    const hear = (type, act, more) => _map.el.addEventListener(type, e => { if (act({ ..._handsFact(e), ...(more && more(e)) }) === true) e.preventDefault(); }, { passive: false });
    hear('mousedown', o.press);
    hear('mousemove', o.move);
    hear('mouseup', o.lift);
    hear('mouseleave', o.left);
    hear('dblclick', o.double);
    hear('contextmenu', p => { o.right(p); return true; });
    hear('wheel', o.wheel, e => ({ deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, timeStamp: e.timeStamp }));
    uiDragWire(o.drag.on, o.drag.cancel);
    window.addEventListener('mouseup', () => o.end());
  },

  // fn(key) for a key that no field has a use for: { code, key, repeat, shiftKey, … }, and what holds the keys: `ground`, the map or nothing at all, and
  // `onButton`, a button, whose Enter is its own. Answers true when it took the key.
  // ⚠ `code` IS THE PHYSICAL KEY, `key` what the layout makes of it: a shortcut goes by the first.
  mapKeys(fn) {
    document.addEventListener('keydown', e => {
      const tg = e.target.type === 'range' ? document.body : e.target;   // a slider has no use for keys
      if (uiTyping(tg)) return;
      const is = sel => tg !== _map.el && !!tg.matches && tg.matches(sel);
      const ground = !is(_HANDS_CONTROL) && (tg === document || tg === document.body || _map.el.contains(tg));
      if (fn({ ..._handsKey(e), ground, onButton: is(_HANDS_BUTTON) }) === true) e.preventDefault();
    });
  },
  // What Esc puts down on the map, by the names of escape.js; `when()`: whether the map has the keys.
  mapEsc: (steps, when) => uiEscSteps(steps, { when: e => when() && !uiTyping(e.target) && !e.ctrlKey && !e.metaKey }),
  // A key held for as long as it is wanted: fn(true) as it goes down, fn(false) as it is let go or the window loses the keys, since one
  // let go in another window never tells. `may()`: whether it counts now.
  keyHeld(code, may, fn) {
    let on = false;
    const off = () => { if (on) { on = false; fn(false); } };
    document.addEventListener('keydown', e => { if (e.code === code && !on && !e.ctrlKey && !e.metaKey && !e.altKey && !uiTyping(e.target) && may()) { on = true; fn(true); } });
    document.addEventListener('keyup', e => { if (e.code === code) off(); });
    window.addEventListener('blur', off);
  },
  // fn() at any key pressed, and as the window loses the keys.
  keysStir(fn) { document.addEventListener('keydown', () => fn()); window.addEventListener('blur', () => fn()); },
  // A key pressed in another page of the app, pressed again here as if this one had held the keys: { code, key, ctrl, shift }.
  pressKey(k) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: k.code, key: k.key, ctrlKey: !!k.ctrl, shiftKey: !!k.shift, bubbles: true, cancelable: true }));
  },
  // The keys taken back from a button or a slider pressed last, and from nothing else.
  buttonLetsGo() { const el = document.activeElement; if (el && /^(BUTTON|INPUT)$/.test(el.tagName)) el.blur(); },

  // ⚠ A field left by a press anywhere else, not on the map alone: one that kept the keys would swallow every shortcut of the map. A free
  // window keeps them only while the DM works in it, but the one named, whose keys are the map's. On the way down, since the windows stop
  // the press before it comes up, and so the field is saved ahead of what is pressed.
  fieldsLetGo(but) {
    document.addEventListener('mousedown', e => {
      const at = document.activeElement, win = at && at.closest('.ui-win.free');
      const leaves = win && win.id !== but && !win.contains(e.target) && !e.target.closest('.ui-menu, .sm-toasts, .ui-over');
      if ((!uiTyping(at) && !leaves) || at.contains(e.target) || e.target.closest('[data-keeps-focus]')) return;
      at.blur();
    }, true);
  },

  closeTopWindow: () => fwCloseTop(),
  // The browser may say no to either, which is no fault.
  fullscreen() { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); },
});
