#!/usr/bin/env node
'use strict';

/*
 * Commit guard - a commit happens only when the DM asks for one. Refuses the steps that start a
 * /commit run (the notes, the filer, the skill itself) until a message of the DM's asks to commit;
 * record-user-message.js writes that marker, and a push since it spends it.
 *
 * gateStamp.js and ship.js stay open: a red gate's fix re-runs them on a commit the DM already asked for.
 *
 * PreToolUse; exit 2 is the only channel that reaches the model. Fail-open on any internal error.
 */

const fs = require('fs');
const path = require('path');
const { readStdin, ROOT } = require('./guard-lib');
const { runDir, sessionIds } = require('../commit/shipRules');
const { runRoot } = require('../commit/runRoot');

// The step a tool call would start, or null.
function commitStep(p) {
  const t = p.tool_input || {};
  if ((p.tool_name === 'Write' || p.tool_name === 'Edit') && /\.claude[\\/]commit[\\/]runs[\\/][^\\/]+[\\/]notes\.txt$/.test(String(t.file_path || ''))) return 'writing the release notes';
  if (p.tool_name === 'Agent' && t.subagent_type === 'filer') return 'the filer';
  if (p.tool_name === 'Skill' && /^commit$/i.test(String(t.skill || ''))) return '/commit';
  return null;
}

const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };

// Asked: a marker newer than the last push.
function asked(dir) {
  const ask = mtime(path.join(dir, 'commit-asked'));
  return ask > 0 && ask > mtime(path.join(dir, 'pushed.json'));
}

function main() {
  const p = readStdin();
  const step = commitStep(p);
  if (!step) process.exit(0);
  const root = runRoot(p.cwd) || ROOT;
  if (sessionIds(p, process.env).some((id) => asked(runDir(root, id)))) process.exit(0);
  process.stderr.write(
    'COMMIT GUARD - refused: ' + step + '.\n\n' +
      'A commit happens only when the DM asks for one. Keep working, end the turn with what changed and\n' +
      'what was checked, and offer no commit or push.\n'
  );
  process.exit(2);
}

if (require.main === module) {
  try {
    main();
  } catch {
    process.exit(0);
  }
}

module.exports = { commitStep, asked };
