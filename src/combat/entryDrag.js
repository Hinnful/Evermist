'use strict';
// entryDrag.js — an entry's ⋮⋮ handle in a monster's edit mode (BACKLOG 378). Dragged, the entry moves in its section
// or into another, a heading entry like any other, with the Music list's ghost, fade and blue line (libraryList.js),
// and the entries glide into place (motionRows). Clicked without moving, the block's menu: Turn into Text, List,
// Table, Section, then Delete. The record changes through entryMarks.js (emMove, emTurn).

const EM_DRAG_PX = 4;   // the map's drag threshold: a click's tremor is no drag
const EM_EDGE_PX = 40;  // the page scrolls while the pointer is this near its top or bottom edge
const EM_GHOST_W = 320; // the ghost is a pane's row wide at most, so it hangs from the pointer as Music's does
const EM_MARGIN = 8;    // the ghost keeps the window's margin (placePlan.js)
let _edDrag = null;

function emGripHtml() {
  // The span takes the entry's line height, so the button centres on its first line.
  return `<span class="em-gr">${uiButtonHtml({ kind: 'icon', dense: true, icon: 'grip', title: t('Drag to move, click for the menu'), attrs: { 'data-grip': '', tabindex: -1 } })}</span>`;
}

const _edAt = path => { const p = String(path).split('.'); return { s: p[1], i: +p[2] }; };
const _edEntry = (b, path) => { const a = _edAt(path); return (b.secs[a.s] || [])[a.i]; };

// Where an entry may land: any D&D section; on a Pathfinder page a section that draws its kind, which names the list.
function _edList(b, e, sec) {
  if (gsOf(b) !== GS_PF2) return sec.dataset.sec || null;
  const rule = _PFE_SEC[(sec.dataset.fold || '').replace(/^pf-/, '')];
  return rule && rule[1](e) ? rule[0] : null;
}

// The place under the pointer: before or after the nearest entry of a section it may land in, or an empty section's
// Add button for its end. The line stands in the middle of the gap, across the entry.
function _edAim(d) {
  let best = null;
  for (const sec of d.root.querySelectorAll('.bp-ed .bp-sec')) {
    const list = _edList(d.b, d.e, sec);
    if (!list) continue;
    const ents = [...sec.querySelectorAll('.bp-ent[data-ent]')].filter(x => x !== d.item);
    const spots = ents.length ? ents : [sec.querySelector('[data-addentry], [data-pfe="addentry"]')].filter(Boolean);
    for (const x of spots) {
      const r = x.getBoundingClientRect();
      if (!r.height) continue;
      const dist = d.cy < r.top ? r.top - d.cy : d.cy > r.bottom ? d.cy - r.bottom : 0;
      if (!best || dist < best.dist) best = { dist, x, r, list, sec };
    }
  }
  if (!best) { d.at = null; d.line.hidden = true; return; }
  const { x, r, list } = best, ent = x.dataset.ent !== undefined, after = ent && d.cy > (r.top + r.bottom) / 2;
  d.at = ent ? { s: list, i: _edAt(x.dataset.ent).i + (after ? 1 : 0) } : { s: list, i: (d.b.secs[list] || []).length };
  const w = best.sec.querySelector('.bp-sec-b').getBoundingClientRect();
  Object.assign(d.line.style, { left: w.left + 'px', width: w.width + 'px', top: (ent && after ? r.bottom + d.gap : r.top - d.gap) - 1 + 'px' });
  d.line.hidden = false;
}

function _edStart(d) {
  d.on = true;
  cbCloseMenu();
  getSelection().removeAllRanges();
  if (document.activeElement && d.root.contains(document.activeElement)) document.activeElement.blur();
  const r = d.item.getBoundingClientRect();
  d.z = r.width / (d.item.offsetWidth || r.width) || 1;
  // The copy in a section body of an edited page of its system, so the page's rules draw it as the entry is drawn.
  d.ghost = document.createElement('div');
  d.ghost.className = 'bp-ed bp-sec-b lib-ghost em-ghost' + (gsOf(d.b) === GS_PF2 ? ' pf2' : '');
  d.ghost.appendChild(d.item.cloneNode(true));
  // A counter's minus and plus belong to the pointer's place, never to a carried entry.
  d.ghost.querySelectorAll('.em-pm').forEach(n => n.remove());
  d.root.querySelectorAll('.em-ctr.on').forEach(c => c.classList.remove('on'));
  d.ghost.inert = true;
  const w = Math.min(d.item.offsetWidth, EM_GHOST_W, (innerWidth - 2 * EM_MARGIN) / d.z);
  Object.assign(d.ghost.style, { zoom: d.z, width: w + 'px' });
  d.dx = Math.min(d.x - r.left, w * d.z / 2);
  d.dy = d.y - r.top;
  document.body.appendChild(d.ghost);
  const g = d.ghost.getBoundingClientRect();
  d.gw = g.width;
  d.gh = g.height;
  d.item.classList.add('lib-faded');
  d.line = document.createElement('div');
  d.line.className = 'lib-line em-dline';
  d.line.hidden = true;
  document.body.appendChild(d.line);
  // Half the space between two entries, so a line after one and before the next stand in the same place.
  d.gap = parseFloat(getComputedStyle(d.item).marginBottom) * d.z / 2 || 4;
  d.raf = requestAnimationFrame(() => _edScroll(d));
}

function _edScroll(d) {
  if (_edDrag !== d) return;
  const box = d.scroller.getBoundingClientRect(), top = d.cy - box.top, bottom = box.bottom - d.cy;
  const step = top < EM_EDGE_PX ? -(EM_EDGE_PX - top) / 2 : bottom < EM_EDGE_PX ? (EM_EDGE_PX - bottom) / 2 : 0;
  if (step) { d.scroller.scrollTop += step; _edAim(d); }
  d.raf = requestAnimationFrame(() => _edScroll(d));
}

function _edMove(e) {
  const d = _edDrag;
  if (!d) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < EM_DRAG_PX) return;
    _edStart(d);
  }
  d.cx = e.clientX;
  d.cy = e.clientY;
  const fit = (v, size, room) => Math.max(EM_MARGIN, Math.min(v, room - EM_MARGIN - size));
  d.ghost.style.left = fit(e.clientX - d.dx, d.gw, innerWidth) / d.z + 'px';
  d.ghost.style.top = fit(e.clientY - d.dy, d.gh, innerHeight) / d.z + 'px';
  _edAim(d);
}

function _edUp(e) {
  const d = _edDrag;
  _edDrag = null;
  window.removeEventListener('mousemove', _edMove, true);
  window.removeEventListener('mouseup', _edUp, true);
  if (!d) return;
  if (!d.on) { _edMenu(d); return; }
  cancelAnimationFrame(d.raf);
  const g = d.ghost.getBoundingClientRect();
  d.ghost.remove();
  d.line.remove();
  d.item.classList.remove('lib-faded');
  if (!d.at || d.ed.block() !== d.b) return;
  // The same entry keeps its key across the redraw, though its path changes: the rows glide from where they stood,
  // the moved one from where the ghost let go.
  const ids = new Map(), b = d.b, from = _edAt(d.item.dataset.ent), to = d.at;
  const keyOf = el => { const x = _edEntry(b, el.dataset.ent); if (!x) return ''; if (!ids.has(x)) ids.set(x, 'e' + ids.size); return ids.get(x); };
  const k = keyOf(d.item);
  motionRows(d.root, '.bp-ent[data-ent]', keyOf, () => {
    if (!emMove(b.secs, from, to)) return;
    d.ed.edited('secs');
    cbSave();
    d.ed.redraw();
  }, { from: { [k]: { left: g.left, top: g.top } } });
}

// The block's menu at its handle. A strike or a spell list keeps its kind, so it offers only Delete.
function _edMenu(d) {
  const b = d.b, path = d.item.dataset.ent, a = _edAt(path), e = _edEntry(b, path);
  if (!e) return;
  const changed = () => { d.ed.edited('secs'); cbSave(); d.ed.redraw(); };
  const turn = kind => () => { b.secs[a.s].splice(a.i, 1, ...emTurn(e, kind)); changed(); };
  const rows = e.kind ? [] : [{ head: t('Turn into') },
    ...[['Text', 'text', 'paragraph'], ['List', 'list', 'list'], ['Table', 'table', 'table'], ['Section', 'head', 'heading']]
      .map(([label, kind, icon]) => ({ label: t(label), icon: uiIcon(icon, 16), pick: turn(kind) })), { sep: true }];
  rows.push({ label: t('Delete'), danger: true, pick: () => {
    b.secs[a.s].splice(a.i, 1);
    if (e.kind === 'spells') _pfeClearSpent(b, e.n);
    changed();
  } });
  cbMenu(rows, d.grip.getBoundingClientRect(), d.grip);
}

// Wired by cbWireEditor beside emWire; only the `ed` whose block is open acts (entryEditor.js says why).
function emDragWire(el, ed) {
  el.addEventListener('mousedown', e => {
    const grip = e.button === 0 && e.target.closest('[data-grip]'), b = ed.block();
    // A press on the handle whose menu it just closed leaves it closed.
    if (!grip || !b || !el.contains(grip) || _cbClosedOn === grip) return;
    const item = grip.closest('.bp-ent[data-ent]'), entry = item && _edEntry(b, item.dataset.ent);
    if (!entry) return;
    e.preventDefault();
    _edDrag = { root: el, ed, b, e: entry, item, grip, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, on: false,
      scroller: el.querySelector('.bs-page-body') || el };
    window.addEventListener('mousemove', _edMove, true);
    window.addEventListener('mouseup', _edUp, true);
  });
}
