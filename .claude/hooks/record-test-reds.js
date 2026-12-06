#!/usr/bin/env node
'use strict';

/*
 * Records every unit test that fails in a Bash run, so the suite's worth is counted, not guessed:
 * a red that caught a real mistake during work never reaches CI. One line per failing test in the
 * main checkout's `.claude/private/test-reds.jsonl`. `testEdited` says the test file had uncommitted
 * edits at the time, which marks a red-first proof or a test being written, not a catch.
 *
 * PostToolUse and PostToolUseFailure on Bash: a red run exits non-zero and only the second fires.
 * Never blocks. Fail-open on any internal error.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { readStdin } = require('./guard-lib');
const { runRoot } = require('../commit/runRoot');

// Node's spec reporter names each failure as "test at <file>:<line>:<col>" then "✖ <title> (<ms>)".
function parseReds(text) {
  const out = [];
  const re = /^test at (test\/[\w.-]+\.test\.js):(\d+):\d+\r?\n✖ (.+?) \([\d.]+m?s\)/gm;
  for (const m of String(text).matchAll(re)) out.push({ file: m[1], line: Number(m[2]), title: m[3] });
  return out;
}

const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);

function main() {
  const p = readStdin();
  if (p.tool_name !== 'Bash') return;
  const command = String((p.tool_input && p.tool_input.command) || '');
  if (!/node\s+--test|npm\s+(run\s+)?test|gateStamp/.test(command)) return;
  const cwd = p.cwd || process.cwd();
  const reds = parseReds(strings([p.tool_response, p.error]).join('\n')).filter((r) => fs.existsSync(path.join(cwd, r.file)));
  if (!reds.length) return;
  const root = runRoot(cwd);
  if (!root) return;
  let dirty = '';
  try { dirty = execFileSync('git', ['status', '--porcelain', '--', 'test/'], { cwd, encoding: 'utf8' }); } catch { /* not a checkout */ }
  const time = new Date().toISOString();
  const lines = reds.map((r) => JSON.stringify({ time, session: p.session_id, worktree: path.relative(root, cwd) || '.', ...r,
    testEdited: dirty.split('\n').some((l) => l.slice(3).trim() === r.file) }) + '\n');
  fs.mkdirSync(path.join(root, '.claude', 'private'), { recursive: true });
  fs.appendFileSync(path.join(root, '.claude', 'private', 'test-reds.jsonl'), lines.join(''));
}

if (require.main === module) {
  try {
    main();
  } catch {
    /* fail-open */
  }
  process.exit(0);
}

module.exports = { parseReds };
