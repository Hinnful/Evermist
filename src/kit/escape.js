'use strict';
// escape.js — what one Esc puts down on the map and on the Campaign when no menu, window over a veil, field or free window
// inside which the keys are took it (menu.js, field.js, freeWindow.js). Every screen says here what it can put down and reads no Esc of its own; the
// order is this list for both, the nearest thing first (design-evermist.md, "Behaviour in the app"). Loaded right after field.js.

const UI_ESC_ORDER = [
  'picks',         // the rows ticked in the list in use
  'calibration',   // fitting the grid
  'picture',       // the picture on the TV
  'size',          // an effect armed at a size
  'column',        // with two maps, the edit open in the selected column
  'drawing',       // a line half drawn
  'armed',         // a tool that ends after one use: the door, a split of the picked; a group, a road, the marker
  'pick',          // the pick, one level a press
  'tool',          // the tool in hand and its repair
  'mode',          // Effects mode
  'window',        // the window opened or pressed last, the dock's pane included (freeWindow.js)
  'layer',         // the Campaign itself, back to the open map
];

const _uiEscPlaces = [];   // { when(e), early, steps }

// `steps` is { name: () => true when it put something down }, names from the list. `when(e)`: whether this place has the
// key. `early`: asked on the way down, ahead of the map's own keys, which must not hear it.
function uiEscSteps(steps, o) {
  for (const k of Object.keys(steps)) if (!UI_ESC_ORDER.includes(k)) throw new Error('no place in UI_ESC_ORDER: ' + k);
  _uiEscPlaces.push(Object.assign({ steps }, o));
}

// One press puts down one thing.
function uiEscRun(e, early) {
  const here = _uiEscPlaces.filter(p => !!p.early === early && p.when(e));
  return UI_ESC_ORDER.some(k => here.some(p => p.steps[k] && p.steps[k](e)));
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !uiEscRun(e, true)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && uiEscRun(e, false)) e.preventDefault(); });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { UI_ESC_ORDER, uiEscSteps, uiEscRun };
