'use strict';
// notesTreePlan.js — the Notes window's tree, as pure rules: the campaign, its groups nested by outline, their
// maps and rooms, the roads, factions and lore; the rows an open set shows; a node's
// path for the breadcrumbs; and which middle crumbs fold into "…". No DOM.
//
// A node is { key, kind, name, id, scene?, sec?, okey?, list?, children }. Keys: campaign, place:<name>, map:<id>,
// room:<scene>:<id>, road:<uid>, entry:<id>, sec:<roads|an entry kind>, and a Notes group
// ng:<list>:<gid>. `okey` is the node's item in evermist.notesOrder, `list` the key of the list its children are.

function _ntGeo(name) {
  return typeof globalThis[name] === 'function' ? globalThis[name] : require('../world/worldMapPlan.js')[name];
}

function _ntOrder() {
  return typeof notesOrderApply === 'function' ? { notesOrderApply, notesOrderList } : require('./notesOrderPlan.js');
}

function _ntEntries() {
  return typeof neChildren === 'function' ? { neChildren, NE_KINDS } : require('./notesEntriesPlan.js');
}

// A group sits inside the smallest other group whose outline holds every corner of its own.
function notesGroupParents(groups) {
  const pointIn = _ntGeo('wmPointInPoly'), areaOf = _ntGeo('wmPolyArea');
  const sized = groups.map(g => ({ name: g.name, outline: g.outline || [], area: g.outline && g.outline.length > 2 ? areaOf(g.outline) : 0 }));
  const parent = {};
  for (const g of sized) {
    if (g.outline.length < 3) continue;
    let best = null;
    for (const o of sized) {
      if (o === g || o.outline.length < 3 || o.area <= g.area) continue;
      if (!g.outline.every(v => pointIn(v, o.outline))) continue;
      if (!best || o.area < best.area) best = o;
    }
    if (best) parent[g.name] = best.name;
  }
  return parent;
}

function _node(key, kind, name, id, extra) { return { key, kind, name, id, children: [], ...extra }; }

function _entryNodes(entries, kind, parent) {
  return _ntEntries().neChildren(entries, parent).map(e => {
    const n = _node('entry:' + e.id, kind, e.name, e.id);
    n.children = _entryNodes(entries, kind, e.id);
    return n;
  });
}

// `scenes` in library order, `groups` ({ name, uid, outline }) in group order, `rooms` by scene id, `roomLabel(n)` the
// name of an unnamed room by its place in the list (nothing is stored for that name), and `order` the stored
// evermist.notesOrder, applied to a copy after the unnamed rooms take their labels.
function notesTreeBuild(src) {
  const roomLabel = src.roomLabel;
  const root = _node('campaign', 'campaign', 'Campaign', null, { list: 'campaign' });
  const parents = notesGroupParents(src.groups || []);
  const placeNodes = {};
  for (const g of src.groups || []) placeNodes[g.name] = _node('place:' + g.name, 'place', g.name, g.name, { okey: g.uid || null, list: g.uid ? 'place:' + g.uid : null });
  const mapNode = s => {
    const n = _node('map:' + s.id, 'map', s.name, s.id, { okey: s.id, list: 'map:' + s.id });
    n.children = ((src.rooms || {})[s.id] || []).map((r, i) => _node('room:' + s.id + ':' + r.id, 'room', r.name || roomLabel(i + 1), r.id,
      { scene: s.id, unnamed: !r.name, okey: r.uid ? s.id + ':' + r.uid : null }));
    return n;
  };
  for (const g of src.groups || []) {
    const n = placeNodes[g.name], up = parents[g.name] && placeNodes[parents[g.name]];
    (up || root).children.push(n);
  }
  // Maps after the groups inside a group, and after every group at the top, until the DM orders them.
  for (const s of src.scenes || []) {
    const holder = s.group && placeNodes[s.group];
    (holder || root).children.push(mapNode(s));
  }
  if ((src.roads || []).length) {
    const sec = _node('sec:roads', 'section', 'Roads', null, { sec: 'roads', list: 'roads' });
    sec.children = src.roads.map(r => _node('road:' + r.uid, 'road', r.name, r.uid, { okey: r.uid }));
    root.children.push(sec);
  }
  for (const k of _ntEntries().NE_KINDS) {
    const sec = _node('sec:' + k.id, 'section', k.section, null, { sec: k.id });
    sec.children = _entryNodes(src.entries || [], k.id, k.id);
    root.children.push(sec);
  }
  if (src.order) _ntSorted(root, src.order);
  return root;
}

// Every list the key holds put in order: the Campaign's maps and groups, each map's rooms and the roads.
// Rooms and roads take Notes groups; the Campaign's lists do not, since their groups are the outlines.
function _ntSorted(n, order) {
  const O = _ntOrder(), flat = n.kind === 'campaign' || n.kind === 'place';
  // The sections stay last, where the tree puts them.
  const secs = n.children.filter(c => c.kind === 'section'), rest = n.children.filter(c => c.kind !== 'section');
  if (n.list) {
    n.children = O.notesOrderApply(O.notesOrderList(order, n.list), rest, flat)
      .map(x => (x.gid ? _node('ng:' + n.list + ':' + x.gid, 'ngroup', x.name, x.gid, { list: n.list, children: x.kids }) : x)).concat(secs);
  }
  if (n.kind === 'campaign' || n.kind === 'place') for (const c of n.children) _ntSorted(c, order);
}

function notesTreeFind(root, key) {
  if (root.key === key) return root;
  for (const c of root.children) { const f = notesTreeFind(c, key); if (f) return f; }
  return null;
}

// Root to node, both included; empty when the key is not in the tree.
function notesTreePath(root, key) {
  if (root.key === key) return [root];
  for (const c of root.children) { const p = notesTreePath(c, key); if (p.length) return [root, ...p]; }
  return [];
}

// The rows shown: the campaign, then each node with its kids when it is open. A section is always open and
// takes no step of indent. With a search (`query`), only the rows whose name holds it stay, with every group, map and
// section above them opened whatever was folded; a section title and the campaign match nothing themselves.
function notesTreeRows(root, open, query) {
  const q = typeof query === 'string' ? query.trim().toLocaleLowerCase() : '';
  const keep = q ? new Set() : null;
  if (keep) {
    const mark = n => {
      let hit = n.kind !== 'section' && n.key !== 'campaign' && String(n.name || '').toLocaleLowerCase().includes(q);
      for (const c of n.children) if (mark(c)) hit = true;
      if (hit) keep.add(n);
      return hit;
    };
    mark(root);
  }
  const rows = [];
  const walk = (n, depth) => {
    if (keep && !keep.has(n)) return;
    const isSec = n.kind === 'section', kids = keep ? n.children.filter(c => keep.has(c)) : n.children;
    const shown = !!keep || isSec || n.key === 'campaign' || open.has(n.key);
    rows.push({ node: n, depth, hasKids: kids.length > 0, open: shown && kids.length > 0 });
    if (shown) for (const c of kids) walk(c, n.key === 'campaign' || isSec ? 1 : depth + 1);
  };
  walk(root, 0);
  return rows;
}

// Every key a row can fold: what Expand all opens.
function notesTreeFoldable(root) {
  const out = [];
  const walk = n => {
    if (n.kind !== 'section' && n.key !== 'campaign' && n.children.length) out.push(n.key);
    for (const c of n.children) walk(c);
  };
  walk(root);
  return out;
}

// `widths` are the crumbs' own widths, `sep` one separator's and `ell` the "…" crumb's. Answers how many middle
// crumbs, from the second on, fold away so the rest fit `avail`; at most all of them.
function notesCrumbFold(widths, avail, sep, ell) {
  const n = widths.length;
  const total = hidden => {
    const shown = widths.filter((_, i) => i === 0 || i >= 1 + hidden || i === n - 1);
    return shown.reduce((a, b) => a + b, 0) + (hidden ? ell : 0) + sep * (shown.length - 1 + (hidden ? 1 : 0));
  };
  for (let k = 0; k <= Math.max(0, n - 2); k++) if (total(k) <= avail) return k;
  return Math.max(0, n - 2);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { notesGroupParents, notesTreeBuild, notesTreeFind, notesTreePath, notesTreeRows, notesTreeFoldable, notesCrumbFold };
}
