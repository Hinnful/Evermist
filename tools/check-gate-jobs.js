#!/usr/bin/env node
'use strict';

/*
 * Did every job in this run pass? release.yml's land job asks before it moves main.
 *
 *   gh api repos/<repo>/actions/runs/<id>/attempts/<n>/jobs --paginate --jq '.jobs[]' \
 *     | node tools/check-gate-jobs.js [--need Gate] [--need "Prove updates"]
 *
 * ⚠ `needs.<call>.result` IS NOT ENOUGH. A called workflow's result folds its matrix legs into one
 * word, and a leg GitHub never started (no runner) came back as neither failure nor cancelled, so
 * main moved with the Mac rig unrun. The run's own job list carries every leg's conclusion.
 *
 * `--need <name>` says that call had to run: it may not be skipped and must have legs.
 *
 *   node tools/check-gate-jobs.js --wait-mac <jobs api path>
 *
 * land's Mac wait. Only the Mac installer counts, and only once GitHub gave it a machine: an installer not started
 * when Windows and Linux are done is skipped, one that started is waited for. The Mac rig and update proof report
 * on their own and never hold land. Prints mac=passed|skipped|failed|none to $GITHUB_OUTPUT; publish ships the Mac
 * files on passed, and otherwise starts the "Mac files" workflow (mac-files.yml). Never fails land.
 *
 *   node tools/check-gate-jobs.js --no-machine <jobs api path>
 *
 * mac-files.yml's retry. Prints yes when GitHub gave the run's Mac installer no machine, and no otherwise.
 */

const { execFileSync } = require('child_process');

// The jobs that run after this check, itself first. A test holds these to release.yml's names.
const TAIL = ['Move main to this commit', 'Publish the release', 'Delete the release branch'];

// The Mac legs, as release.yml's Mac calls name them. The leg check leaves them to the Mac wait.
const MAC = /^(?:Gate|Prove updates) \/ (?:Mac|Build installer \(Mac\))$/;
// The step a Mac leg runs when it started after the wait began (gate.yml, rig.yml, update-proofs.yml).
const LATE = 'This Mac leg came after the release went on without it';

// The Mac legs GitHub has not started: still queued, or ended without ever getting a machine.
function unstartedMac(jobs) {
  return jobs.filter((j) => MAC.test(j.name) && (j.status !== 'in_progress' && j.status !== 'completed' ||
    j.status === 'completed' && !j.runner_name && !(j.steps && j.steps.length))).map((j) => j.name);
}

const INSTALLER = 'Gate / Build installer (Mac)';

function macVerdict(jobs, skipped) {
  const waiting = [], notes = [];
  let mac = 'none';
  for (const j of jobs.filter((x) => MAC.test(x.name))) {
    const late = skipped.includes(j.name) || (j.steps || []).some((s) => s.name === LATE && s.conclusion === 'success');
    if (j.name !== INSTALLER) {
      if (j.status === 'completed' && !late && j.conclusion !== 'success') {
        notes.push(j.name + ' ended ' + (j.conclusion || 'with no conclusion') + '; it holds nothing.');
      }
      if (mac === 'none') mac = 'skipped';
    } else if (late) mac = 'skipped';
    else if (j.status !== 'completed') { waiting.push(j.name); mac = 'skipped'; }
    else if (j.conclusion === 'success') mac = 'passed';
    else { mac = 'failed'; notes.push(j.name + ' ended ' + (j.conclusion || 'with no conclusion') + '.'); }
  }
  return { waiting, notes, mac };
}

const hasLegs = (jobs, name) => jobs.some((j) => j.name.startsWith(name + ' / '));

function gateProblems(jobs, need = []) {
  const problems = [];
  for (const job of jobs) {
    if (TAIL.includes(job.name) || MAC.test(job.name)) continue;
    const leg = job.name.includes(' / ');
    if (job.status !== 'completed') {
      problems.push(job.name + ' is ' + job.status + ', not finished.');
    } else if (job.conclusion === 'skipped' && !leg && (!need.includes(job.name) || hasLegs(jobs, job.name))) {
      // ⚠ Several calls share one name: a rig change runs the rig's Gate legs while the release-only Gate is skipped.
      continue;
    } else if (job.conclusion !== 'success') {
      problems.push(job.name + ' ended ' + (job.conclusion || 'with no conclusion') + '.');
    }
  }
  for (const name of need) {
    if (!hasLegs(jobs, name)) problems.push(name + ' had to run and has no legs.');
  }
  if (!jobs.length) problems.push('the run lists no jobs at all.');
  return problems;
}

const fetchJobs = (api) => execFileSync('gh', ['api', api, '--paginate', '--jq', '.jobs[]']).toString()
  .split('\n').filter(Boolean).map((l) => JSON.parse(l));

function waitMac(api) {
  let jobs = fetchJobs(api);
  const skipped = unstartedMac(jobs);
  for (const n of skipped) console.log('skipped, GitHub gave it no machine: ' + n);
  for (let v = macVerdict(jobs, skipped); ; v = macVerdict(jobs, skipped)) {
    if (!v.waiting.length) {
      if (process.env.GITHUB_OUTPUT) require('fs').appendFileSync(process.env.GITHUB_OUTPUT, 'mac=' + v.mac + '\n');
      for (const n of v.notes) console.log(n);
      console.log('\nThe Mac: ' + v.mac + '.');
      return;
    }
    console.log('waiting for ' + v.waiting.join(', '));
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20000);
    jobs = fetchJobs(api);
  }
}

function main() {
  if (process.argv[2] === '--wait-mac') return waitMac(process.argv[3]);
  if (process.argv[2] === '--no-machine') {
    return console.log(unstartedMac(fetchJobs(process.argv[3])).includes(INSTALLER) ? 'yes' : 'no');
  }
  const need = [];
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--need') need.push(argv[++i]);
  const text = require('fs').readFileSync(0, 'utf8').trim();
  const jobs = text.startsWith('[') ? JSON.parse(text) : text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  for (const j of jobs) console.log((j.conclusion || j.status) + '\t' + j.name);
  const problems = gateProblems(jobs, need);
  if (problems.length) {
    console.error('\nmain stays where it is:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('\nEvery gate leg passed.');
}

if (require.main === module) main();

module.exports = { gateProblems, unstartedMac, macVerdict, TAIL, LATE };
