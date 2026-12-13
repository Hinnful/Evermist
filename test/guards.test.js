'use strict';

// The command guards: screen, rig, ship and board. Each refusal is asserted both ways, the spellings
// that must be refused and the nearest commands that must pass.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const screen = require('../.claude/hooks/guard-screen.js');
const rig = require('../.claude/hooks/guard-rig.js');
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
  const noMachine = { name: 'Gate / Linux', conclusion: 'failure', steps: [], runner_name: null };
  const ran = { name: 'Gate / Windows', conclusion: 'failure', steps: [{ name: 'x' }], runner_name: 'GitHub Actions 3' };
  it('allows a run whose red jobs never got a machine, twice', () => {
    assert.equal(rerunVerdict([noMachine, { name: 'ok', conclusion: 'success', steps: [{}] }], 1), null);
    assert.equal(rerunVerdict([noMachine], 2), null);
    assert.ok(rerunVerdict([noMachine], 3));
  });
  it('refuses a rerun of a job that ran and failed, until the DM asks for one', () => {
    assert.match(rerunVerdict([noMachine, ran], 1), /Gate \/ Windows/);
    assert.equal(rerunVerdict([noMachine, ran], 1, true), null);
  });
  it('takes a rerun ask only from the DM, typed after the failure and not negated', () => {
    const { ownerAskedRerun } = require('../.claude/hooks/guard-ship.js');
    const failed = Date.parse('2026-12-12T12:40:39Z');
    const said = (text, at, kind = 'human') => ({ type: 'user', origin: { kind }, timestamp: at, message: { content: [{ type: 'text', text: '<system-reminder>\nrerun\n</system-reminder>\n\n' }, { type: 'text', text }] } });
    assert.ok(ownerAskedRerun([said('Перезапусти', '2026-12-12T13:01:37Z')], failed));
    assert.ok(!ownerAskedRerun([said('Перезапусти', '2026-12-12T12:30:00Z')], failed));
    assert.ok(!ownerAskedRerun([said('Не перезапускай', '2026-12-12T13:01:37Z')], failed));
    assert.ok(!ownerAskedRerun([said('Ищем причину', '2026-12-12T13:01:37Z')], failed));
    assert.ok(!ownerAskedRerun([said('rerun it', '2026-12-12T13:01:37Z', 'task-notification')], failed));
    const asked = (text) => ({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
    assert.ok(ownerAskedRerun([asked('Сборка в порядке.\n\nПерезапустить проверку выпуска 6.7.0?'), said('Да', '2026-12-12T13:01:37Z')], failed));
    assert.ok(!ownerAskedRerun([asked('Перезапустить проверку?'), said('Да', '2026-12-12T12:30:00Z')], failed));
    assert.ok(!ownerAskedRerun([asked('Перезапустить проверку?'), said('Нет', '2026-12-12T13:01:37Z')], failed));
    assert.ok(!ownerAskedRerun([asked('Перезапустить проверку?'), said('Да, но не перезапускай', '2026-12-12T13:01:37Z')], failed));
    assert.ok(!ownerAskedRerun([asked('Перезапуск не нужен. Чиним сборку?'), said('Да', '2026-12-12T13:01:37Z')], failed));
    assert.ok(!ownerAskedRerun([asked('Перезапустить проверку?'), said('Ищем причину', '2026-12-12T12:50:00Z'), said('Да', '2026-12-12T13:01:37Z')], failed));
  });
  // land runs on every result, so a leg that never started leaves land red with steps behind it.
  it('allows a run whose only ran-and-red job is land, behind a leg that never started', () => {
    const land = { name: 'Move main to this commit', conclusion: 'failure', steps: [{ name: 'Did every call pass?' }], runner_name: 'GitHub Actions 7' };
    assert.equal(rerunVerdict([noMachine, land], 1), null);
    assert.match(rerunVerdict([noMachine, ran, land], 1), /Gate \/ Windows/);
  });
});
