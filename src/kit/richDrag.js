'use strict';
// richDrag.js — the ⋮⋮ handle of an entry on a page that is typed on (kit.editEntry). Dragged, the entry moves in its section or into
// another, with a list's ghost, fade and blue line (libraryList.js), and the entries glide into place (motionRows). Pressed without
// moving, it opens the entry's menu.
//
// What it asks of the screen, `kit.wire`'s `rich`: at(path) the thing an entry's path names, the same one wherever it moves; lands(path,
// { sec, fold }) the name of the list a section takes it into, or null; count(list) how many stand in it; move(from, to), each { list, i },
// `to.i` the place before it leaves, draws the page again and answers whether it moved; menu(path) the rows of its menu.

const RICH_EDGE = 40;    // the page scrolls while the pointer is this near its top or bottom edge
const RICH_GHOST = 320;  // the ghost is a pane's row wide at most, so it hangs from the pointer as a list's does
const RICH_MARGIN = 8;   // the ghost keeps the window's margin (placePlan.js)

function _richGripHtml() {
  // The span takes the entry's line height, so the button centres on its first line.
  return `<span class="em-gr">${uiButtonHtml({ kind: 'icon', dense: true, icon: 'grip', title: _kt('Drag to move, click for the menu'), attrs: { 'data-grip': '', tabindex: -1 } })}</span>`;
}

const _rdAt = path => { const p = String(path).split('.'); return { list: p[1], i: +p[2] }; };

// The place under the pointer: before or after the nearest entry of a section it may land in, or an empty section's
// Add button for its end. The line stands in the middle of the gap, across the entry.
function _rdAim(d) {
  let best = null;
  // Off the window is no place on its page.
  const w = d.root.closest('.ui-win').getBoundingClientRect(), out = d.cx < w.left || d.cx > w.right || d.cy < w.top || d.cy > w.bottom;
  if (!out) for (const sec of d.root.querySelectorAll('.bp-ed .bp-sec')) {
    const list = d.o.lands(d.path, { sec: sec.dataset.sec, fold: sec.dataset.fold });
    if (!list) continue;
    const ents = [...sec.querySelectorAll('.bp-ent[data-ent]')].filter(x => x !== d.item);
    const spots = ents.length ? ents : [sec.querySelector('[data-act="addEntry"]')].filter(Boolean);
    for (const x of spots) {
      const r = x.getBoundingClientRect();
      if (!r.height) continue;
      const dist = d.cy < r.top ? r.top - d.cy : d.cy > r.bottom ? d.cy - r.bottom : 0;
      if (!best || dist < best.dist) best = { dist, x, r, list, sec };
    }
  }
  if (!best) { d.at = null; d.line.hidden = true; return; }
  const { x, r, list } = best, ent = x.dataset.ent !== undefined, after = ent && d.cy > (r.top + r.bottom) / 2;
  d.at = { list, i: ent ? _rdAt(x.dataset.ent).i + (after ? 1 : 0) : d.o.count(list) };
  const b = best.sec.querySelector('.bp-sec-b').getBoundingClientRect();
  Object.assign(d.line.style, { left: b.left + 'px', width: b.width + 'px', top: (ent && after ? r.bottom + d.gap : r.top - d.gap) - 1 + 'px' });
  d.line.hidden = false;
}

function _rdStart(d) {
  uiMenuClose();
  getSelection().removeAllRanges();
  if (document.activeElement && d.root.contains(document.activeElement)) document.activeElement.blur();
  const r = d.item.getBoundingClientRect();
  d.z = r.width / (d.item.offsetWidth || r.width) || 1;
  // The copy in a section body of an edited page of its system, so the page's rules draw it as the entry is drawn.
  d.ghost = uiGhost(document.createElement('div'));
  d.ghost.className += ' em-ghost';
  d.ghost.innerHTML = uiPageHtml({ cls: 'bp-ed' + (d.item.closest('.pf2') ? ' pf2' : ''), html: '<div class="bp-sec-b"></div>' });
  d.ghost.querySelector('.bp-sec-b').appendChild(d.item.cloneNode(true));
  // A counter's minus and plus belong to the pointer's place, never to a carried entry.
  d.ghost.querySelectorAll('.em-pm').forEach(n => n.remove());
  d.root.querySelectorAll('.em-ctr.on').forEach(c => c.classList.remove('on'));
  d.ghost.inert = true;
  const w = Math.min(d.item.offsetWidth, RICH_GHOST, (innerWidth - 2 * RICH_MARGIN) / d.z);
  Object.assign(d.ghost.style, { zoom: d.z, width: w + 'px' });
  d.dx = Math.min(d.x - r.left, w * d.z / 2);
  d.dy = d.y - r.top;
  document.body.appendChild(d.ghost);
  const g = d.ghost.getBoundingClientRect();
  d.gw = g.width;
  d.gh = g.height;
  d.item.classList.add('lib-faded');
  d.line = _uiNode(uiInsertHtml({ cls: 'em-dline' }));
  document.body.appendChild(d.line);
  // Half the space between two entries, so a line after one and before the next stand in the same place.
  d.gap = parseFloat(getComputedStyle(d.item).marginBottom) * d.z / 2 || 4;
  d.raf = requestAnimationFrame(() => _rdScroll(d));
}

function _rdScroll(d) {
  if (d.over) return;
  const box = d.scroller.getBoundingClientRect(), top = d.cy - box.top, bottom = box.bottom - d.cy;
  const step = top < RICH_EDGE ? -(RICH_EDGE - top) / 2 : bottom < RICH_EDGE ? (RICH_EDGE - bottom) / 2 : 0;
  if (step) { d.scroller.scrollTop += step; _rdAim(d); }
  d.raf = requestAnimationFrame(() => _rdScroll(d));
}

function _rdMove(d, e) {
  d.cx = e.clientX;
  d.cy = e.clientY;
  const fit = (v, size, room) => Math.max(RICH_MARGIN, Math.min(v, room - RICH_MARGIN - size));
  d.ghost.style.left = fit(e.clientX - d.dx, d.gw, innerWidth) / d.z + 'px';
  d.ghost.style.top = fit(e.clientY - d.dy, d.gh, innerHeight) / d.z + 'px';
  _rdAim(d);
}

function _rdUp(d, moved, cancelled) {
  if (!moved) { uiMenuOpen(() => d.root.querySelector(`.bp-ent[data-ent="${d.path}"] [data-grip]`), d.o.menu(d.path), { gap: 4, enter: true }); return; }
  d.over = true;
  cancelAnimationFrame(d.raf);
  const g = d.ghost.getBoundingClientRect();
  d.ghost.remove();
  d.line.remove();
  d.item.classList.remove('lib-faded');
  if (cancelled || !d.at || !d.o.on() || d.o.at(d.path) !== d.thing) return;
  // The same entry keeps its key across the redraw, though its path changes: the rows glide from where they stood,
  // the moved one from where the ghost let go.
  const ids = new Map();
  const keyOf = el => { const x = d.o.at(el.dataset.ent); if (!x) return ''; if (!ids.has(x)) ids.set(x, 'e' + ids.size); return ids.get(x); };
  const k = keyOf(d.item);
  motionRows(d.root, '.bp-ent[data-ent]', keyOf, () => d.o.move(_rdAt(d.path), d.at), { from: { [k]: { left: g.left, top: g.top } } });
}

// Wired by kit.wire beside _richWire; only the one that is `on` acts (richTyping.js says why).
function _richDragWire(el, o) {
  el.addEventListener('mousedown', e => {
    const grip = e.button === 0 && e.target.closest('[data-grip]');
    if (!grip || !o.on() || !el.contains(grip)) return;
    const item = grip.closest('.bp-ent[data-ent]'), path = item && item.dataset.ent, thing = item && o.at(path);
    if (!thing) return;
    e.preventDefault();
    const d = { root: el, o, path, thing, item, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY,
      scroller: el.querySelector('.bs-page-body') || el };
    uiPull(e, (dx, dy, m) => _rdMove(d, m), (m, moved, cancelled) => _rdUp(d, moved, cancelled), () => _rdStart(d));
  });
}
