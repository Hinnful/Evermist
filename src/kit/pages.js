'use strict';
// pages.js — the app's other pages: a window of its own on the TV, a page in a frame beside this one, the page this one was opened from
// or stands in. A page is handed to the app sealed: it can be told a word, asked a thing by name, shut, and known from another.

const _pageOf = new WeakMap();   // a sealed page -> () => its window, null while there is none
class _KitPage {
  constructor(find) { _pageOf.set(this, find); Object.freeze(this); }
  // No page there any more: a window may be shut by the person's own hand, and nothing tells.
  get closed() { const w = _pageWin(this); return !w || w.closed; }
  get name() { try { return _pageWin(this).name; } catch (_) { return ''; } }
  tell(msg) { const w = _pageWin(this); if (w) w.postMessage(msg, '*'); }
  is(page) { const w = _pageWin(this); return !!w && w === _pageWin(page); }
  // Whether it answers to that name now, and what it says: undefined while the page is not up yet, is gone, or gives no such thing.
  gives(name) { try { return _pageWin(this)._pageHas(name); } catch (_) { return false; } }
  asks(name, ...args) { return this.gives(name) ? _pageIn(_pageWin(this)._pageSaid(name, args.map(_pageOut))) : undefined; }
  // The document in it now: another one, the same page loaded again included, answers another.
  document() { try { return _pageWin(this)._pageMark(); } catch (_) { return null; } }
  shut() { const w = _pageWin(this); if (w) w.close(); }
  // The keys given to it, or taken from it when it is the frame that has them.
  keysTo() { const w = _pageWin(this); if (w) w.focus(); }
  keysOff() { const w = _pageWin(this), at = document.activeElement; if (w && at && at.contentWindow === w) at.blur(); }
}
_KitPage.prototype.constructor = null;

const _pageWin = page => (page ? _pageOf.get(page)() : null);
const _pageMade = w => (w ? new _KitPage(() => w) : null);
// ⚠ A sealed page is this document's own class: on its way to another one it goes as its window and is sealed again there.
const _pageOut = x => (x instanceof _KitPage ? _pageWin(x) : x);
const _pageIn = x => (x && x.window === x ? _pageMade(x) : x);

const _pageGives = {}, _pageToken = {};
// ⚠ Functions, not consts: another document reaches only what stands on this one's window.
function _pageHas(name) { return Object.hasOwn(_pageGives, name); }
function _pageSaid(name, args) { return _pageOut(_pageGives[name](...args.map(_pageIn))); }
function _pageMark() { return _pageToken; }

kit.pages = {
  // What this page answers the app's others, by name: { name: fn }.
  gives(o) { Object.assign(_pageGives, o); },
  // A window of its own by its name on the system, at an address; null when the system allows none. ⚠ A NAME IS ONE WINDOW: opened
  // again under it, the window that is there goes to the new address and keeps its place and its full screen.
  open: (url, name) => _pageMade(window.open(url, name, 'toolbar=no,menubar=no,scrollbars=no')),
  // The page that opened this one, and the one this one stands in as a frame; null when there is none.
  opener: () => _pageMade(window.opener),
  above: () => _pageMade(window.parent === window ? null : window.parent),
  // fn(msg, page) for each word another page says, and which one said it.
  hear(fn) { window.addEventListener('message', e => { if (e.data) fn(e.data, _pageMade(e.source)); }); },
  // The same from the page `of()` answers now, and from no other. Answers how to stop hearing it.
  heardFrom(of, fn) {
    const on = e => { if (e.data && e.source && e.source === _pageWin(of())) fn(e.data); };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  },
  // ⚠ THE SHELL GIVES ITS OWN TO NO FRAME: `window.electronAPI` is in the windows alone, so a page in a frame borrows the one above's, or
  // its films are read by no one. What it listens to there outlives the frame, so it stops as the frame goes.
  borrow(name) {
    if (window.parent === window) return;
    let real = null;
    try { real = window.parent[name] || null; } catch (_) { real = null; }
    if (!real) return;
    const offs = [], own = {};
    for (const k of Object.keys(real)) {
      const fn = real[k];
      own[k] = typeof fn !== 'function' ? fn : /^on[A-Z]/.test(k) ? (...a) => { const off = fn(...a); if (typeof off === 'function') offs.push(off); return off; } : (...a) => fn(...a);
    }
    window[name] = own;
    window.addEventListener('pagehide', () => { while (offs.length) { try { offs.pop()(); } catch (_) { /* it went first */ } } });
  },
};
