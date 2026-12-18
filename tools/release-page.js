#!/usr/bin/env node
'use strict';

/*
 * The release page's line about the Mac, which joins a release after Windows and Linux or not at all.
 *
 *   node tools/release-page.js <tag> pending|skipped|none
 *
 * pending: Windows and Linux are out and the Mac is on its way (Publish (Windows, Linux)).
 * skipped: the release goes without a Mac version; names the newest release that has one (land, "Finish a release
 * without Mac"). none: the Mac files arrived (Publish (Mac)). Needs GH_TOKEN and GH_REPO.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

// The line sits between these markers, which GitHub does not show, so it can be found and replaced.
const OPEN = '<!-- mac -->';
const CLOSE = '<!-- /mac -->';
const BLOCK = /\n*<!-- mac -->[\s\S]*?<!-- \/mac -->\n*/g;

function macLine(stateName, last) {
  if (stateName === 'pending') return 'The Mac version is on its way and will appear here shortly.';
  if (stateName !== 'skipped') return null;
  const tail = last ? ` The latest Mac version is [${last.tag}](${last.url}).` : '';
  return 'This release has no Mac version. The next release brings these changes to Mac.' + tail;
}

// The body with its Mac line set to `stateName`, every older line removed.
function withMacLine(body, stateName, last) {
  const bare = String(body || '').replace(BLOCK, '\n').trim();
  const line = macLine(stateName, last);
  return line ? `${bare}\n\n${OPEN}\n${line}\n${CLOSE}\n` : bare + '\n';
}

// The newest release before `tag` that carries the Mac's update file.
function lastMac(releases, tag) {
  const r = (releases || []).find((x) => x.tag_name !== tag && !x.draft && (x.assets || []).some((a) => a.name === 'latest-mac.yml'));
  return r ? { tag: r.tag_name, url: r.html_url } : null;
}

function main() {
  const [tag, stateName] = process.argv.slice(2);
  if (!/^v\d+\.\d+\.\d+$/.test(tag || '') || !['pending', 'skipped', 'none'].includes(stateName)) {
    console.error('usage: release-page.js <vX.Y.Z> pending|skipped|none');
    process.exit(2);
  }
  const gh = (args) => execFileSync('gh', args, { encoding: 'utf8' });
  const body = JSON.parse(gh(['release', 'view', tag, '--json', 'body'])).body;
  const last = stateName === 'skipped' ? lastMac(JSON.parse(gh(['api', 'repos/{owner}/{repo}/releases?per_page=50'])), tag) : null;
  const file = path.join(os.tmpdir(), 'release-body-' + process.pid + '.md');
  fs.writeFileSync(file, withMacLine(body, stateName, last));
  gh(['release', 'edit', tag, '--notes-file', file]);
  console.log(tag + ': the Mac line is now ' + stateName + (last ? ', pointing at ' + last.tag : ''));
}

if (require.main === module) main();

module.exports = { withMacLine, lastMac, macLine };
