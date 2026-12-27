'use strict';

// The local gate, stamped with the app's files it ran on. `/release` runs it as `release.gate`; it runs the same
// checks the release gate runs in CI, here on the working files: `npm test`, lint, the size guards, the components
// catalog (tools/catalog.html) through board-check, its live examples' rules through behaviour-check, and the rig's blocker
// set at low priority. A clean run writes the stamp, and ship.js
// refuses a release whose app files changed since. CI adds the packaged app and the other platforms.
//
//   node .claude/commit/gateStamp.js [--full]
//
// The catalog, its rules and the blocker set run only when the change touches what they check: the app, the rig,
// or the catalog itself. A change to tests, docs or other tools runs unit tests, lint and size guards
// alone. `--full` runs all of them anyway.
//
// Exit 0 clean and stamped, 1 when a check failed (nothing is stamped).

const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { sessionCheckout, runDir } = require('./shipRules.js');

// Rewritten by every npm test and rig run, and changes no screen.
const SKIP = new Set(['src/ui/changelogData.js']);
const STAMP = 'gate-passed.json';

// The app is every path the build ships, read from package.json's `build.files` so the main process (electron/,
// main.js, preload.js) counts too and a new entry there needs no second list here.
const globRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  .replace(/\*\*\//g, '\0').replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*').replace(/\0/g, '(?:.*/)?') + '$');

// In order, as electron-builder reads them: the last pattern a path matches decides, so a `!` exclusion can be
// taken back by an include after it (pdfjs-dist).
function shipped(root) {
  const globs = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).build.files
    .map((g) => (g.startsWith('!') ? { keep: false, re: globRe(g.slice(1)) } : { keep: true, re: globRe(g) }));
  return (p) => {
    const n = String(p).replace(/\\/g, '/');
    if (!n || SKIP.has(n)) return false;
    let keep = false;
    for (const g of globs) if (g.re.test(n)) keep = g.keep;
    return keep;
  };
}

const isApp = shipped(path.join(__dirname, '..', '..'));

function appHash(root) {
  const inApp = shipped(root);
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(inApp).sort();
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

// Every file this change touches against the base branch, committed or not.
function changedPaths(root) {
  const run = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  let base = 'HEAD';
  try { base = run('merge-base', 'HEAD', 'main')[0] || 'HEAD'; } catch { /* no main: fall back to uncommitted */ }
  return [...new Set([...run('diff', '--name-only', base), ...run('ls-files', '--others', '--exclude-standard')])];
}

const checkedByBoardOrRig = (p) => isApp(p) || p.startsWith('tools/rig/') || p === 'tools/catalog.html' || p.startsWith('tools/catalog/') ||
  ['tools/board-check.js', 'tools/behaviour-check.js', 'tools/headless.js'].includes(p);

function main() {
  const root = path.join(__dirname, '..', '..');
  const win = process.platform === 'win32';
  const npm = win ? 'npm.cmd' : 'npm';
  const node = (file, ...args) => [process.execPath, [path.join(root, file), ...args]];
  const full = process.argv.includes('--full') || changedPaths(root).some(checkedByBoardOrRig);
  const steps = [
    ['unit tests', npm, ['test']],
    ['lint', npm, ['run', 'lint']],
    ['size guards', ...node('tools/check-guards.js')],
    ...(full ? [
      ['catalog', ...node('tools/board-check.js', path.join(root, 'tools', 'catalog.html') + '?all')],
      ['behaviour', ...node('tools/behaviour-check.js')],
      ['blockers', npm, ['run', 'rig', '--', 'blockers', '--low-priority']],
    ] : []),
  ];
  if (!full) console.log('gate: the change touches no app, rig or catalog file; catalog, behaviour and blockers skipped');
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
  const run = runDir(sessionCheckout(root) || root, process.env.CLAUDE_CODE_SESSION_ID);
  fs.mkdirSync(run, { recursive: true });
  fs.writeFileSync(path.join(run, STAMP), JSON.stringify({ time: new Date().toISOString(), hash: appHash(root), times }) + '\n');
  console.log('gate: clean (' + times.join(', ') + '), stamped for ship.js');
}

if (require.main === module) main();

module.exports = { isApp, appHash, STAMP };
