'use strict';

// shipRules.js - the pure verdicts behind ship.js and check-notes.js, and the run folder they share with the
// harness plugin. Each verdict returns an error string, or null when the rule holds. No disk, no git, no clock.

const { execFileSync } = require('child_process');
const crypto = require('crypto');
const path = require('path');
const { state } = require('../../tools/ci-jobs.js');

const norm = (p) => String(p).replace(/\\/g, '/');

// The notes as ship.js will commit them, so a CRLF save or a trailing newline is not an edit. The Summary's
// version prefix is left out: ship.js renumbers it when another release took the number, and the yes stands.
const VERSION_PREFIX = /^\d+\.\d+\.\d+(?= - )/;
const notesHash = (text) => crypto.createHash('sha256').update(String(text).replace(/\r/g, '').trim().replace(VERSION_PREFIX, '')).digest('hex');
const renumber = (text, version) => String(text).replace(VERSION_PREFIX, version);

// The size of the bump from one version to another, and that bump replayed on a newer base.
function bumpKind(from, to) {
  const [a, b] = [from, to].map((v) => String(v).split('.').map(Number));
  if (b[0] !== a[0]) return 'major';
  if (b[1] !== a[1]) return 'minor';
  return b[2] !== a[2] ? 'patch' : null;
}
function bump(version, kind) {
  const [M, m, p] = String(version).split('.').map(Number);
  return kind === 'major' ? `${M + 1}.0.0` : kind === 'minor' ? `${M}.${m + 1}.0` : `${M}.${m}.${p + 1}`;
}

// The checkout a session works in: its worktree, or the main checkout. Run folders live there, because Claude
// Desktop refuses a worktree session's write into the main checkout.
function sessionCheckout(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: cwd || process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

// The harness plugin's run folder for a session: it writes last-user-message, notes.txt and notes-passed.json there.
const runDir = (root, id) => path.join(root, '.harness', 'runs', String(id || 'local').replace(/[^\w-]/g, ''));

// The DM's yes: notes that passed the checker unchanged, then a message of theirs after that.
// An amend touching nothing that ships carries a fix, not new news, so it needs no yes. Nor does an amend that keeps
// the pushed version's notes word for word: the DM's yes covered that version, and a red gate's fix is amended under
// it (the DM's order, 2026-12-18). `geronimo` is the DM's code word, recorded by the plugin's hook as `geronimo` in
// the run folder: every release of that session ships unasked.
function yesCheck({ stamp, currentHash, lastUserMs, amend, paths, isPackaged, geronimo, pushedHash }) {
  if (geronimo) return null;
  if (amend && paths.length && !paths.some((p) => isPackaged(norm(p)))) return null;
  if (amend && pushedHash && pushedHash === currentHash) return null;
  const how = 'Show the notes to the DM and wait for their yes in a new message, then run ship.js again.';
  if (!stamp || !stamp.time) return 'the notes have not passed check-notes.js in this session. Run it first. ' + how;
  if (stamp.hash !== currentHash) return 'notes.txt changed after check-notes.js passed it. Run the checker again. ' + how;
  const passedMs = Date.parse(stamp.time);
  if (!(lastUserMs > passedMs)) return 'the DM has not sent a message since the notes passed. ' + how;
  return null;
}

// An amend keeps the backlog the first commit carried, so only a fresh release is held to it.
function backlogCheck({ branch, paths, noBacklog, amend }) {
  if (noBacklog || amend || !branch.startsWith('release/')) return null;
  if (paths.some((p) => norm(p) === 'docs/BACKLOG.md')) return null;
  return 'a release must carry docs/BACKLOG.md (close what shipped, file what was deferred). Add it to the paths, or pass --no-backlog when the backlog truly has nothing to change.';
}

// The Definition of Done's numbered lines, each with its continuation lines joined.
function dodLines(text) {
  const m = String(text).replace(/\r/g, '').match(/^## Definition of Done\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  if (!m) return null;
  const lines = [];
  for (const row of m[1].split('\n')) {
    const n = row.match(/^(\d+)\.\s+(.*)$/);
    if (n) lines.push({ n: +n[1], text: n[2] });
    else if (lines.length && /^\s+\S/.test(row)) lines[lines.length - 1].text += ' ' + row.trim();
    else if (lines.length && !row.trim()) lines.push(null);
  }
  return lines.filter(Boolean);
}

// How a line was proven, as the session marked it after checking: the rig doing what the DM does, a unit
// test for pure logic, the DM's eye, or a part nothing can reach with the check made around it.
const VERDICT = /\[(?:rig|unit):\s*[^\]\s][^\]]*\]\s*$|\[eye\]\s*$|\[unreachable:\s*[^;\]]+;\s*around:\s*[^\]\s][^\]]*\]\s*$/;
// A line the DM acts on reads "does → sees"; only a unit-tested line may be about logic alone.
const USER_LINE = /→/;

// A release ships only when every DoD line of every spec it carries says how it was proven.
function acceptCheck({ branch, amend, accept }) {
  if (amend || !String(branch).startsWith('release/')) return null;
  if (!accept || !accept.length) return 'a release needs --accept <spec> for each item it ships: the spec whose Definition of Done was checked, line by line. A small item gets a short spec too.';
  const bad = [];
  for (const { file, text } of accept) {
    const lines = dodLines(text);
    if (!lines || !lines.length) { bad.push(file + ': no numbered Definition of Done'); continue; }
    const open = lines.filter((l) => !VERDICT.test(l.text)).map((l) => l.n);
    if (open.length) bad.push(file + ': line ' + open.join(', ') + ' carries no [rig: …], [unit: …], [eye] or [unreachable: …; around: …]');
    const flat = lines.filter((l) => /\[(rig|eye|unreachable)/.test(l.text) && !USER_LINE.test(l.text)).map((l) => l.n);
    if (flat.length) bad.push(file + ': line ' + flat.join(', ') + ' is not written as what the DM does → what the DM sees');
  }
  return bad.length ? 'acceptance not proven - ' + bad.join('; ') : null;
}

// A test or a rig scenario edited to turn a run green must be named in disclosure.txt.
const isTestEdit = (p) => /^(test\/|tools\/rig\/scenarios\/)/.test(norm(p));

function disclosureCheck({ amend, paths, disclosure }) {
  if (!amend) return null;
  const text = norm(disclosure || '');
  const missing = paths.map(norm).filter((p) => isTestEdit(p) && !text.includes(p));
  if (!missing.length) return null;
  return 'this amend edits ' + missing.join(', ') + ' without disclosing it. Write one line per file to disclosure.txt in this session\'s run folder: which test, and why the old expectation was wrong.';
}

// Every release pulls the newest Electron the package.json range allows; a change/** commit never touches it.
// Once HEAD is this release's commit it keeps its Electron: a re-run, or an amend, would otherwise
// pull one published since and commit it twice under one version.
const updatesElectron = ({ branch, committed }) => String(branch).startsWith('release/') && !committed;

// The lock rides in the commit only when it differs from HEAD, so a re-run after the commit stages nothing.
function withLock(paths, lockDirty) {
  if (!lockDirty || paths.some((p) => norm(p) === 'package-lock.json')) return paths;
  return paths.concat('package-lock.json');
}

// The Electron a package-lock.json installs, or null when it has none.
const lockedElectron = (lock) => ((((lock && lock.packages) || {})['node_modules/electron']) || {}).version || null;

// The pull request command the session runs itself, quoted for a POSIX shell.
const shq = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
const prCreateCommand = (branch, title, bodyFile) =>
  ['gh pr create --base main --head', shq(branch), '--title', shq(title), '--body-file', shq(String(bodyFile).replace(/\\/g, '/'))].join(' ');

// ⚠ THE APP ARMS AUTO-FIX ONLY FOR A PULL REQUEST IT WATCHED THIS SESSION OPEN. A release retried from
// a new session found the old session's pull request still open, reused it, and could not arm the
// monitor. Keep an open one only when this session pushed the branch before; close any other and open anew.
function prStep({ open, ownBranch, branch, title, bodyFile }) {
  if (open && ownBranch === branch) return { url: open.url };
  const create = prCreateCommand(branch, title, bodyFile);
  if (!open) return { run: create };
  return { run: 'gh pr close ' + open.number + ' --comment ' + shq('Superseded by a pull request this session opens, so its CI monitor can be armed.') + ' && ' + create };
}

// A release's Mac joins it after Windows and Linux, or the release goes without it. Report only: the line naming the
// newest release with no latest-mac.yml and why, or null. `runs` is release.yml's run list, newest first; the run is
// matched by its title, the release commit's "<version> - " subject, never by being newest. `jobsOf(run)` lists that
// run's jobs from the REST API, which carries the runner name.
function macReport({ release, runs, jobsOf }) {
  if (!release || !release.tagName) return null;
  if ((release.assets || []).some((a) => a.name === 'latest-mac.yml')) return null;
  const tag = release.tagName;
  const run = (runs || []).find((r) => (r.displayTitle || '').startsWith(tag.replace(/^v/, '') + ' - '));
  const mac = run ? (jobsOf(run) || []).find((j) => j.name === 'Mac') : null;
  const s = state(mac);
  const how = !run ? 'no release run was found for it'
    : s === 'absent' ? 'its release run has no Mac job: ' + run.url
      : s === 'red' ? 'its Mac job failed: ' + run.url
        : s === 'running' ? 'its Mac job is still running: ' + run.url
          : 'GitHub gave its Mac job no machine: ' + run.url;
  return tag + ' has no Mac installer (no latest-mac.yml); ' + how;
}

// Releases another session left waiting only for their Mac: the tag exists, so Windows and Linux are out, and the
// branch is still on origin, so main has not moved. ship.js finishes them without Mac instead of waiting for hours.
const macPending = (busy, tagged) => busy.filter((b) => /^release\/\d+\.\d+\.\d+$/.test(b) && tagged(b.slice('release/'.length)));

module.exports = { macReport, macPending, renumber, bumpKind, bump, dodLines, acceptCheck, updatesElectron, withLock, lockedElectron, prStep, prCreateCommand, notesHash, sessionCheckout, runDir, yesCheck, backlogCheck, disclosureCheck, isTestEdit };
