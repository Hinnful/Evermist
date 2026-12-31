'use strict';
// emptyMap.js — what the DM's window says where there is no map: how to open one. A column of two maps opened empty is filled from the
// Campaign, which M opens from inside the column too. The players' screen says nothing at any moment (kit.tv.waiting).

if (!isPlayer) kit.view('landing', { show() {
  if (!isPane || new URLSearchParams(location.search).get('scene')) return kit.emptyMap({ title: 'Evermist', say: ['Press the ', kit.bold('Campaign'), ' button (top of the dock, right) to get started'] });
  const [before, name, after] = t('Double-click a map on the *Campaign* (M)').split('*');   // the word between the stars stands out
  return kit.emptyMap({ title: 'Evermist', say: [before, kit.bold(name), after] });
} });
