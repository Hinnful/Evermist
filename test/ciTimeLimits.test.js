'use strict';

// Windows and Linux go public within 20 minutes of the push on a runner of usual speed, reruns apart (the DM's rule).
// Each platform and publish job carries USUAL_MINUTES, a clean run on a usual runner; along the longest `needs` chain
// to "Publish (Windows, Linux)" they add up to 20 or less. A limit is room for a slow runner, never a plan: runners
// differ 2-4x in speed, so each limit is at least twice the usual minutes.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const PUBLISH_MINUTES = 20;
const DIR = path.join(__dirname, '..', '.github', 'workflows');
const load = (f) => yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8'));
const release = load('release.yml').jobs;
const PLATFORMS = ['windows', 'linux', 'mac'];

// What a job spends on the chain: its usual minutes where it states them, its whole limit otherwise.
const spent = (job) => Number((job.env || {}).USUAL_MINUTES) || job['timeout-minutes'];

function chainTo(name) {
  const job = release[name];
  const before = [].concat(job.needs || []).map(chainTo).reduce((a, b) => (b.minutes > a.minutes ? b : a), { minutes: 0, path: [] });
  return { minutes: before.minutes + spent(job), path: before.path.concat(name + ' (' + spent(job) + ')') };
}

describe('Windows and Linux public in 20 minutes', () => {
  it('gives every job in every workflow a time limit', () => {
    for (const f of fs.readdirSync(DIR).filter((x) => /\.ya?ml$/.test(x))) {
      for (const [name, job] of Object.entries(load(f).jobs)) {
        assert.ok(Number.isInteger(job['timeout-minutes']) && job['timeout-minutes'] > 0, f + ' ' + name + ' has no time limit');
      }
    }
  });

  it('keeps the chain to Publish (Windows, Linux) at 20 usual minutes or less', () => {
    const chain = chainTo('publish');
    assert.ok(chain.minutes <= PUBLISH_MINUTES, 'Windows and Linux go public after ' + chain.minutes + ' usual minutes, past ' +
      PUBLISH_MINUTES + ': ' + chain.path.join(' -> '));
  });

  it('gives every platform and publish job at least twice its usual minutes', () => {
    for (const name of [...PLATFORMS, 'publish']) {
      const job = release[name], usual = Number(job.env.USUAL_MINUTES);
      assert.ok(usual > 0, name + ' states no USUAL_MINUTES');
      assert.ok(job['timeout-minutes'] >= 2 * usual, name + ' (' + job['timeout-minutes'] + ' min) has less than twice its usual ' + usual + ' min');
    }
  });

  it('runs the same steps on every platform, with a limit on the update proof so a hang reads as red', () => {
    for (const name of PLATFORMS.slice(1)) assert.deepEqual(release[name].steps, release.windows.steps, name + ' drifted from windows');
    const update = release.windows.steps.find((s) => s.name === 'Update back and forward');
    assert.ok(update && update['timeout-minutes'] > 0, 'the update proof step has no limit of its own');
    assert.ok(!release.windows.strategy, 'a platform job is never a matrix: needs folds a matrix into one result');
  });

  it('publishes the Mac only after Windows and Linux, so a red Windows can still be amended', () => {
    assert.ok([].concat(release['publish-mac'].needs).includes('publish'), 'Publish (Mac) must need Publish (Windows, Linux)');
    assert.ok(![].concat(release.publish.needs).includes('mac'), 'Publish (Windows, Linux) must not wait for the Mac');
  });
});
