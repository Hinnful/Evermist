'use strict';
// The packaged main process has only package.json's dependencies. A src/ kernel that main.js or electron/
// requires must load without a devDependency, or the installed app dies before its window opens.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.join(__dirname, '..');
const shipped = new Set(Object.keys(require('../package.json').dependencies || {}));
const pkgName = (req) => req.split('/').slice(0, req.startsWith('@') ? 2 : 1).join('/');

test('every src file the main process requires loads with only the shipped dependencies', () => {
  const files = ['main.js', ...fs.readdirSync(path.join(ROOT, 'electron')).filter((f) => f.endsWith('.js')).map((f) => 'electron/' + f)];
  const targets = new Set();
  for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of text.matchAll(/require\(\s*['"](\.\.?\/src\/[^'"]+)['"]\s*\)/g)) targets.add(path.resolve(path.dirname(path.join(ROOT, f)), m[1]));
  }
  assert.ok(targets.size > 0, 'found no src file the main process requires');
  const orig = Module._resolveFilename;
  const refused = [];
  Module._resolveFilename = function (req, ...rest) {
    if (!/^[./]/.test(req) && !Module.isBuiltin(req) && !shipped.has(pkgName(req))) throw new Error(req + ' is not in dependencies');
    return orig.call(this, req, ...rest);
  };
  try {
    for (const t of targets) {
      for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(ROOT, 'src'))) delete require.cache[k];
      try { require(t); } catch (e) { refused.push(path.relative(ROOT, t) + ': ' + e.message.split('\n')[0]); }
    }
  } finally { Module._resolveFilename = orig; }
  assert.deepEqual(refused, [], 'move the require into the function that needs it, or ship the package');
});
