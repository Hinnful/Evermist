'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { mcpOutlineArg, mcpSpotArg, mcpBackdropArgs, mcpFindRoad } = require('../src/mcp/mcpWorldPlan.js');

describe('mcpOutlineArg', () => {
  it('refuses fewer than 3 points, missing numbers and a non-list', () => {
    assert.match(mcpOutlineArg([{ x: 0, y: 0 }, { x: 5, y: 5 }]).error, /at least 3/);
    assert.match(mcpOutlineArg([{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 'a', y: 150 }]).error, /number x/);
    assert.match(mcpOutlineArg([{ x: 0, y: 0 }, { x: 200, y: 0 }, { y: 150 }]).error, /number x/);
    assert.match(mcpOutlineArg(undefined).error, /at least 3/);
  });
  it('refuses points on one line and a bow tie', () => {
    assert.match(mcpOutlineArg([{ x: 0, y: 0 }, { x: 100, y: 55 }, { x: 200, y: 110 }]).error, /one line/);
    assert.match(mcpOutlineArg([{ x: 0, y: 0 }, { x: 200, y: 150 }, { x: 200, y: 0 }, { x: 0, y: 100 }]).error, /crosses itself/);
  });
});

describe('mcpSpotArg', () => {
  it('needs both numbers', () => {
    assert.ok(mcpSpotArg({ x: 10 }).error);
    assert.ok(mcpSpotArg({ y: 10 }).error);
    assert.ok(mcpSpotArg({ x: 'a', y: 1 }).error);
  });
});

describe('mcpBackdropArgs', () => {
  it('turns percent into a fraction and keeps only what is given', () => {
    assert.deepEqual(mcpBackdropArgs({ scale: 150, opacity: 0.5, x: 10.2 }), { scale: 1.5, alpha: 0.5, x: 10 });
    assert.deepEqual(mcpBackdropArgs({}), {});
  });
});

describe('mcpFindRoad', () => {
  const roads = [{ name: 'King\'s Road', from: 'A', to: 'B' }, { name: 'Trail', from: 'A', to: 'B' }, { name: 'Trail', from: 'B', to: 'C' }];
  it('asks for from and to when two roads share a name', () => {
    assert.match(mcpFindRoad(roads, 'Trail').error, /Give from and to/);
    assert.deepEqual(mcpFindRoad(roads, 'Trail', 'B', 'C'), { index: 2 });
  });
});

