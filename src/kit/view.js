'use strict';
// view.js — how a closed screen stands on the page: `kit.view` draws what `show()` answers in a place of its own and changes only
// what is new since it was drawn last, so the caret, the scroll, a menu's open button and a surface on the move stay. A screen names
// its actions and hears words and facts, never an element: `how` below. Where a surface hangs from is a sealed place.

class _KitPlace { constructor(find) { this.find = find; Object.freeze(this); } }
_KitPlace.prototype.constructor = null;
// A place by its name on the page, sealed, or as a surface takes it (a box, a point).
const _kitEl = x => (typeof x === 'string' ? document.getElementById(x) : x instanceof _KitPlace ? x.find() : x instanceof Element ? x : null);
const _kitFrom = x => (typeof x === 'string' || x instanceof _KitPlace ? () => _kitEl(x) : x);

// ── What was drawn, against what is drawn now ──
const _kitDrawn = new WeakMap();   // a node on the page -> the node of the last drawing it was made from
const _kitKey = n => (n.nodeType === 1 ? n.id || n.getAttribute('data-key') || '' : '');

function _kitMake(from) {
  const live = from.cloneNode(false);
  _kitDrawn.set(live, from);
  for (const c of from.childNodes) live.appendChild(_kitMake(c));
  return live;
}

function _kitAttrs(live, was, now) {
  for (const { name, value } of now.attributes) {
    if (was.getAttribute(name) === value) continue;
    if (name === 'class') { for (const c of was.classList) if (!now.classList.contains(c)) live.classList.remove(c); live.classList.add(...now.classList); continue; }
    if (name === 'style') { for (const p of was.style) live.style.removeProperty(p); for (const p of now.style) live.style.setProperty(p, now.style.getPropertyValue(p)); continue; }
    live.setAttribute(name, value);
    if (name === 'value' && live.value !== value) live.value = value;
  }
  for (const { name } of [...was.attributes]) {
    if (now.hasAttribute(name)) continue;
    if (name === 'class') live.classList.remove(...was.classList); else if (name === 'style') { for (const p of was.style) live.style.removeProperty(p); } else live.removeAttribute(name);
  }
}

// `live` was made from `was`; `kids` pairs what stands in it by its key, else by its order among its like.
function _kitInto(live, was, now) {
  const kids = [...live.childNodes].filter(n => _kitDrawn.has(n)), left = new Map(), id = d => _kitKey(d) || d.nodeName;
  for (const k of kids) { const at = id(_kitDrawn.get(k)); left.set(at, (left.get(at) || []).concat(k)); }
  const next = n => { while (n && !_kitDrawn.has(n)) n = n.nextSibling; return n; };
  let at = next(live.firstChild);
  for (const c of now.childNodes) {
    const like = left.get(id(c)) || [], i = like.findIndex(k => _kitDrawn.get(k).nodeName === c.nodeName);
    const node = i < 0 ? _kitMake(c) : like.splice(i, 1)[0];
    if (i >= 0) _kitPatch(node, c);
    if (node === at) at = next(at.nextSibling); else live.insertBefore(node, at);
  }
  for (const l of left.values()) for (const k of l) k.remove();
}

function _kitPatch(live, now) {
  const was = _kitDrawn.get(live);
  _kitDrawn.set(live, now);
  if (live.nodeType !== 1) { if (was.nodeValue !== now.nodeValue) { live.nodeValue = now.nodeValue; _kitWordNew(live); } return; }
  _kitAttrs(live, was, now);
  // What holds its own: a canvas, a frame, a text typed on the page. It is drawn once, and its facts alone change.
  if (now.hasAttribute('data-own') || was.isEqualNode(now)) return;
  _kitInto(live, was, now);
}

function _kitDraw(root, part) {
  const t = document.createElement('template');
  t.innerHTML = _kh(part);
  if (!_kitDrawn.has(root)) { root.textContent = ''; _kitDrawn.set(root, document.createDocumentFragment()); }
  const was = _kitDrawn.get(root);
  _kitDrawn.set(root, t.content);
  _kitInto(root, was, t.content);
  _kitMountAll(root);
}

// A part with a life of its own (the colour picker, a canvas, a text with marks) names it: `data-mount`, and what it holds in `data-value`.
// _KIT_MOUNTS[name](el, tell) wires it once and answers { set(value) }, called whenever the drawing holds another; tell(does, more) is its act.
const _KIT_MOUNTS = {}, _kitMounted = new WeakMap(), _kitActsOf = new WeakMap();
function _kitMountAll(root) {
  for (const el of root.querySelectorAll('[data-mount]')) {
    const value = el.dataset.value;
    let m = _kitMounted.get(el);
    if (!m) {
      const tell = (does, more) => { const name = el.getAttribute('data-on-' + does); return name ? _kitActsOf.get(el.closest('[data-view]'))[name](el.dataset.at, Object.freeze(more || {})) : undefined; };
      m = Object.assign({ value: undefined }, _KIT_MOUNTS[el.dataset.mount](el, tell));
      _kitMounted.set(el, m);
    }
    if (m.set && value !== m.value) { m.value = value; m.set(value); }
  }
}

// ── What a control tells the screen ──
// A part's `act` is what its press does, `does` the rest by the event: { right, double, type (each letter), save (left with a new
// text), enter, over (the pointer came or left), move, key, pull, down, wheel, drop, focus, step (one up or down) }, each an act's name, and `at` what they are told.
const _KIT_DOES = ['right', 'double', 'type', 'save', 'enter', 'over', 'pull', 'down', 'wheel', 'drop', 'focus', 'key', 'move', 'step'];
const _kitDoes = o => Object.assign(o.act ? { 'data-act': o.act } : {}, ...Object.entries(o.does || {}).map(([k, v]) => {
  if (!_KIT_DOES.includes(k)) throw new Error(`No control tells "${k}"`);
  return v ? { ['data-on-' + k]: v } : {};
}), o.at === undefined || !(o.act || o.does) ? {} : { 'data-at': o.at });

const _kitValue = el => (el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.dataset.em !== undefined || el.value === undefined ? el.textContent : el.value);
// What an act hears after `at`: the keys held, the point, what a field holds, `arrow`: the press was on the arrow of a button that opens a
// list, and `from`, the sealed place of the control.
function _kitHow(e, el, more) {
  const again = el.id || (el.dataset.act || el.dataset.at !== undefined ? null : ''), sel = again === null && `[data-act="${CSS.escape(el.dataset.act || '')}"]` + (el.dataset.at === undefined ? '' : `[data-at="${CSS.escape(el.dataset.at)}"]`);
  const root = el.closest('[data-view]') || document;
  return Object.freeze(Object.assign({ ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, alt: e.altKey, key: e.key, code: e.code, x: e.clientX, y: e.clientY, button: e.button, count: e.detail,
    arrow: !!(e.target && e.target.closest && e.target.closest('.ui-chev')),
    from: new _KitPlace(() => (el.isConnected ? el : again ? document.getElementById(again) : sel ? root.querySelector(sel) : null)) }, more));
}

// `run(kind, e, el, more)` answers whether an act by that name stood there and ran.
function _kitRun(root, acts, name, e, el, more) {
  if (!Object.hasOwn(acts, name)) throw new Error(`The screen has no action "${name}"`);
  if (uiIsDisabled(el)) return undefined;
  return acts[name](el.dataset.at, _kitHow(e, el, more));
}

function _kitHear(root, acts) {
  _kitActsOf.set(root, acts);
  // A mount tells its acts by itself: what goes on inside it is not the page's.
  const near = (e, attr) => { const x = e.target.closest && e.target.closest(`[${attr}]`); return x && root.contains(x) && !(x.dataset.mount && e.target !== x) ? x : null; };
  const hear = (type, does, more, take) => root.addEventListener(type, e => {
    const el = near(e, does);
    if (!el || (more && more(e, el) === null)) return;
    const said = _kitRun(root, acts, el.getAttribute(does), e, el, more && more(e, el));
    // A press inside a pressed thing is the inner one's alone.
    if (take && said !== false) { if (type !== 'click') e.preventDefault(); if (type !== 'mousedown') e.stopPropagation(); }
  });
  hear('click', 'data-act', (e, el) => (el.matches('input:not([type=checkbox]), textarea, select') ? null : {}), true);
  hear('contextmenu', 'data-on-right', null, true);
  hear('dblclick', 'data-on-double', null, true);
  hear('mousedown', 'data-on-down');
  hear('focusin', 'data-on-focus');
  // An act that answers true took the key.
  root.addEventListener('keydown', e => { const el = near(e, 'data-on-key'); if (el && _kitRun(root, acts, el.dataset.onKey, e, el) === true) e.preventDefault(); });
  hear('mousemove', 'data-on-move');
  // A press on a list that answers a field leaves the caret in the field.
  root.addEventListener('mousedown', e => { if (e.target.closest('[data-keeps-focus]')) e.preventDefault(); });
  hear('wheel', 'data-on-wheel', e => ({ dx: e.deltaX, dy: e.deltaY }), true);
  hear('input', 'data-on-type', (e, el) => { if (el.type === 'range') uiSliderSet(el, el.value); return { value: _kitValue(e.target), pasted: e.inputType === 'insertFromPaste' }; });
  hear('change', 'data-act', (e, el) => (el.matches('select, input[type=file]') ? { value: el.files ? [...el.files] : el.value } : null));
  for (const [type, on] of [['mouseover', true], ['mouseout', false]]) hear(type, 'data-on-over', (e, el) => (el.contains(e.relatedTarget) ? null : { on }));
  // One press that travels: the act answers { move(dx, dy, how), done(moved, cancelled, how) }, or nothing when it takes none.
  root.addEventListener('mousedown', e => {
    const el = e.button === 0 && near(e, 'data-on-pull'), run = el && _kitRun(root, acts, el.dataset.onPull, e, el);
    if (run) uiPull(e, (dx, dy, m) => run.move && run.move(dx, dy, _kitHow(m, el)), (m, moved, off) => run.done && run.done(moved, off, _kitHow(m, el)), m => run.start && run.start(_kitHow(m, el)));
  });
  uiFieldWire(root, { on: '[data-on-save]:not([data-mount])', commit: el => _kitRun(root, acts, el.dataset.onSave, {}, el, { value: _kitValue(el) }) });
  uiFieldWire(root, { on: '[data-on-enter]:not([data-mount])', enter: el => _kitRun(root, acts, el.dataset.onEnter, {}, el, { value: _kitValue(el) }) });
  _kitDropWire(root, near, acts);
}

// Files dragged over a thing that takes them: it lights, and the act hears { files } at the drop.
function _kitDropWire(root, near, acts) {
  const files = e => e.dataTransfer && [...e.dataTransfer.items].some(i => i.kind === 'file');
  let lit = null;
  const light = el => { if (lit && lit !== el) lit.classList.remove('over'); if (el) el.classList.add('over'); lit = el; };
  root.addEventListener('dragover', e => { const el = files(e) && near(e, 'data-on-drop'); light(el || null); if (el) { e.preventDefault(); e.stopPropagation(); } });
  root.addEventListener('dragleave', e => { if (!root.contains(e.relatedTarget)) light(null); });
  root.addEventListener('drop', e => {
    const el = files(e) && near(e, 'data-on-drop');
    light(null);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    _kitRun(root, acts, el.dataset.onDrop, e, el, { files: [...e.dataTransfer.files] });
  });
}

// A place takes one screen. `place` is the name of an empty place of the page, or a sealed one; `show()` answers its parts; `acts`
// holds what each name does: acts.name(at, how). A place not on this page (a column has none of the dock) answers a view that is still.
kit.view = (place, { show, acts = {} }) => {
  const root = _kitEl(place);
  if (!root) return Object.freeze({ draw() {}, still: true });
  root.dataset.view = '';
  _kitHear(root, acts);
  const draw = () => _kitDraw(root, show());
  draw();
  return Object.freeze({ draw, still: false });
};

// ── One named thing, by itself ──
// For what changes many times a second or belongs to no screen's drawing. ⚠ A fact set so is not in the drawing: the screen that draws
// the thing says the same fact in its show().
kit.has = name => !!_kitEl(name);
kit.set = (name, facts) => {
  const el = _kitEl(name);
  if (!el) return;
  for (const [k, v] of Object.entries(facts)) {
    if (k === 'on') { if (el.matches('.ui-switch')) uiSwitchSet(el, v); else if (el.matches('.ui-tick')) uiTickSet(el, v); else el.classList.toggle('on', !!v); }
    else if (k === 'shown') el.hidden = !v;
    else if (k === 'disabled') uiDisable(el, v);
    else if (k === 'title') { if (v) el.title = v; else el.removeAttribute('title'); }
    else if (k === 'value') { if (el.type === 'range') uiSliderSet(el, v); else if (el.value !== String(v)) el.value = v; }
    else if (k === 'at') uiProgressSet(el, v);
    else if (k === 'words') _kitDraw(el, v);
    else throw new Error(`No fact "${k}"`);
  }
};
kit.typed = name => { const el = _kitEl(name); return el ? _kitValue(el) : ''; };
// The keys given to a thing (`all`: its words picked), and whether it, or something in it, has them.
kit.keysTo = (name, all) => { const el = _kitEl(name); if (!el) return; el.focus({ preventScroll: true }); if (all && el.select) el.select(); };
kit.keysIn = name => { const el = _kitEl(name); return !!el && el.contains(document.activeElement); };
kit.keysOff = () => { if (document.activeElement) document.activeElement.blur(); };
// Where a thing stands, in screen px: { left, top, right, bottom, width, height }, or null while it is not seen.
kit.box = name => { const el = _kitEl(name); if (!el || !el.getClientRects().length) return null; const { left, top, right, bottom, width, height } = el.getBoundingClientRect(); return { left, top, right, bottom, width, height }; };
kit.show = name => { const el = _kitEl(name); if (el) el.scrollIntoView({ block: 'nearest' }); };
kit.scrolled = (name, to) => { const el = _kitEl(name); if (el && to !== undefined) el.scrollTop = to; return el ? el.scrollTop : 0; };
// Runs once the press under way has landed: what it lands on is drawn again after it, never under it.
kit.afterPress = fn => uiAfterPress(fn);
