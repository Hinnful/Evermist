#!/usr/bin/env node
'use strict';

/*
 * What a release run's jobs say. release.yml's land and "Sum up" jobs, ship.js and the session watching CI all read
 * a run through here, so a machine GitHub never gave and a check that failed are told apart in one place.
 *
 *   ... --jq '.jobs[]' | node tools/ci-jobs.js land --release <true|false>   prints move=yes|wait and mac=…, exits 1 on red
 *   ... --jq '.jobs[]' | node tools/ci-jobs.js sum-up --release <bool> [--tag vX] [--branch b]   the table, exits 1 on red
 *   node tools/ci-jobs.js next <run id>   what the session does next: done | wait | rerun | fix | finish-without-mac | mac-failed | stop
 *   node tools/ci-jobs.js platforms <base>   prints true when the change needs the three platform jobs
 *
 * Jobs come from the REST API (`gh api repos/<repo>/actions/runs/<id>/attempts/<n>/jobs`): `gh run view --json jobs`
 * carries no runner name, and the runner name is how "no machine" is told.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');

const PLATFORMS = ['Windows', 'Linux', 'Mac'];
// Attempts a platform job gets before the session stops rerunning it (the DM's numbers).
const CAPS = { Windows: 3, Linux: 3, Mac: 10 };
const OPEN_STEP = 'Open the app';
const UPDATE_STEP = 'Update back and forward';
// GitHub cancels a job it found no machine for after 15 minutes in its queue.
const NO_MACHINE_MINUTES = 14;
// The jobs that report on the others, and so never count against them.
const REPORTERS = ['Sum up', 'Delete the release branch'];

const minutes = (from, to) => (Date.parse(to) - Date.parse(from)) / 60000;

// One job's outcome: ok, skipped, running, absent, red, no-machine (cancelled after its wait with no runner),
// stopped (cancelled with no runner and no wait: the run itself was cancelled) or slow (cancelled at its limit
// with a runner). ⚠ A limit hit inside the update proof is red: a hang there is the bug this CI exists to catch.
function state(job) {
  if (!job) return 'absent';
  if (job.status !== 'completed') return 'running';
  if (job.conclusion === 'success') return 'ok';
  if (job.conclusion === 'skipped') return 'skipped';
  if (job.conclusion !== 'cancelled') return 'red';
  if (!job.runner_name) {
    const from = job.created_at || job.started_at;
    return from && job.completed_at && minutes(from, job.completed_at) >= NO_MACHINE_MINUTES ? 'no-machine' : 'stopped';
  }
  const cut = (job.steps || []).find((s) => s.conclusion === 'cancelled' || s.status === 'in_progress');
  return cut && cut.name === UPDATE_STEP ? 'red' : 'slow';
}

const byName = (jobs) => Object.fromEntries(jobs.map((j) => [j.name, j]));
const noise = (s) => s === 'no-machine' || s === 'slow';

// What the session does once the run has stopped. `attempt` is the run's attempt number.
function nextAction(jobs, attempt) {
  const by = byName(jobs);
  const tries = (name) => (by[name] && by[name].run_attempt) || attempt || 1;
  if (jobs.some((j) => !REPORTERS.includes(j.name) && j.status !== 'completed')) return { act: 'wait', why: 'the run is still going' };
  const reds = jobs.filter((j) => !REPORTERS.includes(j.name) && !['Mac', 'Publish (Mac)'].includes(j.name) && state(j) === 'red');
  if (reds.length) return { act: 'fix', why: reds.map((j) => j.name).join(', ') + ' failed' };
  for (const p of ['Windows', 'Linux']) {
    const s = state(by[p]);
    if (!noise(s)) continue;
    const why = p + (s === 'slow' ? ' was cancelled at its time limit' : ' got no machine');
    return tries(p) < CAPS[p] ? { act: 'rerun', why } : { act: 'stop', why: why + ' ' + CAPS[p] + ' times' };
  }
  const mac = state(by.Mac);
  if (mac === 'red' || state(by['Publish (Mac)']) === 'red') return { act: 'mac-failed', why: 'Mac failed after Windows and Linux' };
  if (noise(mac)) {
    const why = 'Mac' + (mac === 'slow' ? ' was cancelled at its time limit' : ' got no machine');
    return tries('Mac') < CAPS.Mac ? { act: 'rerun', why } : { act: 'finish-without-mac', why: why + ' ' + CAPS.Mac + ' times' };
  }
  const stopped = jobs.filter((j) => !REPORTERS.includes(j.name) && state(j) === 'stopped');
  if (stopped.length) return { act: 'stop', why: 'the run was cancelled: ' + stopped.map((j) => j.name).join(', ') };
  return { act: 'done', why: 'every job passed' };
}

// May main move? `release` says whether this run publishes. On a release main moves only once Mac is settled:
// passed, or failed with a machine (its files are skipped). A Mac still owed a machine keeps main, and so the pull
// request and the CI monitor, waiting. A change (no release) never waits for the Mac.
function landDecision(jobs, release) {
  const by = byName(jobs);
  const problems = [];
  for (const n of ['Check version, branch and notes', 'Unit tests and lint']) {
    if (state(by[n]) !== 'ok') problems.push(n + ' is ' + state(by[n]));
  }
  for (const p of ['Windows', 'Linux']) {
    const s = state(by[p]);
    if (s === 'red' || s === 'stopped') problems.push(p + ' is ' + s);
    else if (noise(s)) return { move: 'wait', mac: 'absent', problems: [], why: p + ' is owed a rerun' };
  }
  if (release && state(by['Publish (Windows, Linux)']) !== 'ok') problems.push('Publish (Windows, Linux) is ' + state(by['Publish (Windows, Linux)']));
  if (problems.length) return { move: 'no', mac: 'absent', problems };
  const mac = state(by.Mac);
  if (!release) {
    if (mac === 'red') return { move: 'no', mac: 'failed', problems: ['Mac is red'] };
    return { move: 'yes', mac: mac === 'ok' ? 'passed' : 'absent', problems: [] };
  }
  if (mac === 'ok' && state(by['Publish (Mac)']) === 'ok') return { move: 'yes', mac: 'passed', problems: [] };
  if (mac === 'red' || state(by['Publish (Mac)']) === 'red') return { move: 'yes', mac: 'failed', problems: [] };
  return { move: 'wait', mac: 'pending', problems: [], why: 'Mac is ' + mac };
}

const stepMark = (job, name) => {
  const s = ((job && job.steps) || []).find((x) => x.name === name);
  if (!s) return '—';
  return s.conclusion === 'success' ? '✅' : s.conclusion === 'skipped' || !s.conclusion ? '—' : '❌';
};
const META = { Windows: 'latest.yml', Linux: 'latest-linux.yml', Mac: 'latest-mac.yml' };
const MACHINE = { 'no-machine': 'no machine', slow: 'cancelled at its limit', stopped: 'cancelled', running: 'running', absent: 'not run', skipped: 'not run' };

// The table "Sum up" writes above the run's jobs, and its verdict.
function summary(jobs, { release, assets, attempt }) {
  const by = byName(jobs);
  const names = new Set((assets || []).map((a) => a.name));
  const rows = PLATFORMS.map((p) => {
    const j = by[p], s = state(j);
    const machine = MACHINE[s] || 'attempt ' + ((j && j.run_attempt) || attempt || 1);
    const files = !release ? '—' : names.has(META[p]) ? 'on the release' : p === 'Mac' && noise(s) ? 'waiting' : 'none';
    return `| ${p} | ${stepMark(j, OPEN_STEP)} | ${stepMark(j, UPDATE_STEP)} | ${machine} | ${files} |`;
  });
  const next = nextAction(jobs, attempt);
  const head = next.act === 'done' ? 'Every job passed.' : 'Next: ' + next.act + ' - ' + next.why + '.';
  const text = [head, '', '| System | Opens | Updates | Machine | Files |', '|---|---|---|---|---|', ...rows].join('\n');
  return { text, red: next.act !== 'done', next };
}

// The paths whose change needs the three platform jobs without a release: what CI itself runs.
const CI_PATHS = [
  /^\.github\/workflows\//,
  /^tools\/rig\//,
  /^tools\/(ci-jobs|release-page|upload-release|check-update-metadata|build-changelog|write-google-client|linux-first-launch|(win|mac|linux)-update-proof)\.js$/,
];
const platformsNeeded = (changed, release) => !!release || changed.some((f) => CI_PATHS.some((re) => re.test(f)));

const readJobs = () => {
  const text = fs.readFileSync(0, 'utf8').trim();
  return text.startsWith('[') ? JSON.parse(text) : text.split('\n').filter(Boolean).map((l) => JSON.parse(l));
};
const flag = (argv, name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const gh = (args) => execFileSync('gh', args, { encoding: 'utf8' });

function main() {
  const [cmd, ...argv] = process.argv.slice(2);
  if (cmd === 'platforms') {
    const changed = execFileSync('git', ['diff', '--name-only', argv[0] + '...HEAD'], { encoding: 'utf8' }).split('\n').filter(Boolean);
    return console.log(platformsNeeded(changed, false) ? 'true' : 'false');
  }
  if (cmd === 'next') {
    const run = JSON.parse(gh(['api', `repos/{owner}/{repo}/actions/runs/${argv[0]}`]));
    const jobs = JSON.parse(gh(['api', `repos/{owner}/{repo}/actions/runs/${argv[0]}/attempts/${run.run_attempt}/jobs?per_page=100`])).jobs;
    const n = nextAction(jobs, run.run_attempt);
    return console.log(n.act + '\t' + n.why + '\tattempt ' + run.run_attempt);
  }
  const jobs = readJobs().filter((j) => j.name !== 'Sum up' && j.name !== 'Move main to this commit' || cmd === 'sum-up');
  const release = flag(argv, '--release') === 'true';
  if (cmd === 'land') {
    const d = landDecision(jobs, release);
    console.log('move=' + d.move + '\nmac=' + d.mac);
    if (d.why) console.error(d.why);
    if (d.move === 'no') { console.error('main stays where it is:\n  ' + d.problems.join('\n  ')); process.exit(1); }
    return;
  }
  if (cmd === 'sum-up') {
    const tag = flag(argv, '--tag');
    let assets = [];
    if (release && tag) { try { assets = JSON.parse(gh(['release', 'view', tag, '--json', 'assets'])).assets; } catch { /* not published */ } }
    const s = summary(jobs.filter((j) => j.name !== 'Sum up'), { release, assets, attempt: Number(process.env.GITHUB_RUN_ATTEMPT) || 1 });
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, s.text + '\n');
    console.log(s.text);
    if (s.red) process.exit(1);
    return;
  }
  console.error('usage: ci-jobs.js land|sum-up|next|platforms');
  process.exit(2);
}

if (require.main === module) main();

module.exports = { state, nextAction, landDecision, summary, platformsNeeded, CAPS, PLATFORMS, OPEN_STEP, UPDATE_STEP };
