'use strict';
// pillFit.js — `kit.pill`, one thing said by several parts joined together, and `kit.pills`, several of them as one; and the outline of
// a pill too narrow for its place: its parts wrap onto rows, and it reads as one shape only while each outer corner is rounded and
// near-equal rows end flush.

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

// A part of a pill, as uiThingHtml takes it.
function _pillThing(p) {
  const words = x => '<span>' + _uiEsc(x) + '</span>';
  if (p.marks) return { kind: p.kind, cls: 'pf', inner: p.marks.map((m, i) => (i ? '<span class="lo">' + _uiEsc(m) + '</span>' : words(m))).join(uiIcon('slash', 12)) };
  return { kind: p.kind, icon: p.icon && uiIcon(p.icon, 12), inner: p.label === undefined ? undefined : (p.times ? '<span class="mt">' + _uiEsc(p.times) + '×</span>' : '') + words(p.label), attrs: { style: p.tone && '--c:' + p.tone } };
}

if (typeof document !== 'undefined') Object.assign(kit, {
  // parts: [{ label, icon, kind: 'mute' | 'lift' | 'dmg' | 'recharge' | 'warn', tone: its colour, times: how many of it, said before its words;
  // marks: words in place of the label with a slash between, all after the first lighter }]. `dashed`: what it stands for could not be read.
  pill: o => _kn(uiPillHtml(o.parts.map(_pillThing), { wrap: !o.dashed, fb: !!o.dashed, title: o.title })),
  // Pills in one frame: `or` the word between two of them, `times` how many of the whole, `swap` what it can be traded for.
  pills: (list, o = {}) => _kn(uiPillsHtml(list.map(_kh).join(o.or ? '<span class="or">' + _uiEsc(o.or) + '</span>' : ''),
    { frame: true, n: o.times, swap: o.swap && uiIcon('swap', 12) + _uiEsc(o.swap), attrs: { title: o.title } })),
});

if (typeof module !== 'undefined' && module.exports) module.exports = { uiPillOutline };
