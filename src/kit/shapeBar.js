'use strict';
// shapeBar.js — a bar of controls standing on the map just over the shape it is for: it grows out of the shape and goes back into it. And
// the map shown as others see it: a frame round all of it, and nothing of the DM's own over it.

const _shapeBars = new Set();   // every bar's element, for the map shown bare

Object.assign(kit, {
  // `place`: the name of an empty place, o: { show, acts } as a kit.view's; show() answers nothing until there is a shape to stand over.
  // Answers { stand(box), shut(), away(), isOpen() }: stand(box), over a shape's box in screen px, drawn and placed again at every call;
  // shut(), back into the shape; away(), at once, as when it is dragged.
  shapeBar(place, o) {
    const root = _kitEl(place), view = kit.view(place, o);
    let at = null;
    root.hidden = true;
    root.classList.add('ui-tools', 'over', 'shape-bar');
    root.addEventListener('mousedown', e => e.stopPropagation());   // a press on it is never the map's
    _shapeBars.add(root);
    return Object.freeze({
      isOpen: () => motionOpen(root),
      stand(box) {
        const was = motionOpen(root);
        at = box;
        root.hidden = false;
        view.draw();
        placeOverShape(root, box);
        if (!was) motionShow(root, 'popup', { from: at });
      },
      shut() { motionHide(root, 'popup', { from: at, done: () => { root.hidden = true; } }); },
      away() { motionSettle(root); root.hidden = true; },
    });
  },

  // A frame round the whole map, up to the dock, while it shows something else than it is. o: { words } at its top, or { tones }: it
  // glows in the one of them it is given. Answers { on(tone), off() }.
  mapFrame(name, o) {
    let el = null;
    return Object.freeze({
      on(tone) {
        if (!el) { el = _uiNode(uiFrameHtml({ id: name, kind: o.words ? 'map-frame' : ['map-frame', 'glow'], label: o.words })); document.body.appendChild(el); }
        el.style.right = dockMapInset() + 'px';
        if (tone) el.dataset.tone = tone;
        el.classList.add('on');
      },
      off() { if (el) el.classList.remove('on'); },
    });
  },
});

// What lies over the map for the DM alone, its marks and the bars over a shape, away or back.
kit.map.bare = on => {
  _mapLayer('marks').el.style.visibility = on ? 'hidden' : '';
  for (const el of _shapeBars) el.classList.toggle('unseen', on);
};
