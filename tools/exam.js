#!/usr/bin/env node
'use strict';

// exam.js - can the design system's checks fail? Seeds one fault at a time (exam/faults.js) into a scratch copy, runs the
// unit tests and lint there, and asks whether the check that owns the rule went red. A red from any other check is luck.
//
//   node tools/exam.js [--only <id,id>] [--json]
//
// Exit 0 when every fault is caught by its own check, 1 when one is not, 2 when the exam could not run. The working tree
// is only read. The tests run bare, never by `npm test`, whose reporter would log the exam's reds as real ones.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, execFileSync } = require('child_process');
const { GROUPS } = require('./exam/faults');
const { applyEdit, judge, tally } = require('./exam/judge');

const ROOT = path.join(__dirname, '..');
const BIG = 1 << 28;
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: BIG, stdio: ['ignore', 'pipe', 'inherit'] });

// The working tree as it stands, edits and new files included. A clone, because some tests read old commits; never a
// `git worktree`, which would write itself into the owner's repository.
function scratchCopy(dir) {
  git(ROOT, 'clone', '--quiet', '--shared', ROOT, dir);
  for (const f of git(dir, 'ls-files', '-z').split('\0').filter(Boolean)) if (!fs.existsSync(path.join(ROOT, f))) fs.rmSync(path.join(dir, f));
  for (const f of git(ROOT, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean)) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  git(dir, 'add', '--all');
  fs.appendFileSync(path.join(dir, '.git', 'info', 'exclude'), '\nnode_modules\n');
  fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(dir, 'node_modules'), 'junction');
  execFileSync(process.execPath, ['tools/build-changelog.js'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
}

// Never the blocking kind: a stop from outside has to be heard between two events, or the scratch copy stays behind.
let running = null;
const node = (dir, args, env = process.env) => new Promise((done) => {
  running = execFile(process.execPath, args, { cwd: dir, env, encoding: 'utf8', maxBuffer: BIG }, (err, stdout, stderr) => {
    running = null;
    done({ status: err ? err.code : 0, stdout, stderr: stderr || (err && err.message) });
  });
});

async function runTests(dir) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  // From this tree, so a copy with a fault in it cannot change how it is read.
  const reporter = path.join(__dirname, 'exam', 'reporter.js');
  const run = await node(dir, ['--test', '--test-reporter=' + reporter, '--test-reporter-destination=stdout'], env);
  const checks = run.stdout.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l));
  if (![0, 1].includes(run.status) || !checks.length) throw new Error('the unit tests did not run: ' + run.stderr);
  return checks;
}

async function runLint(dir, files) {
  const js = files.filter((f) => f.endsWith('.js'));
  if (!js.length) return [];
  const run = await node(dir, ['node_modules/eslint/bin/eslint.js', '--format', 'json', ...js]);
  if (![0, 1].includes(run.status)) throw new Error('lint did not run: ' + run.stderr);
  return JSON.parse(run.stdout).flatMap((f) => f.messages.filter((m) => m.severity === 2)
    .map((m) => ({ kind: 'lint', file: path.relative(fs.realpathSync(dir), f.filePath), rule: m.ruleId || 'parse error', message: m.message })));
}

const keyOf = (c) => [c.kind, c.file, c.name || c.rule, c.message || ''].join('\n');

// The fault in, `work` done, the copy as it was. Answers what `work` answers, or { lost } with nothing run.
async function withFault(dir, fault, work) {
  const kept = new Map();
  try {
    for (const edit of fault.seed) {
      const file = path.join(dir, edit.file), was = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
      const now = applyEdit(was, edit);
      if (now === null || now === was) return { lost: edit.file };
      if (!kept.has(file)) kept.set(file, was);
      fs.writeFileSync(file, now);
    }
    return await work([...new Set(fault.seed.map((e) => e.file))]);
  } finally {
    for (const [file, was] of kept) if (was === null) fs.rmSync(file); else fs.writeFileSync(file, was);
  }
}

function line(v) {
  const why = v.status === 'by chance' ? ': ' + v.by.join('; ') + ', not ' + v.caughtBy
    : v.status === 'caught' ? ': ' + v.by.join('; ')
    : v.status === 'anchor lost' ? ': ' + v.note
    : ': ' + v.caughtBy + (v.by.length ? ' (red by chance: ' + v.by.join('; ') + ')' : '');
  const label = { 'by chance': 'CAUGHT BY CHANCE', 'not caught': 'NOT CAUGHT', pending: 'not caught yet (pending)', 'anchor lost': 'ANCHOR LOST' }[v.status] || v.status;
  return `  ${label.padEnd(24)}  ${v.id} - ${v.intent}${why}${v.note && v.status !== 'anchor lost' ? ' [' + v.note + ']' : ''}`;
}

async function main(argv) {
  const json = argv.includes('--json');
  const at = argv.indexOf('--only');
  const only = at < 0 ? null : (argv[at + 1] || '').split(',');
  const ids = GROUPS.flatMap((g) => g.faults.map((f) => f.id));
  const unknown = only ? only.filter((id) => !ids.includes(id)) : [];
  if (unknown.length) throw new Error('no fault named "' + unknown.join('", "') + '"; there are: ' + ids.join(', '));
  const groups = GROUPS.map((g) => ({ ...g, faults: g.faults.filter((f) => !only || only.includes(f.id)) })).filter((g) => g.faults.length);
  const print = (s) => { if (!json) console.log(s); };

  os.setPriority(10);                       // passed on to every run below: the DM may be at the table
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'evermist-exam-'));
  process.on('exit', () => { if (running) running.kill('SIGKILL'); fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 }); });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(2));
  const dir = path.join(home, 'copy'), started = Date.now();
  scratchCopy(dir);

  const known = await runTests(dir);
  const seeded = [...new Set(groups.flatMap((g) => g.faults).flatMap((f) => f.seed.map((e) => e.file)))].filter((f) => fs.existsSync(path.join(dir, f)));
  const before = [...known.filter((c) => c.red), ...await runLint(dir, seeded)];
  const old = new Set(before.map(keyOf));
  if (before.length) print('Red with no fault in, left out below: ' + before.map((c) => c.name || c.rule).join('; '));

  const verdicts = [];
  for (const g of groups) {
    print('\n' + g.name);
    for (const fault of g.faults) {
      const seen = await withFault(dir, fault, async (files) => fault.live ? {} : ({
        reds: [...(await runTests(dir)).filter((c) => c.red), ...await runLint(dir, files)].filter((c) => !old.has(keyOf(c))), known,
      }));
      const v = { group: g.name, ...judge(fault, seen) };
      verdicts.push(v);
      print(line(v));
    }
  }
  const { count, ok } = tally(verdicts), seconds = Math.round((Date.now() - started) / 1000);
  if (json) console.log(JSON.stringify({ ok, count, seconds, baseline: before, verdicts }, null, 2));
  print(`\n${verdicts.length} faults in ${seconds}s: ` + Object.entries(count).map(([s, n]) => `${n} ${s}`).join(', '));
  print(ok ? 'PASS' : 'FAIL: a fault its own check does not catch');
  return ok ? 0 : 1;
}

main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (err) => { console.error('The exam could not run: ' + (err.message || err)); process.exitCode = 2; });
