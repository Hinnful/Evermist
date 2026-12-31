'use strict';
// hands.js — what the DM's hands hold: the keys that change what the mouse does, and whether the pointer is over this page.

const QUIET_MS = 1500;

Object.assign(kit, {
  // fn(e) each time Shift, Alt, Ctrl or Cmd goes down or up anywhere on the page: { key, down, shiftKey, altKey, ctrlKey, metaKey }, and
  // `away: true` once the window loses the keys, since one let go in another window never tells.
  heldKeys(fn) {
    const hear = down => e => { if (/^(Shift|Alt|Control|Meta)$/.test(e.key)) fn({ key: e.key, down, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey }); };
    document.addEventListener('keydown', hear(true));
    document.addEventListener('keyup', hear(false));
    window.addEventListener('blur', () => fn({ key: '', down: false, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, away: true }));
  },
  // fn(whether the pointer is over this page), as it moves over it and as it leaves.
  pointerHere(fn) {
    document.addEventListener('mousemove', () => fn(true), true);
    document.documentElement.addEventListener('mouseleave', () => fn(false));
  },
  // Runs `step` while nobody has touched the page for a moment, again after each run until it answers false, so what it does never stalls
  // under the hand.
  whenQuiet(step) {
    const types = ['pointerdown', 'pointermove', 'keydown', 'wheel'];
    let last = performance.now();
    const touched = () => { last = performance.now(); };
    for (const type of types) window.addEventListener(type, touched, { capture: true, passive: true });
    const next = () => {
      if (performance.now() - last < QUIET_MS) { setTimeout(next, 500); return; }
      const more = step();
      if (more) Promise.resolve(more).then(() => setTimeout(next, 100));
      else for (const type of types) window.removeEventListener(type, touched, true);
    };
    setTimeout(next, 100);
  },
});
