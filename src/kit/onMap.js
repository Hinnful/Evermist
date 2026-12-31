'use strict';
// onMap.js — a small thing that stands on the map beside what it is about: a bar of controls by the square being fitted, a number by
// the corner being rounded. The app says beside what, and places it again on every drawing that moves that.

Object.assign(kit, {
  // `place`: the name of an empty place. o: { show, acts } as a kit.view's, stand(): the app's own, says where by `beside` or `off`;
  // `bar`: it holds a kit.mapBar, whose gaps let the map's mouse through, and it is placed again as the window is resized.
  onMap(place, o) {
    const root = _kitEl(place);
    root.hidden = true;
    root.classList.add('on-map');
    if (o.bar) root.classList.add('bar');
    const view = kit.view(place, o);
    // ⚠ fixed + zoom: written through _rpScreenToStyle alone.
    const put = (left, top) => { const st = _rpScreenToStyle(root, left, top); root.style.left = st.left + 'px'; root.style.top = st.top + 'px'; };
    const size = () => { const { width, height } = root.getBoundingClientRect(); return { width, height }; };
    const at = {
      isOpen: () => motionOpen(root),
      draw: view.draw,
      // Beside a box, in screen px: placePlan's opts, `view` the box it stays in.
      beside(box, opts) { if (!root.hidden) { const p = placePlan(box, size(), opts.view, opts); put(p.left, p.top); } },
      // Off a point, away from another one, `gap` on each axis; each axis flips on its own where it would leave the window.
      off(p, from, gap) {
        if (root.hidden) return;
        const box = { left: p.x, top: p.y, right: p.x, bottom: p.y }, view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, s = size();
        put(placePlan(box, s, view, { side: p.x >= from.x ? 'right' : 'left', gap }).left, placePlan(box, s, view, { side: p.y >= from.y ? 'below' : 'above', gap }).top);
      },
      // It grows out of the point `from()` answers and goes back into it; out of itself without one. ⚠ Shown only once it stands.
      open(from) { const was = at.isOpen(); root.hidden = false; view.draw(); o.stand(); if (!was) motionShow(root, 'popup', { from: from && from() }); },
      shut(from) { motionHide(root, 'popup', { from, done: () => { root.hidden = true; } }); },
    };
    if (o.bar) window.addEventListener('resize', () => { if (at.isOpen()) o.stand(); });
    return Object.freeze(at);
  },
  mapBar: x => _kn(uiToolsHtml({ kind: 'over', html: _kh(x) })),
  // A number typed on the map. `part`: it is for one part of the thing alone, and its icon is blue.
  mapNumber: o => _kn(uiFieldHtml({ kind: ['float'].concat(o.part ? 'part' : []), before: uiIcon(o.icon), number: true, value: o.value, ph: o.ph, unit: o.unit,
    attrs: { style: '--letters:' + Math.max(4, String(o.ph || '').length + 1), ..._kitTypes(o) } })),

  // The top of a thing of the app's own window as this page sees it: a map in a column is a page in a frame there. Null without one.
  topOf(name) {
    const frame = window.frameElement, el = (frame ? parent.document : document).getElementById(name);
    return el && el.getBoundingClientRect().top - (frame ? frame.getBoundingClientRect().top : 0);
  },
});
