'use strict';

// The local gate, stamped with the app's files it ran on. /commit runs this file; it runs the same checks the release
// gate runs in CI, here on the working files: `npm test`, lint, the size guards, the components page through
// board-check, and the rig's blocker set at low priority. A clean run writes the stamp, and ship.js refuses a release
// whose app files changed since. CI adds the packaged app and the other platforms.
//
//   node .claude/commit/gateStamp.js
//
// Exit 0 clean and stamped, 1 when a check failed (nothing is stamped).

const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { runRoot } = require('./runRoot.js');
const { runDir } = require('./shipRules.js');

// Rewritten by every npm test and rig run, and changes no screen.
const SKIP = new Set(['src/ui/changelogData.js']);
const APP = ['src', 'index.html', 'stage.html', 'splash.html'];
const STAMP = 'gate-passed.json';

const isApp = (p) => { const n = String(p).replace(/\\/g, '/'); return !SKIP.has(n) && (n.startsWith('src/') || /^(index|stage|splash)\.html$/.test(n)); };

function appHash(root) {
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', ...APP], { cwd: root, encoding: 'utf8' })
    .split('\n').filter((f) => f && !SKIP.has(f)).sort();
  const h = crypto.createHash('sha256');
  for (const f of files) {
    const p = path.join(root, f);
    if (!fs.existsSync(p)) continue;
    h.update(f + '\0');
    h.update(fs.readFileSync(p));
    h.update('\0');
  }
  return h.digest('hex');
}

function main() {
  const root = path.join(__dirname, '..', '..');
  const win = process.platform === 'win32';
  const npm = win ? 'npm.cmd' : 'npm';
  const node = (file, ...args) => [process.execPath, [path.join(root, file), ...args]];
  const steps = [
    ['unit tests', npm, ['test']],
    ['lint', npm, ['run', 'lint']],
    ['size guards', ...node('tools/check-guards.js')],
    ['components page', ...node('tools/board-check.js', path.join(root, 'tools', 'specimen.html'))],
    ['blockers', npm, ['run', 'rig', '--', 'blockers', '--low-priority']],
  ];
  const times = [];
  try {
    for (const [name, cmd, args] of steps) {
      const t0 = Date.now();
      const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', shell: win && cmd === npm });
      const secs = ((Date.now() - t0) / 1000).toFixed(0);
      times.push(name + ' ' + secs + 's');
      if (r.status !== 0) { console.log('gate: ' + name + ' is red (' + times.join(', ') + '), nothing stamped'); process.exitCode = 1; return; }
    }
  } finally {
    // npm test and the rig regenerate the What's new list, which is never committed.
    spawnSync('git', ['checkout', '--', 'src/ui/changelogData.js'], { cwd: root, stdio: 'ignore' });
  }
  const run = runDir(runRoot(root) || root, process.env.CLAUDE_CODE_SESSION_ID);
  fs.mkdirSync(run, { recursive: true });
  fs.writeFileSync(path.join(run, STAMP), JSON.stringify({ time: new Date().toISOString(), hash: appHash(root), times }) + '\n');
  console.log('gate: clean (' + times.join(', ') + '), stamped for ship.js');
}

if (require.main === module) main();

module.exports = { isApp, appHash, STAMP };
