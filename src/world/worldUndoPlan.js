'use strict';
// worldUndoPlan.js — the pure rules of a Campaign undo step. A state is { places: { uid: { name, shape, notes, rec } },
// roads: { uid: { name, geo, notes, rec } }, scenes: { id: { pos, group } }, party }, with `shape` and `geo` as
// comparable strings. A step is two sides holding only what one action changed, part by part.

const WU_PARTS = { places: ['name', 'shape'], roads: ['name', 'geo'], scenes: ['pos', 'group'] };

const _wuOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const _wuGet = (o, k) => (o && _wuOwn(o, k) ? o[k] : null);
const _wuSame = (f, p, q) => (f === 'pos' ? JSON.stringify(p.pos) === JSON.stringify(q.pos) : p[f] === q[f]);

function wuEmpty() { return { places: {}, roads: {}, scenes: {} }; }

// ⚠ A MAP THAT CAME OR WENT IS NOT THE CAMPAIGN'S: the library's own delete and Restore carry it, so only a map on
// both sides counts. A place or road that came or went is kept whole, its notes with it.
function wuDiff(before, after) {
  const a = wuEmpty(), b = wuEmpty();
  let any = false;
  for (const kind of ['places', 'roads', 'scenes']) {
    const x = before[kind] || {}, y = after[kind] || {};
    for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) {
      const p = _wuGet(x, k), q = _wuGet(y, k);
      if (!p && !q) continue;
      if (!p || !q) {
        if (kind === 'scenes') continue;
        a[kind][k] = p && { ...p, parts: ['all'] };
        b[kind][k] = q && { ...q, parts: ['all'] };
        any = true;
        continue;
      }
      const parts = WU_PARTS[kind].filter(f => !_wuSame(f, p, q));
      if (!parts.length) continue;
      a[kind][k] = { ...p, parts };
      b[kind][k] = { ...q, parts };
      any = true;
    }
  }
  if (before.party !== after.party) { a.party = before.party; b.party = after.party; any = true; }
  return any ? { a, b } : null;
}

function wuIsEmpty(side) {
  return !side || (side.party === undefined && ['places', 'roads', 'scenes'].every(k => !Object.keys(side[k]).length));
}

// Whether anything one side of a step names stands otherwise now: Claude's undo is refused then, or it would take
// the DM's later edit with it. A place or road the step made or brought back counts its notes too.
function wuChanged(side, now) {
  for (const kind of ['places', 'roads', 'scenes']) {
    for (const k of Object.keys(side[kind])) {
      const e = side[kind][k], n = _wuGet(now[kind], k);
      if (!e || !n) { if (e || n) return true; continue; }
      const parts = e.parts.includes('all') ? WU_PARTS[kind].concat('notes') : e.parts;
      if (parts.some(f => !_wuSame(f, e, n))) return true;
    }
  }
  return side.party !== undefined && side.party !== now.party;
}

// What to do to the state `now` to bring back the parts side `t` holds. A rename is a rename, from the name the
// place wears now: its notes, maps and links follow it, and nothing is cleared by name.
function wuPlan(t, now) {
  const out = { placesGone: [], renames: [], placesBack: [], shapes: [], roadsGone: [], roadsBack: [], roadNames: [], roadGeos: [], scenes: [] };
  const want = (e, f) => e.parts.includes('all') || e.parts.includes(f);
  for (const uid of Object.keys(t.places)) {
    const e = t.places[uid], n = _wuGet(now.places, uid);
    if (!e) { if (n) out.placesGone.push({ uid, name: n.name }); continue; }
    if (!n) { out.placesBack.push({ uid, name: e.name, rec: e.rec, notes: e.notes || '' }); continue; }
    if (want(e, 'name') && e.name !== n.name) out.renames.push({ uid, from: n.name, to: e.name });
    if (want(e, 'shape') && e.shape !== n.shape) out.shapes.push({ uid, rec: e.rec });
  }
  for (const uid of Object.keys(t.roads)) {
    const e = t.roads[uid], n = _wuGet(now.roads, uid);
    if (!e) { if (n) out.roadsGone.push(uid); continue; }
    if (!n) { out.roadsBack.push({ uid, rec: e.rec, notes: e.notes || '' }); continue; }
    if (want(e, 'name') && e.name !== n.name) out.roadNames.push({ uid, name: e.name });
    if (want(e, 'geo') && e.geo !== n.geo) out.roadGeos.push({ uid, rec: e.rec });
  }
  for (const id of Object.keys(t.scenes)) {
    const e = t.scenes[id], n = _wuGet(now.scenes, id);
    if (!n) continue;
    const patch = {};
    if (want(e, 'pos') && e.pos && !_wuSame('pos', e, n)) patch.worldPos = e.pos;
    if (want(e, 'group') && e.group !== n.group) patch.group = e.group;
    if (Object.keys(patch).length) out.scenes.push({ id, patch });
  }
  if (t.party !== undefined && t.party !== now.party) out.party = t.party;
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { wuEmpty, wuDiff, wuIsEmpty, wuChanged, wuPlan };
}
