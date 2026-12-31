#!/usr/bin/env node
'use strict';

/*
 * index.html guard — the page holds an empty place for each screen, the library's sheets and the app's scripts, and nothing else
 * (.claude/rules/closed-screens.md). A PostToolUse hook (.claude/settings.json); after an edit of index.html it enforces two rules:
 *
 *  1. SCRIPT — the inline <script> only ever shrinks, by its non-blank lines against blob-baseline.json. Once there is none, none
 *     comes back.
 *  2. STYLE — no <style> element. A sheet is the library's (src/kit/).
 *
 * The ban (closed-screens/check.mjs) refuses the same whole and says it in npm test; this one says it in the same turn, while the page
 * still has a script to lose.
 *
 * Violations exit 2 with a message fed back to Claude so it corrects them at once. Fail-open: any internal error exits 0.
 */

const fs = require('fs');
const path = require('path');

const INDEX = path.join(__dirname, '..', '..', 'index.html');
const BASELINE = path.join(__dirname, 'blob-baseline.json');

function readStdin() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    return raw && raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// Non-blank lines inside the last inline <script> (no src), 0 where there is none.
function countBlobLines(html) {
  const open = html.lastIndexOf('<script>'), close = html.indexOf('</script>', open);
  return open === -1 || close === -1 ? 0 : html.slice(open + '<script>'.length, close).split(/\r?\n/).filter((l) => l.trim() !== '').length;
}

function readBaseline() {
  try {
    return JSON.parse(fs.readFileSync(BASELINE, 'utf8')).maxLines;
  } catch {
    return null;
  }
}

function writeBaseline(n) {
  try {
    fs.writeFileSync(BASELINE, JSON.stringify({ maxLines: n, note: 'The most non-blank lines the inline <script> of index.html may hold. Goes DOWN by itself as the script shrinks, and never up.' }, null, 2) + '\n');
  } catch {
    /* fail-open */
  }
}

function main() {
  // Only care about edits to index.html. If the payload names another file, skip fast.
  const payload = readStdin();
  const fp = payload && payload.tool_input && payload.tool_input.file_path;
  if (fp && path.basename(String(fp).replace(/\\/g, '/')) !== 'index.html') process.exit(0);

  let html;
  try {
    html = fs.readFileSync(INDEX, 'utf8');
  } catch {
    process.exit(0); // no index.html reachable -> nothing to guard
  }

  const problems = [];
  if (/<style[\s>]/i.test(html)) {
    problems.push(
      'STYLE GUARD: index.html has a <style> element.\n' +
        'The page holds empty places, the library\'s sheets and scripts. A look belongs to a part of the library: its rule goes into the sheet of ' +
        'src/kit/ that draws the part, by the part\'s role, and its numbers into values.css (src/kit/CLAUDE.md).\n'
    );
  }

  const cur = countBlobLines(html), baseline = readBaseline();
  if (baseline == null || cur < baseline) writeBaseline(cur); // ratchet down
  else if (cur > baseline) {
    problems.push(
      'SCRIPT GUARD: the inline <script> in index.html grew from ' + baseline + ' to ' + cur + ' non-blank lines.\n' +
        'The page holds no code of its own: a screen is a file of src/pages/ or of its subsystem\'s folder, put together from kit ' +
        '(.claude/rules/closed-screens.md), and the start of the app is a script beside its neighbours. Move the lines there and redo the edit.\n'
    );
  }

  if (problems.length === 0) process.exit(0);
  // Block with feedback so Claude corrects it this turn.
  process.stderr.write(problems.join('\n'));
  process.exit(2);
}

main();
