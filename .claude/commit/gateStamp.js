'use strict';

// The local gate, stamped with the app's files it ran on. `/release` runs it as `release.gate`, on the working files:
// unit tests, lint and the size guards always, and the rest only for a change that can break it (gateSteps below).
// A clean run writes the stamp, and ship.js refuses a release whose app files changed since. CI adds the packaged app and
// the other platforms.
//
//   node .claude/commit/gateStamp.js [--full]
//
// The gate must stay short: the walks over the whole app (WALKS in tools/rig/run.js) and the exam (tools/exam.js) are run
// by hand and never belong here, since a sweep of every screen grows with the app.
// `--full` runs every step whatever changed.
//
// Exit 0 clean and stamped, 1 when a check failed (nothing is stamped).

const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { sessionCheckout, runDir } = require('./shipRules.js');
const { changedPaths, changeScope, isEmpty, behaviourFiles } = require('../../tools/catalog-scope.js');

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

const ROOT = path.join(__dirname, '..', '..');
const win = process.platform === 'win32';
const npm = win ? 'npm.cmd' : 'npm';

const drivesTheApp = (p) => isApp(p) || p.startsWith('tools/rig/');

// The gate's steps for a change to these paths, in order, as { name, cmd, args }; `full` takes every step, the catalog whole.
// `scope` is what of the catalog the change can have moved (tools/catalog-scope.js); board-check reads the same by itself.
// test/heldBy.test.js reads the same list, so a check left out of it holds no rule.
function gateSteps(changed, full = false, scope = full ? null : changeScope(ROOT, changed)) {
  const acts = behaviourFiles(ROOT);
  const node = (name, file, ...args) => ({ name, cmd: process.execPath, args: [path.join(ROOT, file), ...args] });
  return [
    { name: 'unit tests', cmd: npm, args: ['test'] },
    { name: 'lint', cmd: npm, args: ['run', 'lint'] },
    node('size guards', 'tools/check-guards.js'),
    ...(full ? [node('catalog', 'tools/board-check.js', path.join(ROOT, 'tools', 'catalog.html') + '?all')] : isEmpty(scope) ? [] : [node('catalog', 'tools/board-check.js', '--changed')]),
    ...(full || changed.some((p) => acts.has(p)) ? [node('behaviour', 'tools/behaviour-check.js')] : []),
    ...(full || changed.some(drivesTheApp) ? [{ name: 'blockers', cmd: npm, args: ['run', 'rig', '--', 'blockers', '--low-priority'] }] : []),
  ];
}

function main() {
  const root = ROOT;
  const steps = gateSteps(changedPaths(root), process.argv.includes('--full')), runs = (name) => steps.some((s) => s.name === name);
  const skipped = [['catalog', 'nothing of the interface moved'], ['behaviour', 'no part its rules are performed on changed'], ['blockers', 'no app or rig file changed']]
    .filter(([name]) => !runs(name)).map(([name, why]) => name + ': ' + why);
  if (skipped.length) console.log('gate: skipped, ' + skipped.join('; '));
  const times = [];
  try {
    for (const { name, cmd, args } of steps) {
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
  console.log('gate: clean (' + times.join(', ') + '), stamped for ship.js' + (skipped.length ? '; ' + skipped.join('; ') : ''));
}

if (require.main === module) main();

module.exports = { isApp, appHash, STAMP, gateSteps };
