'use strict';
// pageWide.js — what is the whole page's and no one place's: a key heard anywhere, a file dropped where nothing takes it, the page's own
// name, and a readout of numbers over everything.

Object.assign(kit, {
  // fn() each time the key at that place on the keyboard (`code`, whatever letter the layout gives it) is pressed, unless it is typed.
  keyHere(code, fn) { document.addEventListener('keydown', e => { if (e.code === code && !uiTyping(e.target)) fn(); }); },
  // fn() at every press on the page, ahead of anything the press itself does.
  pressFirst(fn) { window.addEventListener('mousedown', () => fn(), true); },
  // fn(files) for what is dropped where no part of the page takes it. ⚠ Without it the browser opens the file in place of the app.
  filesHere(fn) {
    document.addEventListener('dragover', e => e.preventDefault());
    document.addEventListener('drop', e => { e.preventDefault(); fn([...e.dataTransfer.files]); });
  },
  // The page's name, which the shell that opened the window can hear change.
  pageName(name) { document.title = name; },
  // Lines of numbers over everything, for looking into a fault: answers { say(text), shut() }.
  readout() {
    const el = document.createElement('div');
    el.className = 'ui-readout';
    el.setAttribute('data-no-i18n', '');
    document.body.appendChild(el);
    return Object.freeze({ say(text) { el.textContent = text; }, shut() { el.remove(); } });
  },
});
