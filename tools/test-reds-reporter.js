'use strict';

/*
 * A `node --test` reporter that runs beside the usual one and prints nothing: it appends every failing test to
 * `.harness/test-reds.jsonl` in the main checkout, one JSON line each. It reads the runner's own events, so a run
 * piped through tail or grep is still counted. A red caught during work is a mistake the suite stopped before it
 * reached CI; `testEdited` marks a red on a test file with uncommitted edits, which is a test being written or a
 * red-first proof, not a catch. Silent in CI. Fail-open.
 *
 * It also records the fix. The first later run in the same worktree where that test file passes appends a
 * `{fixed: true}` line with the files that changed since the red (`changed`) and `kind`: `app` when any of them is
 * not under `test/`, `test` when only tests changed. Open reds wait in `.harness/open-reds.json`.
 * A run counts only when it goes through this reporter: `npm test -- test/x.test.js` for one file, since a bare
 * `node --test` loads no reporter.
 *
 * Copied into the project by the harness `setup` skill. package.json:
 *   "test": "node --test --test-reporter=spec --test-reporter-destination=stdout
 *            --test-reporter=./tools/test-reds-reporter.js --test-reporter-destination=stderr"
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const STALE_MS = 30 * 24 * 3600 * 1000;

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

function mainCheckout(cwd) {
  return path.dirname(git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']).trim());
}

// file -> "added deleted" for tracked changes against `base`
function numstat(cwd, base) {
  const out = {};
  for (const l of git(cwd, ['diff', base, '--numstat']).split('\n')) {
    const [a, d, ...f] = l.split('\t');
    if (f.length) out[f.join('\t')] = `${a} ${d}`;
  }
  return out;
}

function untracked(cwd) {
  return git(cwd, ['status', '--porcelain']).split('\n').filter((l) => l.startsWith('??')).map((l) => l.slice(3).trim())
    .filter((f) => !f.startsWith('.harness/'));
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function record(reds, passed) {
  if (process.env.CI) return;
  const cwd = process.cwd();
  const root = mainCheckout(cwd);
  const dir = path.join(root, '.harness');
  const statePath = path.join(dir, 'open-reds.json');
  const open = readJson(statePath, {});
  const worktree = path.relative(root, cwd) || '.';
  const time = new Date().toISOString();
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  const failedFiles = new Set(reds.map((r) => r.file));
  const lines = [];
  let touched = false;

  const mine = Object.keys(open).filter((k) => open[k].worktree === worktree);
  const closing = mine.filter((k) => passed.has(open[k].file) && !failedFiles.has(open[k].file));
  if (closing.length) {
    const fresh = untracked(cwd);
    for (const k of closing) {
      const o = open[k];
      const now = numstat(cwd, o.head);
      const changed = Object.keys(now).filter((f) => now[f] !== o.stat[f])
        .concat(fresh.filter((f) => !o.untracked.includes(f))).sort();
      lines.push(JSON.stringify({
        time, session, worktree, file: o.file, fixed: true, redTime: o.time, changed,
        kind: changed.some((f) => !f.startsWith('test/')) ? 'app' : 'test',
      }));
      delete open[k];
    }
    touched = true;
  }

  if (reds.length) {
    const dirty = git(cwd, ['status', '--porcelain']);
    const edited = new Set(dirty.split('\n').map((l) => l.slice(3).trim()).filter(Boolean));
    let head = null;
    let stat = null;
    let loose = null;
    for (const r of reds) {
      lines.push(JSON.stringify({ time, session, worktree, ...r, testEdited: edited.has(r.file) }));
      const k = `${worktree}|${r.file}`;
      if (open[k]) continue;
      if (!head) {
        head = git(cwd, ['rev-parse', 'HEAD']).trim();
        stat = numstat(cwd, 'HEAD');
        loose = untracked(cwd);
      }
      open[k] = { worktree, file: r.file, time, head, stat, untracked: loose };
      touched = true;
    }
  }

  if (!lines.length && !touched) return;
  for (const k of Object.keys(open)) if (Date.parse(open[k].time) < Date.now() - STALE_MS) delete open[k];
  fs.mkdirSync(dir, { recursive: true });
  if (lines.length) fs.appendFileSync(path.join(dir, 'test-reds.jsonl'), lines.join('\n') + '\n');
  fs.writeFileSync(statePath, JSON.stringify(open));
}

module.exports = async function* testRedsReporter(source) {
  const reds = [];
  const passed = new Set();
  for await (const event of source) {
    const d = event.data || {};
    if (!d.file || (d.details && d.details.type === 'suite')) continue;
    const file = path.relative(process.cwd(), d.file).split(path.sep).join('/');
    if (event.type === 'test:pass') passed.add(file);
    else if (event.type === 'test:fail') reds.push({ file, line: d.line, title: d.name });
  }
  try { record(reds, passed); } catch { /* fail-open */ }
};
