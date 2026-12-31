'use strict';
// turnsOnTv.js — the fight's turn order on the players' screen: what initiativeTv.js sends, laid out by initiativePlan.js and drawn by
// the library (kit/tv/turns.js) in the look of the fog under it.

// The look this page's own map wears: the shell of two maps asks each half for its own (stage.js).
function turnsLook() { return fogThemePending || fogTheme; }
const _turnsOfPage = () => { const look = turnsLook(); return { A: look, B: look, share: null }; };

// The slots from the DM and the DM's seat, or null slots to take the order down.
function turnsShow(slots, seat, looks) {
  kit.tv.turns('initiative-tv', Array.isArray(slots) ? { slots, looks: looks || _turnsOfPage, chain: (w, h, measure) => initiativeChain(slots, seat || 0, w, h, measure) } : null);
}
