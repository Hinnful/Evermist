'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { uiPillOutline } = require('../src/ui/components.js');

// Segments as [top, right] in CSS px; the plan read back as each segment's corners and growth.
const plan = segs => {
  const p = uiPillOutline(segs.map(([top, right]) => ({ top, right })));
  return p && p.map(x => x.corners.join(' ') + (x.grow ? ' +' + Math.round(x.grow * 100) / 100 : ''));
};

describe('a wrapped pill\'s outline', () => {
  it('leaves a pill on one line alone', () => {
    assert.equal(plan([[0, 40], [0, 70], [0.4, 110]]), null);
  });
  it('rounds the first row\'s left and right on top, a shorter last row\'s left and right below', () => {
    assert.deepEqual(plan([[0, 40], [0, 90], [20, 50]]), ['tl', 'tr br', 'bl br']);
  });
  it('rounds a longer lower row\'s end on top and keeps the upper row\'s inner corner square', () => {
    assert.deepEqual(plan([[0, 40], [20, 30], [20, 120]]), ['tl tr', 'bl', 'tr br']);
  });
  it('ends rows closer than the radius flush, from fractional edges', () => {
    assert.deepEqual(plan([[0, 40], [0, 95.5], [20, 30], [20, 90.25]]), ['tl', 'tr', 'bl', 'br +5.25']);
    assert.deepEqual(plan([[0, 88], [20, 94]]), ['tl tr +6', 'bl br']);
  });
  it('rounds two rows of one width on their outer ends only', () => {
    assert.deepEqual(plan([[0, 60], [20, 60]]), ['tl tr', 'bl br']);
  });
  it('rounds a middle row that sticks out on both sides of it, and a short one not at all', () => {
    assert.deepEqual(plan([[0, 50], [20, 100], [40, 60]]), ['tl tr', 'tr br', 'bl br']);
    assert.deepEqual(plan([[0, 100], [20, 50], [40, 100]]), ['tl tr br', '', 'bl tr br']);
  });
});
