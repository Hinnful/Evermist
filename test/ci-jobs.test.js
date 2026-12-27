'use strict';

// The run's jobs decide whether main moves, what "Sum up" says and what the session does next. Each outcome below is
// a recorded job's runner and times, renamed to today's jobs: a wrong reading reruns a real bug or strands a release.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { state, nextAction, landDecision, summary, platformsNeeded } = require('../tools/ci-jobs.js');

const done = (name, conclusion, extra = {}) => ({ name, status: 'completed', conclusion, runner_name: 'GitHub Actions 1',
  started_at: '2026-12-18T10:00:00Z', completed_at: '2026-12-18T10:08:00Z', run_attempt: 1,
  steps: [{ name: 'Open the app', conclusion }, { name: 'Update back and forward', conclusion }], ...extra });
// 5.20.0 (run 45205365293): the Mac installer waited 15 minutes and GitHub cancelled it with no runner.
const noMachine = (name, attempt = 1) => ({ name, status: 'completed', conclusion: 'cancelled', runner_name: '',
  started_at: '2026-11-23T15:27:49Z', completed_at: '2026-11-23T15:42:52Z', run_attempt: attempt, steps: [] });
// 6.7.0 (run 49013037725): Windows ran 17 minutes on a runner and was cancelled at its limit.
const slow = (name, cutStep = 'Open the app') => ({ name, status: 'completed', conclusion: 'cancelled',
  runner_name: 'GitHub Actions 1000006664', started_at: '2026-12-12T18:56:59Z', completed_at: '2026-12-12T19:14:11Z', run_attempt: 1,
  steps: [{ name: 'Build the installer', conclusion: 'success' }, { name: cutStep, conclusion: 'cancelled' }] });
// 5.14.5 (run 44312700589): a job cancelled with the run, before any machine, the same second it was queued.
const stopped = (name) => ({ name, status: 'completed', conclusion: 'cancelled', runner_name: null,
  started_at: '2026-11-18T13:45:06Z', completed_at: '2026-11-18T13:45:06Z', run_attempt: 1, steps: [] });

const release = (over = {}) => {
  const jobs = {
    'Check version, branch and notes': done('Check version, branch and notes', 'success'),
    'Unit tests and lint': done('Unit tests and lint', 'success'),
    Windows: done('Windows', 'success'), Linux: done('Linux', 'success'), Mac: done('Mac', 'success'),
    'Publish (Windows, Linux)': done('Publish (Windows, Linux)', 'success'),
    'Publish (Mac)': done('Publish (Mac)', 'success'),
  };
  for (const [k, v] of Object.entries(over)) jobs[k] = v;
  return Object.values(jobs);
};
const skipped = (name) => done(name, 'skipped', { runner_name: '', steps: [] });

describe('reading one job', () => {
  it('tells no machine, a cancelled run, a slow runner and a real failure apart', () => {
    assert.equal(state(noMachine('Mac')), 'no-machine');
    assert.equal(state(stopped('Mac')), 'stopped');
    assert.equal(state(slow('Windows')), 'slow');
    assert.equal(state(done('Windows', 'failure')), 'red');
  });
  it('counts a limit hit inside the update proof as red, never as a slow runner', () => {
    assert.equal(state(slow('Windows', 'Update back and forward')), 'red');
  });
});

describe('what the session does next', () => {
  it('reruns a Mac GitHub gave no machine, up to the tenth attempt, then finishes without it', () => {
    const jobs = (n) => release({ Mac: noMachine('Mac', n), 'Publish (Mac)': skipped('Publish (Mac)') });
    assert.equal(nextAction(jobs(1), 1).act, 'rerun');
    assert.equal(nextAction(jobs(9), 9).act, 'rerun');
    assert.equal(nextAction(jobs(10), 10).act, 'finish-without-mac');
  });
  it('reruns Windows or Linux at most three times', () => {
    const jobs = (n) => release({ Windows: { ...slow('Windows'), run_attempt: n }, 'Publish (Windows, Linux)': skipped('Publish (Windows, Linux)') });
    assert.equal(nextAction(jobs(2), 2).act, 'rerun');
    assert.equal(nextAction(jobs(3), 3).act, 'stop');
  });
  it('sends a failed check to a fix, never to a rerun', () => {
    // 6.4.1 (run 48552990420): Windows failed on a runner; the installer lacked a file.
    const n = nextAction(release({ Windows: done('Windows', 'failure'), 'Publish (Windows, Linux)': skipped('Publish (Windows, Linux)') }), 1);
    assert.equal(n.act, 'fix');
    assert.match(n.why, /Windows/);
  });
  it('names a real Mac failure after Windows and Linux went out', () => {
    assert.equal(nextAction(release({ Mac: done('Mac', 'failure'), 'Publish (Mac)': skipped('Publish (Mac)') }), 1).act, 'mac-failed');
  });
  it('stops on a cancelled run and waits on a running one', () => {
    assert.equal(nextAction(release({ Mac: stopped('Mac') }), 1).act, 'stop');
    assert.equal(nextAction(release({ Mac: { ...done('Mac', null), status: 'in_progress' } }), 1).act, 'wait');
  });
  it('is done when every job passed', () => {
    assert.equal(nextAction(release(), 1).act, 'done');
  });
});

describe('when main moves', () => {
  it('moves once Mac passed, or failed with a machine', () => {
    assert.deepEqual([landDecision(release(), true).move, landDecision(release(), true).mac], ['yes', 'passed']);
    const red = landDecision(release({ Mac: done('Mac', 'failure'), 'Publish (Mac)': skipped('Publish (Mac)') }), true);
    assert.deepEqual([red.move, red.mac], ['yes', 'failed']);
  });
  it('waits while the Mac is owed a machine, so the pull request stays open', () => {
    assert.equal(landDecision(release({ Mac: noMachine('Mac'), 'Publish (Mac)': skipped('Publish (Mac)') }), true).move, 'wait');
  });
  it('waits while Windows is owed a rerun, and refuses on a real failure', () => {
    assert.equal(landDecision(release({ Windows: slow('Windows'), 'Publish (Windows, Linux)': skipped('Publish (Windows, Linux)') }), true).move, 'wait');
    assert.equal(landDecision(release({ Linux: done('Linux', 'failure'), 'Publish (Windows, Linux)': skipped('Publish (Windows, Linux)') }), true).move, 'no');
    assert.equal(landDecision(release({ 'Unit tests and lint': done('Unit tests and lint', 'failure') }), true).move, 'no');
  });
  it('lands a change that ran no platform job, and one whose Mac got no machine', () => {
    const change = [done('Check version, branch and notes', 'success'), done('Unit tests and lint', 'success'),
      skipped('Windows'), skipped('Linux'), skipped('Mac'), skipped('Publish (Windows, Linux)'), skipped('Publish (Mac)')];
    assert.equal(landDecision(change, false).move, 'yes');
    const ci = change.map((j) => (j.name === 'Windows' || j.name === 'Linux' ? done(j.name, 'success') : j.name === 'Mac' ? noMachine('Mac') : j));
    assert.equal(landDecision(ci, false).move, 'yes');
  });
});

describe('the table above the run', () => {
  it('shows each system, and goes red while the Mac waits', () => {
    const assets = [{ name: 'latest.yml' }, { name: 'latest-linux.yml' }];
    const s = summary(release({ Mac: noMachine('Mac', 4), 'Publish (Mac)': skipped('Publish (Mac)') }), { release: true, assets, attempt: 4 });
    assert.equal(s.red, true);
    assert.match(s.text, /\| Windows \| ✅ \| ✅ \| attempt 1 \| on the release \|/);
    assert.match(s.text, /\| Mac \| — \| — \| no machine \| waiting \|/);
    assert.match(s.text, /Next: rerun/);
  });
  it('is green when every job passed', () => {
    const assets = [{ name: 'latest.yml' }, { name: 'latest-linux.yml' }, { name: 'latest-mac.yml' }];
    assert.equal(summary(release(), { release: true, assets, attempt: 1 }).red, false);
  });
});

describe('which changes run the platform jobs', () => {
  it('runs them for a release and for what CI itself runs, and not for docs or the app\'s own tests', () => {
    assert.equal(platformsNeeded(['docs/ARCHITECTURE.md'], true), true);
    for (const f of ['.github/workflows/release.yml', 'tools/rig/run.js', 'tools/rig/scenarios/blockers/launch.js',
      'tools/win-update-proof.js', 'tools/ci-jobs.js', 'tools/upload-release.js']) {
      assert.equal(platformsNeeded([f], false), true, f);
    }
    for (const f of ['docs/ARCHITECTURE.md', 'test/fog.test.js', 'tools/comment-density.js', 'site/index.html']) {
      assert.equal(platformsNeeded([f], false), false, f);
    }
  });
});
