'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const F = require('../src/search/searchPlan.js');

const e = (kind, name, text, id) => ({ key: kind + ':' + (id || name), kind, name, text: text || '' });

describe('spSearch', () => {
  it('shows a result once however often it is listed', () => {
    const f = F.spSearch('inn', [e('map', 'Inn', '', 'a'), e('map', 'Inn', '', 'a')]);
    assert.equal(f.groups.flatMap(g => g.rows).length, 1);
  });
});

describe('the recent list', () => {
  it('lists only what still exists, in order', () => {
    const rows = F.spRecentRows(['map:1', 'map:gone', 'room:2'], [e('room', 'R', '', '2'), e('map', 'M', '', '1')]);
    assert.deepEqual(rows.map(r => r.key), ['map:1', 'room:2']);
  });
});

describe('a note with mentions', () => {
  const note = 'A letter from @[Lady Wachter](monster:m3kq9z1a) is hidden in the desk.';
  it('reads as plain words: the shown name is found, the markup is not', () => {
    const e = { key: 'map:1', kind: 'map', name: 'Mansion', text: note };
    assert.equal(F.spRank(e, 'lady wachter'), F.SP_NOTE);
    assert.equal(F.spRank(e, 'monster:m3kq9z1a'), -1);
    assert.equal(F.spRank(e, '](monster'), -1);
  });
});
