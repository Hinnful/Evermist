'use strict';
// initiativeTv.js — the fight table's Start fight / End fight: while a fight is started, its slots (initiativePlan.js)
// go to the TV, and player/turnsOnTv.js draws them there. The started fight stays on the TV while the DM opens
// others; starting another replaces it. Not started at every start and never saved, so a fight being prepared never
// reaches the TV by itself. Only the DM ends it.

const ITV_POLL_MS = 250;
let _itvFight = null;  // the started fight's id
let _itvSent = null;   // the slot list last sent, as JSON
let _itvTimer = 0;
let _itvTyping = null;  // { id, name }: the row whose Name field has the focus, and its name on focus

// The caret came into a row's Name field.
function initiativeTvTyping(r) { _itvTyping = { id: r.id, name: r.name }; }

// «Start fight» in solid blue at rest, «End fight» in the blue tint while on. It speaks for the open fight, so it reads Start on a
// fight that is open while another one is on the TV.
function initiativeTvPress() {
  const on = initiativeTvOn();
  return kit.press({ name: 'cb-tv', kind: on ? undefined : 'primary', on, held: on, icon: on ? 'stop' : 'play', label: t(on ? 'End fight' : 'Start fight'), act: 'tv',
    title: t(on ? 'End fight: take the turn order off the TV'
      : 'Start fight: show the turn order on the TV. Players and monsters with an initiative roll appear there. Dead monsters leave it.') });
}

// Whether the open fight is the one on the TV.
function initiativeTvOn() { return _itvFight !== null && _itvFight === cbState.openId; }
function initiativeTvFight() { return _itvFight; }

// The table has many writers (typing, drag, sort, a fight picked, a backup merged), so the slots are
// read on a clock while the fight is started and sent only when they change.
function initiativeTvSet(on) {
  _itvFight = on ? cbState.openId : null;
  cbFightsTitle();   // the button, and «On TV» in the fight column
  clearInterval(_itvTimer);
  _itvTimer = _itvFight ? setInterval(_itvTick, ITV_POLL_MS) : 0;
  initiativeTvResend();
}

function _itvTick() {
  const f = _itvFight && cbState.fights.find(x => x.id === _itvFight);
  // A started fight that was deleted takes its turn order with it.
  if (_itvFight && !f) { initiativeTvSet(false); return; }
  // The Player and the two-map shell carry no translations, so the monster word travels in the slot.
  const word = t('Monster');
  const at = f && f.id === cbState.openId && _cbTable.typing(), typing = at && at.cell === 'name' && _itvTyping && _itvTyping.id === +at.key ? _itvTyping : null;
  const slots = f ? initiativeSlots(combatFightRows(cbState, f), typing).map(s => s.name == null ? Object.assign({ word }, s) : s) : null;
  // The DM's seat travels with the slots, so the TV keeps the DM's own edge clear (mapTurn.js).
  const key = JSON.stringify([slots, seatTurn]);
  if (key === _itvSent) return;
  _itvSent = key;
  sendToTv({ type: 'initiative', slots, seat: seatTurn });   // an overlay: once across both halves in two-map mode
}

// A Player or shell that opened or reloaded holds nothing yet.
tvOverlay('initiative', initiativeTvResend);
function initiativeTvResend() {
  if (isPlayer || isPane) return;
  _itvSent = null;
  _itvTick();
}
