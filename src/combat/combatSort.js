'use strict';
// combatSort.js — the Init column title sorts: it wears the blue tint while the open fight's live rows are out of
// initiative order and blinks three times at the moment the order breaks. Rows in the Defeated line keep their places
// and never count. cbRender and the initiative field ask it to look again; Sort in the right-click menu does the same.

let _cbSortWas = null;   // { fight, sorted } at the last look

function initCombatSort() {
  // A press on the column's grab strip is a width drag, and the click that ends it is not a sort.
  const title = document.querySelector('#cb-fight .cb-initsort');
  let fromStrip = false;
  title.addEventListener('mousedown', e => { fromStrip = !!e.target.closest('.cb-colsize'); });
  title.addEventListener('click', e => { if (!fromStrip && !e.target.closest('.cb-colsize')) cbSortRows(); });
  title.addEventListener('animationend', () => title.classList.remove('blink'));
  cbSortRefresh();
}

function cbSortRefresh() {
  const title = document.querySelector('#cb-fight .cb-initsort');
  if (!title) return;
  const sorted = combatLiveSorted(cbState.rows), was = _cbSortWas;
  _cbSortWas = { fight: cbState.openId, sorted };
  title.classList.toggle('lit', !sorted);
  title.title = t(sorted ? 'Sort by initiative' : 'The rows are out of order. Click to sort by initiative');
  if (sorted) { title.classList.remove('blink'); return; }
  // Only a break in the fight on screen blinks; a fight opened out of order is lit and still.
  if (!was || !was.sorted || was.fight !== cbState.openId) return;
  title.classList.remove('blink');
  void title.offsetWidth;   // the class back on restarts the animation
  title.classList.add('blink');
}

// The rows glide to their new places, so the DM sees what the sort did.
function cbSortRows() {
  if (combatLiveSorted(cbState.rows)) return;
  motionRows(document.getElementById('cb-list'), '.cb-row', el => el.dataset.id, () => {
    cbState.rows = combatSortLive(cbState.rows);
    cbSave();
    cbRender();
  });
}
