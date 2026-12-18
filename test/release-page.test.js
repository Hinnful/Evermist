'use strict';

// The release page's Mac line is rewritten up to three times on a public page; a second copy or a lost note would
// show to everyone who opens the release.

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { withMacLine, lastMac } = require('../tools/release-page.js');

const notes = '* Spells filter by school\n* The TV opens faster';

describe('the Mac line on a release page', () => {
  it('adds the waiting line under the notes, then swaps it for the skipped one, never twice', () => {
    const pending = withMacLine(notes, 'pending');
    assert.match(pending, /^\* Spells filter by school\n\* The TV opens faster\n\n<!-- mac -->\nThe Mac version is on its way/);
    const skipped = withMacLine(pending, 'skipped', { tag: 'v6.13.1', url: 'https://x/v6.13.1' });
    assert.equal((skipped.match(/<!-- mac -->/g) || []).length, 1);
    assert.doesNotMatch(skipped, /on its way/);
    assert.match(skipped, /has no Mac version\. The next release brings these changes to Mac\. The latest Mac version is \[v6\.13\.1\]\(https:\/\/x\/v6\.13\.1\)\./);
  });
  it('removes the line once the Mac files are up, leaving the notes as they were', () => {
    assert.equal(withMacLine(withMacLine(notes, 'pending'), 'none'), notes + '\n');
  });
  it('points at the newest earlier release that carries the Mac update file', () => {
    const releases = [
      { tag_name: 'v6.14.0', html_url: 'u0', assets: [{ name: 'latest.yml' }] },
      { tag_name: 'v6.13.2', html_url: 'u1', draft: true, assets: [{ name: 'latest-mac.yml' }] },
      { tag_name: 'v6.13.1', html_url: 'u2', assets: [{ name: 'latest-mac.yml' }] },
    ];
    assert.deepEqual(lastMac(releases, 'v6.14.0'), { tag: 'v6.13.1', url: 'u2' });
    assert.equal(lastMac([], 'v6.14.0'), null);
  });
});
