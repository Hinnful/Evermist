'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { uiMenuRows } = require('../src/kit/menu.js');

const SEP = { sep: true }, a = { label: 'Open' }, b = { label: 'Delete' };

describe('uiMenuRows', () => {
  it('draws one line between groups, none at an end or doubled', () => {
    assert.deepEqual(uiMenuRows([SEP, SEP, a, SEP, SEP, b, SEP, SEP]), [a, SEP, b]);
    assert.deepEqual(uiMenuRows([SEP]), []);
  });
  it('turns a greyed row that gives no reason into a heading, and keeps one that does', () => {
    const why = { label: 'Delete', off: true, hint: 'Open the map to delete' };
    assert.deepEqual(uiMenuRows([{ label: 'Create in', raw: true, off: true }, a, why]), [{ head: 'Create in', raw: true }, a, why]);
  });
});
