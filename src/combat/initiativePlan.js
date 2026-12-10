'use strict';

// initiativePlan.js — pure kernel for the turn order on the TV: the open fight's rows as the slots the
// players read, and the chain each TV edge shows them in. No DOM. Unit-tested.

function _inpPlan() {
  return typeof combatIsDefeated === 'function' ? { combatIsDefeated } : require('./combatPlan.js');
}

// The fight table's own order. Every ally shows by its committed name, and not until it has one; an enemy shows
// once it has an initiative and until it is defeated, and enemies back to back are one nameless slot with a count.
// Slot numbers count slots. `typing` is the row whose Name field is being edited, with the name it had on focus:
// a name reaches the TV on blur or Enter, never a keystroke at a time.
function initiativeSlots(rows, typing) {
  const cp = _inpPlan(), out = [];
  for (const r of rows || []) {
    const ally = r.side === 'ally';
    if (!ally && (Number.isNaN(parseInt(r.init, 10)) || cp.combatIsDefeated(r))) continue;
    const name = ally && String((typing && typing.id === r.id ? typing.name : r.name) || '').trim();
    if (ally && !name) continue;
    const last = out[out.length - 1];
    if (!ally && last && last.count) last.count++;
    else out.push(ally ? { name } : { count: 1 });
  }
  return out.map((s, i) => Object.assign({ n: i + 1 }, s));
}

// The chain on the TV, in a reference TV 1080 units high: a copy at every edge but the DM's own, each laid along its
// edge as the player sitting there reads it. Lines wrap at 2/3 of a long edge and 3/4 of a short one, never smaller
// type; the first line stands farthest from the edge. A diamond stands between names and ends a wrapped line.
const INITIATIVE_LINE = 50, INITIATIVE_FOOT = 52, INITIATIVE_SEP = 41;
const INITIATIVE_SEAT_EDGE = { 0: 'b', 180: 't', 270: 'l', 90: 'r' };

function initiativeEdges(seat) {
  const dm = INITIATIVE_SEAT_EDGE[seat] || 'b';
  return ['b', 't', 'l', 'r'].filter(e => e !== dm);
}

// One copy along an edge `len` long: its lines, each item's x along the edge and its chain position s (0 the first
// turn, 1 past the last), and d, a line's distance from the edge.
function _inpChainLines(slots, len, maxW, measure) {
  const rows = [[]];
  let w = 0;
  for (const sl of slots) {
    const nw = measure(sl) + INITIATIVE_SEP;
    if (w + nw > maxW && rows[rows.length - 1].length) { rows.push([]); w = 0; }
    rows[rows.length - 1].push(sl);
    w += nw;
  }
  return rows.map((row, li) => {
    const ws = row.map(measure), more = li < rows.length - 1;
    const tot = ws.reduce((a, b) => a + b, 0) + INITIATIVE_SEP * (row.length - 1 + (more ? 1 : 0));
    const x0 = len / 2 - tot / 2, sOf = x => (li + (x - x0) / Math.max(1, tot)) / rows.length, items = [];
    let x = x0;
    row.forEach((slot, i) => {
      items.push({ slot, x, w: ws[i], s: sOf(x) });
      x += ws[i];
      if (i < row.length - 1 || more) { items.push({ sep: true, x: x + INITIATIVE_SEP / 2, s: sOf(x) }); x += INITIATIVE_SEP; }
    });
    return { d: INITIATIVE_FOOT + (rows.length - 1 - li) * INITIATIVE_LINE, li, n: rows.length, x0, x1: x0 + tot, items };
  });
}

// Every copy for a TV `W` by `H` reference units, `measure(slot)` a name's width. `box` is the copy's words on the
// TV, [left, top, right, bottom].
function initiativeChain(slots, seat, W, H, measure) {
  if (!slots || !slots.length) return [];
  return initiativeEdges(seat).map(edge => {
    const along = edge === 'b' || edge === 't', len = along ? W : H, other = along ? H : W;
    const lines = _inpChainLines(slots, len, len * (len >= other ? 2 / 3 : 3 / 4), measure);
    const a0 = Math.min(...lines.map(l => l.x0)), a1 = Math.max(...lines.map(l => l.x1)), d = lines[0].d + INITIATIVE_LINE / 2;
    const box = { b: [a0, H - d, a1, H], t: [W - a1, 0, W - a0, d], l: [0, a0, d, a1], r: [W - d, H - a1, W, H - a0] }[edge];
    return { edge, len, lines, box };
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { initiativeSlots, initiativeEdges, initiativeChain };
}
