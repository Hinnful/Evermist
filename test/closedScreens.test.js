'use strict';

// The ban (closed-screens/check.mjs): a screen is put together from the library and draws nothing of its own, and the library knows
// nothing of the app. It has no list of exceptions.

const { it } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const path = require('path');

it('refuses no screen and no part of the library', () => {
  const run = spawnSync(process.execPath, [path.join(__dirname, '../closed-screens/check.mjs')], { encoding: 'utf8', maxBuffer: 1 << 26 });
  assert.equal(run.status, 0, 'a line below is drawn by hand: put it together from `kit`, or add the part to src/kit first (src/kit/CLAUDE.md)\n' + run.stderr + run.stdout);
});
