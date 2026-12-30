'use strict';

// The release path's enforcement: the verdicts behind ship.js and check-notes.js. Each
// refusal is asserted both ways, a case that is refused and the nearest case that is not.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../.claude/commit/shipRules.js');
const { notesFaults, namesFromCampaign } = require('../.claude/commit/check-notes.js');

describe('ship.js disclosure check', () => {
  it('refuses an amend that edits a test or scenario unless disclosure.txt names it', () => {
    const a = { amend: true, paths: ['tools/rig/scenarios/acceptance/fog.js', 'test/fog.test.js', 'tools/rig/run.js'], disclosure: '' };
    assert.match(rules.disclosureCheck(a), /fog\.js, test\/fog\.test\.js without/);
    assert.match(rules.disclosureCheck({ ...a, disclosure: 'tools/rig/scenarios/acceptance/fog.js: wrong expectation' }), /test\/fog\.test\.js without/);
    assert.equal(rules.disclosureCheck({ ...a, disclosure: 'tools/rig/scenarios/acceptance/fog.js and test/fog.test.js: old expectation was wrong' }), null);
    assert.equal(rules.disclosureCheck({ ...a, amend: false }), null);
    assert.equal(rules.disclosureCheck({ ...a, paths: ['tools/rig/run.js'] }), null);
  });
});

describe('ship.js yes check', () => {
  const hash = rules.notesHash('Summary\n\n* point');
  const stamp = { time: '2026-12-07T12:00:00.000Z', hash };
  const after = Date.parse(stamp.time) + 1000;
  const base = { stamp, currentHash: hash, lastUserMs: after, amend: false, paths: ['src/a.js'], isPackaged: () => true };

  it('pushes only after a DM message newer than the notes pass, on the notes that passed', () => {
    assert.equal(rules.yesCheck(base), null);
    assert.match(rules.yesCheck({ ...base, lastUserMs: Date.parse(stamp.time) - 1 }), /has not sent a message/);
    assert.match(rules.yesCheck({ ...base, currentHash: rules.notesHash('Other\n\n* point') }), /changed after/);
    assert.match(rules.yesCheck({ ...base, stamp: null }), /have not passed/);
  });

  it('lets an amend of files that do not ship through without a new yes', () => {
    assert.equal(rules.yesCheck({ ...base, amend: true, lastUserMs: 0, isPackaged: () => false }), null);
    assert.match(rules.yesCheck({ ...base, amend: true, lastUserMs: 0 }), /has not sent a message/);
  });

  it('lets a red gate\'s fix amend the pushed version under its yes, unless the notes changed', () => {
    const pushedHash = hash;
    assert.equal(rules.yesCheck({ ...base, stamp: null, amend: true, lastUserMs: 0, pushedHash }), null);
    assert.match(rules.yesCheck({ ...base, amend: true, lastUserMs: 0, pushedHash, currentHash: rules.notesHash('New\n\n* text') }), /changed after|has not sent/);
    assert.match(rules.yesCheck({ ...base, stamp: null, amend: false, lastUserMs: 0, pushedHash }), /have not passed/);
  });

  it('ships every release and every amend unasked once the session holds the Geronimo mark', () => {
    assert.equal(rules.yesCheck({ ...base, stamp: null, lastUserMs: 0, geronimo: true }), null);
    assert.equal(rules.yesCheck({ ...base, amend: true, lastUserMs: 0, currentHash: rules.notesHash('New\n\n* text'), geronimo: true }), null);
    assert.match(rules.yesCheck({ ...base, stamp: null, geronimo: false }), /have not passed/);
  });
});

describe('ship.js Electron update', () => {
  it('updates Electron for a release only, and not once HEAD is that release', () => {
    assert.equal(rules.updatesElectron({ branch: 'release/4.15.0', committed: false }), true);
    assert.equal(rules.updatesElectron({ branch: 'release/4.15.0', committed: true }), false);
    assert.equal(rules.updatesElectron({ branch: 'change/docs', committed: false }), false);
  });
  it('stages the lock only when it changed, and never twice', () => {
    const paths = ['package.json', 'docs/ARCHITECTURE.md'];
    assert.deepEqual(rules.withLock(paths, true), ['package.json', 'docs/ARCHITECTURE.md', 'package-lock.json']);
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

describe('ship.js Mac installer report', () => {
  const win = [{ name: 'Evermist-Setup-6.3.0.exe' }, { name: 'latest.yml' }, { name: 'latest-linux.yml' }];
  const runs = [
    { databaseId: 2, displayTitle: '6.3.0 - Newer things', url: 'https://x/runs/2' },
    { databaseId: 1, displayTitle: '6.2.0 - Older things', url: 'https://x/runs/1' },
  ];
  const mac = (conclusion, runner, mins) => [{ name: 'Publish (Windows, Linux)', status: 'completed', conclusion: 'success' },
    { name: 'Mac', status: 'completed', conclusion, runner_name: runner, started_at: '2026-12-18T10:00:00Z',
      completed_at: new Date(Date.parse('2026-12-18T10:00:00Z') + mins * 60000).toISOString(), steps: [] }];
  const jobs = { 2: mac('cancelled', '', 15), 1: mac('failure', 'r', 6) };
  const jobsOf = (run) => jobs[run.databaseId];
  it('says nothing when the newest release carries latest-mac.yml', () => {
    assert.equal(rules.macReport({ release: { tagName: 'v6.3.0', assets: [...win, { name: 'latest-mac.yml' }] }, runs, jobsOf }), null);
  });
  it('names the release and why, from its own run, never the newest', () => {
    const line = rules.macReport({ release: { tagName: 'v6.3.0', assets: win }, runs, jobsOf });
    assert.match(line, /v6\.3\.0/);
    assert.match(line, /no machine: https:\/\/x\/runs\/2/);
    assert.match(rules.macReport({ release: { tagName: 'v6.2.0', assets: win }, runs, jobsOf }), /Mac job failed: https:\/\/x\/runs\/1/);
  });
  it('says so when no release run is found', () => {
    assert.match(rules.macReport({ release: { tagName: 'v6.4.0', assets: win }, runs, jobsOf }), /no release run was found/);
  });
  it('picks out the releases that wait only for their Mac', () => {
    const tagged = (v) => v === '6.3.0';
    assert.deepEqual(rules.macPending(['release/6.3.0', 'release/6.4.0', 'change/docs'], tagged), ['release/6.3.0']);
  });
});

describe('ship.js pull request', () => {
  it('hands the session a pull request command that survives quotes in the Summary', () => {
    assert.equal(rules.prCreateCommand('change/x', "The DM's map", '.axiom\\runs\\a\\pr-body.md'),
      "gh pr create --base main --head 'change/x' --title 'The DM'\\''s map' --body-file '.axiom/runs/a/pr-body.md'");
  });

  it('keeps a pull request only when this session pushed its branch, so the monitor can be armed', () => {
    const base = { branch: 'release/5.3.0', title: '5.3.0 - Fog themes', bodyFile: 'b.md' };
    const open = { url: 'https://github.com/o/r/pull/127', number: 127 };
    assert.deepEqual(rules.prStep({ ...base, open, ownBranch: 'release/5.3.0' }), { url: open.url });
    assert.match(rules.prStep({ ...base, open, ownBranch: null }).run, /^gh pr close 127 --comment '.+' && gh pr create --base main --head 'release\/5\.3\.0'/);
    assert.match(rules.prStep({ ...base, open, ownBranch: 'release/5.2.2' }).run, /^gh pr close 127 /);
    assert.equal(rules.prStep({ ...base, open: null, ownBranch: null }).run.startsWith('gh pr create'), true);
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

describe('the local gate stamp', () => {
  const { execFileSync } = require('child_process');
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { isApp, appHash } = require('../.claude/commit/gateStamp.js');
  it('counts the app and its pages, never the generated changelog or the tooling', () => {
    assert.equal(isApp('src/ui/dock.js'), true);
    assert.equal(isApp('index.html'), true);
    assert.equal(isApp('src/ui/changelogData.js'), false);
    assert.equal(isApp('tools/rig/run.js'), false);
    assert.equal(isApp('docs/ARCHITECTURE.md'), false);
    assert.equal(isApp('tools/catalog.html'), false);
  });
  it('counts the main process, so a Drive sync change needs a clean local gate', () => {
    assert.equal(isApp('electron/x.js'), true);
    assert.equal(isApp('main.js'), true);
    assert.equal(isApp('preload.js'), true);
  });
  it('changes with an app file or main.js and holds through the changelog and tooling', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'lookstamp-'));
    try {
      fs.mkdirSync(path.join(repo, 'src', 'ui'), { recursive: true });
      fs.mkdirSync(path.join(repo, 'tools'), { recursive: true });
      fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ build: { files: ['src/**/*.js', 'main.js'] } }));
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'a.js'), 'a');
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'changelogData.js'), '1');
      fs.writeFileSync(path.join(repo, 'main.js'), 'm');
      fs.writeFileSync(path.join(repo, 'tools', 't.js'), 't');
      execFileSync('git', ['init', '-q'], { cwd: repo });
      let h = appHash(repo);
      const changed = () => { const was = h; h = appHash(repo); return h !== was; };
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'changelogData.js'), '2');
      fs.writeFileSync(path.join(repo, 'tools', 't.js'), 'u');
      assert.equal(changed(), false);
      fs.writeFileSync(path.join(repo, 'src', 'ui', 'a.js'), 'b');
      assert.equal(changed(), true);
      fs.writeFileSync(path.join(repo, 'main.js'), 'n');
      assert.equal(changed(), true);
    } finally { fs.rmSync(repo, { recursive: true, force: true }); }
  });
});

describe('the local gate runs what the change can break', () => {
  const { gateSteps } = require('../.claude/commit/gateStamp.js');
  const ALWAYS = ['unit tests', 'lint', 'size guards'], NONE = { whole: [], components: {}, marks: [] };
  const steps = (scope, ...changed) => gateSteps(changed, false, scope), runs = (scope, ...changed) => steps(scope, ...changed).map((s) => s.name);

  it('checks the app alone for code that draws nothing of the interface', () => {
    for (const p of ['src/fog/fogGeometry.js', 'src/ui/soundboard.js', 'tools/rig/run.js']) assert.deepEqual(runs(NONE, p), [...ALWAYS, 'blockers'], p);
  });
  it('reads the catalog when something of it can have moved, by the scope and never whole', () => {
    const got = steps({ ...NONE, components: { Key: ['its record changed'] } }, 'src/css/components.css');
    assert.deepEqual(got.map((s) => s.name), [...ALWAYS, 'catalog', 'blockers']);
    assert.deepEqual(got.find((s) => s.name === 'catalog').args.slice(1), ['--changed']);
    assert.ok(runs({ ...NONE, whole: ['x'] }, 'tools/board-check.js').includes('catalog'));
    assert.match(gateSteps([], true).find((s) => s.name === 'catalog').args[1], /catalog\.html\?all$/);
  });
  it('performs the rules of behaviour for a part they are performed on, never for a stylesheet', () => {
    assert.deepEqual(runs(NONE, 'src/ui/menu.js'), [...ALWAYS, 'behaviour', 'blockers']);
    assert.deepEqual(runs(NONE, 'tools/catalog/stage.js'), [...ALWAYS, 'behaviour']);
    assert.deepEqual(runs(NONE, 'src/css/music.css'), [...ALWAYS, 'blockers']);
  });
  it('checks no app for a document, a test or another tool', () => {
    assert.deepEqual(gateSteps(['docs/x.md', 'test/x.test.js', 'tools/exam/faults.js', 'tools/coverage/report.js']).map((s) => s.name), ALWAYS);
  });
  it('runs no walk and no exam, asked for everything too', () => {
    assert.deepEqual(gateSteps([], true).map((s) => s.name), [...ALWAYS, 'catalog', 'behaviour', 'blockers']);
  });
});
