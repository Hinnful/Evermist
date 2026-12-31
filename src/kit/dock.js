'use strict';
// dock.js — the dock along the window's right edge: the rail of the app's places, and beside it the one pane that is open, over what lies
// under it. A screen says which places there are, how each stands and what a press on it does; the look, the motion, the pane's edge and
// the width are here.

const _kitPlaceBtn = r => (r.sep ? _kn(uiSepHtml()) : _kn(uiRailHtml({ id: r.name, icon: r.icon, label: r.label, two: r.two, title: r.title, disabled: r.disabled,
  cls: [r.on && 'active', r.open && 'win', r.end && 'rail-end'].filter(Boolean), attrs: { 'aria-label': r.says, ..._kitDoes(r) } })));

// In the dock standing in the place `name`: its pane by a name, `<name>-pane-<pane>`. One already on the page is taken in, with what it holds.
function _kitDockPane(name, pane) {
  const id = name + '-pane-' + pane, there = document.getElementById(id);
  if (there) return there;
  return _uiNode(`<div class="dk-sec" id="${_uiEsc(id)}" hidden></div>`);
}

// o: panes, their names; rail() answers the buttons, { name, icon, label, title, act, at }: `on` the one picked, `open` a window of its is up,
// `disabled` why, `two` its label stands on two lines, `says` what it is read out as, `end` the first of those at the foot; or { sep: true }.
// `acts` what they do; shut() closes the pane for Esc. `width`: { min, max, want } in the dock's own px, `gap` the screen px left before what
// stands in the middle of the window (`clear`, names), and save(width) once the DM dragged it.
// Answers { draw(), go(name, quiet), fit() }; go(null) shuts the pane, and `quiet` leaves the pane out of what Esc closes last.
kit.dock = (name, o) => {
  const dock = _kitEl(name), rail = _uiNode(`<nav class="ui-dock-rail" id="${_uiEsc(name)}-rail" data-nobar></nav>`);
  const pane = _uiNode(`<div class="ui-dock-pane" id="${_uiEsc(name)}-pane">${uiEdgeHtml({ kind: 'left', id: name + '-edge', attrs: { title: 'Drag to resize' } })}</div>`);
  const secs = new Map(o.panes.map(p => [p, _kitDockPane(name, p)])), edge = pane.firstChild, w = o.width;
  let now = null, want = w.want;
  pane.append(...secs.values());
  dock.classList.add('ui-dock', 'fixed');
  dock.replaceChildren(rail, pane);
  const buttons = kit.view(name + '-rail', { show: () => o.rail().map(_kitPlaceBtn), acts: o.acts });

  // The dock's zoom as the browser applied it. ⚠ OFF A BORDERLESS BUTTON, never the dock: a 1px border is snapped, not zoomed, and skews the
  // ratio by a different amount with the pane open, which nudged what stands in the middle a pixel.
  const zoom = () => { const b = rail.querySelector('.ui-rail'); return b && b.offsetWidth > 0 ? b.getBoundingClientRect().width / b.offsetWidth : 1; };
  // ⚠ What stands in the middle is centred on the window, ALWAYS: the pane stops short of it, and only the narrowest pane ever covers it.
  const held = x => {
    const mid = Math.max(0, ...w.clear.map(n => { const el = _kitEl(n); return el ? el.getBoundingClientRect().width : 0; }));
    const room = (innerWidth / 2 - mid / 2 - w.gap - rail.getBoundingClientRect().width) / zoom();
    return Math.max(w.min, Math.min(w.max, room, x));
  };
  // The width asked for is what is kept, so a bigger window gives it back.
  const fit = () => dock.style.setProperty('--dock-pane-w', held(want) + 'px');

  dock.addEventListener('mousedown', e => e.stopPropagation());
  pane.addEventListener('mousedown', () => fwLast(pane), true);
  fwCloses(pane, o.shut);
  edge.addEventListener('mousedown', e => {
    const z = zoom(), from = pane.offsetWidth;
    fwEdge(edge, e, dx => { want = held(from - dx / z); fit(); }, () => w.save(Math.round(want)));
  });
  const bars = new ResizeObserver(fit);
  for (const el of [...w.clear.map(_kitEl), document.documentElement]) if (el) bars.observe(el);

  function go(to, quiet) {
    const was = now, show = () => { for (const [n, s] of secs) s.hidden = n !== to; };
    now = to;
    kit.popoutsShut();
    if (was && was !== to) libPicksDrop(pane);
    if (to) {
      if (!quiet) fwLast(pane);
      const leaving = !motionOpen(pane) && dock.classList.contains('open');
      dock.classList.add('open');
      show();
      if (!was || leaving) motionShow(pane, 'pane', { from: rail });
      if (was && was !== to) motionFade(secs.get(to));
    } else if (was) {
      motionHide(pane, 'pane', { from: rail, done: () => { dock.classList.remove('open'); show(); fit(); } });
    } else {
      dock.classList.remove('open');
      show();
    }
    buttons.draw();
    fit();
  }
  return Object.freeze({ draw: buttons.draw, go, fit });
};

// What a press on a window's own button asks for: true opens it, or brings it up from under another window; false shuts it.
kit.wanted = name => { const el = _kitEl(name); return !el || fwWanted(el); };
// A way of working the whole page is in, which sheets go by.
kit.mode = (name, on) => document.body.classList.toggle(name, on);
