'use strict';

// A release run lasts at most 15 minutes, not counting reruns (the DM's rule). Every job carries a time limit, and
// the limits along the longest `needs` chain of release.yml add up to 15 or less. The rig's legs count their setup
// and first pass only: the rest of their limit is the one rerun the rig allows, which falls outside the 15.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const RUN_MINUTES = 15;
const DIR = path.join(__dirname, '..', '.github', 'workflows');
const load = f => yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8'));
// mac.yml runs after the release is public, so it carries limits but sits outside the 15-minute chain.
const FILES = ['release.yml', 'gate.yml', 'rig.yml', 'update-proofs.yml', 'mac.yml'];

// One entry per leg a job runs: its limit and the minutes of that limit a pass along the chain spends.
function legs(job) {
  const raw = job['timeout-minutes'];
  const entries = (job.strategy && job.strategy.matrix && job.strategy.matrix.include) || [{}];
  return entries.map(e => {
    const m = /^\$\{\{\s*matrix\.(\w+)\s*\}\}$/.exec(String(raw));
    const limit = m ? e[m[1]] : raw;
    return { label: e.label || '', limit, spent: limit - (e.budget || 0) };
  });
}

// A called workflow's cost is its slowest leg.
function cost(job, name) {
  const called = /^\.\/\.github\/workflows\/(.+\.yml)$/.exec(job.uses || '');
  const all = called ? Object.entries(load(called[1]).jobs).flatMap(([n, j]) => legs(j).map(l => ({ ...l, n: called[1] + ' ' + n })))
    : legs(job).map(l => ({ ...l, n: name }));
  return all.reduce((a, b) => (b.spent > a.spent ? b : a));
}

function longestChain(jobs) {
  const memo = {};
  const walk = name => {
    if (memo[name]) return memo[name];
    const job = jobs[name], own = cost(job, name);
    const needs = [].concat(job.needs || []);
    const before = needs.map(walk).reduce((a, b) => (b.minutes > a.minutes ? b : a), { minutes: 0, path: [] });
    memo[name] = { minutes: before.minutes + own.spent, path: before.path.concat(name + ' (' + own.spent + ')') };
    return memo[name];
  };
  return Object.keys(jobs).map(walk).reduce((a, b) => (b.minutes > a.minutes ? b : a));
}

describe('a release run in 15 minutes', () => {
  it('gives every job a time limit', () => {
    for (const f of FILES) {
      for (const [name, job] of Object.entries(load(f).jobs)) {
        if (job.uses) continue;   // a called workflow's jobs carry their own
        for (const l of legs(job)) {
          assert.ok(Number.isInteger(l.limit) && l.limit > 0, f + ' ' + name + ' ' + l.label + ' has no time limit');
        }
      }
    }
  });

  it('keeps the longest needs chain at 15 minutes or less', () => {
    const chain = longestChain(load('release.yml').jobs);
    assert.ok(chain.minutes <= RUN_MINUTES, 'the longest chain takes ' + chain.minutes + ' minutes, past ' +
      RUN_MINUTES + ': ' + chain.path.join(' -> '));
  });

  it('holds every rig leg to its first-pass budget, with one more pass for the rerun', () => {
    const rig = load('rig.yml').jobs.rig;
    for (const e of rig.strategy.matrix.include) {
      assert.ok(e.budget > 0, 'the rig leg ' + e.label + ' has no first-pass budget');
      assert.ok(e.limit >= 2 * e.budget + 1, 'the rig leg ' + e.label + '\'s limit leaves no room for its setup and one rerun');
    }
    const drive = rig.steps.find(s => /npm run rig/.test(s.run || '')).run;
    assert.equal(drive.match(/npm run rig[^\n]*--budget \$\{\{ matrix\.budget \}\}/g).length, 2,
      'both rig runs in rig.yml must pass --budget ${{ matrix.budget }}');
  });
});
