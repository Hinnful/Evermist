'use strict';

// The command guards: screen, rig, stash, ship and builder. Each refusal is asserted both ways, the spellings
// that must be refused and the nearest commands that must pass.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const screen = require('../.claude/hooks/guard-screen.js');
const rig = require('../.claude/hooks/guard-rig.js');
const stash = require('../.claude/hooks/guard-stash.js');
const builder = require('../.claude/hooks/guard-builder.js');
const ship = require('../.claude/hooks/guard-ship.js');

const run = (guard, command) => guard.verdict({ tool_input: { command } });
const ABS_EXE = '"C:\\Users\\hinnf\\OneDrive\\Рабочий стол\\Evermist\\dist\\win-unpacked\\Evermist.exe"';

describe('screen guard', () => {
  const launches = [
    'npm start', 'npm.cmd start', 'npm run-script start', 'npm --prefix . start', 'yarn start',
    'node tools/lab.js', 'node ./tools/lab.js', 'node "C:\\a b\\Evermist\\tools\\lab.js"',
    'npx electron .', 'npx --yes electron .', 'npm exec electron .', 'electron main.js', 'electron',
    'node node_modules/electron/cli.js .', './node_modules/.bin/electron .', 'node_modules\\.bin\\electron.cmd .',
    'cmd /c npm start', 'bash -c "npm start"', 'Start-Process npm -ArgumentList start',
    'echo hi & npm start', '& npm start', '(npm start)', 'cd x && npm start',
    'dist/win-unpacked/Evermist.exe', '& "dist\\win-unpacked\\Evermist.exe"',
    'Start-Process "dist\\win-unpacked\\Evermist.exe"', 'start "" "dist\\win-unpacked\\Evermist.exe"',
    ABS_EXE, '& ' + ABS_EXE, '"dist/Evermist Setup 2.4.0.exe"',
    'npm run stress',
  ];
  for (const cmd of launches) {
    it('refuses ' + cmd, () => assert.ok(run(screen, cmd), cmd));
  }

  const visible = [
    'npm run rig -- fog --visible', 'node tools/rig/run.js fog --visible',
    'npm --silent run rig -- fog --visible', 'npm run-script rig -- fog --visible',
  ];
  for (const cmd of visible) {
    it('refuses the visible rig: ' + cmd, () => assert.match(run(screen, cmd).what, /visible/));
  }

  const fine = [
    'npm test', 'npm run lint', 'npx electron-builder --win --dir',
    'electron --version', 'echo "npm start"', 'git commit -m "never npm start"',
    'npm run rig -- fog', 'npm run rig -- fog --exe "dist/win-unpacked/Evermist.exe"',
    'node ./tools/rig/run.js fog', 'ls dist/win-unpacked/Evermist.exe', 'Get-FileHash ' + ABS_EXE,
    'npm run rig -- fog 2>&1', 'cat <<EOF\nnpm start\nEOF',
  ];
  for (const cmd of fine) {
    it('allows ' + cmd.split('\n')[0], () => assert.equal(run(screen, cmd), null, cmd));
  }
});

describe('rig guard', () => {
  it('refuses a set however the rig is spelled', () => {
    for (const cmd of ['npm run rig', 'npm run rig -- regression', 'node ./tools/rig/run.js a b',
      'npm --silent run rig -- a b', 'npm run-script rig -- smoke', 'cmd /c npm run rig -- a b',
      'npm run rig -- blockers', 'npm run rig -- launch', 'npm run rig -- smoke --low-priority',
      'npm run rig -- regression --low-priority', 'npm run rig -- a b --low-priority']) {
      assert.ok(run(rig, cmd), cmd);
    }
  });
  it('allows a look', () => {
    for (const cmd of ['npm run rig -- fog', 'node ./tools/rig/run.js fog', 'npm run rig -- --shot ".dock"',
      'npm run rig -- fog 2>&1', 'npm run rig -- blockers --low-priority --exe x',
      'npm run rig -- launch --low-priority --exe x']) {
      assert.equal(run(rig, cmd), null, cmd);
    }
  });
  it('gives a builder two looks and refuses the third', () => {
    const p = { agent_type: 'builder', tool_input: { command: 'npm run rig -- fog' } };
    assert.equal(rig.builderVerdict(p, 0), null);
    assert.equal(rig.builderVerdict(p, 1), null);
    assert.ok(rig.builderVerdict(p, 2));
    assert.ok(rig.builderVerdict({ ...p, tool_input: { command: 'npm run rig -- fog; npm run rig -- grid' } }, 1));
  });
  it('refuses a rig run while another is going, and nothing else', () => {
    const p = { tool_input: { command: 'npm run rig -- fog' } };
    assert.ok(rig.busyVerdict(p, 1));
    assert.equal(rig.busyVerdict(p, 0), null);
    assert.equal(rig.busyVerdict({ tool_input: { command: 'npm test' } }, 1), null);
  });
  it('leaves the main session and other commands uncounted', () => {
    assert.equal(rig.builderVerdict({ tool_input: { command: 'npm run rig -- fog' } }, 9), null);
    assert.equal(rig.builderVerdict({ agent_type: 'scout', tool_input: { command: 'npm run rig -- fog' } }, 9), null);
    assert.equal(rig.builderVerdict({ agent_type: 'builder', tool_input: { command: 'npm test' } }, 9), null);
  });
});

describe('builder guard', () => {
  const BRIEF = [
    '**Cause:** the cleanup deletes a blob whose record has not arrived yet; the rig log shows it.',
    '**Change:** skip blobs with no record younger than an hour in syncRemote.js.',
    '**Done-check:** syncPlan.test.js case fails before the change and passes after it.',
    '**Accept:** the DM deletes a map on one laptop → the other laptop keeps its blob until the record lands.',
  ].join('\n');
  const launch = (input) => builder.verdict({ tool_name: 'Agent', tool_input: { subagent_type: 'builder', ...input } });
  it('allows a full brief on Opus or the default model', () => {
    assert.equal(launch({ prompt: BRIEF }), null);
    assert.equal(launch({ prompt: BRIEF, model: 'opus' }), null);
  });
  it('refuses a brief missing a field or with an empty one', () => {
    assert.ok(launch({ prompt: 'Fix the failing sync-travel check C.' }));
    assert.ok(launch({ prompt: BRIEF.replace(/\*\*Cause:\*\*.*\n/, '') }));
    assert.ok(launch({ prompt: BRIEF.replace(/(Done-check:\*\*).*/, '$1 tbd') }));
  });
  it('refuses an Accept: with no user action, and reads a spec it points at', () => {
    assert.ok(launch({ prompt: BRIEF.replace(/(Accept:\*\*).*/, '$1 read the title attribute in the rig and compare it') }));
    const fs = require('fs'), os = require('os'), path = require('path');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'accept-'));
    fs.mkdirSync(path.join(root, '.claude/private/specs'), { recursive: true });
    fs.writeFileSync(path.join(root, '.claude/private/specs/a.md'), '## Definition of Done\n1. The DM hovers the badge → sees the XP.\n## Out of scope\n');
    fs.writeFileSync(path.join(root, '.claude/private/specs/b.md'), '## Definition of Done\n1. The badge has a title.\n## Risk\nnone → none\n');
    assert.equal(builder.acceptsUser('every DoD line of .claude/private/specs/a.md', root), true);
    assert.equal(builder.acceptsUser('every DoD line of .claude/private/specs/b.md', root), false);
    assert.equal(builder.acceptsUser('every DoD line of .claude/private/specs/missing.md', root), false);
  });
  it('allows Sonnet only with a Mechanical: field', () => {
    assert.ok(launch({ prompt: BRIEF, model: 'sonnet' }));
    assert.equal(launch({ prompt: BRIEF + '\nMechanical: renames one constant in two files, exact diff given.', model: 'sonnet' }), null);
    assert.ok(launch({ prompt: BRIEF + '\nMechanical: renames one constant in two files.', model: 'haiku' }));
  });
  it('leaves other agents alone', () => {
    assert.equal(builder.verdict({ tool_name: 'Agent', tool_input: { subagent_type: 'scout', prompt: 'find x' } }), null);
    assert.equal(builder.verdict({ tool_name: 'Bash', tool_input: { command: 'ls' } }), null);
  });
});

describe('stash guard', () => {
  const refused = ['git stash', 'git stash push -m x', 'git stash save', 'git stash -u', 'git -C . stash', 'true | git stash', 'bash -c "echo a; git stash"'];
  for (const cmd of refused) {
    it('refuses ' + cmd, () => assert.ok(run(stash, cmd), cmd));
  }
  const fine = [
    'git stash list', 'git stash show', 'git stash pop',
    "echo 'a && git stash'",
  ];
  for (const cmd of fine) {
    it('allows ' + cmd, () => assert.equal(run(stash, cmd), null, cmd));
  }
  it('leaves worktree sessions and agents alone', () => {
    assert.equal(stash.verdict({ tool_name: 'EnterWorktree', tool_input: {} }), null);
    assert.equal(stash.verdict({ tool_name: 'mcp__ccd_session__start_session', tool_input: { target: 'cloud' } }), null);
  });
});

describe('ship guard', () => {
  const refused = [
    'git push', 'cd x && git push', 'echo a; git push', 'true | git push', 'echo a & git push',
    'git -C dir push', 'git -c k=v push', 'gh pr merge 1', 'gh -R a/b release create v1', 'git tag v1',
    'bash -c "git push"', "bash -c 'git push'", 'bash -c "echo a; git push"', 'sh -c "FOO=1 echo a && git push origin x"',
    'echo "x" && git push', 'echo a\\\\; git push',
  ];
  for (const cmd of refused) {
    it('refuses ' + cmd, () => assert.ok(run(ship, cmd), cmd));
  }
  const fine = [
    'grep -n -E "permissions|git push|uses:" file', "grep -E 'a;git push' f", 'git commit -m "x; git push"',
    'git commit -m "x\ngit push"', 'echo "a \\"; git push"', 'echo a\\;git push', 'git tag -l', 'gh pr view 1',
    'cat <<EOF\ngit push\nEOF',
  ];
  for (const cmd of fine) {
    it('allows ' + cmd.split('\n')[0], () => assert.equal(run(ship, cmd), null, cmd));
  }
});

describe('board guard', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const board = require('../.claude/hooks/guard-board.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-board-'));
  const page = (name, html) => { const f = path.join(dir, name); fs.writeFileSync(f, html); return f; };
  const withCss = page('board.html', '<link rel="stylesheet" href="src/css/base.css"><div>x</div>');
  const plain = page('report.html', '<style>p{}</style><p>x</p>');
  const call = (input, tool = 'Artifact') => board.target({ tool_name: tool, tool_input: input });

  it('checks a board publish', () => assert.equal(call({ file_path: withCss }), withCss));
  it('checks an update of a board', () => assert.equal(call({ file_path: withCss, url: 'https://claude.ai/artifact/x', action: 'publish' }), withCss));
  it('passes a page that links no app stylesheet', () => assert.equal(call({ file_path: plain }), null));
  it('passes a typed artifact', () => assert.equal(call({ file_path: withCss, type_url: 'https://claude.ai/t' }), null));
  it('passes an asset upload', () => assert.equal(call({ file_path: withCss, url: 'u', asset: true }), null));
  it('passes a missing file', () => assert.equal(call({ file_path: path.join(dir, 'gone.html') }), null));
});

describe('ship guard reruns', () => {
  const { rerunOf, rerunVerdict } = require('../.claude/hooks/guard-ship.js');
  it('spots a rerun', () => {
    assert.equal(rerunOf('gh run rerun 123 --failed'), '123');
    assert.equal(rerunOf('gh -R a/b run rerun 9'), '9');
    assert.equal(rerunOf('gh run view 123 --log'), null);
  });
  const noMachine = { name: 'Gate / Mac', conclusion: 'failure', steps: [], runner_name: null };
  const ran = { name: 'Gate / Windows', conclusion: 'failure', steps: [{ name: 'x' }], runner_name: 'GitHub Actions 3' };
  it('allows a run whose red jobs never got a machine, twice', () => {
    assert.equal(rerunVerdict([noMachine, { name: 'ok', conclusion: 'success', steps: [{}] }], 1), null);
    assert.equal(rerunVerdict([noMachine], 2), null);
    assert.ok(rerunVerdict([noMachine], 3));
  });
  it('refuses a rerun of a job that ran and failed', () => {
    assert.match(rerunVerdict([noMachine, ran], 1), /Gate \/ Windows/);
  });
});

describe('commit guard', () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const { commitStep, asked } = require('../.claude/hooks/guard-commit.js');
  const { asksToCommit } = require('../.claude/hooks/record-user-message.js');

  it('stops the notes, the filer and /commit, and lets every other call through', () => {
    assert.ok(commitStep({ tool_name: 'Write', tool_input: { file_path: '/r/.claude/commit/runs/abc/notes.txt' } }));
    assert.ok(commitStep({ tool_name: 'Agent', tool_input: { subagent_type: 'filer' } }));
    assert.ok(commitStep({ tool_name: 'Skill', tool_input: { skill: 'commit' } }));
    assert.equal(commitStep({ tool_name: 'Write', tool_input: { file_path: '/r/docs/notes.txt' } }), null);
    assert.equal(commitStep({ tool_name: 'Agent', tool_input: { subagent_type: 'builder' } }), null);
  });

  it('counts an ask only until the next push', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'commit-guard-'));
    assert.equal(asked(dir), false);
    fs.writeFileSync(path.join(dir, 'commit-asked'), 'x');
    assert.equal(asked(dir), true);
    fs.writeFileSync(path.join(dir, 'pushed.json'), '{}');
    const later = new Date(Date.now() + 5000);
    fs.utimesSync(path.join(dir, 'pushed.json'), later, later);
    assert.equal(asked(dir), false);
  });

  it('reads an order to commit as an ask, and talk about commits as none', () => {
    for (const t of ['/commit', 'Коммить', 'Давай коммит', 'да, отправляй', 'запушь', 'ship it']) assert.ok(asksToCommit(t), t);
    for (const t of ['Коммит происходит только по моему запросу', 'Не отправляй, всё будет одним коммитом', 'Да'])
      assert.ok(!asksToCommit(t), t);
  });
});

describe('test red recorder', () => {
  const { parseReds } = require('../.claude/hooks/record-test-reds.js');

  it('reads each failing test once, from the runner summary', () => {
    const out = '✖ probe (1ms)\n  ✖ red one (0.5ms)\n\n✖ failing tests:\n\ntest at test/zzProbe.test.js:2:50\n✖ red one (0.5ms)\n  AssertionError';
    assert.deepEqual(parseReds(out), [{ file: 'test/zzProbe.test.js', line: 2, title: 'red one' }]);
    assert.deepEqual(parseReds('ℹ pass 12\nℹ fail 0'), []);
  });
});
