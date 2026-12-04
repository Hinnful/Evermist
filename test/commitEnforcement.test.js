'use strict';

// /commit's enforcement: the verdicts behind ship.js, check-notes.js and the release hooks. Each
// refusal is asserted both ways, a case that is refused and the nearest case that is not.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../.claude/commit/shipRules.js');
const { notesFaults, namesFromCampaign } = require('../.claude/commit/check-notes.js');
const { verdict, makesTag } = require('../.claude/hooks/guard-ship.js');
const { markerFor } = require('../.claude/hooks/record-markers.js');
const { remaining, decide, MAX_BLOCKS } = require('../.claude/hooks/stop-checklist.js');
const { isPackaged } = require('../tools/build-files.js');

const T0 = Date.parse('2026-10-30T10:00:00Z');
const stamp = (text) => ({ time: new Date(T0).toISOString(), hash: rules.notesHash(text) });
const NOTES = '4.15.0 - Something new\nIntro line\n\n* A point\n';

describe('ship.js yes-check', () => {
  const base = { stamp: stamp(NOTES), currentHash: rules.notesHash(NOTES), lastUserMs: T0 + 1000, amend: false, paths: ['src/ui/dock.js'], isPackaged };

  it('passes when the notes passed unchanged and the DM wrote after', () => {
    assert.equal(rules.yesCheck(base), null);
  });
  it('refuses notes that never passed the checker', () => {
    assert.match(rules.yesCheck({ ...base, stamp: null }), /check-notes/);
  });
  it('refuses notes edited after they passed', () => {
    assert.match(rules.yesCheck({ ...base, currentHash: rules.notesHash(NOTES + 'x') }), /changed after/);
  });
  it('refuses when the DM has not written since the notes passed', () => {
    assert.match(rules.yesCheck({ ...base, lastUserMs: T0 - 1 }), /new message/);
    assert.match(rules.yesCheck({ ...base, lastUserMs: T0 }), /new message/);
    assert.match(rules.yesCheck({ ...base, lastUserMs: NaN }), /new message/);
  });
  it('does not mind a CRLF save of the same notes', () => {
    assert.equal(rules.notesHash(NOTES), rules.notesHash(NOTES.replace(/\n/g, '\r\n')));
  });
  it('lets an amend that ships nothing skip the yes, and holds one that does', () => {
    const noYes = { ...base, stamp: null, amend: true };
    assert.equal(rules.yesCheck({ ...noYes, paths: ['tools/rig/run.js', 'test/x.test.js'] }), null);
    assert.match(rules.yesCheck({ ...noYes, paths: ['tools/rig/run.js', 'src/ui/dock.js'] }), /check-notes/);
    assert.match(rules.yesCheck({ ...noYes, paths: [] }), /check-notes/);
  });
});

describe('ship.js backlog and disclosure checks', () => {
  it('refuses a new release without the backlog, and passes with it or the flag', () => {
    const a = { branch: 'release/4.15.0', paths: ['package.json'], noBacklog: false, amend: false };
    assert.match(rules.backlogCheck(a), /BACKLOG/);
    assert.equal(rules.backlogCheck({ ...a, paths: ['package.json', 'docs/BACKLOG.md'] }), null);
    assert.equal(rules.backlogCheck({ ...a, noBacklog: true }), null);
    assert.equal(rules.backlogCheck({ ...a, branch: 'change/docs' }), null);
    assert.equal(rules.backlogCheck({ ...a, amend: true }), null);
  });

  it('refuses an amend that edits a test or scenario unless disclosure.txt names it', () => {
    const a = { amend: true, paths: ['tools/rig/scenarios/acceptance/fog.js', 'test/fog.test.js', 'tools/rig/run.js'], disclosure: '' };
    assert.match(rules.disclosureCheck(a), /fog\.js, test\/fog\.test\.js without/);
    assert.match(rules.disclosureCheck({ ...a, disclosure: 'tools/rig/scenarios/acceptance/fog.js: wrong expectation' }), /test\/fog\.test\.js without/);
    assert.equal(rules.disclosureCheck({ ...a, disclosure: 'tools/rig/scenarios/acceptance/fog.js and test/fog.test.js: old expectation was wrong' }), null);
    assert.equal(rules.disclosureCheck({ ...a, amend: false }), null);
    assert.equal(rules.disclosureCheck({ ...a, paths: ['tools/rig/run.js'] }), null);
  });
});

describe('ship.js Electron update', () => {
  it('updates Electron for a release only, and not once HEAD is that release', () => {
    assert.equal(rules.updatesElectron({ branch: 'release/4.15.0', committed: false }), true);
    assert.equal(rules.updatesElectron({ branch: 'release/4.15.0', committed: true }), false);
    assert.equal(rules.updatesElectron({ branch: 'change/docs', committed: false }), false);
  });
  it('stages the lock only when it changed, and never twice', () => {
    const paths = ['package.json', 'docs/BACKLOG.md'];
    assert.deepEqual(rules.withLock(paths, true), ['package.json', 'docs/BACKLOG.md', 'package-lock.json']);
    assert.deepEqual(rules.withLock(paths, false), paths);
    assert.deepEqual(rules.withLock(['package-lock.json'], true), ['package-lock.json']);
  });
  it('reads the locked Electron version', () => {
    assert.equal(rules.lockedElectron({ packages: { 'node_modules/electron': { version: '45.3.2' } } }), '45.3.2');
    assert.equal(rules.lockedElectron({ packages: {} }), null);
    assert.equal(rules.lockedElectron(null), null);
  });
});

describe('check-notes privacy', () => {
  const words = { filler: ['finally'], privateWords: ['he', 'my', 'fixture', 'guard hook', 'rig'], names: [], allowed: [] };

  it('refuses a private word as a whole word, in any case', () => {
    assert.equal(notesFaults('1.0.0 - A\nHe found it\n', words).length, 1);
    assert.equal(notesFaults('1.0.0 - A\nFrom my map\n', words).length, 1);
    assert.equal(notesFaults('1.0.0 - A\nThe guard hook\n', words).length, 1);
  });
  it('passes the same words inside other words', () => {
    assert.deepEqual(notesFaults('1.0.0 - Shell the heritage\nA rigid fixtures\n', words), []);
  });
  it('refuses a name from the DM\'s data, case-sensitive and 4 characters or more', () => {
    const w = { ...words, names: ['Karnak', 'Orc', 'Dun'] };
    assert.equal(notesFaults('1.0.0 - A\nThe Karnak map\n', w).length, 1);
    assert.deepEqual(notesFaults('1.0.0 - A\nThe karnak map, an Orc, a Dune\n', w), []);
  });
  it('lets an allowed name through', () => {
    assert.deepEqual(notesFaults('1.0.0 - A\nThe Karnak map\n', { ...words, names: ['Karnak'], allowed: ['Karnak'] }), []);
  });
  it('still refuses what it refused before', () => {
    assert.equal(notesFaults('1.0.0 - A\nIt finally works\n', words).length, 1);
  });
  it('reads names out of a list_campaign reply', () => {
    const reply = JSON.stringify({ places: [{ name: 'Karnak', scenes: ['Crypt', 'Lower Vault'] }], scenesWithoutPlace: ['Inn'], roads: [{ name: 'Old Road', from: 'Karnak', to: 'Inn' }], fights: ['Ambush'], bestiaryMonsters: 12 });
    assert.deepEqual(namesFromCampaign(reply).sort(), ['Ambush', 'Crypt', 'Karnak', 'Lower Vault', 'Old Road']);
    assert.deepEqual(namesFromCampaign('not json'), []);
  });
});

describe('check-notes sentence shape', () => {
  const w = { filler: [], openers: ['on', 'drag'] };
  it('refuses two changes joined by ", and"', () => {
    assert.equal(notesFaults('1.0.0 - The wheel zooms again, and the TV works\nIntro\n', w).length, 1);
  });
  it('refuses a sentence that opens with a condition or an instruction', () => {
    assert.equal(notesFaults('1.0.0 - A\nIntro\n* On Linux, the TV opens a window\n', w).length, 1);
    assert.equal(notesFaults('1.0.0 - A\nIntro\n* The TV opens a window. Drag it over\n', w).length, 1);
  });
  it('holds a minor to 7 points and lets a major cover everything since the last one', () => {
    const points = '* A point\n'.repeat(9);
    assert.equal(notesFaults('5.3.0 - A\nIntro\n' + points, w).length, 1);
    assert.deepEqual(notesFaults('6.0.0 - A\nIntro\n' + points, w), []);
  });
  it('lets only a major split its points into "### " sections', () => {
    assert.deepEqual(notesFaults('6.0.0 - A\nIntro\n### Fog\n* A point\n### Fights\n* A point\n', w), []);
    assert.equal(notesFaults('5.3.0 - A\nIntro\n### Fog\n* A point\n', w).length, 1);
  });
  it('passes a plain subject-first line', () => {
    assert.deepEqual(notesFaults('1.0.0 - A\nIntro\n* Show on TV now opens a window on Linux\n* Half shroud and Feather now use their defaults\n', w), []);
  });
});

describe('guard-ship', () => {
  const run = (command) => verdict({ tool_input: { command } });

  it('refuses any push, merge, new tag and release edit', () => {
    for (const c of ['git push', 'git push origin HEAD:refs/heads/main', 'git push --tags', 'git -C . push origin x', 'cd x && git push -f',
      'gh pr merge 12 --squash', 'git tag v1.2.3', 'git tag -a v1.2.3 -m x', 'git tag -f v1', 'gh release create v1', 'gh release edit v1 --draft=false', 'gh release upload v1 a.exe']) {
      assert.ok(run(c), c + ' should be refused');
    }
  });
  it('allows reading, listing and deleting', () => {
    for (const c of ['git status', 'git tag', 'git tag -l', 'git tag --list "v4.*"', 'git tag -d v1.2.3', 'git tag --contains HEAD', 'gh release list', 'gh release view v1', 'gh release delete v1 --yes',
      'gh pr list', 'gh pr view 3', 'git commit -m "no push here"', 'node .claude/commit/ship.js -- a', 'node tools/rollback.js v1.2.3', 'git fetch --tags']) {
      assert.equal(run(c), null, c + ' should pass');
    }
  });
  it('does not read text about a push as a push', () => {
    assert.equal(run('cat <<EOF\ngit push origin main\nEOF'), null);
    assert.equal(run('echo git push'), null);
  });
  it('tells a tag from a listing', () => {
    assert.equal(makesTag([]), false);
    assert.equal(makesTag(['-l', 'v*']), false);
    assert.equal(makesTag(['v1']), true);
    assert.equal(makesTag(['-a', 'v1']), true);
  });
});

describe('release checklist hooks', () => {
  const pushed = { summary: '4.15.0 - Something new', branch: 'release/4.15.0', time: '2026-10-30T10:00:00.000Z' };
  const after = (text) => ({ time: '2026-10-30T10:05:00.000Z', text });

  it('names a marker only for the calls that leave one', () => {
    assert.deepEqual(markerFor('mcp__ccd_pr__set_monitor', { auto_fix: true }), { file: 'monitor-armed', text: 'armed' });
    assert.equal(markerFor('mcp__ccd_pr__set_monitor', { auto_fix: false }), null);
    assert.deepEqual(markerFor('mcp__ccd_session_mgmt__set_session_title', { title: 'T' }), { file: 'renamed', text: 'T' });
    assert.equal(markerFor('Bash', { command: 'ls' }), null);
  });
  it('lists what is left after a push, and nothing once both are done', () => {
    assert.equal(remaining(pushed, null, null).length, 2);
    assert.match(remaining(pushed, null, after(pushed.summary))[0], /arm the CI monitor/);
    assert.match(remaining(pushed, after('armed'), null)[0], /rename the chat to: 4\.15\.0 - Something new/);
    assert.deepEqual(remaining(pushed, after('armed'), after(pushed.summary)), []);
  });
  it('wants the markers again when they predate the push or carry another title', () => {
    const old = { time: '2026-10-30T09:00:00.000Z', text: 'armed' };
    assert.equal(remaining(pushed, old, { ...old, text: pushed.summary }).length, 2);
    assert.equal(remaining(pushed, after('armed'), after('Another title')).length, 1);
  });
  it('is quiet when nothing was pushed', () => {
    assert.deepEqual(remaining(null, null, null), []);
  });
  it('blocks up to the limit, then lets go', () => {
    const todo = ['x'];
    assert.equal(decide(todo, 0), 'block');
    assert.equal(decide(todo, MAX_BLOCKS - 1), 'block');
    assert.equal(decide(todo, MAX_BLOCKS), 'release');
    assert.equal(decide([], 0), 'quiet');
  });
  it('reads the same ids from a hook payload and the environment', () => {
    assert.deepEqual(rules.sessionIds({ session_id: 'a' }, { CLAUDE_CODE_SESSION_ID: 'a' }), ['a']);
    assert.deepEqual(rules.sessionIds({ session_id: 'a' }, { CLAUDE_CODE_SESSION_ID: 'b' }), ['a', 'b']);
    assert.deepEqual(rules.sessionIds({}, {}), []);
  });

  it('hands the session a pull request command that survives quotes in the Summary', () => {
    assert.equal(rules.prCreateCommand('change/x', "The DM's map", '.claude\\commit\\runs\\a\\pr-body.md'),
      "gh pr create --base main --head 'change/x' --title 'The DM'\\''s map' --body-file '.claude/commit/runs/a/pr-body.md'");
  });

  it('keeps a pull request only when this session pushed its branch, so the monitor can be armed', () => {
    const base = { branch: 'release/5.3.0', title: '5.3.0 - Fog themes', bodyFile: 'b.md' };
    const open = { url: 'https://github.com/o/r/pull/127', number: 127 };
    assert.deepEqual(rules.prStep({ ...base, open, ownBranch: 'release/5.3.0' }), { url: open.url });
    assert.match(rules.prStep({ ...base, open, ownBranch: null }).run, /^gh pr close 127 --comment '.+' && gh pr create --base main --head 'release\/5\.3\.0'/);
    assert.match(rules.prStep({ ...base, open, ownBranch: 'release/5.2.2' }).run, /^gh pr close 127 /);
    assert.equal(rules.prStep({ ...base, open: null, ownBranch: null }).run.startsWith('gh pr create'), true);
  });

  it('counts only the DM\'s own messages as a possible yes', () => {
    assert.equal(rules.isFromDm('yes, push it'), true);
    assert.equal(rules.isFromDm('Another Claude session sent a message:\n<agent-message from="x">done</agent-message>'), false);
    assert.equal(rules.isFromDm('<task-notification>\n<status>completed</status>'), false);
    assert.equal(rules.isFromDm('[SYSTEM NOTIFICATION - NOT USER INPUT]'), false);
    assert.equal(rules.isFromDm('<system-reminder>\n[SYSTEM NOTIFICATION - NOT USER INPUT]\n<task-notification>'), false);
    assert.equal(rules.isFromDm('<ci-monitor-event>red</ci-monitor-event>'), false);
    assert.equal(rules.isFromDm(''), false);
  });
});

describe('ship.js acceptance', () => {
  const spec = (dod) => '# Item\n\n## What we are fixing\nx\n\n## Definition of Done\n' + dod + '\n\n## Out of scope\n- y\n';
  const a = (text) => ({ branch: 'release/5.21.0', amend: false, accept: [{ file: 'specs/x.md', text }] });
  it('refuses a release with no spec, a spec with no DoD, or a DoD line not proven', () => {
    assert.match(rules.acceptCheck({ branch: 'release/5.21.0', amend: false, accept: [] }), /--accept/);
    assert.match(rules.acceptCheck(a('# Item\n\nno dod here')), /no numbered Definition of Done/);
    // The 311 slip: the hover was the item's first line, and it shipped marked as nothing.
    assert.match(rules.acceptCheck(a(spec('1. The DM hovers the CR badge → sees XP and PB.\n2. Table values match the rules. [unit: bestiaryCrTable.test.js]'))), /line 1 carries no/);
  });
  it('allows every DoD line proven, a wrapped line read whole', () => {
    const dod = '1. The DM hovers the CR badge → sees "Опасность 12 · 8 400 опыта · бонус мастерства +4".\n'
      + '   Checked in Russian. [rig: cr-hover "badge title under the real pointer"]\n'
      + '2. Table values match the rules. [unit: bestiaryCrTable.test.js]\n'
      + '3. The DM looks at the page → it reads well. [eye]\n'
      + '4. The DM hovers → the OS tooltip shows. [unreachable: the OS draws the tooltip; around: rig checks the pointer hits the badge and its title]';
    assert.equal(rules.acceptCheck(a(spec(dod))), null);
    assert.deepEqual(rules.dodLines(spec(dod)).map((l) => l.n), [1, 2, 3, 4]);
  });
  it('refuses an empty rig mark, an unreachable mark with nothing checked around it, and a user line with no action', () => {
    assert.match(rules.acceptCheck(a(spec('1. The DM clicks Done → the edit is kept. [rig: ]'))), /line 1 carries no/);
    assert.match(rules.acceptCheck(a(spec('1. The DM saves → a dialog. [unreachable: native dialog]'))), /line 1 carries no/);
    assert.match(rules.acceptCheck(a(spec('1. The badge has a title attribute. [rig: probe "title read"]'))), /line 1 is not written as/);
  });
  it('holds only a fresh release', () => {
    assert.equal(rules.acceptCheck({ branch: 'change/docs', amend: false, accept: [] }), null);
    assert.equal(rules.acceptCheck({ branch: 'release/5.21.0', amend: true, accept: [] }), null);
  });
});

describe('ship.js parallel releases', () => {
  it('keeps the yes when only the Summary version changes', () => {
    assert.equal(rules.notesHash('5.22.2 - Probe\n\n* a'), rules.notesHash('5.22.3 - Probe\n\n* a'));
    assert.notEqual(rules.notesHash('5.22.2 - Probe'), rules.notesHash('5.22.2 - Probe B'));
  });
  it('renumbers the Summary and nothing else', () => {
    assert.equal(rules.renumber('5.22.2 - Fix 5.22.2 bug\n* x', '5.22.3'), '5.22.3 - Fix 5.22.2 bug\n* x');
    assert.equal(rules.renumber('Docs only', '5.22.3'), 'Docs only');
  });
  it('replays a bump of the same size on a newer base', () => {
    assert.equal(rules.bumpKind('5.22.1', '5.22.2'), 'patch');
    assert.equal(rules.bumpKind('5.22.1', '5.23.0'), 'minor');
    assert.equal(rules.bumpKind('5.22.1', '6.0.0'), 'major');
    assert.equal(rules.bumpKind('5.22.1', '5.22.1'), null);
    assert.equal(rules.bump('5.22.2', 'patch'), '5.22.3');
    assert.equal(rules.bump('5.22.2', 'minor'), '5.23.0');
    assert.equal(rules.bump('5.22.2', 'major'), '6.0.0');
  });
});

describe('run folders', () => {
  const { execFileSync } = require('child_process');
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { runRoot } = require('../.claude/commit/runRoot.js');
  it('resolve to the main checkout from a worktree', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'runroot-'));
    const g = (...a) => execFileSync('git', a, { cwd: repo, stdio: 'pipe' });
    g('init', '-q'); g('-c', 'user.name=a', '-c', 'user.email=a@b', 'commit', '-q', '--allow-empty', '-m', 'x');
    const wt = repo + '-wt';
    g('worktree', 'add', '-q', '--detach', wt);
    try {
      assert.equal(fs.realpathSync(runRoot(wt)), fs.realpathSync(repo));
      assert.equal(fs.realpathSync(runRoot(repo)), fs.realpathSync(repo));
    } finally {
      g('worktree', 'remove', '--force', wt);
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });
});

describe('the local gate stamp', () => {
  const { execFileSync } = require('child_process');
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { isApp, appHash, STAMP } = require('../.claude/commit/gateStamp.js');
  it('counts the app and its pages, never the generated changelog or the tooling', () => {
    assert.equal(isApp('src/ui/dock.js'), true);
    assert.equal(isApp('index.html'), true);
    assert.equal(isApp('src/ui/changelogData.js'), false);
    assert.equal(isApp('tools/rig/run.js'), false);
    assert.equal(isApp('docs/BACKLOG.md'), false);
    assert.equal(isApp('tools/specimen.html'), false);
  });
  it('is its own stamp, so a look check from before cannot pass for it', () => {
    assert.equal(STAMP, 'gate-passed.json');
  });
  it('changes with an app file and holds through the changelog', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'lookstamp-'));
    try {
      fs.mkdirSync(path.join(repo, 'src', 'ui'), { recursive: true });
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'a.js'), 'a');
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'changelogData.js'), '1');
      execFileSync('git', ['init', '-q'], { cwd: repo });
      const h0 = appHash(repo);
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'changelogData.js'), '2');
      assert.equal(appHash(repo), h0);
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'a.js'), 'b');
      assert.notEqual(appHash(repo), h0);
    } finally { fs.rmSync(repo, { recursive: true, force: true }); }
  });
});
