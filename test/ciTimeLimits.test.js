'use strict';

// A release run lasts at most 15 minutes on a runner of usual speed, not counting reruns (the DM's rule). Every job
// carries a time limit, and the limits along the longest `needs` chain of release.yml add up to 15 or less. A rig
// leg counts its setup and first-pass budget only, and an installer or update-proof leg its `usual` minutes: the rest
// of a limit is room for a slow runner (2-4x) and a rerun, so a slow runner with every check green never fails a
// release on time alone.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const RUN_MINUTES = 15;
const RIG_SETUP_MINUTES = 1;   // checkout, npm ci and the packaged build before the rig's first pass
const DIR = path.join(__dirname, '..', '.github', 'workflows');
const load = f => yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8'));
const FILES = ['release.yml', 'gate.yml', 'rig.yml', 'update-proofs.yml', 'mac-files.yml'];

// A matrix written as fromJSON(inputs.mac && '<the Mac leg>' || '<Windows and Linux>') holds both tables.
function include(job) {
  const inc = job.strategy && job.strategy.matrix && job.strategy.matrix.include;
  return typeof inc === 'string' ? [...inc.matchAll(/'(\[[^']*\])'/g)].flatMap(m => JSON.parse(m[1])) : inc;
}

// One entry per leg a job runs: its limit and the minutes of that limit a pass along the chain spends.
function legs(job) {
  const raw = job['timeout-minutes'];
  // A step's own limit counts outside the chain: land's wait for a Mac leg that started late, which the DM accepted.
  const outside = (job.steps || []).reduce((n, st) => n + (st['timeout-minutes'] || 0), 0);
  const entries = include(job) || [{}];
  return entries.map(e => {
    const m = /^\$\{\{\s*matrix\.(\w+)\s*\}\}$/.exec(String(raw));
    const limit = m ? e[m[1]] : raw;
    const spent = e.budget ? RIG_SETUP_MINUTES + e.budget : e.usual || limit - outside;
    return { label: e.label || '', limit, spent };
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

  it('gives every installer and update-proof leg 2.5 times its usual minutes', () => {
    for (const [f, job] of [['gate.yml', 'package'], ['update-proofs.yml', 'prove']]) {
      for (const e of include(load(f).jobs[job])) {
        assert.ok(e.usual > 0, f + ' ' + e.label + ' has no usual minutes');
        assert.ok(e.limit >= 2.5 * e.usual, f + ' ' + e.label + ' (' + e.limit + ' min) has less than 2.5 times its usual ' +
          e.usual + ' min');
      }
    }
  });

  it('holds every rig leg to its first-pass budget, with room for the rerun and a slow runner', () => {
    const rig = load('rig.yml').jobs.rig;
    for (const e of include(rig)) {
      assert.ok(e.budget > 0, 'the rig leg ' + e.label + ' has no first-pass budget');
      assert.ok(e.limit >= 2 * e.budget + 1, 'the rig leg ' + e.label + '\'s limit leaves no room for its setup and one rerun');
      // Runners differ 2-4x in speed, so a leg's usual time stays well under its limit. Past this, move a scenario to
      // another leg; a higher limit only hides the leg's growth.
      assert.ok(e.limit >= 2.5 * (RIG_SETUP_MINUTES + e.budget), 'the rig leg ' + e.label + ' (' + e.limit +
        ' min) has less than 2.5 times its setup and budget (' + (RIG_SETUP_MINUTES + e.budget) + ' min): split it');
    }
    const drive = rig.steps.find(s => /npm run rig/.test(s.run || '')).run;
    assert.equal(drive.match(/npm run rig[^\n]*--budget \$\{\{ matrix\.budget \}\}/g).length, 2,
      'both rig runs in rig.yml must pass --budget ${{ matrix.budget }}');
  });
});
