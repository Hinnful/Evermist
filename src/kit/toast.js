'use strict';
// toast.js — what the app says in passing. The stack stands over the toolbar and keeps off whatever stands there; `kit.toast` is a message
// with at most an action and a close, up until it is put away, `kit.passing` one that goes by itself.

const _toastStack = () => document.getElementById('sm-toasts');
if (_toastStack()) _toastStack().classList.add('sm-toasts');

// Hidden until it is shown; a press on it is never the map's. `low`: it stands nearest the toolbar, under the ones that wait for an answer.
function _toastAdd(el, low) {
  const st = _toastStack();
  el.style.display = 'none';
  el.addEventListener('mousedown', e => e.stopPropagation());
  if (low) st.prepend(el); else st.append(el);
  return el;
}

// The stack sits just above whatever is on screen at the foot of the map, centred on the toolbar: the row over it when that shows, the
// toolbar alone, or the window's foot in a column.
function _toastShow(el) { motionShow(el, 'toast', { reveal: () => { el.style.display = ''; toastPlace(); } }); }

function _toastHide(el, done = () => {}) {
  // It stays on screen until its exit ends, and a key pressed meanwhile is no longer its own.
  if (el.contains(document.activeElement)) document.activeElement.blur();
  motionHide(el, 'toast', { done: () => { el.style.display = 'none'; done(); } });
}

// The toolbar and the row over it while that shows, as boxes in client px, the row first. ⚠ The row's top is its place's: it
// slides in and out, and a box measured on the way stands off it.
const _toolBarEls = () => ['context-row', 'toolbar-bottom'].map(id => document.getElementById(id));
function toolBars() {
  return _toolBarEls()
    .filter(b => b && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden')
    .map(b => { const r = b.getBoundingClientRect(), top = b.id === 'context-row' ? b.parentElement.getBoundingClientRect().top : r.top;
      return { left: r.left, right: r.right, top, bottom: r.bottom, width: r.width }; });
}

function toastPlace() {
  const st = _toastStack();
  if (!st) return;
  const boxes = toolBars(), bar = boxes[boxes.length - 1], win = uiVeilWin();
  let foot = bar ? Math.min(...boxes.map(r => r.top)) - 12 : innerHeight - 24;
  // Centred on the toolbar, and moved just enough to stand clear of the dock and the pane open in it, and of the minimap.
  const free = innerWidth - dockMapInset() - 8, half = Math.min(st.getBoundingClientRect().width, free - 8) / 2;
  st.style.maxWidth = free - 8 + 'px';
  let at = Math.min(bar ? (bar.left + bar.right) / 2 : innerWidth / 2, free - half);
  const own = st.getBoundingClientRect().height, card = document.getElementById('minimap-panel');
  const hits = (r) => r && r.width && own && r.left < at + half + 12 && r.right > at - half - 12 && r.top < foot + 12 && r.bottom > foot - own - 12;
  // The minimap's card and a callout pointing at its button cannot give way: the stack stands beside the card, or over what it would
  // still cover.
  const map = !win && card && card.getBoundingClientRect();
  if (hits(map) && map.right + 12 + half * 2 <= free) at = map.right + 12 + half;
  for (const r of [map, _calloutBox()]) if (hits(r)) foot = r.top - 12;
  // A window over the veil keeps its foot's buttons: the stack stands in the middle of the strip under it, where the tools are
  // veiled, and over the window's foot when it holds more than the strip does.
  if (win) {
    const z = win.currentCSSZoom, end = (win.offsetTop + win.offsetHeight) * z, wfoot = win.querySelector('.ui-wfoot');   // at rest, whatever its opening motion shows
    if (hits({ left: 0, right: innerWidth, width: 1, top: win.offsetTop * z, bottom: end })) foot = own <= innerHeight - end ? (innerHeight + end + own) / 2 : end - (wfoot ? wfoot.offsetHeight * z : 0) - 12;
  }
  st.style.left = at + 'px';
  st.style.bottom = innerHeight - foot + 'px';
}

// ⚠ CALLED WHENEVER A ROW, THE DOCK OR A WINDOW OVER A VEIL OPENS, SHUTS OR GROWS and on every resize: a toast or a callout stays up
// through any of them, and one left standing over a row takes the presses meant for its controls.
function toolsMoved() { _calloutPlace(); toastPlace(); }
const _toastBars = new ResizeObserver(toolsMoved);
function toastWatch(el) { if (el) _toastBars.observe(el); }
window.addEventListener('resize', toolsMoved);
for (const id of ['dock', 'minimap-panel']) toastWatch(document.getElementById(id));   // the bars say when they are made (toolBar.js)

// Its words are parts, so they are put in after the builder has made the rest.
function _toastDrawn(name, o) {
  const s = o.show(), el = _uiNode(uiToastHtml({ id: name, cls: 'sm-toast', kind: o.solo ? 'solo' : '', icon: s.icon instanceof _KitPart ? s.icon.html : s.icon, title: s.title,
    action: s.action && { ..._ko(s.action), attrs: _ka(s.action) }, close: s.close && { attrs: _ka(typeof s.close === 'string' ? { act: s.close } : s.close, { 'aria-label': 'Dismiss' }) } }));
  const words = el.querySelector(s.title === undefined ? '.m' : 'b + span');
  words.innerHTML = _kh(s.say);
  if (s.sayName) words.id = s.sayName;
  if (o.ms) el.append(_uiNode(`<i class="timer" style="--runs:${o.ms}ms"></i>`));
  return el;
}

Object.assign(kit, {
  // show() answers { icon, say, sayName, title, action: press options, close: an act or press options }; with a `title` it is a callout.
  // `ms`: a line along its top runs out in that time, from the start each time it opens. `once`: it leaves the page when it goes. esc():
  // Esc while the keys are in it, and then no key pressed in it reaches the map.
  toast(name, o) {
    let el = null;
    const at = {
      isOpen: () => motionOpen(el),
      draw() { if (el) _kitDraw(el, _kn(_toastDrawn(name, o).innerHTML)); },
      open() {
        if (!el) {
          el = _toastAdd(_toastDrawn(name, o).cloneNode(false), o.low);
          _kitScreen(el, o);
          if (o.esc) { el.addEventListener('keydown', e => e.stopPropagation()); fwEscape(el, o.esc); }
        }
        at.draw();
        const line = el.querySelector('.timer');
        if (line) line.getAnimations().forEach(a => { a.currentTime = 0; a.play(); });
        _toastShow(el);
      },
      shut() { if (el) _toastHide(el, () => { if (o.once) { el.remove(); el = null; } }); },
    };
    return Object.freeze(at);
  },

  // A statement that needs no answer, gone after `ms`: answers say(words). ⚠ NOT FOR AN ERROR, which waits to be read (kit.failed).
  passing(name, { icon, ms, low }) {
    let words = '', off = 0;
    const at = kit.toast(name, { solo: true, low, show: () => ({ icon, say: words }) });
    return text => {
      if (!text) return;
      words = text;
      at.open();
      clearTimeout(off);
      off = setTimeout(at.shut, ms);
    };
  },
});
// The toolbar and the row over it while that shows, as boxes on the screen, the row first.
kit.bars = () => toolBars();
kit.notice = kit.passing('notice-toast', { icon: 'info', ms: 4000 });
