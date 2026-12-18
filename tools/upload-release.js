#!/usr/bin/env node
'use strict';

/*
 * Puts a folder's files on a GitHub release, then checks every one arrived whole. release.yml's two publish jobs
 * upload through it.
 *
 *   node tools/upload-release.js <tag> <folder>            upload, one file at a time
 *   node tools/upload-release.js --verify <tag> <folder>   every file is on the release at its local size
 *
 * ⚠ ONE FILE AT A TIME, WITH RETRIES. uploads.github.com returns a 500 ("Error saving asset") on the 100MB+
 * installers often enough to cost a release, and a parallel upload loses every file in flight to the first failure.
 * ⚠ A short upload GitHub accepted still counts as a failure, so --verify compares sizes.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const sleep = (s) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, s * 1000);
// ⚠ THE UPDATE POINTERS GO LAST: a public release's latest*.yml sends installed copies to files that must already be there.
const files = (dir) => fs.readdirSync(dir).map((f) => path.join(dir, f)).filter((f) => fs.statSync(f).isFile())
  .sort((a, b) => /^latest.*\.yml$/.test(path.basename(a)) - /^latest.*\.yml$/.test(path.basename(b)));

function upload(tag, dir) {
  for (const f of files(dir)) {
    for (let a = 1; ; a++) {
      try {
        execFileSync('gh', ['release', 'upload', tag, f, '--clobber'], { stdio: 'inherit' });
        break;
      } catch {
        if (a === 5) { console.error('::error::gave up on ' + f + ' after 5 attempts'); process.exit(1); }
        console.log('attempt ' + a + ' failed for ' + f + ', waiting ' + a * 20 + 's');
        sleep(a * 20);
      }
    }
  }
}

function verify(tag, dir) {
  const listed = execFileSync('gh', ['release', 'view', tag, '--json', 'assets', '--jq', '.assets[] | .name + " " + (.size|tostring)']).toString();
  console.log(listed);
  const up = new Set(listed.split('\n').map((l) => l.trim()));
  const bad = files(dir).map((f) => path.basename(f) + ' ' + fs.statSync(f).size).filter((want) => !up.has(want));
  for (const b of bad) console.error('::error::' + b + ' is missing or truncated on the release');
  if (bad.length) process.exit(1);
}

function main() {
  const [first, ...rest] = process.argv.slice(2);
  if (first === '--verify') return verify(rest[0], rest[1]);
  if (!first || !rest[0]) { console.error('usage: node tools/upload-release.js [--verify] <tag> <folder>'); process.exit(1); }
  return upload(first, rest[0]);
}

if (require.main === module) main();
