'use strict';

// Main moves only when every leg of the run passed. The fixtures are real job lists: 5.14.5's first
// attempt, where GitHub never started the Mac rig and main moved anyway, a green release, and a docs change.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { gateProblems, unstartedMac, macVerdict, TAIL, LATE } = require('../tools/check-gate-jobs.js');

const fixture = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gate-jobs', n + '.json'), 'utf8'));
const RELEASE = ['Gate', 'Prove updates'];
const flow = yaml.load(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'release.yml'), 'utf8'));

describe('the gate legs check', () => {
  it('leaves the Mac legs to the Mac wait', () => {
    assert.deepEqual(gateProblems(fixture('mac-never-started'), RELEASE), []);
  });

  it('lands a release whose every leg passed', () => {
    assert.deepEqual(gateProblems(fixture('release-green'), RELEASE), []);
  });

  it('lands a docs change whose gate was skipped as not needed', () => {
    assert.deepEqual(gateProblems(fixture('change-no-gate')), []);
  });

  // A tooling change that touches the rig runs the rig's legs; the release-only call of the same name is skipped.
  it('lands a rig change whose release-only gate call was skipped', () => {
    assert.deepEqual(gateProblems(fixture('change-rig-gate'), ['Gate']), []);
  });

  it('refuses a gate that had to run and was skipped', () => {
    const out = gateProblems(fixture('change-no-gate'), RELEASE);
    assert.ok(out.includes('Gate ended skipped.'), out.join('\n'));
    assert.ok(out.includes('Prove updates had to run and has no legs.'), out.join('\n'));
  });

  it('refuses a skipped, failed or unfinished leg', () => {
    for (const leg of [
      { status: 'completed', conclusion: 'skipped' },
      { status: 'completed', conclusion: 'failure' },
      { status: 'completed', conclusion: 'timed_out' },
      { status: 'completed', conclusion: null },
      { status: 'queued', conclusion: null },
    ]) {
      const jobs = fixture('release-green').map((j) => (j.name === 'Gate / Windows' ? { ...j, ...leg } : j));
      assert.equal(gateProblems(jobs, RELEASE).length, 1, JSON.stringify(leg));
    }
  });

  it('refuses an empty job list', () => {
    assert.equal(gateProblems([]).length, 1);
  });

  it('skips exactly the jobs that run after it, by their release.yml names', () => {
    assert.deepEqual(TAIL, [flow.jobs.land.name, flow.jobs.publish.name, flow.jobs.cleanup.name]);
  });

  it('runs inside land, before main moves, with a positive check on every call', () => {
    const steps = flow.jobs.land.steps.map((s) => s.run || '');
    const calls = steps.findIndex((r) => r.includes('pass update'));
    const check = steps.findIndex((r) => r.includes('tools/check-gate-jobs.js'));
    const push = steps.findIndex((r) => r.includes('git push origin'));
    assert.ok(calls >= 0 && calls < push, 'the calls check must run before the push to main');
    assert.ok(check >= 0 && check < push, 'the leg check must run before the push to main');
    assert.equal(flow.jobs.land.permissions.actions, 'read');
    for (const call of ['verify', 'guards', 'gate', 'gate-rig', 'update']) {
      assert.ok(steps[calls].includes('pass ' + call + ' '), call + ' needs a positive check');
    }
    assert.match(steps[calls], /if \[ "\$2" = success \]; then return 0; fi/, 'only success passes outright');
  });

  // A Mac leg GitHub gives no machine must hold nothing, so no `needs` reaches a Mac call; land's wait reads the legs.
  it('waits on Windows and Linux through needs, and on the Mac only through the wait step', () => {
    assert.deepEqual(flow.jobs.land.needs, ['decide', 'verify', 'guards', 'gate', 'gate-rig', 'update']);
    const macCalls = Object.entries(flow.jobs).filter(([, j]) => j.with && j.with.mac === true).map(([n]) => n);
    assert.deepEqual(macCalls.sort(), ['gate-mac', 'gate-rig-mac', 'update-mac']);
    for (const [name, job] of Object.entries(flow.jobs)) {
      for (const n of [].concat(job.needs || [])) assert.ok(!macCalls.includes(n), name + ' needs the Mac call ' + n);
    }
  });

  // The legs find land's wait step, and land finds their late step, by name: a rename on one side breaks both silently.
  it('names the wait step and the late step the same on both sides, and waits before the leg check', () => {
    const steps = flow.jobs.land.steps;
    const wait = steps.findIndex((st) => /--wait-mac/.test(st.run || ''));
    assert.ok(wait >= 0 && wait < steps.findIndex((st) => /git push origin/.test(st.run || '')));
    const DIR = path.join(__dirname, '..', '.github', 'workflows');
    for (const f of ['gate.yml', 'rig.yml', 'update-proofs.yml']) {
      const legSteps = Object.values(yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')).jobs)[0].steps;
      assert.ok(legSteps[0].run.includes('select(.name == "' + steps[wait].name + '")'), f + ' reads another wait step');
      assert.equal(legSteps[1].name, LATE, f + "'s late step is not the one land reads");
    }
  });

  it('lands or goes red on every result, so a stuck run is never silent', () => {
    assert.equal(flow.jobs.land.if, 'always()',
      'a skipped land is neither red nor green, and nobody is told the release stopped');
    assert.ok(flow.jobs.land.steps[0].run.includes('pass decide "$DECIDE" true'),
      'a cancelled decide skips every job behind it, and only land can turn that red');
  });
});

describe('the Mac wait', () => {
  const leg = (name, status, conclusion, extra = {}) => ({ name, status, conclusion, runner_name: status === 'queued' ? null : 'r', steps: [{ name: 'x' }], ...extra });
  const NAMES = ['Gate / Build installer (Mac)', 'Gate / Mac', 'Prove updates / Mac'];
  const all = (status, conclusion) => NAMES.map((n) => leg(n, status, conclusion));

  it('skips a leg GitHub has not started, or ended without a machine, and ships without the Mac', () => {
    const start = [leg(NAMES[0], 'in_progress', null), leg(NAMES[1], 'queued', null, { steps: [] }),
      leg(NAMES[2], 'completed', 'cancelled', { runner_name: null, steps: [] }), leg('Gate / Windows', 'queued', null)];
    const skipped = unstartedMac(start);
    assert.deepEqual(skipped, [NAMES[1], NAMES[2]]);
    assert.deepEqual(macVerdict(start, skipped), { waiting: [NAMES[0]], problems: [], mac: 'skipped' });
    const done = start.map((j) => (j.name === NAMES[0] ? leg(NAMES[0], 'completed', 'success') : j));
    assert.deepEqual(macVerdict(done, skipped), { waiting: [], problems: [], mac: 'skipped' });
  });

  it('stops the release on a Mac leg that started and did not pass', () => {
    const jobs = all('completed', 'success').map((j, i) => (i === 1 ? { ...j, conclusion: 'failure' } : j));
    assert.deepEqual(macVerdict(jobs, []).problems, ['Gate / Mac ended failure.']);
  });

  it('ships the Mac files only when every Mac leg ran and passed', () => {
    assert.equal(macVerdict(all('completed', 'success'), []).mac, 'passed');
    assert.equal(macVerdict(all('completed', 'success').slice(1), []).mac, 'skipped', 'no installer, nothing to ship');
    assert.equal(macVerdict([leg('Gate / Windows', 'completed', 'success')], []).mac, 'none');
  });

  it('counts a leg that started after the wait began and stepped aside as skipped, never as passed', () => {
    const jobs = all('completed', 'success');
    jobs[1] = { ...jobs[1], steps: [{ name: 'Is the release still waiting for the Mac?', conclusion: 'success' }, { name: LATE, conclusion: 'success' }] };
    assert.deepEqual(macVerdict(jobs, []), { waiting: [], problems: [], mac: 'skipped' });
  });
});
