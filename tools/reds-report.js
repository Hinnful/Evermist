'use strict';

/*
 * Reads `.harness/test-reds.jsonl` (written by `tools/test-reds-reporter.js`) and prints the unit-test review
 * of BACKLOG 335: real catches per test file, and the test files that caught nothing while their code changed.
 * Read-only. `node tools/reds-report.js [--since=YYYY-MM-DD] [--log=path]`.
 *
 * A catch is one episode: the reds of one session, worktree and test file, counted once however many times
 * the run was repeated. An episode is `confirmed` when a later `fixed` line says the app code changed,
 * `test-only` when only tests changed, `open` when no green run followed, and `legacy` when the red predates
 * the `fixed` lines. Reds on a test file with uncommitted edits, or restored after the fact, are not catches.
 * Sessions to drop (a failure from the machine, not the code) go in `.harness/test-reds-ignore.json` as
 * `[{"session": "...", "file": "test/x.test.js"}]`; a missing `file` drops the whole session.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3) || null;

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

const root = path.dirname(git(['rev-parse', '--path-format=absolute', '--git-common-dir']).trim());
const logPath = arg('log') || path.join(root, '.harness', 'test-reds.jsonl');
const readJson = (p, fb) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fb; } };
const rows = fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const ignore = readJson(path.join(root, '.harness', 'test-reds-ignore.json'), []);
const ignored = (r) => ignore.some((i) => i.session === r.session && (!i.file || i.file === r.file));
const since = arg('since') || rows[0].time.slice(0, 10);

const reds = rows.filter((r) => !r.fixed && !r.backfilled && r.testEdited === false && !ignored(r));
const fixes = rows.filter((r) => r.fixed);
const key = (r) => `${r.session}|${r.worktree}|${r.file}`;

const episodes = new Map();
for (const r of reds) {
  const e = episodes.get(key(r)) || { file: r.file, first: r.time, runs: new Set() };
  e.runs.add(r.time);
  episodes.set(key(r), e);
}
const firstFix = fixes.length ? fixes.map((f) => f.time).sort()[0] : null;
for (const [k, e] of episodes) {
  const fix = fixes.filter((f) => key(f) === k && f.time > e.first).sort((a, b) => (a.time < b.time ? -1 : 1))[0];
  e.status = fix ? (fix.kind === 'app' ? 'confirmed' : 'test-only') : (!firstFix || e.first < firstFix ? 'legacy' : 'open');
}

const perFile = {};
for (const e of episodes.values()) {
  const p = perFile[e.file] || (perFile[e.file] = { confirmed: 0, 'test-only': 0, open: 0, legacy: 0, runs: 0 });
  p[e.status]++;
  p.runs += e.runs.size;
}

// The code a test covers: the non-test files it requires directly, else the file of the same name.
function sourcesOf(testFile) {
  const abs = path.join(root, testFile);
  const found = new Set();
  for (const m of fs.readFileSync(abs, 'utf8').matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    for (const ext of ['', '.js', '/index.js']) {
      const p = path.relative(root, path.resolve(path.dirname(abs), m[1] + ext)).split(path.sep).join('/');
      if (fs.existsSync(path.join(root, p)) && fs.statSync(path.join(root, p)).isFile() && !p.startsWith('test/')) {
        found.add(p); break;
      }
    }
  }
  if (!found.size) {
    const name = path.basename(testFile).replace(/\.test\.js$/, '.js');
    for (const f of git(['ls-files', `*/${name}`]).split('\n').filter((f) => f && !f.startsWith('test/'))) found.add(f);
  }
  return [...found];
}

const commits = (files) => (files.length ? git(['log', 'main', `--since=${since}`, '--format=%h', '--', ...files]).split('\n').filter(Boolean).length : 0);

const tests = fs.readdirSync(path.join(root, 'test')).filter((f) => f.endsWith('.test.js')).map((f) => `test/${f}`);
const quiet = [];
const unmapped = [];
for (const t of tests) {
  const p = perFile[t];
  if (p && (p.confirmed || p.legacy)) continue;
  const src = sourcesOf(t);
  if (!src.length) { unmapped.push(t); continue; }
  const n = commits(src);
  if (n) quiet.push({ t, n, src });
}
quiet.sort((a, b) => b.n - a.n);

const out = [];
const sum = (s) => [...episodes.values()].filter((e) => e.status === s).length;
out.push(`Log: ${rows.length} lines since ${rows[0].time.slice(0, 10)}; window since ${since}.`);
out.push(`Real reds (test file not edited): ${reds.length} lines, ${episodes.size} episodes: ` +
  `${sum('confirmed')} confirmed, ${sum('test-only')} test-only, ${sum('open')} open, ${sum('legacy')} legacy (before the fixed lines).`);
out.push(`Not counted: ${rows.filter((r) => r.testEdited === true).length} on an edited test, ` +
  `${rows.filter((r) => r.backfilled).length} restored, ${rows.filter(ignored).length} ignored.`);
out.push('', 'Catches per test file (episodes: confirmed / legacy / open / test-only; runs):');
for (const [f, p] of Object.entries(perFile).sort((a, b) => (b[1].confirmed + b[1].legacy) - (a[1].confirmed + a[1].legacy))) {
  out.push(`  ${f}: ${p.confirmed} / ${p.legacy} / ${p.open} / ${p['test-only']}; ${p.runs} runs`);
}
out.push('', `Test files with no catch whose code changed since ${since} (${quiet.length} of ${tests.length}), most commits first:`);
for (const q of quiet) out.push(`  ${q.t}: ${q.n} commits in ${q.src.join(', ')}`);
out.push('', `Test files with no code found, to check by hand (${unmapped.length}):`);
for (const t of unmapped) out.push(`  ${t}`);
console.log(out.join('\n'));
