'use strict';
// worldMapEmpty.js — the Campaign with no maps: a call to action in the middle of the layer, and the bar and the Notes tab
// put away what has nothing to act on (toolbar.js; dock.js).

let _wmEmpty = null;

function worldMapEmptySync() {
  const empty = worldMapOpen && !allScenes.length;
  if (_wmEmpty.isShown() !== empty) updateContextPanels();
  _wmEmpty.shown(empty);
  dockRefreshRail();
}

// Add does what the bar's Add does; Open the example builds the shipped map and opens it (exampleMap.js).
function worldMapEmptyInit() {
  _wmEmpty = _wmBoard.callout('wm-empty', {
    title: 'Add your maps', say: 'Any image or video of a map: a Dungeon Alchemist export, a scan, a photo of a sketch.',
    press: [{ name: 'wm-empty-add', icon: 'plus', label: 'Add maps', act: 'add' }, { name: 'wm-empty-example', kind: 'primary', icon: 'open', label: 'Open the example', act: 'example' }],
    acts: { add: () => worldMapAddAsk(), example: () => exampleMapOpen() },
  });
}
