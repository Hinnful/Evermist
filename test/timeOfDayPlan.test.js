'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/render/timeOfDayPlan.js');


describe('timeOfDayNormalize', () => {
  it('keeps the four ids and turns anything else into none', () => {
    assert.deepEqual(T.TIME_OF_DAY_IDS, ['none', 'day', 'dusk', 'night']);
    for (const id of T.TIME_OF_DAY_IDS) assert.equal(T.timeOfDayNormalize(id), id);
    for (const bad of [undefined, null, '', 'noon', 'NIGHT', 3, {}, ['day']]) assert.equal(T.timeOfDayNormalize(bad), 'none');
  });
});

describe('the scene field', () => {
  it('loads a scene without the field as None', () => {
    assert.equal(T.timeOfDayNormalize({}.timeOfDay), 'none');
  });
  it('writes no field for None, and drops one set back to None', () => {
    const rec = { id: 's' };
    T.timeOfDayWrite(rec, 'none');
    assert.equal('timeOfDay' in rec, false);
    T.timeOfDayWrite(rec, 'night');
    assert.equal(rec.timeOfDay, 'night');
    T.timeOfDayWrite(rec, 'none');
    assert.equal('timeOfDay' in rec, false);
  });
  it('keeps an id a newer release wrote until the DM picks another', () => {
    const rec = { timeOfDay: 'eclipse' };
    T.timeOfDayWrite(rec, 'none');
    assert.equal(rec.timeOfDay, 'eclipse');
    T.timeOfDayWrite(rec, 'dusk');
    assert.equal(rec.timeOfDay, 'dusk');
  });
});

