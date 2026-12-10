'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const O = require('../src/notes/notesOrderPlan.js');
const plain = v => JSON.parse(JSON.stringify(v));
const list = (order, groups, at) => ({ at: at || 1, order, groups: Object.assign(Object.create(null), groups || {}) });
const kids = keys => keys.map(k => ({ key: 'n:' + k, okey: k }));
const shown = out => out.map(x => (x.gid ? { [x.gid]: x.kids.map(k => k.okey) } : x.okey));

describe('cleanNotesOrder', () => {
  it('keeps lists, drops what is not one, and parses with a null prototype', () => {
    const v = O.notesOrderParse(JSON.stringify({ v: 1, lists: { 'map:s1': { at: 5, order: ['s1:a', 's1:a', 3, '#g1', '#nope'], groups: { '#g1': { name: ' Wing ', members: ['s1:b', 's1:a'] } } }, bad: 7 } }));
    assert.equal(Object.getPrototypeOf(v.lists), null);
    assert.deepEqual(plain(v.lists), { 'map:s1': { at: 5, order: ['s1:a', '#g1'], groups: { '#g1': { name: 'Wing', members: ['s1:b'] } } } });
  });
  it('refuses a group with no name or no member, and an item shaped like a group id', () => {
    const v = O.cleanNotesOrder({ lists: { roads: { order: ['#a', '#b', '#c'], groups: { '#a': { name: '', members: ['r1'] }, '#b': { name: 'B', members: [] }, '#c': { name: 'C', members: ['#x', 'r2'] } } } } });
    assert.deepEqual(plain(v.lists.roads), { at: 0, order: ['#c'], groups: { '#c': { name: 'C', members: ['r2'] } } });
  });
  it('puts a group the order forgot at its end', () => {
    const v = O.cleanNotesOrder({ lists: { roads: { order: ['r1'], groups: { '#g': { name: 'G', members: ['r2'] } } } } });
    assert.deepEqual(v.lists.roads.order, ['r1', '#g']);
  });
});

describe('notesOrderApply', () => {
  it('puts listed kids in order, groups as groups, newcomers at the end in built order', () => {
    const l = list(['c', '#g', 'a'], { '#g': { name: 'G', members: ['b', 'gone'] } });
    assert.deepEqual(shown(O.notesOrderApply(l, kids(['a', 'b', 'c', 'd', 'e']))), ['c', { '#g': ['b'] }, 'a', 'd', 'e']);
  });
  it('skips a missing item and never prunes it from the list', () => {
    const l = list(['x', 'a', 'b']);
    assert.deepEqual(shown(O.notesOrderApply(l, kids(['b', 'a']))), ['a', 'b']);
    assert.deepEqual(l.order, ['x', 'a', 'b']);
  });
  it('a restored item takes its old place and group back', () => {
    const l = list(['a', '#g'], { '#g': { name: 'G', members: ['b', 'c'] } });
    assert.deepEqual(shown(O.notesOrderApply(l, kids(['a', 'b']))), ['a', { '#g': ['b'] }]);
    assert.deepEqual(shown(O.notesOrderApply(l, kids(['c', 'a', 'b']))), ['a', { '#g': ['b', 'c'] }]);
  });
});

describe('the moves a drop makes', () => {
  it('fills the newcomers before a move so a drop between them lands there', () => {
    const l = O.notesOrderFill(list(['a']), ['a', 'b', 'c']);
    assert.deepEqual(O.notesOrderMove(l, 'a', null, 'c', 9).order, ['b', 'a', 'c']);
  });
  it('moves an item into and out of a group, and an emptied group goes', () => {
    let l = list(['a', '#g', 'c'], { '#g': { name: 'G', members: ['b'] } });
    l = O.notesOrderMove(l, 'a', '#g', null, 2);
    assert.deepEqual(plain(l), { at: 2, order: ['#g', 'c'], groups: { '#g': { name: 'G', members: ['b', 'a'] } } });
    l = O.notesOrderMove(O.notesOrderMove(l, 'a', null, null, 3), 'b', null, 'c', 4);
    assert.deepEqual(plain(l), { at: 4, order: ['b', 'c', 'a'], groups: {} });
  });
});

describe('notesOrderMerge', () => {
  it('takes each list from whichever side edited it later', () => {
    const mine = O.cleanNotesOrder({ lists: { monster: { at: 10, order: ['m2', 'm1'] }, 'map:s': { at: 1, order: ['s:a'] } } });
    const theirs = O.cleanNotesOrder({ lists: { monster: { at: 5, order: ['m1', 'm2'] }, 'map:s': { at: 7, order: ['s:b', 's:a'] }, roads: { at: 2, order: ['r'] } } });
    const m = O.notesOrderMerge(mine, theirs);
    assert.equal(m.changed, true);
    assert.deepEqual(m.value.lists.monster.order, ['m2', 'm1']);
    assert.deepEqual(m.value.lists['map:s'].order, ['s:b', 's:a']);
    assert.deepEqual(m.value.lists.roads.order, ['r']);
    assert.equal(O.notesOrderMerge(m.value, mine).changed, false);
  });
});

describe('notesOrderUndone', () => {
  it('an undo-written list wins the merge over the other side holding the later reorder', () => {
    const original = list(['a', 'b', 'c'], null, 100);
    const reordered = list(['c', 'a', 'b'], null, 200);
    const undone = O.notesOrderUndone(original, 300);
    assert.equal(original.at, 100);
    assert.deepEqual(undone.order, ['a', 'b', 'c']);
    const onB = O.cleanNotesOrder({ lists: { monster: reordered } });
    const fromA = O.cleanNotesOrder({ lists: { monster: undone } });
    const b = O.notesOrderMerge(onB, fromA);
    assert.equal(b.changed, true);
    assert.deepEqual(b.value.lists.monster.order, ['a', 'b', 'c']);
    const a = O.notesOrderMerge(fromA, onB);
    assert.equal(a.changed, false);
    assert.deepEqual(a.value.lists.monster.order, ['a', 'b', 'c']);
  });
  it('an undo back to no list writes an empty list that wins and shows the built order', () => {
    const undone = O.notesOrderUndone(null, 300);
    assert.deepEqual(plain(undone), { at: 300, order: [], groups: {} });
    const onB = O.cleanNotesOrder({ lists: { roads: list(['r2', 'r1'], null, 200) } });
    const m = O.notesOrderMerge(onB, O.cleanNotesOrder({ lists: { roads: undone } }));
    assert.equal(m.value.lists.roads.at, 300);
    assert.deepEqual(shown(O.notesOrderApply(m.value.lists.roads, kids(['r1', 'r2']))), ['r1', 'r2']);
  });
  it('keeps the groups and copies them', () => {
    const was = list(['#g', 'c'], { '#g': { name: 'G', members: ['a', 'b'] } }, 5);
    const u = O.notesOrderUndone(was, 9);
    u.groups['#g'].members.push('x');
    assert.deepEqual(was.groups['#g'].members, ['a', 'b']);
    assert.equal(u.at, 9);
  });
});

describe('notesOrderRemap', () => {
  it('moves scene ids and group uids to the library ones, rooms keeping their uid', () => {
    const v = O.cleanNotesOrder({ lists: { campaign: { at: 1, order: ['old', 'gOld', 'same'] }, 'map:old': { at: 1, order: ['old:r1'], groups: {} }, 'place:gOld': { at: 1, order: ['old'] } } });
    const r = O.notesOrderRemap(v, { old: 'new' }, { gOld: 'gNew' });
    assert.deepEqual(Object.keys(r.lists).sort(), ['campaign', 'map:new', 'place:gNew']);
    assert.deepEqual(r.lists.campaign.order, ['new', 'gNew', 'same']);
    assert.deepEqual(r.lists['map:new'].order, ['new:r1']);
  });
});

describe('campaign.json carries the order', () => {
  const { notesCampaignPayload } = require('../src/notes/notesPlan.js');
  it('writes the key when it holds a list, and nothing for an empty one', () => {
    const order = O.cleanNotesOrder({ lists: { roads: { at: 3, order: ['r1'] } } });
    const text = notesCampaignPayload({ places: {}, shapes: {}, roads: {}, roadNotes: {}, textAt: 0, order });
    assert.deepEqual(plain(O.cleanNotesOrder(JSON.parse(text).notesOrder)), plain(order));
    assert.equal(notesCampaignPayload({ places: {}, shapes: {}, roads: {}, roadNotes: {}, textAt: 0, order: O.notesOrderEmpty() }), null);
  });
});

describe('notesOrderRebuild', () => {
  let n = 0;
  const gid = () => '#n' + (++n);
  it('sets the order and keeps the groups the list has', () => {
    const old = list(['a', '#g', 'd'], { '#g': { name: 'G', members: ['b', 'c'] } });
    const l = O.notesOrderRebuild(old, ['d', 'c', 'a'], null, 9, gid);
    assert.deepEqual(plain(l), { at: 9, order: ['d', '#g', 'a'], groups: { '#g': { name: 'G', members: ['c', 'b'] } } });
  });
  it('replaces the groups when given, and keeps an item it does not name, missing ones included', () => {
    const old = list(['gone', 'a', 'b', 'c']);
    const l = O.notesOrderRebuild(old, ['c', 'b'], [{ name: ' Wing ', keys: ['b', 'a'] }], 3, gid);
    assert.equal(l.order[0], 'c');
    const g = l.order[1];
    assert.deepEqual(plain(l.groups[g]), { name: 'Wing', members: ['b', 'a'] });
    assert.deepEqual(l.order.slice(2), ['gone']);
  });
  it('keeps a named group\'s items in the order they are named, where the first of them stands', () => {
    const l = O.notesOrderRebuild(list(['a', 'b', 'c', 'd']), ['d'], [{ name: 'G', keys: ['c', 'b'] }], 4, gid);
    assert.deepEqual(l.order.length, 3);
    assert.equal(l.order[0], 'd');
    assert.deepEqual(l.groups[l.order[2]].members, ['c', 'b']);
    assert.equal(l.order[1], 'a');
  });
});
