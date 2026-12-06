'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { mergeGroupOrder, buildGroupSections } =
  require('../src/scenes/sceneGroups.js');

// ── sanitizeGroupName ────────────────────────────────────────────────────────

// ── uniqueGroupName ──────────────────────────────────────────────────────────

// ── mergeGroupOrder ──────────────────────────────────────────────────────────

test('mergeGroupOrder keeps the stored order and appends unseen names', () => {
  // The restore path is the case: a zip brings in a group the stored order never saw.
  const out = mergeGroupOrder(['Watcherhouse', 'Greyhollow'], ['Greyhollow', 'Ashfall Mine']);
  assert.deepStrictEqual(out, ['Watcherhouse', 'Greyhollow', 'Ashfall Mine']);
});

test('mergeGroupOrder keeps a stored group that holds nothing', () => {
  // An empty group is a heading the DM made before dragging anything into it.
  assert.deepStrictEqual(mergeGroupOrder(['Empty'], []), ['Empty']);
});

test('mergeGroupOrder drops blanks and duplicates', () => {
  assert.deepStrictEqual(mergeGroupOrder(['A', '  ', 'A', ''], ['A']), ['A']);
});

// ── buildGroupSections ───────────────────────────────────────────────────────

const S = (name, group) => ({ id: name, name, group });

test('buildGroupSections matches a group name that needs sanitising', () => {
  // A name written with stray whitespace must land under the same heading as the clean one.
  const secs = buildGroupSections([S('a', ' House '), S('b', 'House')], ['House']);
  assert.deepStrictEqual(secs[0].scenes.map(s => s.id), ['a', 'b']);
});

// ── The library order kernel (Music, Sounds, Pictures) ───────────────────────

const lib = require('../src/scenes/sceneGroups.js');
const mk = (order, groups) => {
  const L = lib.libEmpty();
  L.order = order.slice();
  for (const [gk, name, members] of groups || []) { L.groups[gk] = { name, members: members.slice() }; L.groupOrder.push(gk); }
  return L;
};
const shape = L => ({ order: L.order, groups: L.groupOrder.map(g => [g, L.groups[g].name, L.groups[g].members]) });

test('libNormalize puts a new arrival at the top of Ungrouped and keeps each key once', () => {
  const L = lib.libNormalize(mk(['a', 'b', 'a'], [['g', 'G', ['c', 'b']]]), ['new1', 'a', 'b', 'c', 'new2']);
  assert.deepStrictEqual(shape(L), { order: ['new1', 'new2', 'a'], groups: [['g', 'G', ['c', 'b']]] });
});

test('libNormalize keeps a key that is not present, so a restore lands where it was', () => {
  const L = lib.libNormalize(mk(['gone', 'a'], [['g', 'G', ['away']]]), ['a']);
  assert.deepStrictEqual(shape(L), { order: ['gone', 'a'], groups: [['g', 'G', ['away']]] });
  assert.deepStrictEqual(lib.libSections(L, ['a', 'away']).map(s => [s.key, s.items]), [[null, ['a']], ['g', ['away']]]);
});

test('libNormalize lists a group missing from groupOrder and drops an order entry with no group', () => {
  const L = { order: [], groups: Object.assign(Object.create(null), { x: { name: 'X', members: ['k'] } }), groupOrder: ['nope'] };
  assert.deepStrictEqual(lib.libNormalize(L, ['k']).groupOrder, ['x']);
});

test('libMove to a group that does not exist changes nothing', () => {
  assert.deepStrictEqual(shape(lib.libMove(mk(['a'], []), ['a'], 'nope', null)), { order: ['a'], groups: [] });
});

test('libMoveTo counts the position among present keys only', () => {
  const L = mk(['a', 'gone', 'b', 'c'], []);
  assert.deepStrictEqual(lib.libMoveTo(L, ['c'], null, 1, ['a', 'b', 'c']).order, ['a', 'gone', 'c', 'b']);
  assert.deepStrictEqual(lib.libMoveTo(L, ['a'], null, 99, ['a', 'b', 'c']).order, ['gone', 'b', 'c', 'a']);
});

test('a blank group is drawn, outlives other moves, fills on its first item and is never stored empty', () => {
  let L = lib.libNewGroup(mk(['u', 'v'], [['a', 'A', ['x']]]), [], 'n', 'New group');
  assert.deepStrictEqual(lib.libSections(L, ['u', 'v', 'x']).map(s => [s.key, s.items, s.blank || false]),
    [[null, ['u', 'v'], false], ['n', [], true], ['a', ['x'], false]]);
  L = lib.libMove(L, ['v'], null, 'u');
  assert.ok(L.groups.n, 'another move keeps the blank group');
  assert.deepStrictEqual(shape(lib.libStored(L)), { order: ['v', 'u'], groups: [['a', 'A', ['x']]] });
  L = lib.libMove(L, ['u'], 'n', null);
  assert.strictEqual(L.groups.n.blank, undefined);
  assert.deepStrictEqual(shape(lib.libStored(L)), { order: ['v'], groups: [['n', 'New group', ['u']], ['a', 'A', ['x']]] });
  L = lib.libMove(L, ['u'], null, null);
  assert.strictEqual(L.groups.n, undefined, 'emptied again it goes, as any group does');
});

test('a blank group merged into keeps the items when stored', () => {
  const L = lib.libMergeGroups(lib.libNewGroup(mk([], [['a', 'A', ['x']]]), [], 'n', 'N'), 'a', 'n');
  assert.deepStrictEqual(shape(lib.libStored(L)), { order: [], groups: [['n', 'N', ['x']]] });
});

test('libGroupNamed finds a clash by the shown name, case ignored, never the group itself', () => {
  const L = mk([], [['builtin:Combat', undefined, ['x']], ['g', 'Ночь', ['y']]]);
  const nameOf = g => L.groups[g].name || ({ 'builtin:Combat': 'Бой' })[g];
  assert.strictEqual(lib.libGroupNamed(L, 'бой', nameOf), 'builtin:Combat');
  assert.strictEqual(lib.libGroupNamed(L, 'НОЧЬ', nameOf, 'g'), null);
});
