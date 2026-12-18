'use strict';

// SessionStart: a session that pushed a release and was closed, or whose PC was off, finds it unfinished when it comes
// back. The app's CI monitor may never replay what happened while it was away, and a release whose main waits for its
// Mac stays open until the session reruns the Mac or finishes it without (.claude/commit/release.md, "On red").
// Fail-open: any error prints nothing.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  const rules = require('../commit/shipRules.js');
  const root = rules.sessionCheckout(input.cwd || process.cwd());
  const pushed = JSON.parse(fs.readFileSync(path.join(rules.runDir(root, input.session_id), 'pushed.json'), 'utf8'));
  const branch = String(pushed.branch || '');
  if (/^(release|change)\//.test(branch)) {
    const live = execFileSync('git', ['ls-remote', '--heads', 'origin', 'refs/heads/' + branch], { cwd: root, encoding: 'utf8', timeout: 8000 }).trim();
    if (live) {
      const text = `This session's push ${branch} is still on origin: its run has not finished, or main waits for its Mac. ` +
        `Find its run (gh run list --branch ${branch} --limit 1) and run node tools/ci-jobs.js next <run id>, then act on it as ` +
        '.claude/commit/release.md "On red" says.';
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }));
    }
  }
} catch { /* nothing pushed from this session, offline, or not a checkout */ }
