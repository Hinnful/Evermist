'use strict';
// seatAlignment.js — Settings' "Your seat at the TV": four icons, a TV with the DM's chair on one side. The chair
// is the laptop map's turn (mapTurn.js's setSeatTurn); the TV never changes. DM window only.

// The seat's turn, and its icon: the TV with the chair on that side.
const SEAT_PICKS = [
  { turn: 0, title: 'Below the TV', icon: 'seatBelow' },
  { turn: 180, title: 'Above the TV', icon: 'seatAbove' },
  { turn: 270, title: 'Left of the TV', icon: 'seatLeft' },
  { turn: 90, title: 'Right of the TV', icon: 'seatRight' },
];

function refreshSeatAlignment() {
  document.querySelectorAll('#cp-seat-row [data-seat]').forEach(b => b.classList.toggle('active', +b.dataset.seat === seatTurn));
}

function initSeatAlignment() {
  const host = document.getElementById('cp-sec-seat-align');
  if (!host) return;
  host.innerHTML = '<span class="ui-sub dk-sub"></span>' + uiWellHtml(SEAT_PICKS.map(p => ({ cls: 'cp-iconbtn', title: t(p.title),
    icon: p.icon, attrs: { 'data-seat': p.turn } })), { cls: 'cp-iconrow cp-seg', attrs: { id: 'cp-seat-row' } });
  host.firstChild.textContent = t('Your seat at the TV');
  host.querySelectorAll('[data-seat]').forEach(b => b.addEventListener('click', () => setSeatTurn(+b.dataset.seat)));
  refreshSeatAlignment();
}
