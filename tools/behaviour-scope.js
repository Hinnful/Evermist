'use strict';

// behaviour-scope.js — what the gate asks of a change: the files it touches, and the files behaviour-check.js performs its rules on.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const STAGE = 'tools/catalog/stage.html';

// What the change is read against: the merge-base with main, or the last commit where there is none.
function changeBase(root) {
  try { return execFileSync('git', ['merge-base', 'HEAD', 'main'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || 'HEAD'; } catch { return 'HEAD'; }
}
// Every file this change touches, committed or not. A renamed file is both its names.
function changedPaths(root) {
  const run = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  return [...new Set([...run('diff', '--name-only', '--no-renames', changeBase(root)), ...run('ls-files', '--others', '--exclude-standard')])];
}

// The scripts the live example loads, read from its tags. The dictionary changes with every new text and answers no press.
function stageScripts(root) {
  const page = path.join(root, STAGE);
  return [...fs.readFileSync(page, 'utf8').matchAll(/<script\b[^>]*?\bsrc="([^"]+)"/g)]
    .map((m) => path.relative(root, path.resolve(path.dirname(page), m[1])).replace(/\\/g, '/')).filter((f) => f !== 'src/i18n/ru.js');
}
// A tool with every file of ours it requires.
function toolFiles(root, from) {
  const seen = new Set(), next = [from];
  while (next.length) {
    const f = next.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const [, at] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/require\('(\.[^']+)'\)/g)) next.push(path.posix.join(path.posix.dirname(f), at).replace(/(?:\.js)?$/, '.js'));
  }
  // headless.js hands this one to Electron by its path.
  return [...seen, 'tools/rig/noDialogs.js'];
}

// What behaviour-check performs its rules on: the live example with the parts of the app it loads, the page that ticks
// them, and the check. A stylesheet alone changes no answer to a press.
function behaviourFiles(root) {
  return new Set([...stageScripts(root), ...fs.readdirSync(path.join(root, 'tools', 'catalog')).filter((f) => f.startsWith('stage')).map((f) => 'tools/catalog/' + f),
    'tools/catalog.html', 'tools/catalog/catalog.js', 'tools/catalog/views.js', ...toolFiles(root, 'tools/behaviour-check.js')]);
}

module.exports = { changedPaths, behaviourFiles };
