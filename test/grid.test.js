const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { normalizeGridMode } = require('../src/render/grid.js');

describe('normalizeGridMode', () => {
  it('turns a flat-top hex grid into a pointy-top one', () => {
    assert.equal(normalizeGridMode('hex-flat', 'square'), 'hex-pointy');
  });


  it('keeps the current mode when the saved one is missing or unknown', () => {
    assert.equal(normalizeGridMode(undefined, 'hex-pointy'), 'hex-pointy');
    assert.equal(normalizeGridMode(null, 'square'), 'square');
    assert.equal(normalizeGridMode('triangle', 'square'), 'square');
  });
});

const { normalizeGridLineStyle } = require('../src/render/grid.js');

describe('normalizeGridLineStyle', () => {
  it('reads a scene saved before line styles as solid', () => {
    assert.equal(normalizeGridLineStyle(undefined), 'solid');
    assert.equal(normalizeGridLineStyle('wavy'), 'solid');
  });

});
