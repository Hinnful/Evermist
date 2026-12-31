'use strict';
// combatSort.js — the Init column title sorts: it wears the blue tint while the open fight's live rows are out of
// initiative order and blinks three times at the moment the order breaks. Rows in the Defeated line keep their places
// and never count. cbRender and the initiative field ask it to look again; Sort in the right-click menu does the same.

let _cbSortWas = null;   // { fight, sorted } at the last look

function _cbSortTitle() {
  const sorted = combatLiveSorted(cbState.rows);
  return { lit: !sorted, title: t(sorted ? 'Sort by initiative' : 'The rows are out of order. Click to sort by initiative') };
}

function cbSortRefresh() {
  const sorted = combatLiveSorted(cbState.rows), was = _cbSortWas;
  _cbSortWas = { fight: cbState.openId, sorted };
  _cbTable.heads();
  // Only a break in the fight on screen blinks; a fight opened out of order is lit and still.
  if (!sorted && was && was.sorted && was.fight === cbState.openId) _cbTable.blink();
}

// The rows glide to their new places, so the DM sees what the sort did.
function cbSortRows() {
  if (combatLiveSorted(cbState.rows)) return;
  _cbTable.glide(() => {
    cbState.rows = combatSortLive(cbState.rows);
    cbSave();
    cbRender();
  });
}
