'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert');
const { scenarioVerdict } = require('../tools/rig/rerun.js');

// run.js turns a 'flaky' or 'fail' verdict into a FAIL line, and any FAIL line exits 1.
describe('a blocker scenario rerun', () => {
  it('fails the gate when a scenario fails and then passes', () => {
    assert.equal(scenarioVerdict([{ failed: true, booted: true }, { failed: false, booted: true }]), 'flaky');
  });
  it('passes when the app could not start and the rerun passed', () => {
    assert.equal(scenarioVerdict([{ failed: true, booted: false }, { failed: false, booted: true }]), 'pass');
  });
  it('fails when the rerun fails too', () => {
    assert.equal(scenarioVerdict([{ failed: true, booted: false }, { failed: true, booted: true }]), 'fail');
  });
});
