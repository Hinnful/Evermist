'use strict';
// pillFit.js — the outline of a pill too narrow for its place (.ui-pill.wrap, uiPillHtml): its segments wrap onto rows, and
// the pill reads as one shape only while each outer corner is rounded and near-equal rows end flush.

// A wrapped pill's outline, from its segments' boxes in DOM order ({ top, right }, CSS px from the pill's corner):
// null on one line; else per segment the corners that round ('tl', 'tr', 'br', 'bl') and the px its width grows by.
// A row's end rounds on top past the row above (or first), below past the row under (or last); two rows whose ends
// stand closer than the radius end flush, the shorter one's last segment grown.
const UI_PILL_R = 10;
function uiPillOutline(segs) {
  const rows = [];
  segs.forEach((s, i) => {
    let row = rows.find(r => Math.abs(r.top - s.top) < 1);
    if (!row) rows.push(row = { top: s.top, ks: [] });
    row.ks.push(i);
  });
  if (rows.length < 2) return null;
  const out = segs.map(() => ({ corners: [], grow: 0 }));
  const end = r => r.ks[r.ks.length - 1], right = rows.map(r => segs[end(r)].right);
  for (let moved = true; moved;) {
    moved = false;
    for (let i = 0; i + 1 < rows.length; i++) {
      const d = right[i] - right[i + 1], j = d > 0 ? i + 1 : i;
      if (Math.abs(d) <= 0.01 || Math.abs(d) >= UI_PILL_R) continue;
      out[end(rows[j])].grow += Math.abs(d);
      right[j] += Math.abs(d);
      moved = true;
    }
  }
  const last = rows.length - 1;
  rows.forEach((r, i) => {
    if (i === 0) out[r.ks[0]].corners.push('tl');
    if (i === last) out[r.ks[0]].corners.push('bl');
    if (i === 0 || right[i] > right[i - 1] + 0.5) out[end(r)].corners.push('tr');
    if (i === last || right[i] > right[i + 1] + 0.5) out[end(r)].corners.push('br');
  });
  return out;
}

// Every .ui-pill.wrap under `root` measured and given its outline; run after a render and on a resize. All pills are
// cleared before any is read, and all read before any is written, so the pass lays out once.
function uiPillFit(root) {
  const pills = [...root.querySelectorAll('.ui-pill.wrap')], kids = p => [...p.children];
  for (const p of pills) {
    p.classList.remove('rows');
    for (const k of kids(p)) { k.classList.remove('c-tl', 'c-tr', 'c-br', 'c-bl'); k.style.removeProperty('min-width'); }
  }
  const plans = pills.map(p => {
    const box = p.getBoundingClientRect(), z = p.offsetWidth ? box.width / p.offsetWidth : 1;
    const segs = kids(p).map(k => { const r = k.getBoundingClientRect(); return { top: (r.top - box.top) / z, right: (r.right - box.left) / z, w: r.width / z }; });
    return { p, segs, plan: uiPillOutline(segs) };
  });
  for (const { p, segs, plan } of plans) {
    if (!plan) continue;
    p.classList.add('rows');
    kids(p).forEach((k, i) => {
      k.classList.add(...plan[i].corners.map(c => 'c-' + c));
      if (plan[i].grow) k.style.minWidth = (segs[i].w + plan[i].grow) + 'px';
    });
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { uiPillOutline };
