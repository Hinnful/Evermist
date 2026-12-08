'use strict';

// The late Mac installer (mac.yml) adds files to a release that is already public. A Mac copy reads
// latest-mac.yml, so the pointer must go up only after every file it names, and the job that can write to the
// release must run no dependency's install script.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const flow = yaml.load(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'mac.yml'), 'utf8'));
const runs = (job) => job.steps.map((s) => s.run || '');

describe('the Mac installer workflow', () => {
  it('uploads latest-mac.yml last, after every other file is checked whole', () => {
    const steps = runs(flow.jobs.upload);
    const others = steps.findIndex((r) => /gh release upload/.test(r) && /!= latest-mac\.yml/.test(r));
    const sizes = steps.findIndex((r) => /missing or truncated/.test(r) && !/incoming\/latest-mac\.yml/.test(r));
    const pointer = steps.findIndex((r) => /incoming\/latest-mac\.yml/.test(r) && /gh release upload/.test(r));
    assert.ok(others >= 0 && sizes > others && pointer > sizes, 'installers, then their sizes, then the pointer');
    assert.equal(pointer, steps.length - 1);
  });

  it('never edits, deletes or re-drafts the release', () => {
    for (const job of Object.values(flow.jobs)) {
      for (const r of runs(job)) assert.doesNotMatch(r, /gh release (?:edit|delete|create)|gh api/);
    }
  });

  it('builds unsigned, and only the job without npm ci can write', () => {
    const build = flow.jobs.build.steps.find((s) => /electron-builder --mac/.test(s.run || ''));
    assert.equal(build.env.CSC_IDENTITY_AUTO_DISCOVERY, false);
    assert.equal(flow.jobs.build.permissions.contents, 'read');
    assert.equal(flow.jobs.upload.permissions.contents, 'write');
    assert.ok(!runs(flow.jobs.upload).some((r) => /\bnpm\b/.test(r)), 'the upload job holds contents: write');
  });

  it('takes the tag through env only, and checks it first', () => {
    for (const job of Object.values(flow.jobs)) {
      for (const r of runs(job)) assert.doesNotMatch(r, /\$\{\{/, 'a ${{ }} in a script is pasted in before the shell parses it');
    }
    assert.match(flow.jobs.build.steps[0].run, /\^v\[0-9\]\+\\\.\[0-9\]\+\\\.\[0-9\]\+\$/);
    assert.match(flow.jobs.upload.steps[0].run, /\^v\[0-9\]\+\\\.\[0-9\]\+\\\.\[0-9\]\+\$/);
  });
});
