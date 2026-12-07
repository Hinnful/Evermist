'use strict';

/*
 * A `node --test` reporter that runs beside the usual one and prints nothing: it appends every failing test to
 * `.harness/test-reds.jsonl` in the main checkout, one JSON line each. It reads the runner's own events, so a run
 * piped through tail or grep is still counted. A red caught during work is a mistake the suite stopped before it
 * reached CI; `testEdited` marks a red on a test file with uncommitted edits, which is a test being written or a
 * red-first proof, not a catch. Silent in CI. Fail-open.
 *
 * Copied into the project by the harness `setup` skill. package.json:
 *   "test": "node --test --test-reporter=spec --test-reporter-destination=stdout
 *            --test-reporter=./tools/test-reds-reporter.js --test-reporter-destination=stderr"
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function mainCheckout(cwd) {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  return path.dirname(common);
}

function record(reds) {
  if (!reds.length || process.env.CI) return;
  const cwd = process.cwd();
  const root = mainCheckout(cwd);
  let dirty = '';
  try { dirty = execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' }); } catch { /* not a checkout */ }
  const edited = new Set(dirty.split('\n').map((l) => l.slice(3).trim()).filter(Boolean));
  const time = new Date().toISOString();
  const lines = reds.map((r) => JSON.stringify({
    time, session: process.env.CLAUDE_CODE_SESSION_ID, worktree: path.relative(root, cwd) || '.', ...r, testEdited: edited.has(r.file),
  }) + '\n');
  fs.mkdirSync(path.join(root, '.harness'), { recursive: true });
  fs.appendFileSync(path.join(root, '.harness', 'test-reds.jsonl'), lines.join(''));
}

module.exports = async function* testRedsReporter(source) {
  const reds = [];
  for await (const event of source) {
    const d = event.data || {};
    if (event.type !== 'test:fail' || !d.file || (d.details && d.details.type === 'suite')) continue;
    reds.push({ file: path.relative(process.cwd(), d.file).split(path.sep).join('/'), line: d.line, title: d.name });
  }
  try { record(reds); } catch { /* fail-open */ }
};
